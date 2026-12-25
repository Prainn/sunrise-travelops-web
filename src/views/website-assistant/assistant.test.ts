/* eslint vue/one-component-per-file: off, vue/require-prop-types: off -- Renderer tests use explicit stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  h,
  nextTick,
  type ComponentPublicInstance,
} from "vue";
import { ApiErrorCode } from "@/api/error-code";
import { ApiError } from "@/api/request";
import type {
  AssistantFormTask,
  AssistantSessionDetail,
  AssistantTurn,
  ImportPart,
} from "@/types/website-assistant";
import {
  applySessionMention,
  extractSessionMention,
  getCitationTarget,
  INVALIDATED_ANSWER_MARKER,
  parseStructuredAnswer,
  resolveEffectiveRefs,
} from "./assistant-helpers";
import {
  bumpAssistantWindowGeneration,
  clampFloatingPosition,
  defaultFloatingPosition,
  loadSavedFloatingPosition,
  resetAssistantRuntime,
  saveFloatingPosition,
  setAssistantExplicitSource,
  setAssistantHandoffTask,
  useAssistantRuntime,
} from "./assistant-runtime";

const mocks = vi.hoisted(() => ({
  limits: vi.fn(),
  files: vi.fn(),
  fileParts: vi.fn(),
  entries: vi.fn(),
  decideCandidates: vi.fn(),
  extractParts: vi.fn(),
  commitResources: vi.fn(),
  sessions: vi.fn(),
  createSession: vi.fn(),
  sessionDetail: vi.fn(),
  updateSession: vi.fn(),
  deleteSession: vi.fn(),
  sendTurn: vi.fn(),
  stopTurn: vi.fn(),
  feedbackTurn: vi.fn(),
  startForm: vi.fn(),
  getForm: vi.fn(),
  changeForm: vi.fn(),
  confirmForm: vi.fn(),
  inquiries: vi.fn(),
  hasPerm: vi.fn<(perm: string) => boolean>(() => true),
  openInNewTab: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  messageError: vi.fn(),
  messageBoxConfirm: vi.fn(),
  userInfo: {
    userId: "user-1",
    scope: "website",
    roles: ["COORDINATOR"],
    perms: [
      "website:knowledge:list",
      "website:knowledge:edit",
      "website:knowledge:use",
      "website:config:list",
      "website:inquiry:list",
      "website:inquiry:create",
      "website:itinerary:create",
    ],
  },
}));

vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
  translateIfExists: () => undefined,
}));

vi.mock("@/services/website-assistant.service", () => ({
  websiteAssistantService: {
    limits: mocks.limits,
    files: mocks.files,
    fileParts: mocks.fileParts,
    entries: mocks.entries,
    decideCandidates: mocks.decideCandidates,
    extractParts: mocks.extractParts,
    commitResources: mocks.commitResources,
    sessions: mocks.sessions,
    createSession: mocks.createSession,
    sessionDetail: mocks.sessionDetail,
    updateSession: mocks.updateSession,
    deleteSession: mocks.deleteSession,
    sendTurn: mocks.sendTurn,
    stopTurn: mocks.stopTurn,
    feedbackTurn: mocks.feedbackTurn,
    startForm: mocks.startForm,
    getForm: mocks.getForm,
    changeForm: mocks.changeForm,
    confirmForm: mocks.confirmForm,
  },
}));

vi.mock("@/services/website.service", () => ({
  websiteService: {
    inquiries: mocks.inquiries,
  },
  websiteErrorMessage: (cause: unknown) =>
    cause instanceof Error ? cause.message : String(cause),
}));

vi.mock("@/utils/auth", () => ({
  hasPerm: (perm: string) => mocks.hasPerm(perm),
}));

vi.mock("@/stores/user", () => ({
  useUserStore: () => ({ userInfo: mocks.userInfo }),
}));

vi.mock("@/composables", () => ({
  useOpenInNewTab: () => mocks.openInNewTab,
  useRefreshOnActivated: () => {},
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));

vi.mock("element-plus", () => ({
  ElMessage: {
    success: mocks.messageSuccess,
    warning: mocks.messageWarning,
    error: mocks.messageError,
  },
  ElMessageBox: {
    confirm: mocks.messageBoxConfirm,
  },
}));

vi.mock("@/components/AppDialog/index.vue", () => ({
  default: {
    props: ["modelValue", "title"],
    render(this: ComponentPublicInstance & { modelValue: boolean }) {
      if (!this.modelValue) return null;
      return h("div", { "data-stub": "dialog", ...this.$attrs }, [
        this.$slots.default?.(),
        this.$slots.footer?.(),
      ]);
    },
  },
}));

vi.mock("@/components/SectionCard/index.vue", () => ({
  default: {
    render(this: ComponentPublicInstance) {
      return h("section", { class: "stub-section" }, [
        this.$slots.actions?.(),
        this.$slots.default?.(),
      ]);
    },
  },
}));

vi.mock("@/components/FilterBar/index.vue", () => ({
  default: {
    render(this: ComponentPublicInstance) {
      return h("div", { class: "stub-filter" }, [
        this.$slots.default?.(),
        this.$slots.actions?.(),
      ]);
    },
  },
}));

vi.mock("@/components/TableToolbar/index.vue", () => ({
  default: { render: () => h("div", { class: "stub-toolbar" }) },
}));

vi.mock("@/components/Pagination/index.vue", () => ({
  default: { render: () => h("div", { class: "stub-pagination" }) },
}));

vi.mock("@/components/DataTable/index.vue", () => ({
  default: {
    props: ["data"],
    render(this: ComponentPublicInstance & { data?: unknown[] }) {
      return h("div", { class: "stub-table", "data-rows": (this.data ?? []).length }, this.$slots.default?.());
    },
  },
}));

import AssistantFloatingWidget from "./AssistantFloatingWidget.vue";
import AssistantChatDialog from "./AssistantChatDialog.vue";
import AssistantFormPanel from "./AssistantFormPanel.vue";
import WebsiteCandidateDialog from "@/views/resources/website/components/WebsiteCandidateDialog.vue";
import WebsiteKnowledgePanel from "@/views/resources/website/components/WebsiteKnowledgePanel.vue";
import WebsiteKnowledgeImports from "@/views/resources/website/components/WebsiteKnowledgeImports.vue";

interface HostNode {
  tag: string;
  props: Record<string, unknown>;
  text?: string;
  parent?: HostNode;
  children: HostNode[];
  getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
}

function createHostNode(tag: string): HostNode {
  return { tag, props: {}, children: [] };
}

const renderer = createRenderer<HostNode, HostNode>({
  createElement: (tag) => createHostNode(tag),
  createText: (text) => ({ tag: "#text", props: {}, text, children: [] }),
  createComment: (text) => ({ tag: "#comment", props: {}, text, children: [] }),
  setText: (node, text) => { node.text = text; },
  setElementText: (node, text) => { node.children = [{ tag: "#text", props: {}, text, children: [] }]; },
  patchProp: (node, key, _prev, next) => { node.props[key] = next; },
  parentNode: (node) => node.parent ?? null,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  remove(node) {
    if (!node.parent) return;
    const idx = node.parent.children.indexOf(node);
    if (idx >= 0) node.parent.children.splice(idx, 1);
  },
  insert(node, parent, anchor) {
    if (node.parent) {
      const idx = node.parent.children.indexOf(node);
      if (idx >= 0) node.parent.children.splice(idx, 1);
    }
    node.parent = parent;
    const idx = anchor ? parent.children.indexOf(anchor) : -1;
    if (idx < 0) parent.children.push(node);
    else parent.children.splice(idx, 0, node);
  },
  insertStaticContent(content, parent, anchor) {
    const node: HostNode = { tag: "#static", props: {}, text: content, children: [], parent };
    const idx = anchor ? parent.children.indexOf(anchor) : -1;
    if (idx < 0) parent.children.push(node);
    else parent.children.splice(idx, 0, node);
    return [node, node];
  },
});

function findAll(root: HostNode, predicate: (node: HostNode) => boolean): HostNode[] {
  const out: HostNode[] = [];
  const walk = (n: HostNode) => {
    if (predicate(n)) out.push(n);
    for (const c of n.children) walk(c);
  };
  walk(root);
  return out;
}

function textOf(node: HostNode): string {
  if (node.tag === "#text") return node.text ?? "";
  return node.children.map(textOf).join(" ");
}

function registerStubs(app: ReturnType<typeof renderer.createApp>) {
  app.config.globalProperties.$t = (key: string, params?: unknown) =>
    params ? `${key}:${JSON.stringify(params)}` : key;
  app.directive("loading", {});
  const passThrough = (tag = "div") => ({
    render(this: ComponentPublicInstance) {
      return h(tag, this.$attrs, [
        this.$slots.title?.(),
        this.$slots.default?.(),
        this.$slots.footer?.(),
      ]);
    },
  });
  app.component("ElButton", {
    props: ["disabled", "loading"],
    emits: ["click"],
    render(this: ComponentPublicInstance & { disabled?: boolean }) {
      return h(
        "button",
        {
          disabled: this.disabled,
          onClick: (e: Event) => {
            if (!this.disabled) this.$emit("click", e);
          },
          ...this.$attrs,
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElInput", {
    props: ["modelValue", "disabled", "placeholder"],
    emits: ["update:modelValue", "keydown", "clear"],
    render(this: ComponentPublicInstance & { modelValue?: string; disabled?: boolean; placeholder?: string }) {
      return h("input", {
        value: this.modelValue ?? "",
        disabled: this.disabled,
        placeholder: this.placeholder,
        onInput: (val: string) => this.$emit("update:modelValue", val),
        onKeydown: (e: KeyboardEvent) => this.$emit("keydown", e),
      });
    },
  });
  app.component("ElCheckbox", {
    props: ["modelValue", "disabled"],
    emits: ["update:modelValue", "change"],
    render(this: ComponentPublicInstance & { modelValue?: boolean; disabled?: boolean }) {
      return h(
        "checkbox",
        {
          checked: this.modelValue,
          disabled: this.disabled,
          onToggle: (v: boolean) => {
            this.$emit("update:modelValue", v);
            this.$emit("change", v);
          },
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElSwitch", {
    props: ["modelValue", "disabled"],
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue?: boolean; disabled?: boolean }) {
      return h("switch", {
        value: this.modelValue,
        disabled: this.disabled,
        onChange: (v: boolean) => this.$emit("update:modelValue", v),
      });
    },
  });
  app.component("ElForm", {
    methods: {
      validate: () => Promise.resolve(true),
      clearValidate: () => {},
    },
    render(this: ComponentPublicInstance) {
      return h("form", this.$attrs, this.$slots.default?.());
    },
  });
  app.component("ElFormItem", passThrough("div"));
  app.component("ElAlert", {
    props: ["title", "type"],
    render(this: ComponentPublicInstance & { title?: string; type?: string }) {
      return h("alert", { type: this.type }, [this.title, this.$slots.title?.(), this.$slots.default?.()]);
    },
  });
  app.component("ElTag", passThrough("span"));
  app.component("ElSelect", passThrough("select"));
  app.component("ElOption", passThrough("option"));
  app.component("ElRadioGroup", {
    props: ["modelValue"],
    emits: ["update:modelValue", "change"],
    render(this: ComponentPublicInstance<{ modelValue?: string }>) {
      return h(
        "radio-group",
        {
          value: this.$props.modelValue,
          onSelect: (val: string) => {
            this.$emit("update:modelValue", val);
            this.$emit("change", val);
          },
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElRadio", passThrough("radio"));
  app.component("ElRadioButton", {
    props: ["value"],
    render(this: ComponentPublicInstance & { value?: string }) {
      return h("radio-button", { value: this.value }, this.$slots.default?.());
    },
  });
  app.component("ElDatePicker", {
    props: ["modelValue"],
    emits: ["update:modelValue", "change"],
    render(this: ComponentPublicInstance<{ modelValue?: string }>) {
      return h("date-picker", {
        value: this.$props.modelValue,
        onChange: (v: string) => {
          this.$emit("update:modelValue", v);
          this.$emit("change", v);
        },
      });
    },
  });
  app.component("ElInputNumber", passThrough("input"));
  app.component("ElDescriptions", passThrough("div"));
  app.component("ElDescriptionsItem", passThrough("div"));
  app.component("ElTooltip", passThrough("span"));
  app.component("ElTableColumn", {
    render() {
      return h("div");
    },
  });
}

async function flush() {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve();
    await nextTick();
  }
}

function makeTurn(overrides: Partial<AssistantTurn> = {}): AssistantTurn {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    session_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    seq: 1,
    kind: "chat",
    question: "帮我建单，丽江去香格里拉怎么安排？",
    answer: "资源事实：车程约 2.5 小时。\n计调经验：建议上午出发。\n待核事项：确认行李箱数量。",
    refs: [],
    sources: [
      {
        id: "22222222-2222-4222-8222-222222222222",
        version: 1,
        kind: "knowledge",
        title: "丽江至香格里拉避峰建议",
        checkedOn: "2026-12-01",
        validFrom: "2026-01-01",
        validTo: "2027-12-31",
        verified: true,
        cited: true,
      },
    ],
    state: "done",
    feedback: null,
    attempts: 1,
    metrics: { stage: "answer", resources: "found", knowledge: "found", semantic: "ok" },
    started_at: "2026-12-24T08:00:00.000Z",
    finished_at: "2026-12-24T08:00:03.000Z",
    ...overrides,
  };
}

function makeSessionDetail(overrides: Partial<AssistantSessionDetail> = {}): AssistantSessionDetail {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    title: "测试会话",
    rounds: 1,
    tokens: 500,
    estimated: true,
    version: 1,
    archived: false,
    continued: null,
    continuedValid: true,
    updatedAt: "2026-12-24T08:00:03.000Z",
    warning: false,
    readOnly: false,
    references: [],
    tasks: [],
    turns: [makeTurn()],
    ...overrides,
  };
}

function makeFormTask(overrides: Partial<AssistantFormTask> = {}): AssistantFormTask {
  return {
    id: "33333333-3333-4333-8333-333333333333",
    session_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    state: "incomplete",
    version: 1,
    payload: {
      start: {
        requestId: "33333333-3333-4333-8333-333333333333",
        sessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        messages: ["11111111-1111-4111-8111-111111111111"],
      },
      original: ["客人张三，D1 昆明-大理，D2 大理-丽江"],
      fields: {
        customerName: "张三",
        plannedDays: 2,
        requirements: "昆明到大理丽江两日",
        days: [
          {
            number: 1,
            depart: "昆明",
            via: [],
            end: "大理",
            overnight: "大理",
            visits: [],
            transport: [],
            meals: [],
            hotels: [],
            services: [],
            guide: "",
            internal: "",
          },
          {
            number: 2,
            depart: "大理",
            via: [],
            end: "丽江",
            overnight: "丽江",
            visits: [],
            transport: [],
            meals: [],
            hotels: [],
            services: [],
            guide: "",
            internal: "",
          },
        ],
        unresolved: ["请提供唯一有效的国家或地区"],
      },
      preview: {
        issues: ["请提供唯一有效的国家或地区"],
        changes: ["需求说明取自整理稿，请核对客户原话"],
        coveredDays: [1, 2],
        inquiry: {
          countryItemId: "",
          receivedAt: null,
          contactChannel: "",
          whatsappSourceId: "",
          websiteInquiryNo: "",
          landingPage: "",
          acquisitionSource: "",
          internalRemark: "",
          lostReason: "",
          customerName: "张三",
          contactInfo: "",
          requirements: "昆明到大理丽江两日",
          plannedDays: 2,
          startDate: null,
          serviceDates: null,
          pax: null,
          destinations: [],
        },
        plan: {
          title: "",
          duration: 2,
          startDate: null,
          serviceDates: null,
          pax: null,
          configVersion: 1,
          inquiryVersion: 1,
          vehiclePrices: [],
          days: [],
        },
      },
      corrections: [],
      requests: ["33333333-3333-4333-8333-333333333333"],
    },
    result: null,
    ...overrides,
  };
}

let unmountActive: (() => void) | null = null;

beforeEach(() => {
  vi.clearAllMocks();
  resetAssistantRuntime();
  mocks.hasPerm.mockReturnValue(true);
  mocks.messageBoxConfirm.mockResolvedValue("confirm");
});

afterEach(() => {
  vi.useRealTimers();
  unmountActive?.();
  unmountActive = null;
});

describe("assistant helpers & runtime security invariants", () => {
  it("parses untrusted text into fact/experience/pending sections without interpreting HTML", () => {
    const raw =
      "资源事实：<script>alert(1)</script> 开放时间 08:30-17:30\n计调经验：早出发避峰\n待核事项：核对电瓶车价格";
    const sections = parseStructuredAnswer(raw);
    expect(sections.map((s) => s.kind)).toEqual(["fact", "experience", "pending"]);
    expect(sections[0]!.lines[0]).toContain("<script>alert(1)</script>");
  });

  it("blocks jumping to invalidated, expired, uncited, or unauthorized citations", () => {
    const validTurn = makeTurn();
    const citedSrc = validTurn.sources[0]!;
    const perms = ["website:knowledge:list", "website:config:list"];

    expect(getCitationTarget(citedSrc, validTurn, perms, "2026-12-24")).toEqual({
      name: "WebsiteResources",
      query: { tab: "knowledge", entryId: citedSrc.id },
    });

    // 失效轮次禁止跳转
    expect(
      getCitationTarget(citedSrc, makeTurn({ answer: INVALIDATED_ANSWER_MARKER }), perms, "2026-12-24"),
    ).toBeNull();
    // 过期来源禁止跳转
    expect(
      getCitationTarget({ ...citedSrc, validTo: "2026-12-01" }, validTurn, perms, "2026-12-24"),
    ).toBeNull();
    // 未引用项禁止跳转
    expect(
      getCitationTarget({ ...citedSrc, cited: false }, validTurn, perms, "2026-12-24"),
    ).toBeNull();
    // 缺权限禁止跳转
    expect(getCitationTarget(citedSrc, validTurn, ["website:knowledge:use"], "2026-12-24")).toBeNull();
  });

  it("enforces max 3 distinct referenced sessions with valid continued occupying one slot", () => {
    const session = makeSessionDetail({
      id: "s-current",
      continued: "s-continued",
      continuedValid: true,
    });
    const resolved = resolveEffectiveRefs(session, ["s-current", "s-continued", "s-a", "s-b", "s-c"]);
    expect(resolved.continuedRef).toBe("s-continued");
    expect(resolved.extraRefs).toEqual(["s-a", "s-b"]);
    expect(resolved.allRefs).toEqual(["s-continued", "s-a", "s-b"]);
    expect(resolved.remainingSlots).toBe(0);
  });

  it("extracts @session mentions at start or after whitespace while ignoring emails", () => {
    expect(extractSessionMention("@")).toEqual({ start: 0, end: 1, query: "" });
    expect(extractSessionMention("请参考 @香格里拉")).toEqual({
      start: 4,
      end: 9,
      query: "香格里拉",
    });
    expect(extractSessionMention("联系 guest@example.com")).toBeNull();
    expect(extractSessionMention("hello@")).toBeNull();

    const match = extractSessionMention("帮我对比 @丽江")!;
    expect(applySessionMention("帮我对比 @丽江", match, "丽江3日团")).toBe("帮我对比 @丽江3日团 ");
  });

  it("clamps floating widget inside viewport and resets all in-memory state on account switch/logout", () => {
    expect(defaultFloatingPosition(1280, 800)).toEqual({ x: 16, y: 736 });
    expect(clampFloatingPosition({ x: 2000, y: 2000 }, 375, 667)).toEqual({ x: 311, y: 603 });
    expect(clampFloatingPosition({ x: -100, y: -50 }, 375, 667)).toEqual({ x: 16, y: 16 });

    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    runtime.state.selectedSessionId = "s-1";
    runtime.setDraft("s-1", "未发草稿");
    setAssistantExplicitSource({ channel: "whatsapp", id: "wa-1", version: 2 });
    const guard = runtime.captureGuard();
    expect(runtime.isGuardValid(guard)).toBe(true);

    // 切换身份/退出登录：清空所有临时状态并使旧响应失效
    resetAssistantRuntime();
    expect(runtime.state.dialogOpen).toBe(false);
    expect(runtime.state.selectedSessionId).toBe("");
    expect(runtime.getDraft("s-1")).toBe("");
    expect(runtime.state.explicitSource).toBeNull();
    expect(runtime.isGuardValid(guard)).toBe(false);
  });
});

describe("floating robot drag vs click, dialog lifecycle, and late-response isolation", () => {
  it("distinguishes drag from click so dragging does not accidentally open dialog", async () => {
    const app = renderer.createApp({ render: () => h(AssistantFloatingWidget) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const button = findAll(root, (n) => n.tag === "button")[0]!;
    const runtime = useAssistantRuntime();
    expect(runtime.state.dialogOpen).toBe(false);

    // 模拟拖动超过阈值后再 click -> 不应打开弹窗
    button.getBoundingClientRect = () => ({ left: 100, top: 100, width: 48, height: 48 });
    (button.props.onPointerdown as (e: Partial<PointerEvent>) => void)({
      button: 0,
      pointerType: "mouse",
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    (button.props.onPointermove as (e: Partial<PointerEvent>) => void)({
      pointerId: 1,
      clientX: 140,
      clientY: 120,
    });
    (button.props.onPointerup as (e: Partial<PointerEvent>) => void)({
      pointerId: 1,
    });
    (button.props.onClick as () => void)();
    await flush();
    expect(runtime.state.dialogOpen).toBe(false);

    // 正常点击 -> 打开弹窗
    (button.props.onClick as () => void)();
    await flush();
    expect(runtime.state.dialogOpen).toBe(true);
  });

  it("persists dragged floating position across page refreshes and clamps it into viewport", async () => {
    const store = new Map<string, string>();
    const prevWindow = globalThis.window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        innerWidth: 1280,
        innerHeight: 800,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
        },
      },
    });
    try {
      saveFloatingPosition({ x: 320, y: 240 });
      expect(loadSavedFloatingPosition()).toEqual({ x: 320, y: 240 });

      // 模拟刷新后内存重置，挂载组件时自动恢复已保存位置
      resetAssistantRuntime();
      const app = renderer.createApp({ render: () => h(AssistantFloatingWidget) });
      registerStubs(app);
      const root = createHostNode("root");
      app.mount(root);
      await flush();

      expect(useAssistantRuntime().state.position).toEqual({ x: 320, y: 240 });
      app.unmount();

      // 模拟拖动超出窄屏时，刷新恢复会被自动夹紧到视口内
      saveFloatingPosition({ x: 2000, y: 2000 });
      resetAssistantRuntime();
      const app2 = renderer.createApp({ render: () => h(AssistantFloatingWidget) });
      registerStubs(app2);
      const root2 = createHostNode("root");
      app2.mount(root2);
      await flush();
      expect(useAssistantRuntime().state.position).toEqual({ x: 1216, y: 736 });
      app2.unmount();
    } finally {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: prevWindow,
      });
    }
  });

  it("ignores late responses after dialog closes and never calls form APIs from normal chat", async () => {
    let resolveDetail!: (value: AssistantSessionDetail) => void;
    const pendingDetail = new Promise<AssistantSessionDetail>((resolve) => {
      resolveDetail = resolve;
    });
    const summary = makeSessionDetail();
    mocks.sessions.mockResolvedValue({
      enabled: true,
      list: [summary],
      total: 1,
      page: 1,
      pageSize: 50,
    });
    mocks.sessionDetail.mockReturnValueOnce(pendingDetail);

    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    const app = renderer.createApp({
      render: () => h(AssistantChatDialog, { modelValue: runtime.state.dialogOpen }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();

    // 在详情返回前关闭窗口 -> 窗口代次递增，迟到响应被丢弃，不自动停止也不删除
    runtime.state.dialogOpen = false;
    bumpAssistantWindowGeneration();
    (dialog.props.onClosed as () => void)();
    resolveDetail(summary);
    await flush();

    expect(mocks.stopTurn).not.toHaveBeenCalled();
    expect(mocks.deleteSession).not.toHaveBeenCalled();
    expect(mocks.startForm).not.toHaveBeenCalled();
  });

  it("retains unsent draft at 100-round read-only limit and sends normal chat without triggering forms", async () => {
    const readOnlyDetail = makeSessionDetail({
      rounds: 100,
      tokens: 95000,
      warning: true,
      readOnly: true,
    });
    mocks.sessions.mockResolvedValue({
      enabled: true,
      list: [readOnlyDetail],
      total: 1,
      page: 1,
      pageSize: 50,
    });
    mocks.sessionDetail.mockResolvedValue(readOnlyDetail);

    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    runtime.state.selectedSessionId = readOnlyDetail.id;
    runtime.setDraft(readOnlyDetail.id, "确认帮我建单");

    const app = renderer.createApp({
      render: () => h(AssistantChatDialog, { modelValue: true }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();

    // 只读态保留未发文字且发送按钮禁用
    expect(runtime.getDraft(readOnlyDetail.id)).toBe("确认帮我建单");
    const sendBtn = findAll(root, (n) => n.tag === "button" && n.props["aria-label"] === "websiteAssistant.send")[0]!;
    expect(sendBtn.props.disabled).toBe(true);
    expect(mocks.startForm).not.toHaveBeenCalled();
    expect(mocks.confirmForm).not.toHaveBeenCalled();
  });

  async function openMentions(current: AssistantSessionDetail, sidebar = [current]) {
    vi.useFakeTimers();
    mocks.sessions.mockReset().mockResolvedValueOnce({
      enabled: true, list: sidebar, total: sidebar.length, page: 1, pageSize: 50,
    });
    mocks.sessionDetail.mockResolvedValue(current);
    mocks.sendTurn.mockResolvedValue(current);
    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    runtime.state.selectedSessionId = current.id;

    const app = renderer.createApp({
      render: () => h(AssistantChatDialog, { modelValue: true }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();

    const composer = findAll(
      root,
      (n) => n.tag === "input" && n.props.placeholder === "websiteAssistant.inputPlaceholder",
    )[0]!;
    const type = async (text: string) => {
      (composer.props.onInput as (val: string) => void)(text);
      await vi.advanceTimersByTimeAsync(300);
      await flush();
    };
    const press = async (key: string) => {
      (composer.props.onKeydown as (event: Partial<KeyboardEvent>) => void)({
        key, preventDefault: vi.fn(), stopPropagation: vi.fn(),
      });
      await flush();
    };
    const options = () => findAll(root, (n) => n.props.role === "option");
    return { runtime, root, type, press, options };
  }

  it("searches archived sessions independently of the sidebar and sends their IDs", async () => {
    const current = makeSessionDetail();
    const other = makeSessionDetail({ id: "archived", title: "丽江行程参考", archived: true });
    const sameTitle = makeSessionDetail({ id: "active", title: other.title });
    const { runtime, root, type, options } = await openMentions(current, [current, sameTitle]);
    expect(findAll(root, (n) => n.props.role === "listbox")).toHaveLength(0);
    mocks.sessions.mockResolvedValueOnce({ list: [other, sameTitle], total: 2, page: 1, pageSize: 20 });
    await type("请对比 @丽江");
    expect(mocks.sessions).toHaveBeenLastCalledWith({ keyword: "丽江", page: 1, pageSize: 20 });
    expect(options()).toHaveLength(2);
    expect(textOf(options()[0]!)).toContain("websiteAssistant.archivedBadge");
    (options()[0]!.props.onClick as () => void)();
    await flush();
    expect(textOf(root)).toContain('websiteAssistant.tempRefTag:{"title":"丽江行程参考"}');
    expect(runtime.getDraft(current.id)).toBe("请对比 @丽江行程参考 ");
    expect(runtime.getTempRefs(current.id)).toEqual([other.id]);
    expect(findAll(root, (n) => n.props.role === "listbox")).toHaveLength(0);

    // 发送消息时携带该引用会话 ID
    const sendBtn = findAll(root, (n) => n.tag === "button" && n.props["aria-label"] === "websiteAssistant.send")[0]!;
    (sendBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.sendTurn).toHaveBeenCalledWith(
      current.id,
      expect.objectContaining({
        question: "请对比 @丽江行程参考",
        refs: [other.id],
        retry: false,
      }),
    );
  });

  it("shows the continued source and manual references without allowing duplicate selection", async () => {
    const source = makeSessionDetail({ id: "source", title: "你是什么模型" });
    const current = makeSessionDetail({ title: "你是什么模型（续）", continued: source.id });
    const { runtime, root, type, press, options } = await openMentions(current);
    mocks.sessions.mockResolvedValueOnce({ list: [current, source], total: 2, page: 1, pageSize: 20 });
    await type("@你是");
    expect(options()).toHaveLength(1);
    expect(textOf(options()[0]!)).toContain("websiteAssistant.mentionAutoReferenced");
    expect(options()[0]!.props.disabled).toBe(true);
    expect(textOf(root)).not.toContain("websiteAssistant.mentionEmpty");
    await press("Enter");
    expect(mocks.sendTurn).not.toHaveBeenCalled();
    expect(runtime.getTempRefs(current.id)).toEqual([]);

    const other = makeSessionDetail({ id: "extra", title: "大理" });
    const last = makeSessionDetail({ id: "last", title: "昆明" });
    const fourth = makeSessionDetail({ id: "fourth", title: "景洪" });
    runtime.setTempRefs(current.id, [other.id]);
    mocks.sessions.mockResolvedValue({ list: [source, other, last, fourth], total: 4, page: 1, pageSize: 20 });
    await type("@");
    expect(textOf(options()[1]!)).toContain("websiteAssistant.mentionReferenced");
    expect(options()[1]!.props.disabled).toBe(true);
    expect(options()[2]!.props["aria-selected"]).toBe(true);
    await press("ArrowUp");
    expect(options()[3]!.props["aria-selected"]).toBe(true);
    await press("ArrowDown");
    await press("Enter");
    expect(runtime.getTempRefs(current.id)).toEqual([other.id, last.id]);
    await type("@");
    expect(options()).toHaveLength(4);
    expect(options().every((item) => item.props.disabled)).toBe(true);
    expect(textOf(root)).toContain("websiteAssistant.maxRefsReached");
    await press("Enter");
    expect(mocks.sendTurn).not.toHaveBeenCalled();
    await press("Escape");
    expect(options()).toHaveLength(0);
  });

  it("retries failed lookups and discards results after an identity change", async () => {
    const { root, type, press, options } = await openMentions(makeSessionDetail());
    mocks.sessions.mockRejectedValueOnce(new Error("offline"));
    await type("@昆明");
    expect(textOf(root)).toContain("websiteAssistant.mentionRetry");
    expect(textOf(root)).not.toContain("websiteAssistant.mentionEmpty");

    let resolveRetry!: (data: unknown) => void;
    mocks.sessions.mockReturnValueOnce(new Promise((resolve) => { resolveRetry = resolve; }));
    await press("Enter");
    expect(mocks.sessions).toHaveBeenCalledTimes(3);
    expect(mocks.sessions).toHaveBeenLastCalledWith({ keyword: "昆明", page: 1, pageSize: 20 });
    resetAssistantRuntime();
    resolveRetry({ list: [makeSessionDetail({ id: "old", title: "昆明" })], total: 1, page: 1, pageSize: 20 });
    await flush();
    expect(options()).toHaveLength(0);
    expect(textOf(root)).not.toContain("昆明");
    expect(mocks.sendTurn).not.toHaveBeenCalled();
  });

  it("paginates beyond 50 and discards earlier responses when the mention changes", async () => {
    const current = makeSessionDetail();
    const { root, type, options } = await openMentions(current);
    const list = Array.from({ length: 53 }, (_, i) => makeSessionDetail({ id: String(i), title: "路线" + i }));
    mocks.sessions.mockImplementation(({ page }: { page: number }) =>
      Promise.resolve({ list: list.slice((page - 1) * 20, page * 20), total: list.length, page, pageSize: 20 }),
    );
    await type("@");
    for (const count of [20, 40]) {
      expect(options()).toHaveLength(count);
      const more = findAll(root, (n) => n.tag === "button" && textOf(n).includes("mentionMore"))[0]!;
      (more.props.onClick as () => void)();
      await flush();
    }
    expect(options()).toHaveLength(53);
    expect(textOf(options()[52]!)).toContain("路线52");
    let resolveOld!: (data: unknown) => void;
    mocks.sessions.mockReturnValueOnce(new Promise((resolve) => { resolveOld = resolve; }));
    await type("@旧");
    mocks.sessions.mockResolvedValueOnce({ list: [list[52]], total: 1, page: 1, pageSize: 20 });
    await type("@路线52");
    resolveOld({ list: [list[0]], total: 1, page: 1, pageSize: 20 });
    await flush();
    expect(options()).toHaveLength(1);
    expect(textOf(options()[0]!)).toContain("路线52");
  });
});

describe("form creation, structured day patch, cross-session move, stale preview & timeout recovery", () => {
  it("shows confirm button only when ready with empty issues, recovers confirm timeout via GET, and handles cross-session move", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    const incomplete = makeFormTask({ state: "incomplete", version: 1 });
    const onUpdateTask = vi.fn();

    const app = renderer.createApp({
      render: () =>
        h(AssistantFormPanel, {
          sessionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          sessionReadOnly: false,
          selectedMessages: [makeTurn()],
          task: incomplete,
          "onUpdate:task": onUpdateTask,
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    // incomplete 任务不得显示“确认创建”，跨会话显示“继续补齐”
    expect(
      findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.confirmCreate")),
    ).toHaveLength(0);

    const movedTask = makeFormTask({
      session_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      state: "ready",
      version: 2,
      payload: {
        ...incomplete.payload!,
        preview: { ...incomplete.payload!.preview, issues: [] },
      },
    });
    mocks.changeForm.mockResolvedValueOnce(movedTask);

    const moveBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.continueHere"))[0]!;
    (moveBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.changeForm).toHaveBeenCalledWith(incomplete.id, {
      version: 1,
      action: "move",
      sessionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    });
    expect(onUpdateTask).toHaveBeenCalledWith(movedTask);

    // 重新挂载 ready 状态，测试超时后先 GET 回查同一任务而非重建
    app.unmount();
    const app2 = renderer.createApp({
      render: () =>
        h(AssistantFormPanel, {
          sessionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          sessionReadOnly: false,
          selectedMessages: [makeTurn()],
          task: movedTask,
          "onUpdate:task": onUpdateTask,
        }),
    });
    registerStubs(app2);
    const root2 = createHostNode("root");
    app2.mount(root2);
    unmountActive = () => app2.unmount();
    await flush();

    const createdResult = makeFormTask({
      session_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      state: "created",
      version: 3,
      payload: null,
      result: {
        inquiryId: "inq-1",
        code: "W-2026-001",
        itineraryId: "itin-1",
        itineraryCode: "IT-001",
      },
    });
    mocks.confirmForm.mockRejectedValueOnce(
      new ApiError("timeout", { code: ApiErrorCode.REQUEST_TIMEOUT }),
    );
    mocks.getForm.mockResolvedValueOnce(createdResult);

    const confirmBtn = findAll(root2, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.confirmCreate"))[0]!;
    (confirmBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.confirmForm).toHaveBeenCalledWith(movedTask.id, 2);
    expect(mocks.getForm).toHaveBeenCalledWith(movedTask.id);
    expect(mocks.startForm).not.toHaveBeenCalled();
    expect(mocks.openInNewTab).toHaveBeenCalledWith({
      name: "InquiryItineraries",
      params: { inquiryId: "inq-1" },
      query: { module: "website", itineraryId: "itin-1" },
    });
  });

  it("accepts cross-session handoff task from a previous session and refreshes task version", async () => {
    const newSession = makeSessionDetail({ id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", title: "新会话" });
    mocks.sessions.mockResolvedValue({
      enabled: true,
      list: [newSession],
      total: 1,
      page: 1,
      pageSize: 50,
    });
    mocks.sessionDetail.mockResolvedValue(newSession);
    const moved = makeFormTask({
      session_id: newSession.id,
      version: 2,
      state: "ready",
      payload: {
        ...makeFormTask().payload!,
        preview: { ...makeFormTask().payload!.preview, issues: [] },
      },
    });
    mocks.changeForm.mockResolvedValueOnce(moved);

    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    runtime.state.selectedSessionId = newSession.id;
    setAssistantHandoffTask({
      id: moved.id,
      version: 1,
      fromSessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    });

    const app = renderer.createApp({
      render: () => h(AssistantChatDialog, { modelValue: true }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();

    const handoffBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.continueHere"))[0]!;
    (handoffBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.changeForm).toHaveBeenCalledWith(moved.id, {
      version: 1,
      action: "move",
      sessionId: newSession.id,
    });
    expect(runtime.state.handoffTask).toBeNull();
  });

  it("handles 409 source-bound conflict by exposing the existing inquiry link", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    setAssistantExplicitSource({ channel: "whatsapp", id: "44444444-4444-4444-8444-444444444444", version: 3, label: "Alice" });
    mocks.startForm.mockRejectedValueOnce(
      new ApiError("会话已绑定询盘", {
        code: "CONFLICT",
        status: 409,
        details: { inquiryId: "55555555-5555-4555-8555-555555555555" },
      }),
    );

    const app = renderer.createApp({
      render: () =>
        h(AssistantFormPanel, {
          sessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          sessionReadOnly: false,
          selectedMessages: [makeTurn()],
          task: null,
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const checkBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.startCheck"))[0]!;
    (checkBtn.props.onClick as () => void)();
    await flush();

    expect(textOf(root)).toContain("websiteAssistant.form.openBoundInquiry");
  });
});

describe("Knowledge import and review", () => {
  it("moves only selected text to a new candidate and restores the original on undo", async () => {
    const initial = {
      kind: "question" as const, title: "门票优惠", body: "票价待核。\n需要预约吗？\n请核实证件要求。",
      category: "门票", target: "", field: "", value: "", conditions: "节假日",
    };
    const selection = { value: initial.body, selectionStart: 0, selectionEnd: initial.body.length, focus: vi.fn() };
    const submit = vi.fn();
    const app = renderer.createApp({
      render: () => h(WebsiteCandidateDialog, {
        modelValue: true, initial, kinds: ["question", "knowledge"], source: null, saving: false, onSubmit: submit,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    const click = async (key: string) => {
      const [button] = findAll(root, (n) => n.tag === "button" && textOf(n).includes(key));
      (button!.props.onClick as () => void)();
      await flush();
    };
    const inputs = () => findAll(root, (n) => n.tag === "input");
    vi.stubGlobal("document", { getElementById: (id: string) => id.includes("-body-") ? selection : null });
    try {
      await click("imports.splitSelection");
      expect(mocks.messageWarning).toHaveBeenCalled();
      expect(inputs()).toHaveLength(4);
      selection.selectionStart = initial.body.indexOf("需要");
      selection.selectionEnd = initial.body.indexOf("？") + 1;
      await click("imports.splitSelection");
      expect(inputs().map((node) => node.props.value)).toContain("需要预约吗？");
      await click("imports.mergeBack");
      expect(inputs()[1]!.props.value).toBe(initial.body);
      await click("imports.splitSelection");
      const secondTitle = inputs().find((n) => n.props.placeholder && !n.props.value)!;
      (secondTitle.props.onInput as (value: string) => void)("预约");
      const [form] = findAll(root, (n) => n.tag === "form");
      await (form!.props.onSubmit as (event: Event) => Promise<void>)(new Event("submit"));
      expect(submit).toHaveBeenCalledWith([
        { ...initial, body: "票价待核。\n\n请核实证件要求。" },
        { ...initial, title: "预约", body: "需要预约吗？", conditions: "" },
      ]);
      expect(initial.body).toContain("需要预约吗？");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  function renderExtractPage(list: ImportPart[]) {
    mocks.limits.mockResolvedValue({ bytes: 5242880, rows: 5000, suffixes: [".txt"] });
    mocks.files.mockResolvedValue({ list: [{ id: "file", filename: "test.txt" }], total: 1 });
    mocks.fileParts.mockResolvedValue({ list, total: 120, page: 1, pageSize: list.length });
    const app = renderer.createApp({ render: () => h(WebsiteKnowledgeImports) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    return root;
  }

  function makeParts(count: number): ImportPart[] {
    return Array.from({ length: count }, (_, i) => ({
      id: String(i), file_id: "file", ordinal: i + 1, location: "", body: "正文",
      state: "new", warning: "", candidates: [],
    }));
  }

  function extractAllButton(root: HostNode) {
    return findAll(root, (node) => node.tag === "button" && textOf(node).includes("imports.extractAll"))[0];
  }

  it("extracts just the displayed 50 parts in sequential batches, then refreshes once", async () => {
    const list = makeParts(50);
    const root = renderExtractPage(list);
    await flush();
    const first = Promise.withResolvers<{ results: { state: string }[] }>();
    mocks.extractParts.mockResolvedValueOnce(first.promise).mockImplementation(async (_id, ids: string[]) => ({
      results: ids.map(() => ({ state: "done" })),
    }));
    const click = extractAllButton(root)!.props.onClick as () => void;
    click();
    click();
    await flush();
    expect(mocks.extractParts).toHaveBeenCalledTimes(1);
    expect(extractAllButton(root)!.props.disabled).toBe(true);
    expect(textOf(root)).toContain("imports.extractProgress");
    first.resolve({ results: [{ state: "failed" }, { state: "skipped" }, ...list.slice(2, 20).map(() => ({ state: "done" }))] });
    await flush();
    expect(mocks.extractParts.mock.calls).toEqual([0, 20, 40].map((start) =>
      ["file", list.slice(start, start + 20).map((p) => p.id)],
    ));
    expect(mocks.fileParts).toHaveBeenCalledTimes(2);
    expect(mocks.fileParts.mock.calls[1]).toEqual(mocks.fileParts.mock.calls[0]);
    expect(textOf(root)).toContain('extractSummary:{"done":48,"skipped":1,"failed":1}');
  });

  it("includes failed parts without requiring selection and ignores completed, skipped and removed text", async () => {
    const parts = makeParts(5);
    parts[0]!.state = "done";
    parts[1]!.state = "failed";
    parts[2]!.state = "skipped";
    parts[3]!.body = null;
    const root = renderExtractPage(parts);
    await flush();
    mocks.fileParts.mockResolvedValueOnce({ list: [parts[0]], total: 1 });
    mocks.extractParts.mockResolvedValueOnce({ results: [{ state: "done" }, { state: "done" }] });
    const button = extractAllButton(root)!;
    expect(textOf(button)).toContain('"count":2');
    (button.props.onClick as () => void)();
    await flush();
    expect(mocks.extractParts).toHaveBeenCalledExactlyOnceWith("file", ["1", "4"]);
    expect(extractAllButton(root)!.props.disabled).toBe(true);
  });

  it("stops the queue on a request error and refreshes without repeating the failed request", async () => {
    const root = renderExtractPage(makeParts(50));
    await flush();
    mocks.extractParts.mockResolvedValueOnce({ results: makeParts(20).map(() => ({ state: "done" })) })
      .mockRejectedValueOnce(new Error("timeout"));
    (extractAllButton(root)!.props.onClick as () => void)();
    await flush();
    expect(mocks.extractParts).toHaveBeenCalledTimes(2);
    expect(mocks.fileParts).toHaveBeenCalledTimes(2);
    expect(mocks.messageError).toHaveBeenCalledWith("timeout");
    expect(textOf(root)).toContain('"remaining":30');
    expect(extractAllButton(root)!.props.disabled).toBe(false);
  });

  it.each(["draft", "submitted", "approved", "published", "returned", "disabled", "review"] as const)(
    "shows the linked knowledge title, body and %s status without re-extracting the source",
    async (knowledgeState) => {
      const part = makeParts(1)[0]!;
      part.state = "done";
      part.body = "原始片段";
      part.candidates = [{
        id: "linked", part_id: part.id, kind: "knowledge", state: "drafted", knowledgeState,
        version: 2, config_version: 1,
        content: { kind: "knowledge", title: "最新标题", body: "核实后的正文", category: "交通", target: "", field: "", value: "", conditions: "最新条件" },
      }];
      const root = renderExtractPage([part]);
      await flush();
      const text = textOf(root);
      const status = knowledgeState === "draft" ? "candidateStates.drafted" : `websiteKnowledge.states.${knowledgeState}`;
      for (const label of ["原始片段", "最新标题", "核实后的正文", "最新条件", status]) {
        expect(text).toContain(label);
      }
      expect(text).not.toContain("imports.kinds.");
      expect(text.match(/candidateStates\.|websiteKnowledge\.states\./g)).toHaveLength(1);
      expect(mocks.extractParts).not.toHaveBeenCalled();
    },
  );

  it("distinguishes candidate states and stays on imports after saving a knowledge draft", async () => {
    const part: ImportPart = {
      id: "part",
      file_id: "file",
      ordinal: 1,
      location: "行 1",
      body: "测试",
      warning: "",
      state: "done",
      candidates: (["drafted", "saved", "ignored", "pending"] as const).map((state) => ({
        id: state,
        part_id: "part",
        kind: state === "saved" ? "resource" : "question",
        version: 2,
        state,
        config_version: 1,
        content: {
          kind: state === "saved" ? "resource" : "question",
          title: "步行距离",
          body: "说明",
          category: "",
          target: "",
          field: "",
          value: "50米",
          conditions: "",
        },
      })),
    };
    mocks.limits.mockResolvedValue({ bytes: 5242880, rows: 5000, suffixes: [".txt"] });
    mocks.files.mockResolvedValue({
      list: [{ id: "file", filename: "test.txt", created_at: "2026-12-24T00:00:00Z", removed: false }],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    mocks.fileParts.mockResolvedValue({ list: [part], total: 1, page: 1, pageSize: 20, configVersion: 1 });
    mocks.entries.mockResolvedValue({ list: [], total: 0 });
    mocks.decideCandidates.mockResolvedValue({ id: "file", resultId: "draft" });
    const app = renderer.createApp({ render: () => h(WebsiteKnowledgePanel) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const importsTab = () => findAll(root, (n) => n.props.role === "tab" && textOf(n).includes("views.imports"))[0]!;
    (importsTab().props.onClick as () => void)();
    await flush();
    for (const label of ["candidateStates.drafted", "candidateStates.saved", "candidateStates.ignored", "kinds.question"]) {
      expect(textOf(root)).toContain(`websiteKnowledge.imports.${label}`);
    }
    expect(textOf(root).match(/imports\.(kinds|candidateStates)\./g)).toHaveLength(4);
    const checkboxes = findAll(root, (n) => n.tag === "checkbox");
    expect(checkboxes).toHaveLength(1);
    (checkboxes[0]!.props.onToggle as (v: boolean) => void)(true);
    await flush();
    expect(textOf(root)).not.toContain("imports.commitResources");
    const clickButton = async (key: string) => {
      const button = findAll(root, (n) => n.tag === "button" && textOf(n).includes(key))[0]!;
      (button.props.onClick as () => void)();
      await flush();
    };
    await clickButton("imports.mergeToDraft");
    expect(findAll(root, (n) => n.props["data-stub"] === "dialog")).toHaveLength(1);
    mocks.fileParts.mockResolvedValueOnce({
      list: [{ ...part, candidates: part.candidates.map((c) => c.state === "pending" ? { ...c, state: "drafted" } : c) }],
      total: 1, page: 1, pageSize: 20, configVersion: 1,
    });
    await clickButton("common.save");
    expect(mocks.decideCandidates).toHaveBeenCalledWith("file", expect.objectContaining({ action: "draft" }));
    expect(importsTab().props["aria-selected"]).toBe(true);
    expect(mocks.entries).toHaveBeenCalledTimes(1);
    expect(mocks.fileParts).toHaveBeenCalledTimes(2);
    expect(mocks.fileParts.mock.calls[1]).toEqual(mocks.fileParts.mock.calls[0]);
    expect(findAll(root, (n) => n.props["data-stub"] === "dialog" || n.tag === "checkbox")).toHaveLength(0);
  });

  it("counts only draftable candidates and preserves distinct suggestions without repeating conditions", async () => {
    const part = makeParts(1)[0]!;
    part.state = "done";
    part.candidates = (["archive", "resource", "question", "knowledge"] as const).map((kind) => ({
      id: kind, kind, state: "pending", version: 1, config_version: 1, part_id: part.id,
      content: { title: "步行", body: "相同正文", category: "", field: "距离", target: "", value: "50米", conditions: "晴天", kind },
    }));
    const root = renderExtractPage([part]);
    await flush();
    const boxes = findAll(root, (n) => n.tag === "checkbox");
    const click = (i: number) => (boxes[i]!.props.onToggle as (v: boolean) => void)(true);
    click(0);
    click(1);
    await flush();
    const merge = () => findAll(root, (n) => n.tag === "button" && textOf(n).includes("imports.mergeToDraft"))[0]!;
    expect(merge().props.disabled).toBe(true);
    click(2);
    click(3);
    await flush();
    expect(textOf(merge())).toContain('"count":2');
    (merge().props.onClick as () => void)();
    await flush();
    const inputs = findAll(root, (n) => n.tag === "input").map((node) => node.props.value);
    expect(inputs).toContain("晴天");
    expect(inputs).toContain("相同正文\n\n步行 / 距离 / 50米");
    expect(textOf(root)).toContain("imports.deduplicated");
  });

  it("caps candidate batches at 100 and refreshes parts on a manual refresh", async () => {
    const parts = makeParts(5);
    for (const part of parts) {
      part.state = "done";
      part.candidates = Array.from({ length: 21 }, (_, index) => ({
        id: part.id + "-" + index, kind: "knowledge", state: "pending", version: 1, config_version: 1, part_id: part.id,
        content: { kind: "knowledge", title: "提示", body: "示例", category: "", field: "", target: "", value: "", conditions: "" },
      }));
    }
    const root = renderExtractPage(parts);
    await flush();
    for (const box of findAll(root, (n) => n.tag === "checkbox")) (box.props.onToggle as (v: boolean) => void)(true);
    await flush();
    expect(textOf(root)).toContain('mergeToDraft:{"count":100}');
    const toolbar = findAll(root, (n) => n.props.class === "stub-toolbar")[0]!;
    (toolbar.props.onRefresh as () => void)();
    await flush();
    expect(mocks.fileParts).toHaveBeenCalledTimes(2);
  });

  it("merges multiple resource candidates for same target into one consistent batch item and preserves edits on 409", async () => {
    const sharedRecord = {
      id: "66666666-6666-4666-8666-666666666666",
      cityId: "77777777-7777-4777-8777-777777777777",
      type: "station",
      status: "disabled",
      nameZh: "测试站",
      nameEn: "Test Station",
      evidence: { pending: true },
    };
    const part: ImportPart = {
      id: "88888888-8888-4888-8888-888888888888",
      file_id: "99999999-9999-4999-8999-999999999999",
      ordinal: 1,
      location: "行 1",
      body: "测试站信息",
      warning: "",
      state: "done",
      candidates: [
        {
          id: "c1111111-1111-4111-8111-111111111111",
          part_id: "88888888-8888-4888-8888-888888888888",
          kind: "resource",
          version: 1,
          state: "pending",
          config_version: 5,
          content: { kind: "resource", title: "测试站1", body: "说明1", category: "", target: "测试站", field: "nameEn", value: "Updated Station", conditions: "" },
          current: [{ group: "places", record: sharedRecord }],
          comparison: "compare",
        },
        {
          id: "c2222222-2222-4222-8222-222222222222",
          part_id: "88888888-8888-4888-8888-888888888888",
          kind: "resource",
          version: 1,
          state: "pending",
          config_version: 5,
          content: { kind: "resource", title: "测试站2", body: "说明2", category: "", target: "测试站", field: "notes", value: "补充", conditions: "" },
          current: [{ group: "places", record: sharedRecord }],
          comparison: "compare",
        },
      ],
    };

    mocks.limits.mockResolvedValue({ bytes: 5242880, rows: 5000, suffixes: [".txt", ".docx", ".xlsx"] });
    mocks.files.mockResolvedValue({
      list: [{ id: "99999999-9999-4999-8999-999999999999", filename: "test.txt", created_at: "2026-12-24T00:00:00Z", removed: false }],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    mocks.fileParts.mockResolvedValue({
      list: [part],
      total: 1,
      page: 1,
      pageSize: 20,
      configVersion: 5,
    });
    mocks.commitResources.mockRejectedValueOnce(new ApiError("conflict", { code: "CONFLICT", status: 409 }));

    const app = renderer.createApp({ render: () => h(WebsiteKnowledgeImports) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    expect(textOf(root)).toContain("imports.comparisons.compare");
    expect(textOf(root)).not.toContain("imports.candidateStates.pending");
    expect(textOf(root)).not.toContain("imports.commitResources");
    // 勾选同一目标的两条资源候选
    const checkboxes = findAll(root, (n) => n.tag === "checkbox");
    expect(checkboxes.length).toBe(2);
    const toggleFirst = checkboxes[0]!.props.onToggle as (v: boolean) => void;
    toggleFirst(true);
    await flush();
    expect(textOf(root)).toContain("imports.commitResources");
    toggleFirst(false);
    await flush();
    expect(textOf(root)).not.toContain("imports.commitResources");
    toggleFirst(true);
    (checkboxes[1]!.props.onToggle as (v: boolean) => void)(true);
    await flush();

    // 打开批量资源导入弹窗并提交 -> 两个候选合并为一个一致 change，409 后弹窗保持打开并展示冲突提示
    const openBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("commitResources"))[0]!;
    (openBtn.props.onClick as () => void)();
    await flush();

    const findButton = (key: string) => findAll(root, (n) => n.tag === "button" && textOf(n).includes(key))[0]!;
    expect(findButton("confirmBatchCommit").props.disabled).toBe(true);
    expect(textOf(root)).toContain("Test Station");
    (findButton("imports.adopt").props.onClick as () => void)();
    await flush();
    const confirmRow = findAll(root, (n) => n.tag === "checkbox" && textOf(n).includes("imports.checked"))[0]!;
    (confirmRow.props.onToggle as (checked: boolean) => void)(true);
    await flush();
    const confirmBtn = findButton("confirmBatchCommit");
    expect(confirmBtn.props.disabled).toBe(false);
    (confirmBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.commitResources).toHaveBeenCalledTimes(1);
    const callArg = mocks.commitResources.mock.calls[0]![1];
    expect(callArg.items).toHaveLength(2);
    expect(callArg.items[0].change).toEqual(callArg.items[1].change);
    // 409 后弹窗未关闭且显示冲突保留提示
    expect(callArg.items[0].change.record.nameEn).toBe("Updated Station");
    expect(callArg.configVersion).toBe(5);
    expect(textOf(root)).toContain("imports.conflict");
    expect(findButton("confirmBatchCommit")).toBeUndefined();
    expect(findAll(root, (n) => n.props.value === "Updated Station")).toHaveLength(1);
    (findButton("imports.restart").props.onClick as () => void)();
    await flush();
    expect(findButton("confirmBatchCommit").props.disabled).toBe(true);
    expect(mocks.commitResources).toHaveBeenCalledTimes(1);
  });
});
