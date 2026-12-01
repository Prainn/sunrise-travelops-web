import type { WebsitePreview, WebsiteValidation } from "@/types/website";
import type {
  WebsiteAiReviewAvailability,
  WebsiteAiReviewCheckResult,
  WebsiteAiReviewImageProgress,
  WebsiteAiReviewModel,
  WebsiteAiReviewSettings,
  WebsiteAiReviewStep,
  WebsiteAiReviewUsage,
} from "@/types/website-ai-review";
import { addDays } from "@/utils";

export type AiReviewTranslator = (key: string, params?: Record<string, unknown>) => string;

export interface WarningChecklistItem {
  key: string;
  issue: WebsiteValidation;
}

/**
 * 为预览中的每条警告生成稳定键，支持同 code 多条警告逐项人工确认。
 *
 * @param issue - 单条校验问题。
 * @param index - 警告在列表中的序号。
 * @returns 唯一确认键。
 */
export function warningItemKey(issue: WebsiteValidation, index: number): string {
  const target = issue.target
    ? `${issue.target.kind}:${"id" in issue.target ? issue.target.id ?? "" : ""}:${"tier" in issue.target ? issue.target.tier ?? "" : ""}`
    : "";
  return `${index}:${issue.code}:${issue.dayNumber ?? ""}:${target}:${issue.message}`;
}

/**
 * 提取全部 WARNING 条目供逐项确认。
 *
 * @param issues - 预览或审查校验问题列表。
 * @returns 带稳定键的警告列表。
 */
export function extractWarningItems(issues: WebsiteValidation[] | undefined): WarningChecklistItem[] {
  if (!issues?.length) return [];
  const warnings: WarningChecklistItem[] = [];
  for (const issue of issues) {
    if (issue.severity === "WARNING") {
      warnings.push({ key: warningItemKey(issue, warnings.length), issue });
    }
  }
  return warnings;
}

/**
 * 判断本版本全部警告是否已逐项确认。
 *
 * @param issues - 当前版本的校验问题列表。
 * @param acknowledgedKeys - 已勾选的警告条目键集合。
 * @returns 全部警告均已确认时返回 true。
 */
export function areAllWarningsAcknowledged(
  issues: WebsiteValidation[] | undefined,
  acknowledgedKeys: readonly string[],
): boolean {
  const warnings = extractWarningItems(issues);
  if (!warnings.length) return true;
  const selected = new Set(acknowledgedKeys);
  return warnings.every((item) => selected.has(item.key));
}

/**
 * 按接口要求提取已确认警告的去重 code 列表。
 *
 * @param issues - 当前版本的校验问题列表。
 * @param acknowledgedKeys - 已勾选的警告条目键集合。
 * @returns 去重后的警告 code 数组。
 */
export function acknowledgedWarningCodes(
  issues: WebsiteValidation[] | undefined,
  acknowledgedKeys: readonly string[],
): string[] {
  const selected = new Set(acknowledgedKeys);
  const codes = new Set<string>();
  for (const item of extractWarningItems(issues)) {
    if (selected.has(item.key)) codes.add(item.issue.code);
  }
  return [...codes];
}

export interface AiReviewEligibilityState {
  canStart: boolean;
  hasHistory: boolean;
  canOpen: boolean;
  viewOnly: boolean;
  isRunning: boolean;
  versionStale: boolean;
  startReasons: string[];
}

export interface AiReviewEligibilityInput {
  preview?: WebsitePreview;
  availability?: WebsiteAiReviewAvailability | null;
  availabilityLoading: boolean;
  availabilityError: string;
  acknowledgedKeys: readonly string[];
  confirmed: boolean;
  isRunning?: boolean;
  t: AiReviewTranslator;
}

/**
 * 综合服务端资格与当前预览校验状态，计算发起资格、历史入口及禁用说明。
 *
 * @param input - 当前预览、资格响应与人工确认状态。
 * @returns 发起门禁与提示结果。
 */
