import type {
  KnowledgeEntryState,
  AssistantSessionDetail,
  AssistantTurn,
  AssistantTurnSource,
  AssistantUsageMetrics,
} from "@/types/website-assistant";

export const MAX_SESSION_REFS = 3;
export const MAX_EXTRACT_PARTS = 20;

export function knowledgeStateTagType(state: KnowledgeEntryState) {
  if (state === "published") return "success";
  if (state === "approved" || state === "submitted") return "primary";
  if (state === "returned" || state === "review") return "warning";
  if (state === "disabled") return "danger";
  return "info";
}

export const INVALIDATED_ANSWER_MARKER = "引用已失效，请重新查询";

/** 百炼密钥允许 sk- 后包含字母、数字、点号、连字符与下划线，绝不接受掩码。 */
export function isValidBailianKey(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes("•") || trimmed.includes("*")) return false;
  return /^sk-[A-Za-z0-9_.-]{8,200}$/.test(trimmed);
}

/** 百炼业务空间 ID 可留空（停用向量时）或填 ws- 开头小写字母数字。 */
export function isValidBailianWorkspace(value: string): boolean {
  return /^(ws-[a-z0-9]{4,50})?$/.test(value.trim());
}

export type AnswerSectionKind = "fact" | "experience" | "pending" | "general";

export interface ParsedAnswerSection {
  kind: AnswerSectionKind;
  heading: string;
  lines: string[];
}

