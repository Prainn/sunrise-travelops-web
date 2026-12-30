/* eslint vue/one-component-per-file: off -- Custom renderer tests use explicit Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computed,
  createRenderer,
  inject,
  provide,
  type ComputedRef,
  effectScope,
  h,
  nextTick,
  ref,
  type ComponentPublicInstance,
} from "vue";
import { AuthStorage } from "@/utils/auth-storage";
import { sessionGate } from "@/utils/session-gate";
import * as requests from "@/api/request";
import { ApiError } from "@/api/request";
import zhCn from "@/lang/package/zh-cn.json";
import type { WebsitePreview } from "@/types/website";
import type {
  WebsiteAiReviewAvailability,
  WebsiteAiReviewDetail,
  WebsiteAiReviewItem,
  WebsiteAiReviewSettings,
} from "@/types/website-ai-review";

const mocks = vi.hoisted(() => ({
  availability: vi.fn(),
  history: vi.fn(),
  start: vi.fn(),
  documentDetail: vi.fn(),
  itineraryDetail: vi.fn(),
  list: vi.fn(),
  costOverview: vi.fn(),
  assistantSettings: vi.fn(),
  assistantUsage: vi.fn(),
  managementDetail: vi.fn(),
  settings: vi.fn(),
  saveSettings: vi.fn(),
  checkKey: vi.fn(),
  owners: vi.fn(),
  hasPerm: vi.fn(),
  openInNewTab: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  messageError: vi.fn(),
  messageBoxConfirm: vi.fn(),
  allowedRoutes: ["SystemAiReviews", "MailInbox", "WhatsappInbox"] as string[],
  rowClickHandler: null as ((row: WebsiteAiReviewItem) => void) | null,
}));

vi.mock("@/services/website-ai-review.service", () => ({
  websiteAiReviewService: {
    availability: mocks.availability,
    history: mocks.history,
    start: mocks.start,
    documentDetail: mocks.documentDetail,
    itineraryDetail: mocks.itineraryDetail,
    list: mocks.list,
    costOverview: mocks.costOverview,
    managementDetail: mocks.managementDetail,
    settings: mocks.settings,
    saveSettings: mocks.saveSettings,
    checkKey: mocks.checkKey,
  },
}));

vi.mock("@/services/website-assistant.service", () => ({
  websiteAssistantService: {
    settings: mocks.assistantSettings,
    saveSettings: vi.fn(),
    checkService: vi.fn(),
    usage: mocks.assistantUsage,
  },
}));

vi.mock("@/services/website.service", () => ({
  websiteService: {
    owners: mocks.owners,
  },
  websiteErrorMessage: (cause: unknown) =>
    cause instanceof Error ? cause.message : String(cause),
}));

vi.mock("@/utils/auth", () => ({
  hasPerm: (perm: string) => mocks.hasPerm(perm),
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({
    userInfo: {
      allowedRoutes: mocks.allowedRoutes,
    },
  }),
}));

vi.mock("@/composables", () => ({
  useRefreshOnActivated: () => {},
  useOpenInNewTab: () => mocks.openInNewTab,
}));

vi.mock("@/utils/client-operation-log", () => ({
  recordClientOperation: vi.fn(),
}));

vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
  translateIfExists: () => undefined,
}));

vi.mock("../itineraries/print", () => ({
  websitePrintBlob: () => new Blob(["<html></html>"], { type: "text/html" }),
}));

vi.mock("@/components/PageShell/index.vue", () => ({
  default: {
    render(this: ComponentPublicInstance) {
      return h("div", { class: "page-shell" }, this.$slots.default?.());
    },
  },
}));

vi.mock("@/components/SectionCard/index.vue", () => ({
  default: {
    render(this: ComponentPublicInstance) {
      return h("section", { class: "section-card" }, this.$slots.default?.());
    },
  },
}));

vi.mock("@/components/FilterBar/index.vue", () => ({
  default: {
    emits: ["reset"],
    render(this: ComponentPublicInstance) {
      return h("div", { class: "filter-bar" }, [
        ...(this.$slots.default?.() ?? []),
        ...(this.$slots.actions?.() ?? []),
      ]);
    },
  },
}));

vi.mock("@/components/TableToolbar/index.vue", () => ({
  default: {
    props: { title: { type: String, default: "" }, refreshing: Boolean },
    emits: ["refresh"],
    render(this: ComponentPublicInstance & { title: string }) {
      return h("div", { class: "table-toolbar" }, [
        ...(this.title ? [h("h3", {}, this.title)] : []),
        ...(this.$slots.default?.() ?? []),
      ]);
    },
  },
}));

vi.mock("@/components/RowActions/index.vue", () => ({
  default: {
    render(this: ComponentPublicInstance) {
      return h("div", { class: "row-actions" }, this.$slots.default?.());
    },
  },
}));

vi.mock("@/components/DataTable/index.vue", () => ({
  default: {
    props: {
      data: { type: Array, default: () => [] },
    },
    emits: ["row-click", "retry"],
    setup(props: { data: WebsiteAiReviewItem[] }) {
      provide("tableData", computed(() => props.data));
    },
    render(this: ComponentPublicInstance & { data: WebsiteAiReviewItem[] }) {
      mocks.rowClickHandler = (row: WebsiteAiReviewItem) => this.$emit("row-click", row);
      return h("table", { class: "data-table" }, this.$slots.default?.());
    },
  },
}));

vi.mock("@/components/Pagination/index.vue", () => ({
  default: {
    props: {
      page: { type: Number, default: 1 },
      limit: { type: Number, default: 20 },
      total: { type: Number, default: 0 },
    },
    emits: ["update:page", "update:limit"],
    render(this: ComponentPublicInstance & { page: number; limit: number; total: number }) {
      return h("pagination", {
        page: this.page,
        limit: this.limit,
        total: this.total,
        onChangePage: (next: number) => this.$emit("update:page", next),
        onChangeLimit: (next: number) => this.$emit("update:limit", next),
      });
    },
  },
}));

vi.mock("@/components/AppDialog/index.vue", () => ({
  default: {
    props: {
      modelValue: Boolean,
      title: { type: String, default: "" },
      busy: Boolean,
    },
    emits: ["update:modelValue", "closed"],
    render(this: ComponentPublicInstance & { modelValue: boolean; title: string; busy: boolean }) {
      if (!this.modelValue) return null;
      return h(
        "dialog",
        {
          title: this.title,
          busy: this.busy,
          onClose: () => this.$emit("update:modelValue", false),
        },
        [
          ...(this.$slots.default?.() ?? []),
          h("footer", {}, this.$slots.footer?.() ?? []),
        ],
      );
    },
  },
}));

vi.mock("element-plus", () => ({
  ElMessage: {
    success: (...args: unknown[]) => mocks.messageSuccess(...args),
    warning: (...args: unknown[]) => mocks.messageWarning(...args),
    error: (...args: unknown[]) => mocks.messageError(...args),
  },
  ElMessageBox: {
    confirm: (...args: unknown[]) => mocks.messageBoxConfirm(...args),
  },
}));

function resolveMessage(
  bundle: Record<string, unknown>,
  key: string,
  params?: Record<string, unknown>,
): string {
  const value = key
    .split(".")
    .reduce<unknown>(
      (current, segment) =>
        current && typeof current === "object"
          ? (current as Record<string, unknown>)[segment]
          : undefined,
      bundle,
    );
  if (typeof value !== "string") return key;
  return value.replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ""));
}

const zhT = (key: string, params?: Record<string, unknown>) =>
  resolveMessage(zhCn as Record<string, unknown>, key, params);

vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: zhT, te: (key: string) => zhT(key) !== key }) }));

import WebsiteQuotationPreview from "../itineraries/components/WebsiteQuotationPreview.vue";
import {
  formatImageProgress,
  formatMaterialStepFallback,
  formatUsageCost,
  formatUsageNumber,
} from "./ai-review-helpers";
import WebsiteAiReviewDialog from "./components/WebsiteAiReviewDialog.vue";
import WebsiteAiReviewsPage from "./index.vue";
import { useWebsiteAiReviewDialog } from "./useWebsiteAiReviewDialog";
import { useWebsiteAiReviewSettings } from "./useWebsiteAiReviewSettings";

type HostNode = {
  type: string;
  props: Record<string, unknown>;
  children: HostNode[];
  parent?: HostNode;
  text?: string;
};

const createHostNode = (type: string): HostNode => ({ type, props: {}, children: [] });

const renderer = createRenderer<HostNode, HostNode>({
  createElement: createHostNode,
  createText: (text) => ({ ...createHostNode("text"), text }),
  createComment: () => createHostNode("comment"),
  patchProp: (target, key, _, value) => {
    target.props[key] = value;
  },
  setText: (target, text) => {
    target.text = text;
  },
  setElementText: (target, text) => {
    target.text = text;
  },
  parentNode: (target) => target.parent ?? null,
  nextSibling: (target) =>
    target.parent?.children[target.parent.children.indexOf(target) + 1] ?? null,
  remove(target) {
    if (target.parent) {
      target.parent.children.splice(target.parent.children.indexOf(target), 1);
    }
  },
  insert(target, parent, anchor) {
    if (target.parent) {
      target.parent.children.splice(target.parent.children.indexOf(target), 1);
    }
    target.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index < 0) parent.children.push(target);
    else parent.children.splice(index, 0, target);
  },
});

function textOf(target: HostNode): string {
  return [target.text ?? "", ...target.children.map(textOf)].filter(Boolean).join(" ");
}

function findAll(target: HostNode, type: string): HostNode[] {
  return [
    ...(target.type === type ? [target] : []),
    ...target.children.flatMap((child) => findAll(child, type)),
  ];
}

function registerElementStubs(app: ReturnType<typeof renderer.createApp>) {
  app.config.globalProperties.$t = zhT as typeof app.config.globalProperties.$t;
  app.directive("loading", {});
  const passthrough = {
    render(this: ComponentPublicInstance) {
      return h("div", this.$slots.default?.());
    },
  };
  app.component("ElTabs", {
    props: { modelValue: { type: String, default: "" } },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: string }) {
      return h(
        "tabs",
        {
          modelValue: this.modelValue,
          onSelectTab: (next: string) => this.$emit("update:modelValue", next),
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElTabPane", {
    props: { name: { type: String, required: true }, label: { type: String, required: true } },
    render(this: ComponentPublicInstance & { name: string; label: string }) {
      return h("tab-pane", { name: this.name, label: this.label }, this.$slots.default?.());
    },
  });
  app.component("ElAlert", {
    props: { title: { type: String, default: "" }, type: { type: String, default: "info" } },
    render(this: ComponentPublicInstance & { title: string; type: string }) {
      return h("alert", { title: this.title, type: this.type }, [
        this.title,
        ...(this.$slots.default?.() ?? []),
      ]);
    },
  });
  app.component("ElTag", {
    props: { type: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { type: string }) {
      return h("tag", { type: this.type }, this.$slots.default?.());
    },
  });
  app.component("ElTooltip", {
    props: { content: { type: String, default: "" }, disabled: Boolean },
    render(this: ComponentPublicInstance & { content: string; disabled: boolean }) {
      return h("tooltip", { content: this.content, disabled: this.disabled }, this.$slots.default?.());
    },
  });
  app.component("ElButton", {
    props: {
      disabled: Boolean,
      loading: Boolean,
      type: { type: String, default: "" },
    },
    emits: ["click"],
    render(this: ComponentPublicInstance & { disabled: boolean; loading: boolean; type: string }) {
      return h(
        "button",
        {
          disabled: this.disabled,
          loading: this.loading,
          type: this.type,
          onClick: () => {
            if (!this.disabled) this.$emit("click", { stopPropagation: () => {} });
          },
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElCheckboxGroup", {
    props: { modelValue: { type: Array, default: () => [] } },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: string[] }) {
      return h(
        "checkbox-group",
        {
          modelValue: this.modelValue,
          onChange: (next: string[]) => this.$emit("update:modelValue", next),
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElCheckbox", {
    props: { value: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { value: string }) {
      return h("checkbox", { value: this.value }, this.$slots.default?.());
    },
  });
  app.component("ElRadioGroup", {
    props: { modelValue: { type: String, default: "" } },
    emits: ["update:modelValue", "change"],
    render(this: ComponentPublicInstance & { modelValue: string }) {
      return h(
        "radio-group",
        {
          modelValue: this.modelValue,
          onSelect: (next: string) => {
            this.$emit("update:modelValue", next);
            this.$emit("change", next);
          },
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElRadioButton", {
    props: { value: { type: String, default: "" }, disabled: Boolean },
    render(this: ComponentPublicInstance & { value: string; disabled: boolean }) {
      return h("radio-button", { value: this.value, disabled: this.disabled }, this.$slots.default?.());
    },
  });
  app.component("ElSwitch", {
    props: { modelValue: Boolean, disabled: Boolean },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: boolean; disabled: boolean }) {
      return h("switch", {
        modelValue: this.modelValue,
        disabled: this.disabled,
        onToggle: (next: boolean) => this.$emit("update:modelValue", next),
      });
    },
  });
  app.component("ElInput", {
    props: {
      modelValue: { type: String, default: "" },
      type: { type: String, default: "text" },
      disabled: Boolean,
      placeholder: { type: String, default: "" },
    },
    emits: ["update:modelValue"],
    render(
      this: ComponentPublicInstance & {
        modelValue: string;
        type: string;
        disabled: boolean;
        placeholder: string;
      },
    ) {
      return h("input", {
        modelValue: this.modelValue,
        type: this.type,
        disabled: this.disabled,
        placeholder: this.placeholder,
        onInputValue: (next: string) => this.$emit("update:modelValue", next),
      });
    },
  });
  app.component("ElSelect", {
    props: { modelValue: { type: String, default: "" }, disabled: Boolean },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: string; disabled: boolean }) {
      return h(
        "select",
        {
          modelValue: this.modelValue,
          disabled: this.disabled,
          onSelect: (next: string) => this.$emit("update:modelValue", next),
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElOption", {
    props: { value: { type: String, default: "" }, label: { type: String, default: "" } },
    render(this: { value: string; label: string }) {
      return h("option", { value: this.value, label: this.label }, this.label);
    },
  });
  app.component("ElDatePicker", {
    props: { modelValue: { type: [Array, String], default: "" } },
    emits: ["update:modelValue", "change"],
    render(this: ComponentPublicInstance & { modelValue: string[] | string | null }) {
      return h("date-picker", {
        modelValue: this.modelValue,
        onChange: (next: string[] | string | null) => {
          this.$emit("update:modelValue", next);
          this.$emit("change", next);
        },
      });
    },
  });
  app.component("ElForm", {
    ...passthrough,
    methods: { validate: async () => true, clearValidate: () => {} },
  });
  app.component("ElFormItem", {
    props: { label: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { label: string }) {
      return h("form-item", { label: this.label }, this.$slots.default?.());
    },
  });
  app.component("ElTableColumn", {
    props: { label: { type: String, default: "" }, prop: { type: String, default: "" } },
    setup() {
      return { tableData: inject<ComputedRef<WebsiteAiReviewItem[]>>("tableData") };
    },
    render(this: ComponentPublicInstance & { label: string; prop: string; tableData?: WebsiteAiReviewItem[] }) {
      return h(
        "column",
        { label: this.label },
        (this.tableData ?? []).map((row) =>
          h(
            "cell",
            { rowId: row.id },
            this.$slots.default
              ? this.$slots.default({ row })
              : String((row as unknown as Record<string, unknown>)[this.prop] ?? ""),
          ),
        ),
      );
    },
  });
}

async function flush() {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

function makePreview(patch: Partial<WebsitePreview> = {}): WebsitePreview {
  return {
    itineraryId: "itin-1",
    sourceVersion: 2,
    inquiryVersion: 3,
    configVersion: 1,
    schemaVersion: 6,
    validationVersion: 7,
    issues: [],
    english: {
      title: "Yunnan 5D",
      itinerary: [],
      inclusions: ["Private car"],
      exclusions: ["Flights"],
      hotelOptions: [],
      quotation: [{ vehicle: "7-seat MPV", price: "2800", unitPrice: "2800", totalPrice: "5600" }],
      notes: [],
    },
    chinese: {
      title: "云南5日游",
      itinerary: [],
      inclusions: ["专车"],
      exclusions: ["机票"],
      hotelOptions: [],
      quotation: [{ vehicle: "7座商务车", price: "2800", unitPrice: "2800", totalPrice: "5600" }],
      notes: [],
    },
    ...patch,
  };
}

function makeAvailability(
  patch: Partial<WebsiteAiReviewAvailability> = {},
): WebsiteAiReviewAvailability {
  return {
    version: 2,
    inquiryVersion: 3,
    eligible: true,
    reasons: [],
    reasonCodes: [],
    warnings: [],
    channels: { mail: 1, whatsapp: 0 },
    latest: null,
    materialStatus: "unknown",
    ...patch,
  };
}

function makeReviewItem(patch: Partial<WebsiteAiReviewItem> = {}): WebsiteAiReviewItem {
  return {
    id: "rev-1",
    itineraryId: "itin-1",
    inquiryId: "inq-1",
    inquiryCode: "WS-2026-001",
    version: 2,
    inquiryVersion: 3,
    title: "云南5日定制",
    ownerId: "owner-1",
    ownerName: "计调甲",
    actorId: "actor-1",
    actorName: "计调甲",
    status: "completed",
    model: "deepseek-flash",
    promptVersion: 1,
    counts: { severe: 1, medium: 1, minor: 0 },
    usage: {
      input: 1200,
      output: 400,
      total: 1600,
      cacheHit: 800,
      cacheMiss: 400,
      currency: "CNY",
      estimatedCost: 0.002016,
      rateBasis: "非高峰估算",
      unitRatesPerMillion: [0.02, 1, 4],
    },
    failure: null,
    createdAt: "2026-12-01T08:00:00.000Z",
    updatedAt: "2026-12-01T08:01:00.000Z",
    ...patch,
  };
}

function makeReviewDetail(patch: Partial<WebsiteAiReviewDetail> = {}): WebsiteAiReviewDetail {
  return {
    ...makeReviewItem(),
    steps: [
      { title: "读取行程和双语报价", state: "done", note: "5 个服务日，已取得中英文报价" },
      { title: "整理客户沟通与附件", state: "done", note: "邮件 1 条，WhatsApp 0 条，附件 1 份；0 份无法读取" },
      { title: "核对人工确认警告与相关资源", state: "done", note: "1 条已确认警告" },
      { title: "AI 审查客户要求、行程与金额", state: "done", note: "模型已返回审查结果" },
      { title: "整理审查建议", state: "done", note: "报告已保存" },
    ],
    warnings: [
      {
        code: "ATTRACTION_SEASON",
        severity: "WARNING",
        dayNumber: 2,
        message: "玉龙雪山冰川公园处于非推荐季节",
      },
    ],
    materials: [
      {
        source: "邮件/m1",
        channel: "email",
        threadId: "thread-1",
        messageId: "m1",
        at: "2026-11-30T10:00:00.000Z",
        speaker: "客户",
        text: "请安排 4 人专车，不要购物",
      },
      {
        source: "邮件/m1/scan.pdf",
        channel: "email",
        threadId: "thread-1",
        messageId: "m1",
        at: "2026-11-30T10:00:00.000Z",
        speaker: "客户",
        fileName: "scan.pdf",
        text: "",
        gap: "附件未能提取可核验文字，请人工核对",
      },
    ],
    plan: {
      english: makePreview().english,
      chinese: makePreview().chinese,
    },
    report: {
      summary: "客户一行 4 人，明确不要购物。",
      coverage: "已覆盖邮件 1 条；scan.pdf 无法提取文字。",
      warningNotes: ["玉龙雪山 12 月风大易停运，建议提前准备低海拔备选。"],
      severe: [
        {
          title: "报价人数与客户确认人数不一致",
          evidence: "邮件/m1 客户确认 4 人，报价按 2 人计算",
          impact: "总价偏低导致亏本或后续改价纠纷",
          action: "将人数更新为 4 人并重算单价",
          sources: ["邮件/m1"],
        },
      ],
      medium: [
        {
          title: "缺少高反提示",
          evidence: "D2 前往香格里拉未写高反提醒",
          impact: "影响客户体验",
          action: "在备注中补充高原适应建议",
          sources: ["邮件/m1"],
        },
      ],
      minor: [],
    },
    ...patch,
  };
}

function makeSettings(patch: Partial<WebsiteAiReviewSettings> = {}): WebsiteAiReviewSettings {
  return {
    version: 3,
    enabled: false,
    translationEnabled: false,
    polishEnabled: false,
    suggestionEnabled: false,
    messageTranslationEnabled: false,
    model: "deepseek-flash",
    models: ["deepseek-flash", "deepseek-v4-pro"],
    hasKey: true,
    maskedKey: "••••9876",
    prompt: "你是专业旅游行程审查助手。",
    promptVersion: 2,
    promptAuthor: "mango",
    promptPublishedAt: "2026-11-30T09:00:00.000Z",
    canManage: true,
    lastCheck: {
      at: "2026-11-30T09:10:00.000Z",
      model: "deepseek-flash",
      ok: true,
      message: "连接成功，当前模型可用",
      matchesSaved: true,
    },
    ...patch,
  };
}

class TestReviewSocket {
  static instances: TestReviewSocket[] = [];
  readonly send = vi.fn();
  readonly close = vi.fn();
  onopen: (() => void) | null = null;
  onclose: ((event: {code: number}) => void) | null = null;
  onmessage: ((event: {data: string}) => void) | null = null;
  constructor(readonly url: URL) { TestReviewSocket.instances.push(this); }
  frame(reviewId: string, status: string, steps: WebsiteAiReviewDetail["steps"] = []) {
    this.onmessage?.({ data: JSON.stringify({ type: "progress", reviewId, status, steps }) });
  }
}

function mockProgressSockets() {
  TestReviewSocket.instances = [];
  vi.spyOn(AuthStorage, "getAccessToken").mockReturnValue("test-access");
  vi.stubGlobal("location", new URL("https://ops.example.test/"));
  vi.stubGlobal("WebSocket", TestReviewSocket);
  return () => TestReviewSocket.instances.at(-1)!;
}

let activeUnmount: (() => void) | null = null;

afterEach(() => {
  activeUnmount?.();
  activeUnmount = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.clearAllMocks();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.allowedRoutes = ["SystemAiReviews", "MailInbox", "WhatsappInbox"];
  mocks.hasPerm.mockReturnValue(true);
  mocks.owners.mockResolvedValue([{ id: "owner-1", name: "计调甲", username: "op1" }]);
  mocks.history.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 6 });
});

describe("Quotation preview AI review gating & per-warning acknowledgement", () => {
  async function mountPreview(options: {
    preview: WebsitePreview;
    businessUnit?: "website" | "linxi";
    confirmed?: boolean;
  }) {
    const previewRef = ref(options.preview);
    const confirmedRef = ref(options.confirmed ?? false);
    const onConfirm = vi.fn();
    const onExportWord = vi.fn();

    const app = renderer.createApp({
      render: () =>
        h(WebsiteQuotationPreview, {
          modelValue: true,
          preview: previewRef.value,
          days: [],
          confirmed: confirmedRef.value,
          canConfirm: true,
          canDownload: true,
          loading: false,
          businessUnit: options.businessUnit ?? "website",
          canLocateIssue: () => false,
          onConfirm,
          onExportWord,
        }),
    });
    registerElementStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();
    return { root, previewRef, confirmedRef, onConfirm, onExportWord };
  }

  it("waits for availability before showing the review action or history label", async () => {
    let resolveAvailability!: (result: WebsiteAiReviewAvailability) => void;
    mocks.availability.mockReturnValueOnce(new Promise((resolve) => { resolveAvailability = resolve; }));
    const { root, confirmedRef } = await mountPreview({ preview: makePreview() });
    const footer = findAll(root, "footer")[0]!;
    const reviewLabels = () => findAll(footer, "button").map(textOf)
      .filter((label) => label === "AI审查" || label === "查看审查记录");
    expect(reviewLabels()).toEqual([]);
    expect(textOf(footer)).toContain("确认报价");

    const result = makeAvailability({ latest: { id: "rev-existing", status: "completed" } });
    resolveAvailability(result);
    await flush();
    expect(reviewLabels()).toEqual(["AI审查"]);

    mocks.availability.mockReturnValueOnce(new Promise((resolve) => { resolveAvailability = resolve; }));
    confirmedRef.value = true;
    await flush();
    expect(reviewLabels()).toEqual([]);
    resolveAvailability(result);
    await flush();
    expect(reviewLabels()).toEqual(["查看审查记录"]);
  });

  it("allows AI review and quote confirmation without a linked conversation", async () => {
    mocks.availability.mockResolvedValueOnce(
      makeAvailability({
        channels: { mail: 0, whatsapp: 0 },
      }),
    );

    const { root, onConfirm } = await mountPreview({ preview: makePreview() });
    const footer = findAll(root, "footer")[0]!;
    const buttons = findAll(footer, "button");
    const aiBtn = buttons.find((btn) => textOf(btn).includes("AI审查"))!;
    const aiTooltip = findAll(footer, "tooltip")[0]!;
    const confirmBtn = buttons.find((btn) => textOf(btn).includes("确认报价"))!;

    expect(aiBtn.props.disabled).toBe(false);
    expect(aiTooltip.props.disabled).toBe(true);
    expect(confirmBtn.props.disabled).toBe(false);

    (confirmBtn.props.onClick as () => void)();
    expect(onConfirm).toHaveBeenCalledWith([]);
  });

  it("shows only '未配置 DeepSeek API Key' in hover tooltip without inline 'AI 审查已停用' when key is missing", async () => {
    mocks.availability.mockResolvedValueOnce(
      makeAvailability({
        eligible: false,
        reasons: ["服务已关闭", "未配置 DeepSeek API Key"],
        reasonCodes: ["disabled", "missing_api_key"],
      }),
    );

    const { root } = await mountPreview({ preview: makePreview() });
    const footer = findAll(root, "footer")[0]!;
    const aiTooltip = findAll(footer, "tooltip")[0]!;

    expect(textOf(footer)).not.toContain("服务已关闭");
    expect(textOf(footer)).not.toContain("未配置 DeepSeek API Key");
    expect(aiTooltip.props.disabled).toBe(false);
    expect(aiTooltip.props.content).toBe("未配置 DeepSeek API Key");
  });

  it("enables AI review when either email-only or WhatsApp-only channel is linked, and blocks when ERROR exists", async () => {
    mocks.availability.mockResolvedValueOnce(
      makeAvailability({ channels: { mail: 0, whatsapp: 1 }, eligible: true }),
    );
    const { root, previewRef } = await mountPreview({ preview: makePreview() });
    const aiBtn = () =>
      findAll(findAll(root, "footer")[0]!, "button").find((btn) => textOf(btn).includes("AI审查"))!;
    expect(aiBtn().props.disabled).toBe(false);

    mocks.availability.mockResolvedValueOnce(
      makeAvailability({
        version: 3,
        eligible: false,
        channels: { mail: 1, whatsapp: 0 },
        reasons: ["当前版本未通过全部行程校验"],
        reasonCodes: ["validation_errors"],
      }),
    );
    previewRef.value = makePreview({
      sourceVersion: 3,
      issues: [{ code: "VAL-E01", severity: "ERROR", message: "缺少行程日" }],
    });
    await flush();
    expect(aiBtn().props.disabled).toBe(true);
    expect(findAll(findAll(root, "footer")[0]!, "tooltip")[0]!.props.content).toBe("当前版本未通过全部行程校验");
  });

  it("compares review materials again when only the no-shopping choice changes", async () => {
    mocks.availability.mockResolvedValue(makeAvailability());
    const { previewRef } = await mountPreview({ preview: makePreview() });
    expect(mocks.availability).toHaveBeenLastCalledWith("itin-1", true);
    previewRef.value = { ...previewRef.value, includeNoShopping: false };
    await flush();
    expect(mocks.availability).toHaveBeenLastCalledWith("itin-1", false);
  });

  it("keeps history readable but blocks a rerun after the new preview option fails to load", async () => {
    mocks.availability
      .mockResolvedValueOnce(makeAvailability({ latest: { id: "rev-old", status: "completed" }, materialStatus: "changed" }))
      .mockRejectedValueOnce(new Error("无法读取当前选项"));
    mocks.itineraryDetail.mockResolvedValueOnce(makeReviewDetail({ id: "rev-old" }));
    const { root, previewRef } = await mountPreview({ preview: makePreview() });
    previewRef.value = { ...previewRef.value, includeNoShopping: false };
    await flush();
    const open = findAll(findAll(root, "footer")[0]!, "button").find(btn => textOf(btn).includes("查看审查记录"))!;
    expect(open.props.disabled).toBe(false);
    (open.props.onClick as () => void)();
    await flush();
    const rerun = findAll(root, "button").find(btn => textOf(btn) === "重新审查")!;
    expect(rerun.props.disabled).toBe(true);
    expect(textOf(root)).toContain("无法读取当前选项");
    expect(mocks.itineraryDetail).toHaveBeenCalledWith("rev-old");
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("requires per-warning acknowledgement for duplicate codes and resets on version change", async () => {
    const warnings = [
      { code: "ATTRACTION_SEASON", severity: "WARNING" as const, dayNumber: 1, message: "景点A非推荐季节" },
      { code: "ATTRACTION_SEASON", severity: "WARNING" as const, dayNumber: 3, message: "景点B非推荐季节" },
    ];
    mocks.availability.mockResolvedValueOnce(makeAvailability({ warnings }));
    const { root, previewRef, onConfirm } = await mountPreview({
      preview: makePreview({ issues: warnings }),
    });

    const group = findAll(root, "checkbox-group")[0]!;
    const checkboxes = findAll(group, "checkbox");
    expect(checkboxes).toHaveLength(2);
    const aiBtn = () =>
      findAll(findAll(root, "footer")[0]!, "button").find((btn) => textOf(btn).includes("AI审查"))!;

    expect(aiBtn().props.disabled).toBe(true);
    expect(findAll(findAll(root, "footer")[0]!, "tooltip")[0]!.props.content).toContain("请先逐条人工确认本版本的全部警告");

    // Checking only 1 of 2 warnings with the same code still blocks.
    (group.props.onChange as (next: string[]) => void)([checkboxes[0]!.props.value as string]);
    await flush();
    expect(aiBtn().props.disabled).toBe(true);

    // Checking both enables AI review and quote confirmation (deduped code list).
    (group.props.onChange as (next: string[]) => void)(
      checkboxes.map((box) => box.props.value as string),
    );
    await flush();
    expect(aiBtn().props.disabled).toBe(false);

    const confirmBtn = findAll(findAll(root, "footer")[0]!, "button").find((btn) =>
      textOf(btn).includes("确认报价"),
    )!;
    (confirmBtn.props.onClick as () => void)();
    expect(onConfirm).toHaveBeenCalledWith(["ATTRACTION_SEASON"]);

    // Version change invalidates acknowledgements and re-fetches eligibility.
    mocks.availability.mockResolvedValueOnce(makeAvailability({ version: 3, warnings }));
    previewRef.value = makePreview({ sourceVersion: 3, issues: warnings });
    await flush();
    expect(mocks.availability).toHaveBeenCalledTimes(2);
    expect(aiBtn().props.disabled).toBe(true);
  });

  it("keeps '查看审查记录' enabled when quote is locked or AI review is disabled, and never calls start on view", async () => {
    mocks.availability.mockResolvedValueOnce(
      makeAvailability({
        eligible: false,
        reasons: ["行程或询盘已锁定", "AI 审查已停用"],
        reasonCodes: ["locked", "disabled"],
        latest: { id: "rev-old", status: "completed" },
      }),
    );
    mocks.itineraryDetail.mockResolvedValueOnce(makeReviewDetail({ id: "rev-old" }));
    mocks.history.mockResolvedValueOnce({
      list: [makeReviewItem({ id: "rev-old" })],
      total: 1,
      page: 1,
      pageSize: 6,
    });

    const { root } = await mountPreview({ preview: makePreview(), confirmed: true });
    const viewBtn = findAll(findAll(root, "footer")[0]!, "button").find((btn) =>
      textOf(btn).includes("查看审查记录"),
    )!;
    expect(viewBtn.props.disabled).toBe(false);

    (viewBtn.props.onClick as () => void)();
    await flush();
    expect(mocks.itineraryDetail).toHaveBeenCalledWith("rev-old");
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("does not show AI review or query availability for non-website (linxi) itineraries", async () => {
    const { root } = await mountPreview({ preview: makePreview(), businessUnit: "linxi" });
    expect(mocks.availability).not.toHaveBeenCalled();
    expect(textOf(findAll(root, "footer")[0]!)).not.toContain("AI审查");
  });
});

describe("Shared AI review dialog state: idempotency, retry, live progress, history pagination & material status", () => {
  it("blocks double clicks, reuses requestId on network retry, generates new requestId on active rerun, and closes its subscription on close or completion", async () => {
    vi.useFakeTimers();
    const preview = ref(makePreview({ includeNoShopping: false }));
    const availability = ref<WebsiteAiReviewAvailability>(makeAvailability());
    const scope = effectScope();

    const state = scope.run(() =>
      useWebsiteAiReviewDialog({
        mode: () => "coordinator",
        itineraryId: () => "itin-1",
        preview: () => preview.value,
        availability: () => availability.value,
        acknowledgedKeys: () => [],
        confirmed: () => false,
      }),
    )!;

    const current = mockProgressSockets();
    // 1. Network failure on first attempt keeps requestId and blocks concurrent double-click.
    let rejectFirst!: (reason: Error) => void;
    mocks.start.mockReturnValueOnce(new Promise((_, reject) => (rejectFirst = reject)));
    const firstAttempt = state.startReview({ isRerun: false });
    const duplicateAttempt = state.startReview({ isRerun: false });
    expect(await duplicateAttempt).toBe(false);
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(mocks.start.mock.calls[0]![1].includeNoShopping).toBe(false);
    const firstRequestId = mocks.start.mock.calls[0]![1].requestId as string;

    rejectFirst(new Error("network down"));
    expect(await firstAttempt).toBe(false);
    expect(state.hasRetryableStart.value).toBe(true);

    // 2. Network retry reuses the exact same requestId.
    mocks.start.mockResolvedValueOnce({ id: "rev-run" });
    mocks.itineraryDetail.mockResolvedValueOnce(
      makeReviewDetail({
        id: "rev-run",
        status: "running",
        report: null,
        steps: [
          { title: "读取行程和双语报价", state: "done", note: null },
          {
            title: "整理客户沟通与附件",
            state: "running",
            note: null,
            images: { total: 5, processed: 2, failed: 0, state: "queued" },
          },
        ],
      }),
    );
    state.isOpen.value = true;
    expect(await state.startReview({ isRerun: false, isRetry: true })).toBe(true);
    expect(mocks.start).toHaveBeenCalledTimes(2);
    expect(mocks.start.mock.calls[1]![1].requestId).toBe(firstRequestId);

    // 3. Running review blocks starting another billable run.
    expect(await state.startReview({ isRerun: true })).toBe(false);
    expect(mocks.start).toHaveBeenCalledTimes(2);

    // 4. Close releases the subscription immediately; reopen reconnects to same running record and stops on completion.
    state.close();
    await vi.advanceTimersByTimeAsync(5000);
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(1);

    mocks.itineraryDetail.mockResolvedValueOnce(
      makeReviewDetail({
        id: "rev-run",
        status: "running",
        report: null,
        steps: [
          { title: "读取行程和双语报价", state: "done", note: null },
          {
            title: "整理客户沟通与附件",
            state: "running",
            note: null,
            images: { total: 5, processed: 2, failed: 1, state: "recognizing" },
          },
        ],
      }),
    );
    await state.open({ reviewId: "rev-run" });
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(2);

    mocks.itineraryDetail.mockResolvedValueOnce(makeReviewDetail({ id: "rev-run", status: "completed" }));
    current().onopen?.();
    expect(JSON.parse(current().send.mock.calls[0]![0])).toEqual({
      type: "subscribe", accessToken: "test-access", reviewId: "rev-run", view: "itinerary",
    });
    await vi.advanceTimersByTimeAsync(10000);
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(2);
    current().frame("rev-run", "completed");
    await flush();
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(3);
    expect(state.detail.value?.status).toBe("completed");

    // Receiving terminal progress never creates another subscription.
    await vi.advanceTimersByTimeAsync(5000);
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(3);

    // 5. Unchanged material prompts cost confirmation before active rerun; cancel sends 0 calls; confirm sends NEW requestId.
    availability.value = makeAvailability({
      latest: { id: "rev-run", status: "completed" },
      materialStatus: "unchanged",
    });
    mocks.messageBoxConfirm.mockRejectedValueOnce("cancel");
    expect(await state.startReview({ isRerun: true })).toBe(false);
    expect(mocks.messageBoxConfirm).toHaveBeenCalledTimes(1);
    expect(mocks.start).toHaveBeenCalledTimes(2);

    mocks.messageBoxConfirm.mockResolvedValueOnce("confirm");
    mocks.start.mockResolvedValueOnce({ id: "rev-2" });
    mocks.itineraryDetail.mockResolvedValueOnce(makeReviewDetail({ id: "rev-2", status: "completed" }));
    expect(await state.startReview({ isRerun: true })).toBe(true);
    expect(mocks.start).toHaveBeenCalledTimes(3);
    expect(mocks.start.mock.calls[2]![1].requestId).not.toBe(firstRequestId);

    scope.stop();
  });

  it("renders multi-round pagination, switches rounds without calling start, and shows report tiers, acknowledged warnings, image progress & failure state", async () => {
    const round1 = makeReviewItem({ id: "rev-1", version: 1, inquiryVersion: 1, createdAt: "2026-11-29T08:00:00.000Z" });
    const round2 = makeReviewItem({ id: "rev-2", version: 2, inquiryVersion: 2, createdAt: "2026-11-30T08:00:00.000Z" });
    const round3 = makeReviewItem({ id: "rev-3", version: 2, inquiryVersion: 3, status: "failed", createdAt: "2026-12-01T08:00:00.000Z" });

    mocks.history
      .mockResolvedValueOnce({ list: [round3, round2], total: 7, page: 1, pageSize: 6 })
      .mockResolvedValueOnce({ list: [round1], total: 7, page: 2, pageSize: 6 });

    mocks.itineraryDetail
      .mockResolvedValueOnce(
        makeReviewDetail({
          id: "rev-3",
          version: 2,
          inquiryVersion: 2,
          status: "failed",
          failure: "审查任务已中断，请手动重新审查",
          report: null,
          steps: [
            { title: "读取行程和双语报价", state: "done", note: "5 个服务日" },
            {
              title: "整理客户沟通与附件",
              state: "failed",
              note: null,
              images: { total: 5, processed: 3, failed: 1, state: "processed" },
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        makeReviewDetail({
          id: "rev-1",
          version: 1,
          inquiryVersion: 1,
          status: "completed",
        }),
      );

    const app = renderer.createApp({
      render: () =>
        h(WebsiteAiReviewDialog, {
          modelValue: true,
          mode: "coordinator",
          itineraryId: "itin-1",
          reviewId: "rev-3",
          preview: makePreview({ sourceVersion: 2, inquiryVersion: 3 }),
          availability: makeAvailability({
            latest: { id: "rev-3", status: "failed" },
            materialStatus: "changed",
          }),
          currentVersion: 2,
          currentInquiryVersion: 3,
        }),
    });
    registerElementStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();

    // Failed state preserves last image progress, stops spinner, shows material changed notice & version distinction.
    const initialText = textOf(root);
    expect(initialText).toContain("上次审查后材料已更新");
    expect(initialText).toContain("当次审查版本：行程 v2，询盘 v2");
    expect(initialText).toContain("当前版本：行程 v2，询盘 v3");
    expect(initialText).toContain("审查任务已中断，请手动重新审查");
    expect(initialText).toContain("整理客户沟通与附件");
    expect(initialText).toContain("已处理 3/5 张，其中 1 张需人工核对");
    expect(root.children.flatMap((n) => findAll(n, "span")).some((n) => n.props.class === "ai-review-dialog__spinner")).toBe(false);

    // Paginate history to page 2 and switch to round1 without starting a new review.
    const pager = findAll(root, "pagination")[0]!;
    (pager.props.onChangePage as (p: number) => void)(2);
    await flush();
    expect(mocks.history).toHaveBeenLastCalledWith("itin-1", { page: 2, pageSize: 6 });

    const roundBtn = findAll(root, "button").find((btn) => textOf(btn).includes("行程 v1 / 询盘 v1"))!;
    (roundBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.itineraryDetail).toHaveBeenLastCalledWith("rev-1");
    expect(mocks.start).not.toHaveBeenCalled();

    const reportText = textOf(root);
    expect(reportText).toContain("客户一行 4 人，明确不要购物");
    expect(reportText).toContain("玉龙雪山冰川公园处于非推荐季节");
    expect(reportText).toContain("玉龙雪山 12 月风大易停运");
    expect(reportText).toContain("报价人数与客户确认人数不一致");
    expect(reportText).toContain("缺少高反提示");
    expect(reportText).toContain("未发现");
    expect(reportText).toContain("附件未能提取可核验文字，请人工核对");
    // Coordinator dialog hides snapshot section and shows only gaps + single deduplicated source button (not raw message text).
    expect(reportText).not.toContain("当次中英文报价快照");
    expect(reportText).not.toContain("请安排 4 人专车，不要购物");
    const openSourceButtons = findAll(root, "button").filter((btn) => textOf(btn).includes("查看原会话"));
    expect(openSourceButtons).toHaveLength(1);
    (openSourceButtons[0]!.props.onClick as () => void)();
    expect(mocks.openInNewTab).toHaveBeenCalledWith({
      name: "MailInbox",
      query: { thread: "thread-1", message: "m1" },
    });
  });

  it("displays '无法判断' when materialStatus is unknown and resumes multi-image partial-failure progress when opened from management", async () => {
    vi.useFakeTimers();
    mocks.history.mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 6 });
    mocks.itineraryDetail.mockResolvedValueOnce(makeReviewDetail({ id: "rev-u", status: "completed" }));

    const unknownApp = renderer.createApp({
      render: () =>
        h(WebsiteAiReviewDialog, {
          modelValue: true,
          mode: "coordinator",
          itineraryId: "itin-1",
          reviewId: "rev-u",
          preview: makePreview(),
          availability: makeAvailability({
            latest: { id: "rev-u", status: "completed" },
            materialStatus: "unknown",
          }),
        }),
    });
    registerElementStubs(unknownApp);
    const unknownRoot = createHostNode("root");
    unknownApp.mount(unknownRoot);
    await flush();
    expect(textOf(unknownRoot)).toContain("无法判断上次审查后材料是否变化");
    unknownApp.unmount();

    // Opening a running record with multi-image partial failure in management mode subscribes to progress & preserves progress.
    const current = mockProgressSockets();
    mocks.list.mockResolvedValueOnce({
      list: [makeReviewItem({ id: "rev-img", status: "running" })],
      total: 1,
      page: 1,
      pageSize: 6,
    });
    mocks.managementDetail
      .mockResolvedValueOnce(
        makeReviewDetail({
          id: "rev-img",
          status: "running",
          report: null,
          steps: [
            { title: "读取行程和双语报价", state: "done", note: null },
            {
              title: "整理客户沟通与附件",
              state: "running",
              note: null,
              images: { total: 5, processed: 2, failed: 1, state: "queued" },
            },
          ],
        }),
      );

    const mgmtApp = renderer.createApp({
      render: () =>
        h(WebsiteAiReviewDialog, {
          modelValue: true,
          mode: "management",
          itineraryId: "itin-1",
          reviewId: "rev-img",
        }),
    });
    registerElementStubs(mgmtApp);
    const mgmtRoot = createHostNode("root");
    mgmtApp.mount(mgmtRoot);
    activeUnmount = () => mgmtApp.unmount();
    await flush();
    expect(textOf(mgmtRoot)).toContain("第 3/5 张排队中");
    expect(textOf(mgmtRoot)).toContain("失败 1");

    current().onopen?.();
    expect(JSON.parse(current().send.mock.calls[0]![0]).view).toBe("management");
    current().frame("rev-img", "running", [
      { title: "读取行程和双语报价", state: "done", note: null },
      { title: "整理客户沟通与附件", state: "running", note: null, images: { total: 5, processed: 2, failed: 1, state: "recognizing" } },
    ]);
    await flush();
    expect(mocks.managementDetail).toHaveBeenCalledTimes(1);
    expect(textOf(mgmtRoot)).toContain("正在识别第 3/5 张");
  });

  it("reconnects without HTTP polling, stops on refusal and discards old review or identity events", async () => {
    vi.useFakeTimers();
    const current = mockProgressSockets();
    const scope = effectScope();
    const state = scope.run(() => useWebsiteAiReviewDialog({ mode: () => "coordinator", itineraryId: () => "it-1" }))!;
    mocks.itineraryDetail.mockImplementation(async (id: string) => makeReviewDetail({ id, status: "running", report: null }));
    await state.open({ reviewId: "r1" });
    expect(current().url.protocol).toBe("wss:");
    expect(current().url.search).toBe("");
    const oldMessage = current().onmessage!;
    current().onclose?.({ code: 1006 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(TestReviewSocket.instances).toHaveLength(2);
    const refresh = vi.spyOn(requests, "refreshAccessToken").mockResolvedValue();
    current().onclose?.({ code: 4401 });
    await flush();
    expect(refresh).toHaveBeenCalledWith("test-access");
    expect(TestReviewSocket.instances).toHaveLength(3);
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(1);
    await state.selectRound("r2");
    oldMessage({ data: JSON.stringify({ type: "progress", reviewId: "r1", status: "completed", steps: [] }) });
    expect(state.detail.value?.id).toBe("r2");
    current().onclose?.({ code: 4403 });
    expect(state.connection.value).toBe("denied");
    expect(state.detail.value).toBeNull();
    await vi.advanceTimersByTimeAsync(60000);
    expect(TestReviewSocket.instances).toHaveLength(4);
    await state.selectRound("r3");
    sessionGate.setKnown(null);
    expect(current().close).toHaveBeenCalled();
    expect(state.detail.value).toBeNull();
    expect(mocks.start).not.toHaveBeenCalled();
    scope.stop();
  });

  it("bounds reconnect attempts and manual reconnect only subscribes to the same record", async () => {
    vi.useFakeTimers();
    const current = mockProgressSockets();
    const scope = effectScope();
    const state = scope.run(() => useWebsiteAiReviewDialog({ mode: () => "coordinator", itineraryId: () => "it" }))!;
    mocks.itineraryDetail.mockResolvedValueOnce(makeReviewDetail({ id: "r", status: "running" }));
    await state.open({ reviewId: "r" });
    for (const pause of [1000, 2000, 4000, 8000, 16000]) {
      current().onclose?.({ code: 1006 });
      await vi.advanceTimersByTimeAsync(pause);
    }
    current().onclose?.({ code: 1006 });
    await vi.advanceTimersByTimeAsync(60000);
    expect(TestReviewSocket.instances).toHaveLength(6);
    expect(state.connection.value).toBe("offline");
    state.connectProgress();
    current().onopen?.();
    expect(JSON.parse(current().send.mock.calls[0]![0]).reviewId).toBe("r");
    expect(mocks.itineraryDetail).toHaveBeenCalledTimes(1);
    scope.stop();
    expect(current().close).toHaveBeenCalled();
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("retains the failed terminal frame if final details cannot be loaded and reads them once on retry", async () => {
    const current = mockProgressSockets();
    const scope = effectScope();
    const updated = vi.fn();
    const state = scope.run(() => useWebsiteAiReviewDialog({ mode: () => "management", itineraryId: () => "it-1", onReviewUpdated: updated }))!;
    mocks.list.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 6 });
    mocks.managementDetail.mockResolvedValueOnce(makeReviewDetail({ id: "r", status: "running" }))
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(makeReviewDetail({ id: "r", status: "failed", failure: "provider unavailable" }));
    await state.open({ reviewId: "r" });
    current().frame("r", "failed");
    current().onclose?.({ code: 1000 });
    await flush();
    expect(state.detail.value?.status).toBe("failed");
    expect(state.detailError.value).toBe("network");
    await state.fetchDetail("r");
    expect(state.detail.value?.failure).toBe("provider unavailable");
    expect(updated).toHaveBeenCalledTimes(1);
    expect(mocks.managementDetail).toHaveBeenCalledTimes(3);
    expect(TestReviewSocket.instances).toHaveLength(1);
    scope.stop();
  });

  it("opens a personal document report without itinerary history or management access", async () => {
    const saved = makeReviewDetail();
    saved.itineraryId = null;
    saved.inquiryCode = null;
    saved.plan = { document: { name: "test.pdf", text: "Two nights" } };
    mocks.documentDetail.mockResolvedValue(saved);
    const app = renderer.createApp({ render: () => h(WebsiteAiReviewDialog, {
      modelValue: true, mode: "standalone", reviewId: saved.id,
    }) });
    registerElementStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();
    expect(mocks.documentDetail).toHaveBeenCalledWith(saved.id);
    expect(textOf(root)).toContain("Two nights");
    expect(textOf(root)).not.toContain("当次审查版本");
    expect(mocks.history).not.toHaveBeenCalled();
    expect(mocks.managementDetail).not.toHaveBeenCalled();
  });

  it("opens readable citations from the selected review snapshot", async () => {
    const saved = makeReviewDetail();
    const day = { day: "D2", depart: "丽江", transportation: "专车", sightseeing: "花语牧场", hotel: "丽江", meal: "" };
    saved.plan = {
      inquiry: { requirements: "希望多逛公园" },
      itinerary: { days: [{}, {}] },
      chinese: { ...makePreview().chinese, itinerary: [{ ...day, day: "D1" }, day] },
    };
    saved.report!.severe[0]!.sources = [
      "plan.inquiry.requirements", "plan.itinerary.days[1]", "邮件/m1/scan.pdf", "plan.chinese.quotation", "plan.english.noShopping",
    ];
    saved.report!.severe[0]!.evidence = "参考 plan.itinerary.days[1]。";
    mocks.itineraryDetail.mockResolvedValueOnce(saved);
    mocks.history.mockResolvedValueOnce({ list: [saved], total: 1, page: 1, pageSize: 6 });
    const app = renderer.createApp({ render: () => h(WebsiteAiReviewDialog, {
      modelValue: true, mode: "coordinator", itineraryId: saved.itineraryId ?? undefined, reviewId: saved.id,
    }) });
    registerElementStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();
    const open = async (label: string) => {
      const button = findAll(root, "button").find(node => textOf(node).includes(label))!;
      (button.props.onClick as () => void)();
      await nextTick();
      expect(button.props["aria-expanded"]).toBe(true);
      return textOf(findAll(root, "div").find(node => node.props.id === button.props["aria-controls"])!);
    };
    expect(textOf(root)).not.toContain("plan.itinerary.days");
    expect(await open("询盘 / 客户需求")).toContain("希望多逛公园");
    expect(await open("第 2 天行程")).toContain("花语牧场");
    expect(await open("中文内部版 / 报价明细")).toContain("总价: 5600");
    expect(await open("scan.pdf")).toContain(saved.materials[1]!.gap);
    expect(await open("英文客户版 / 无购物说明")).toContain("没有保存可定位的原文");
    expect(mocks.start).not.toHaveBeenCalled();
  });

  it("formats queued, recognizing, processed-with-failed image states and unknown vs zero usage/cost", () => {
    expect(
      formatImageProgress({ total: 5, processed: 2, failed: 0, state: "queued" }, zhT),
    ).toBe("第 3/5 张排队中");
    expect(
      formatImageProgress({ total: 5, processed: 2, failed: 0, state: "recognizing" }, zhT),
    ).toBe("正在识别第 3/5 张");
    expect(
      formatImageProgress({ total: 5, processed: 5, failed: 1, state: "done" }, zhT),
    ).toBe("已处理 5/5 张，其中 1 张需人工核对");

    expect(
      formatMaterialStepFallback({ title: "整理客户沟通与附件", state: "running", note: null }, 1, true, zhT),
    ).toBe("正在清点沟通材料与附件…");
    expect(
      formatMaterialStepFallback({ title: "AI 审查客户要求、行程与金额", state: "running", note: null }, 3, true, zhT),
    ).toBe("");

    expect(formatUsageNumber(null)).toBe("-");
    expect(formatUsageNumber(0)).toBe("0");
    const usage = {
      input: 1, output: 0, total: 1, cacheHit: 1, cacheMiss: 0,
      currency: "CNY", estimatedCost: 0.00000002, rateBasis: "非高峰估算",
      unitRatesPerMillion: [0.02, 1, 4],
    };
    expect(formatUsageCost(usage)).toBe("RMB 0.00");
    expect(formatUsageCost({ ...usage, estimatedCost: 0 })).toBe("RMB 0.00");
    expect(formatUsageCost({ ...usage, currency: "USD", estimatedCost: 0.027493 })).toBe("USD 0.03");
    expect(formatUsageCost({ ...usage, estimatedCost: null })).toBe("-");
    expect(formatUsageCost({ ...usage, currency: "" })).toBe("-");
    expect(formatUsageCost(null)).toBe("-");
  });
});

describe("AI review management: role permissions, settings, key check, conflict & historical selection", () => {
  it("does not show a previous success as current and distinguishes a model test from saving", async () => {
    const scope = effectScope();
    const state = scope.run(() => useWebsiteAiReviewSettings())!;
    const initial = makeSettings();
    const other = { ...initial.lastCheck!, matchesSaved: false };
    mocks.settings.mockResolvedValueOnce({ ...initial, lastCheck: other });
    await state.fetchSettings();
    expect(state.connectionState.value).toBe("stale");
    state.draft.model = "deepseek-v4-pro";
    mocks.checkKey.mockResolvedValueOnce({ ...other, model: state.draft.model });
    await state.checkConnectivity();
    expect(state.connectionState.value).toBe("unsaved");
    expect(mocks.saveSettings).not.toHaveBeenCalled();
    mocks.saveSettings.mockResolvedValueOnce(makeSettings({ model: state.draft.model,
      lastCheck: { ...other, matchesSaved: true, model: state.draft.model } }));
    await state.saveSettings();
    expect(state.connectionState.value).toBe("active");
    mocks.checkKey.mockResolvedValueOnce({ ...other, model: state.draft.model, matchesSaved: true, ok: false });
    await state.checkConnectivity();
    expect(state.connectionState.value).toBe("failed");
    scope.stop();
  });

  it("supports unsaved-key check while disabled without saving, marks combination pending on model/key change, and reloads on 409 conflict", async () => {
    const scope = effectScope();
    const state = scope.run(() => useWebsiteAiReviewSettings())!;

    mocks.settings.mockResolvedValueOnce(makeSettings({ enabled: false }));
    await state.fetchSettings();
    expect(state.checkPresentation.value.state).toBe("tested");

    expect(state.connectionState.value).toBe("active");
    // Typing an unsaved key marks current combination stale/pending until checked.
    state.updateApiKeyInput("sk-new-secret-key-999");
    expect(state.checkPresentation.value.state).toBe("stale");

    // Check connectivity with unsaved key works while disabled and does not auto-save.
    mocks.checkKey.mockResolvedValueOnce({
      at: "2026-12-01T10:00:00.000Z",
      model: "deepseek-flash",
      ok: true,
      message: "连接成功，当前模型可用",
      matchesSaved: false,
    });
    const checkResult = await state.checkConnectivity();
    expect(checkResult).toEqual({ kind: "checked", ok: true, message: "连接成功，当前模型可用" });
    expect(mocks.checkKey).toHaveBeenCalledWith({
      model: "deepseek-flash",
      apiKey: "sk-new-secret-key-999",
    });
    expect(mocks.saveSettings).not.toHaveBeenCalled();
    expect(state.checkPresentation.value.state).toBe("tested");
    expect(state.checkPresentation.value.usedUnsavedKey).toBe(true);

    expect(state.connectionState.value).toBe("unsaved");
    // Switching model invalidates tested combination -> pending check.
    state.draft.model = "deepseek-v4-pro";
    expect(state.checkPresentation.value.state).toBe("stale");

    expect(state.connectionState.value).toBe("stale");
    // Saving with stale version receives 409 conflict -> reloads latest server settings without overwriting.
    mocks.saveSettings.mockRejectedValueOnce(
      new ApiError("配置已更新，请刷新", { code: "CONFLICT", status: 409 }),
    );
    const fresher = makeSettings({ version: 4, model: "deepseek-v4-pro", promptVersion: 3 });
    mocks.settings.mockResolvedValueOnce(fresher);

    const saveResult = await state.saveSettings();
    expect(saveResult.kind).toBe("conflict");
    expect(mocks.saveSettings).toHaveBeenCalledTimes(1);
    expect(state.settings.value?.version).toBe(4);
    expect(state.draft.apiKey).toBe("");

    // Unsaved edits are preserved on keep-alive/background reload.
    state.draft.prompt = "本地尚未保存的新提示词";
    expect(state.isDirty.value).toBe(true);
    const preserved = await state.fetchSettings({ preserveDirty: true });
    expect(preserved).toBe(false);
    expect(state.draft.prompt).toBe("本地尚未保存的新提示词");

    scope.stop();
  });

  it("notifies parent when a started review finishes before detail loads and blocks round switching while starting", async () => {
    const updated = vi.fn();
    let resolveStart!: (value: { id: string; status: "running" }) => void;
    mocks.start.mockReturnValueOnce(new Promise((resolve) => { resolveStart = resolve; }));
    mocks.itineraryDetail.mockResolvedValueOnce(
      makeReviewDetail({ id: "rev-fast", status: "failed", report: null, failure: "快速失败" }),
    );
    mocks.history.mockResolvedValueOnce({
      list: [makeReviewItem({ id: "rev-fast", status: "failed" })],
      total: 1,
      page: 1,
      pageSize: 6,
    });

    const scope = effectScope();
    const state = scope.run(() => useWebsiteAiReviewDialog({
      mode: () => "coordinator",
      itineraryId: () => "it-1",
      preview: () => makePreview(),
      availability: () => makeAvailability({ latest: { id: "rev-prev", status: "completed" } }),
      acknowledgedKeys: () => [],
      confirmed: () => false,
      onReviewUpdated: updated,
    }))!;

    const startPromise = state.startReview({ isRerun: false });
    await flush();
    expect(state.starting.value).toBe(true);

    // Round switch while start is in flight is ignored.
    await state.selectRound("rev-prev");
    expect(mocks.itineraryDetail).not.toHaveBeenCalledWith("rev-prev");

    resolveStart({ id: "rev-fast", status: "running" });
    await startPromise;
    await flush();

    expect(state.detail.value?.id).toBe("rev-fast");
    expect(updated).toHaveBeenCalledWith(expect.objectContaining({ id: "rev-fast", status: "failed" }));
    scope.stop();
  });

  it("renders mango editable controls vs Business Manager read-only view, unknown cost, and opens selected older record in shared dialog", async () => {
    const oldRow = makeReviewItem({
      id: "rev-old",
      version: 1,
      inquiryVersion: 1,
      usage: null,
      counts: { severe: null, medium: null, minor: null },
      status: "failed",
    });
    const latestRow = makeReviewItem({
      id: "rev-latest",
      version: 2,
      inquiryVersion: 2,
      status: "completed",
    });

    // Business Manager (read-only)
    mocks.hasPerm.mockImplementation((perm: string) => perm !== "website:ai-review:manage");
    mocks.settings.mockResolvedValueOnce(makeSettings({
      canManage: false,
      maskedKey: "••••4321",
      suggestionEnabled: true,
      messageTranslationEnabled: false,
    }));
    mocks.list
      .mockResolvedValueOnce({ list: [latestRow, oldRow], total: 2, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ list: [latestRow, oldRow], total: 2, page: 1, pageSize: 6 });
    mocks.managementDetail.mockResolvedValueOnce(
      makeReviewDetail({
        id: "rev-old",
        version: 1,
        inquiryVersion: 1,
        status: "failed",
        report: null,
        usage: null,
        failure: "连接超时",
        prompt: "历史 v1 审查 Prompt 全文",
      }),
    );

    const app = renderer.createApp({ render: () => h(WebsiteAiReviewsPage) });
    registerElementStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();

    const [settingsPane, recordsPane, languagePane, assistantPane, costPane] = findAll(root, "tab-pane");
    expect(settingsPane?.props.label).toBe("AI 服务配置");
    expect(recordsPane?.props.label).toBe("审查记录");
    expect(languagePane?.props.label).toBe("语言助手记录");
    expect(assistantPane?.props.label).toBe("计调助手记录");
    expect(costPane?.props.label).toBe("费用总览");
    const filters = findAll(recordsPane!, "div").find(node => node.props.class === "filter-bar")!;
    expect(findAll(filters, "div").some(node => node.props.class === "table-toolbar")).toBe(true);
    const pageText = textOf(recordsPane!);
    // CR-2026-167: bottom-left cumulative stats removed, per-row tokens/cost kept.
    expect(pageText).not.toContain("累计 Token");
    expect(pageText).not.toContain("累计估算费用");
    expect(pageText).toContain("1,600");
    expect(pageText).toContain("RMB 0.00");
    expect(textOf(settingsPane!)).toContain("••••4321");
    expect(textOf(settingsPane!)).toContain("会话建议");
    expect(textOf(settingsPane!)).toContain("会话翻译");
    expect(textOf(settingsPane!)).toContain("你是专业旅游行程审查助手。");
    expect(pageText).not.toContain("未知");
    expect(findAll(root, "button").some((b) => textOf(b).includes("保存配置"))).toBe(false);
    expect(findAll(root, "button").some((b) => textOf(b).includes("保存会话开关"))).toBe(false);
    expect(findAll(root, "button").some((b) => textOf(b).includes("检查连通性"))).toBe(false);

    // Click the OLD record row -> opens shared dialog specifically for rev-old (NOT latest), showing historical prompt.
    mocks.rowClickHandler?.(oldRow);
    await flush();

    expect(mocks.managementDetail).toHaveBeenCalledWith("rev-old");
    expect(mocks.start).not.toHaveBeenCalled();
    const dialog = findAll(root, "dialog")[0]!;
    expect(textOf(dialog)).toContain("历史 v1 审查 Prompt 全文");
    expect(textOf(dialog)).toContain("当次中英文报价快照");
    expect(textOf(dialog)).toContain("连接超时");
    expect(findAll(dialog, "button").some((b) => textOf(b).includes("重新审查"))).toBe(false);

    // Remount as mango -> editable settings + connectivity check button visible.
    activeUnmount();
    activeUnmount = null;
    mocks.hasPerm.mockReturnValue(true);
    mocks.settings.mockResolvedValueOnce(makeSettings({ canManage: true, maskedKey: "••••4321" }));
    mocks.list.mockResolvedValueOnce({ list: [latestRow], total: 1, page: 1, pageSize: 20 });

    const mangoApp = renderer.createApp({ render: () => h(WebsiteAiReviewsPage) });
    registerElementStubs(mangoApp);
    const mangoRoot = createHostNode("root");
    mangoApp.mount(mangoRoot);
    activeUnmount = () => mangoApp.unmount();
    await flush();

    const panel = findAll(mangoRoot, "tab-pane")[0]!;
    const switches = findAll(panel, "switch");
    expect(switches).toHaveLength(5);
    const saveButtons = findAll(panel, "button").filter((button) => textOf(button).includes("保存"));
    expect(saveButtons).toHaveLength(1);
    expect(textOf(saveButtons[0]!)).toContain("保存配置");
    (switches[3]!.props.onToggle as (next: boolean) => void)(true);
    (switches[4]!.props.onToggle as (next: boolean) => void)(true);
    await flush();
    expect(mocks.saveSettings).not.toHaveBeenCalled();
    mocks.saveSettings.mockResolvedValueOnce(
      makeSettings({ version: 4, suggestionEnabled: true, messageTranslationEnabled: true }),
    );
    (saveButtons[0]!.props.onClick as () => void)();
    await flush();
    expect(mocks.saveSettings).toHaveBeenCalledTimes(1);
    expect(mocks.saveSettings).toHaveBeenCalledWith(expect.objectContaining({
      version: 3, suggestionEnabled: true, messageTranslationEnabled: true,
    }));
    expect(findAll(mangoRoot, "button").some((b) => textOf(b).includes("检查连通性"))).toBe(true);
    expect(findAll(mangoRoot, "tab-pane").some((pane) => pane.props.label === "审查记录")).toBe(true);

    // Clicking "同行程轮次" filters by itineraryId and displays the active itinerary filter tag.
    mocks.list.mockResolvedValueOnce({ list: [latestRow], total: 1, page: 1, pageSize: 20 });
    const roundsBtn = findAll(mangoRoot, "button").find((b) => textOf(b).includes("同行程轮次"))!;
    (roundsBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ itineraryId: latestRow.itineraryId, page: 1 }),
    );
    expect(textOf(mangoRoot)).toContain("当前仅显示行程");
    expect(textOf(mangoRoot)).not.toContain("退出单行程筛选");

    const filterTag = findAll(mangoRoot, "tag").find(tag => textOf(tag).includes("当前仅显示行程"))!;
    (filterTag.props.onClose as () => void)();
    await flush();
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ itineraryId: undefined, page: 1 }));
    expect(textOf(mangoRoot)).not.toContain("当前仅显示行程");
  });

  it("validates conversation switches and saves the key, model, prompt and five switches in one request", async () => {
    const scope = effectScope();
    const state = scope.run(() => useWebsiteAiReviewSettings())!;
    mocks.settings.mockResolvedValueOnce(makeSettings({ hasKey: false, maskedKey: null }));
    await state.fetchSettings();

    state.draft.suggestionEnabled = true;
    expect(state.isDirty.value).toBe(true);
    expect(await state.fetchSettings({ preserveDirty: true })).toBe(false);
    expect((await state.saveSettings()).kind).toBe("validation");
    state.draft.suggestionEnabled = false;
    state.draft.messageTranslationEnabled = true;
    expect((await state.saveSettings()).kind).toBe("validation");
    expect(mocks.saveSettings).not.toHaveBeenCalled();

    const changes = {
      enabled: true,
      translationEnabled: false,
      polishEnabled: true,
      suggestionEnabled: false,
      messageTranslationEnabled: true,
      model: "deepseek-v4-pro",
      prompt: "一起保存所有配置",
    } as const;
    Object.assign(state.draft, changes);
    state.updateApiKeyInput("test-only-key");
    mocks.saveSettings.mockResolvedValueOnce(makeSettings({ ...changes, version: 4 }));
    const pending = state.saveSettings();
    expect((await state.saveSettings()).kind).toBe("skipped");
    expect((await pending).kind).toBe("saved");
    expect(mocks.saveSettings).toHaveBeenCalledTimes(1);
    expect(mocks.saveSettings).toHaveBeenCalledWith({ ...changes, version: 3, apiKey: "test-only-key" });
    expect(state.settings.value?.version).toBe(4);
    expect(state.draft.apiKey).toBe("");
    expect(state.isDirty.value).toBe(false);
    scope.stop();
  });

  it("renders Cost Overview tab via /website/assistant/usage with Beijing-time YYYY-MM-DD filtering, 0 vs missing, and never calls legacy costOverview", async () => {
    mocks.hasPerm.mockReturnValue(true);
    mocks.settings.mockResolvedValueOnce(makeSettings({ canManage: true }));
    mocks.assistantSettings.mockResolvedValueOnce({
      version: 1,
      assistant: true,
      imports: true,
      vectors: false,
      workspace: "",
      region: "cn-beijing",
      model: "qwen3.7-text-embedding",
      dimensions: 1024,
      maskedKey: null,
      chatModel: "deepseek-flash",
      checks: {},
      installedAt: "2026-12-24T00:00:00.000Z",
      cutover: "2026-12-25T00:00:00.000Z",
    });
    mocks.list.mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 });
    const makeUsage = (tokens: number, cost: string, missingCost = 0) => ({
      currency: "CNY",
      cutover: "2026-12-25T00:00:00.000Z",
      total: 3,
      page: 1,
      pageSize: 20,
      summary: {
        calls: 4,
        activeDays: 1,
        activeSessions: 1,
        rounds: 2,
        input: tokens,
        output: 0,
        tokens,
        cacheHit: 800,
        cacheMiss: 900,
        cacheHitRate: 800 / 1700,
        inputCost: "0.01",
        outputCost: "0.04",
        unallocatedCost: "0.02",
        cost,
        missingCost,
        missingUsage: 0,
        sessionCost: missingCost ? null : cost,
        turnCost: missingCost ? null : cost,
        retries: 0,
        retryCost: "0",
        failures: 0,
        timeouts: 0,
        successRate: 1,
        meanMs: 500,
        p95Ms: 800,
      },
      list: [
        { key: "review", calls: 2, activeDays: 1, activeSessions: 0, rounds: 0, input: 1200, output: 400, tokens: 1600, cost: "0.02", missingCost: 0, missingUsage: 0 },
        { key: "language", calls: 0, activeDays: 0, activeSessions: 0, rounds: 0, input: 0, output: 0, tokens: 0, cost: "0", missingCost: 0, missingUsage: 0 },
        { key: "assistant", calls: 2, activeDays: 1, activeSessions: 1, rounds: 2, input: null, output: null, tokens: null, cost: null, missingCost: 1, missingUsage: 1 },
      ],
    });
    mocks.assistantUsage
      .mockResolvedValueOnce(makeUsage(5400, "0.07", 1))
      .mockResolvedValueOnce(makeUsage(150, "0.01"))
      .mockResolvedValueOnce(makeUsage(1600, "0.02"));

    const app = renderer.createApp({ render: () => h(WebsiteAiReviewsPage) });
    registerElementStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();

    // Switch to 5th tab "cost"
    const tabs = findAll(root, "tabs")[0]!;
    (tabs.props.onSelectTab as (next: string) => void)("cost");
    await flush();

    // Never calls legacy costOverview; calls new usage endpoint with view="features"
    expect(mocks.costOverview).not.toHaveBeenCalled();
    expect(mocks.assistantUsage).toHaveBeenCalledTimes(1);
    expect(mocks.assistantUsage).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ view: "features", page: 1, pageSize: 50, sort: "cost" }),
    );

    const costPane = findAll(root, "tab-pane").find((p) => p.props.name === "cost")!;
    const costText = textOf(costPane);
    expect(costText).toContain("AI 审查");
    expect(costText).toContain("语言助手");
    expect(costText).toContain("计调助手");
    expect(costText).toContain("合计");
    expect(costText).toContain("1,600");
    expect(costText).toContain("RMB 0.00");
    expect(costText).toContain("RMB 0.07");
    expect(costText).toContain("47.06%");
    expect(costText).toContain("命中 800 / 未命中 900");
    expect(costText).toContain("RMB 0.04");
    expect(costText).toContain("占比 -");
    expect(costText).toContain("-");

    // Pick Beijing-time YYYY-MM-DD dates directly without UTC conversion
    const [fromPicker, toPicker] = findAll(costPane, "date-picker");
    (fromPicker!.props.onChange as (v: string) => void)("2026-12-01");
    await flush();
    expect(mocks.assistantUsage).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ view: "features", from: "2026-12-01" }),
    );

    // Inverted range (to < from) warns and does not request
    (toPicker!.props.onChange as (v: string) => void)("2026-11-30");
    await flush();
    expect(mocks.assistantUsage).toHaveBeenCalledTimes(2);
    expect(mocks.messageWarning).toHaveBeenCalled();

    // Valid inclusive range passes exact YYYY-MM-DD strings
    (toPicker!.props.onChange as (v: string) => void)("2026-12-17");
    await flush();
    expect(mocks.assistantUsage).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({ view: "features", from: "2026-12-01", to: "2026-12-17" }),
    );

    const options = [
      { id: "a", provider: "deepseek", current: true, suffix: "1234", activatedAt: "2026-12-29T06:16:03Z" },
      { id: "b", provider: "bailian", current: false, suffix: "5678", registeredAt: "2026-12-29T02:00:00Z" },
    ];
    mocks.assistantUsage.mockResolvedValue({ ...makeUsage(150,"0.01"), billingKeys: options });
    const [provider, key] = findAll(costPane, "select");
    const change = async (node: typeof provider, value: string) => {
      (node!.props.onSelect as (v: string) => void)(value);
      (node!.props.onChange as () => void)();
      await flush();
    };
    await change(provider, "deepseek");
    expect(findAll(key!, "option").map(textOf)).toEqual(["全部", "当前 Key"]);
    await change(key, "current");
    expect(mocks.assistantUsage.mock.lastCall?.[0]).toMatchObject({
      from: "2026-12-01", to: "2026-12-17", provider: "deepseek", keyId: "current",
    });
    await change(key, "");
    expect(mocks.assistantUsage.mock.lastCall?.[0]).not.toHaveProperty("keyId");
    await change(key, "current");
    await change(provider, "bailian");
    expect(mocks.assistantUsage.mock.lastCall?.[0]).not.toHaveProperty("keyId");
    expect(findAll(key!, "option").map(textOf)).toEqual(["全部", "当前 Key"]);
    // Switch to "assistant" (计调助手记录) tab and verify drill-down records view loads
    mocks.assistantUsage.mockResolvedValueOnce(makeUsage(1600, "0.02"));
    (tabs.props.onSelectTab as (next: string) => void)("assistant");
    await flush();
    expect(mocks.assistantUsage).toHaveBeenLastCalledWith(
      expect.objectContaining({ view: "people", feature: "assistant", page: 1, pageSize: 20, sort: "cost" }),
    );
  });
});