export function evaluateAiReviewEligibility(
  input: AiReviewEligibilityInput,
): AiReviewEligibilityState {
  const {
    preview,
    availability,
    availabilityLoading,
    availabilityError,
    acknowledgedKeys,
    confirmed,
    t,
  } = input;

  const hasHistory = Boolean(availability?.latest);
  const isRunning = Boolean(input.isRunning || availability?.latest?.status === "running");

  if (availabilityLoading && !availability) {
    return {
      canStart: false,
      hasHistory: false,
      canOpen: false,
      viewOnly: false,
      isRunning: false,
      versionStale: false,
      startReasons: [t("websiteAiReview.reasons.loading")],
    };
  }

  if (availabilityError && !availability) {
    return {
      canStart: false,
      hasHistory: false,
      canOpen: false,
      viewOnly: false,
      isRunning: false,
      versionStale: false,
      startReasons: [availabilityError],
    };
  }

  if (!availability) {
    return {
      canStart: false,
      hasHistory: false,
      canOpen: false,
      viewOnly: false,
      isRunning: false,
      versionStale: false,
      startReasons: [t("websiteAiReview.reasons.unavailable")],
    };
  }

  const reasons: string[] = [];
  const pushReason = (reason: string) => {
    const text = reason.trim();
    if (text && !reasons.includes(text)) reasons.push(text);
  };

  const hasMissingKey = availability.reasons.some((item) => item.includes("DeepSeek API Key"));
  for (const reason of availability.reasons) {
    if (hasMissingKey && reason.trim() === "AI 审查已停用") continue;
    pushReason(reason);
  }

  const versionStale = Boolean(
    preview &&
      (preview.sourceVersion !== availability.version ||
        preview.inquiryVersion !== availability.inquiryVersion),
  );
  if (versionStale) pushReason(t("websiteAiReview.reasons.versionChanged"));

  if (confirmed && !availability.reasons.some((item) => item.includes("锁定"))) {
    pushReason(t("websiteAiReview.reasons.locked"));
  }

  if (
    availability.channels.mail <= 0 &&
    availability.channels.whatsapp <= 0 &&
    !availability.reasons.some((item) => item.includes("WhatsApp") || item.includes("邮件"))
  ) {
    pushReason(t("websiteAiReview.reasons.noChannels"));
  }

  const hasPreviewErrors = Boolean(preview?.issues.some((issue) => issue.severity === "ERROR"));
  if (hasPreviewErrors && !availability.reasons.some((item) => item.includes("校验"))) {
    pushReason(t("websiteAiReview.reasons.validationFailed"));
  }

  const warningSource = preview?.issues ?? availability.warnings;
  if (!confirmed && !areAllWarningsAcknowledged(warningSource, acknowledgedKeys)) {
    pushReason(t("websiteAiReview.reasons.warningsUnacknowledged"));
  }

  if (isRunning) {
    pushReason(t("websiteAiReview.reasons.running"));
  }

  const canStart =
    !availabilityLoading &&
    availability.eligible &&
    !confirmed &&
    !versionStale &&
    !hasPreviewErrors &&
    !isRunning &&
    reasons.length === 0;

  return {
    canStart,
    hasHistory,
    canOpen: hasHistory || canStart,
    viewOnly: hasHistory && !canStart,
    isRunning,
    versionStale,
    startReasons: reasons,
  };
}

/**
 * 格式化多图 OCR 进度，区分排队中、正在识别与已处理（含需人工核对张数）。
 *
 * @param images - 后端登记的图片进度。
 * @param t - i18n 翻译函数。
 * @returns 面向业务人员的中文或英文进度描述。
 */
export function formatImageProgress(
  images: WebsiteAiReviewImageProgress,
  t: AiReviewTranslator,
): string {
  const current = Math.min(images.processed + 1, images.total);
  if (images.state === "queued") {
    return images.failed > 0
      ? t("websiteAiReview.images.queuedWithFailed", {
        current,
        total: images.total,
        failed: images.failed,
      })
      : t("websiteAiReview.images.queued", { current, total: images.total });
  }
  if (images.state === "recognizing") {
    return images.failed > 0
      ? t("websiteAiReview.images.recognizingWithFailed", {
        current,
        total: images.total,
        failed: images.failed,
      })
      : t("websiteAiReview.images.recognizing", { current, total: images.total });
  }
  return images.failed > 0
    ? t("websiteAiReview.images.processedWithFailed", {
      processed: images.processed,
      total: images.total,
      failed: images.failed,
    })
    : t("websiteAiReview.images.processed", {
      processed: images.processed,
      total: images.total,
    });
}

/**
 * 汇总图片登记张数、已处理数与失败数，用于进度明细展示。
 *
 * @param images - 后端登记的图片进度。
 * @param t - i18n 翻译函数。
 * @returns 计数摘要文本。
 */
export function formatImageCounts(
  images: WebsiteAiReviewImageProgress,
  t: AiReviewTranslator,
): string {
  return t("websiteAiReview.images.counts", {
    total: images.total,
    processed: images.processed,
    failed: images.failed,
  });
}

/**
 * 返回无图片进度字段时材料步骤的补充状态文本。
 *
 * @param step - 单个审查阶段。
 * @param index - 阶段序号（索引 1 为“整理客户沟通与附件”）。
 * @param reviewRunning - 当前审查是否仍在运行中。
 * @param t - i18n 翻译函数。
 * @returns 需展示的补充文案，无需额外提示时返回空字符串。
 */
export function formatMaterialStepFallback(
  step: WebsiteAiReviewStep,
  index: number,
  reviewRunning: boolean,
  t: AiReviewTranslator,
): string {
  if (index !== 1 || step.images) return "";
  if (step.state === "running" && reviewRunning && !step.note) {
    return t("websiteAiReview.images.waitingInventory");
  }
  return "";
}

/**
 * 格式化 Token 用量，明确区分 0 与未知。
 *
 * @param value - Token 数值或空值。
 * @param t - i18n 翻译函数。
 * @returns 数值字符串或“未知”。
 */
export function formatUsageNumber(
  value: number | null | undefined,
  t: AiReviewTranslator,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return t("websiteAiReview.unknown");
  }
  return value.toLocaleString("en-US");
}