const SECTION_PATTERNS: readonly { kind: AnswerSectionKind; pattern: RegExp }[] = [
  { kind: "fact", pattern: /^(?:[#*\-\s]*)(?:【)?(资源事实|事实依据|事实|已核实事实|Facts?)(?:】)?(?:[:：]\s*(.*))?$/i },
  { kind: "experience", pattern: /^(?:[#*\-\s]*)(?:【)?(计调经验|经验建议|经验|建议|Experience|Tips?)(?:】)?(?:[:：]\s*(.*))?$/i },
  { kind: "pending", pattern: /^(?:[#*\-\s]*)(?:【)?(待核事项|待核实事项|待确认事项|待核实|风险与待核|Pending|To Verify)(?:】)?(?:[:：]\s*(.*))?$/i },
];

/**
 * 将模型不可信纯文本按“事实 / 经验 / 待核事项”拆分为结构化纯文本段落。
 * 绝不解析或执行 HTML / 脚本 / 指令。
 */
export function parseStructuredAnswer(raw: string, keyword = ""): ParsedAnswerSection[] {
  const text = (raw ?? "").replace(/\r\n?/g, "\n").trim();
  if (!text) return [];
  const sections: ParsedAnswerSection[] = [];
  let current: ParsedAnswerSection | null = null;

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) continue;

    let matched = false;
    for (const { kind, pattern } of SECTION_PATTERNS) {
      const m = trimmed.match(pattern);
      if (m) {
        // Preserve punctuation when a search phrase spans a heading and its text.
        const term = keyword.toLowerCase();
        if (term && trimmed.toLowerCase().includes(term)
          && !m[1]!.toLowerCase().includes(term) && !m[2]?.toLowerCase().includes(term)) {
          current = { kind, heading: "", lines: [trimmed] };
          sections.push(current);
          matched = true;
          break;
        }
        current = { kind, heading: m[1]!, lines: [] };
        if (m[2]?.trim()) current.lines.push(m[2].trim());
        sections.push(current);
        matched = true;
        break;
      }
    }
    if (!matched) {
      if (!current) {
        current = { kind: "general", heading: "", lines: [] };
        sections.push(current);
      }
      current.lines.push(trimmed);
    }
  }
  return sections;
}

export function isTurnInvalidated(turn: Pick<AssistantTurn, "answer" | "sources">): boolean {
  return turn.answer.trim() === INVALIDATED_ANSWER_MARKER;
}

export function shanghaiToday(): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date());
}

/**
 * 判断引用是否允许跳转：
 * 1. 仅 cited === true；
 * 2. 所属轮次未失效；
 * 3. 若有 validTo，未超过当前北京日期；
 * 4. 当前身份具备对应页面读取权限。
 */
export function getCitationTarget(
  source: AssistantTurnSource,
  turn: Pick<AssistantTurn, "answer" | "sources">,
  permissions: readonly string[],
  today = shanghaiToday(),
): { name: string; query: Record<string, string> } | null {
  if (!source.cited || isTurnInvalidated(turn)) return null;
  if (source.validTo && source.validTo < today) return null;
  if (source.validFrom && source.validFrom > today) return null;

  if (source.kind === "knowledge") {
    if (!permissions.includes("website:knowledge:list") || !permissions.includes("website:config:list")) {
      return null;
    }
    return {
      name: "WebsiteResources",
      query: { tab: "knowledge", entryId: source.id, sourceVersion: String(source.version) },
    };
  }

  if (!permissions.includes("website:config:list")) return null;
  const tabMap: Record<string, string> = {
    attraction: "attractions",
    journey: "routes",
    route: "routes",
    train: "trains",
    location: "places",
    hotel: "hotels",
    city: "cities",
  };
  const tab = tabMap[source.kind];
  if (!tab) return null;
  const query: Record<string, string> = { tab, keyword: source.title };
  if (source.kind === "journey") query.view = "journeys";
  if (source.kind === "attraction") {
    query.attractionId = source.id;
    query.sourceVersion = String(source.version);
  }
  return { name: "WebsiteResources", query };
}

/**
 * 计算当前轮次有效引用槽位：有效续聊来源占 1 个名额，总计不超过 3 个不同会话且不含自身。
 */
export function resolveEffectiveRefs(
  session: Pick<AssistantSessionDetail, "id" | "continued" | "continuedValid"> | null,
  tempRefs: readonly string[],
): { continuedRef: string | null; extraRefs: string[]; allRefs: string[]; remainingSlots: number } {
  if (!session) {
    return { continuedRef: null, extraRefs: [], allRefs: [], remainingSlots: MAX_SESSION_REFS };
  }
  const continuedRef = session.continued && session.continuedValid ? session.continued : null;
  const extraRefs: string[] = [];
  const seen = new Set<string>([session.id]);
  if (continuedRef) seen.add(continuedRef);

  const maxExtra = continuedRef ? MAX_SESSION_REFS - 1 : MAX_SESSION_REFS;
  for (const refId of tempRefs) {
    if (!refId || seen.has(refId)) continue;
    if (extraRefs.length >= maxExtra) break;
    seen.add(refId);
    extraRefs.push(refId);
  }
  const allRefs = continuedRef ? [continuedRef, ...extraRefs] : [...extraRefs];
  return {
    continuedRef,
    extraRefs,
    allRefs,
    remainingSlots: Math.max(0, MAX_SESSION_REFS - allRefs.length),
  };
}

export interface MentionMatch {
  start: number;
  end: number;
  query: string;
}

/**
 * 提取输入框光标处（或末尾）正在输入的 `@会话标题` 片段。
 * 仅在 `@` 位于开头或空白字符之后时触发，避免误匹配邮箱地址。
 */
export function extractSessionMention(text: string, cursorPos = text.length): MentionMatch | null {
  const before = text.slice(0, Math.max(0, Math.min(cursorPos, text.length)));
  const m = before.match(/(?:^|\s)@([^\s@]*)$/);
  if (!m) return null;
  const query = m[1] ?? "";
  const start = before.length - query.length - 1;
  return { start, end: before.length, query };
}

/** 将输入框中的 `@查询词` 替换为 `@会话标题 `。 */
export function applySessionMention(text: string, match: MentionMatch, title: string): string {
  const label = title.trim();
  const inserted = label ? `@${label} ` : "";
  return `${text.slice(0, match.start)}${inserted}${text.slice(match.end)}`;
}

/** 格式化用量数字：区分真正的 0 与未知/缺失 (-)。 */
export function formatCountOrMissing(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return Math.round(value).toLocaleString("en-US");
}

/** 格式化十进制金额字符串，保留 2 位小数展示，同时返回原精度用于悬浮查看。 */
export function formatCnyCost(value: string | null | undefined): {
  display: string;
  exact: string | null;
  isSmall: boolean;
} {
  if (value === null || value === undefined || value === "") {
    return { display: "-", exact: null, isSmall: false };
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return { display: "-", exact: null, isSmall: false };
  const isSmall = num > 0 && num < 0.01;
  return {
    display: `RMB ${num.toFixed(2)}`,
    exact: `RMB ${value}`,
    isSmall,
  };
}

export function formatSuccessRate(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  return `${(value * 100).toFixed(1)}%`;
}

export function formatDurationMs(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "-";
  if (value >= 1000) return `${(value / 1000).toFixed(2)}s`;
  return `${Math.round(value)}ms`;
}

export function formatCostShare(
  partCost: string | null | undefined,
  totalCost: string | null | undefined,
  partMissingCost?: number | null,
  totalMissingCost?: number | null,
): string {
  if ((partMissingCost ?? 0) > 0 || (totalMissingCost ?? 0) > 0) return "-";
  if (!partCost || !totalCost) return "-";
  const p = Number(partCost);
  const t = Number(totalCost);
  if (!Number.isFinite(p) || !Number.isFinite(t) || t <= 0) return "-";
  return `${((p / t) * 100).toFixed(1)}%`;
}

export function hasMissingMetrics(m: Partial<AssistantUsageMetrics> | null | undefined): boolean {
  if (!m) return false;
  return (m.missingCost ?? 0) > 0 || (m.missingUsage ?? 0) > 0;
}

export function formatHitRate(value: number | null | undefined): string {
  return value != null && Number.isFinite(value) ? (value * 100).toFixed(2) + "%" : "-";
}

export function formatOutputShare(row: Partial<AssistantUsageMetrics>): string {
  if (Number(row.unallocatedCost) > 0) return "-";
  return formatCostShare(row.outputCost, row.cost, row.missingCost);
}