/**
 * 格式化估算费用，保留低额精度并明确区分 0 与未知。
 *
 * @param usage - 用量与费用结构。
 * @param t - i18n 翻译函数。
 * @returns 带币种的费用字符串或“未知”。
 */
export function formatUsageCost(
  usage: Pick<WebsiteAiReviewUsage, "estimatedCost" | "currency"> | null | undefined,
  t: AiReviewTranslator,
): string {
  if (
    !usage ||
    usage.estimatedCost === null ||
    usage.estimatedCost === undefined ||
    !Number.isFinite(usage.estimatedCost)
  ) {
    return t("websiteAiReview.unknown");
  }
  const code = usage.currency?.trim();
  if (!code) return t("websiteAiReview.unknown");
  const currency = code === "CNY" ? "RMB" : code;
  const amount = usage.estimatedCost;
  if (amount === 0) return `${currency} 0.0000`;
  const fixed = amount.toFixed(9).replace(/0+$/, "");
  const [integerPart, decimalPart = ""] = fixed.split(".");
  const padded = decimalPart.length < 4 ? decimalPart.padEnd(4, "0") : decimalPart;
  return `${currency} ${integerPart}.${padded}`;
}

/**
 * 格式化三档数量，未取得报告时返回占位符，0 保留为 "0"。
 *
 * @param value - 数量或 null。
 * @returns 展示文本。
 */
export function formatFindingCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return String(value);
}

/**
 * 将日期范围选择器值转为后端左闭右开 ISO 时间边界。
 *
 * @param dates - `[开始日期, 结束日期]`（YYYY-MM-DD）。
 * @returns `from` 与 `to` ISO 字符串。
 */
export function dateRangeToIsoBounds(
  dates: readonly string[] | null | undefined,
): { from?: string; to?: string } {
  if (!dates || dates.length < 2 || !dates[0] || !dates[1]) return {};
  const fromDate = new Date(`${dates[0]}T00:00:00`);
  const toDate = new Date(`${addDays(dates[1], 1)}T00:00:00`);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) return {};
  return {
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
  };
}

export interface LocalCheckSnapshot {
  result: WebsiteAiReviewCheckResult;
  model: WebsiteAiReviewModel;
  /** 是否使用未保存的临时 Key，不保存原始明文。 */
  usedUnsavedKey: boolean;
  /** 仅保存非明文的输入修订标识（如 "saved" 或 "unsaved:<rev>"），不持有 Key 原文。 */
  keyStateId: string;
  settingsVersion: number;
}

export interface CheckPresentation {
  /** tested: 当前组合已检查；stale: 仅有旧组合结果，当前组合待检查；pending: 尚未检查 */
  state: "tested" | "stale" | "pending";
  result: WebsiteAiReviewCheckResult | null;
  usedUnsavedKey: boolean;
}

/**
 * 根据服务端最近检查结果与当前表单编辑状态，区分“已测组合”与“待检查组合”。
 *
 * @param settings - 服务端当前配置。
 * @param draftModel - 当前选中的模型。
 * @param currentKeyStateId - 当前 Key 输入修订标识（"saved" 表示沿用已保存 Key）。
 * @param localCheck - 本会话最近一次连通性测试快照。
 * @returns 当前组合检查状态与可展示的结果。
 */
export function evaluateCheckPresentation(
  settings: WebsiteAiReviewSettings | null,
  draftModel: WebsiteAiReviewModel,
  currentKeyStateId: string,
  localCheck: LocalCheckSnapshot | null,
): CheckPresentation {
  if (!settings) {
    return { state: "pending", result: null, usedUnsavedKey: false };
  }

  if (localCheck && localCheck.settingsVersion === settings.version) {
    const matchesCurrent =
      localCheck.model === draftModel && localCheck.keyStateId === currentKeyStateId;
    if (matchesCurrent) {
      return {
        state: "tested",
        result: localCheck.result,
        usedUnsavedKey: localCheck.usedUnsavedKey,
      };
    }
    return {
      state: "stale",
      result: localCheck.result,
      usedUnsavedKey: localCheck.usedUnsavedKey,
    };
  }

  const lastCheck = settings.lastCheck;
  if (!lastCheck) {
    return { state: "pending", result: null, usedUnsavedKey: false };
  }

  const matchesSavedSelection = currentKeyStateId === "saved" && draftModel === settings.model;
  if (matchesSavedSelection && lastCheck.matchesSaved) {
    return { state: "tested", result: lastCheck, usedUnsavedKey: false };
  }

  return { state: "stale", result: lastCheck, usedUnsavedKey: false };
}

/**
 * 校验 DeepSeek API Key 输入格式（5–512 位无空白字符）。
 *
 * @param value - 原始输入。
 * @returns 是否符合后端 DTO 校验规则。
 */
export function isValidApiKeyInput(value: string): boolean {
  return /^\S{5,512}$/.test(value);
}

/**
 * 生成审查请求幂等编号。
 *
 * @returns UUID 字符串。
 */
export function createReviewRequestId(): string {
  return crypto.randomUUID();
}
