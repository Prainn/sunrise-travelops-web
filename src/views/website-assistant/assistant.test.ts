/* eslint vue/one-component-per-file: off, vue/require-prop-types: off -- Renderer tests use explicit stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  h,
  nextTick,
  ref,
  type ComponentPublicInstance,
} from "vue";
import type { CatalogPlace } from "@/types/website";
import { ApiErrorCode } from "@/api/error-code";
import { ApiError } from "@/api/request";
import type {
  AssistantFormTask,
  AssistantRecordDetail,
  AssistantRecordSummary,
  AssistantSessionDetail,
  AssistantSettings,
  AssistantTurn,
  AssistantUsageResponse,
  ImportPart,
} from "@/types/website-assistant";
import {
  applySessionMention,
  extractSessionMention,
  formatCnyCost,
  formatCostShare,
  formatCountOrMissing,
  getCitationTarget,
  INVALIDATED_ANSWER_MARKER,
  isValidBailianKey,
  isValidBailianWorkspace,
  parseStructuredAnswer,
  resolveEffectiveRefs,
} from "./assistant-helpers";
import {
  assistantInquiryRevision,
  bumpAssistantWindowGeneration,
  clampFloatingPosition,
  defaultFloatingPosition,
  loadSavedFloatingPosition,
  resetAssistantRuntime,
  saveFloatingPosition,
  setAssistantExplicitSource,
  setAssistantHandoffTask,
  startAssistantInquiry,
  useAssistantRuntime,
} from "./assistant-runtime";

const mocks = vi.hoisted(() => ({
  settings: vi.fn(),
  saveSettings: vi.fn(),
  checkService: vi.fn(),
  usage: vi.fn(),
  limits: vi.fn(),
  files: vi.fn(),
  fileParts: vi.fn(),
  entries: vi.fn(),
  batchEntries: vi.fn(),
  submitEntry: vi.fn(),
  approveEntry: vi.fn(),
  publishEntry: vi.fn(),
  decideCandidates: vi.fn(),
  extractParts: vi.fn(),
  commitResources: vi.fn(),
  sessions: vi.fn(),
  createSession: vi.fn(),
  sessionDetail: vi.fn(),
  intakeRecord: vi.fn(),
  updateSession: vi.fn(),
  deleteSession: vi.fn(),
  sendTurn: vi.fn(),
  stopTurn: vi.fn(),
  feedbackTurn: vi.fn(),
  startForm: vi.fn(),
  getForm: vi.fn(),
  changeForm: vi.fn(),
  confirmForm: vi.fn(),
  owners: vi.fn(),
  inquiries: vi.fn(),
  hasPerm: vi.fn<(perm: string) => boolean>(() => true),
  openInNewTab: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
  messageError: vi.fn(),
  messageBoxConfirm: vi.fn(),
  userInfo: {
    username: "coordinator",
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
    settings: mocks.settings,
    saveSettings: mocks.saveSettings,
    checkService: mocks.checkService,
    usage: mocks.usage,
    limits: mocks.limits,
    files: mocks.files,
    fileParts: mocks.fileParts,
    entries: mocks.entries,
    batchEntries: mocks.batchEntries,
    submitEntry: mocks.submitEntry,
    approveEntry: mocks.approveEntry,
    publishEntry: mocks.publishEntry,
    decideCandidates: mocks.decideCandidates,
    extractParts: mocks.extractParts,
    commitResources: mocks.commitResources,
    sessions: mocks.sessions,
    createSession: mocks.createSession,
    sessionDetail: mocks.sessionDetail,
    intakeRecord: mocks.intakeRecord,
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
    owners: mocks.owners,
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

vi.mock("vue-router", () => ({ useRoute: () => ({ meta: {} }) }));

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
      return h("div", { class: "stub-table", "data-rows": (this.data ?? []).length, rows: this.data }, this.$slots.default?.());
    },
  },
}));

import AssistantFloatingWidget from "./AssistantFloatingWidget.vue";
import AssistantChatDialog from "./AssistantChatDialog.vue";
import AssistantIntakeRecords from "./AssistantIntakeRecords.vue";
import { intakeRows, invalidValues } from "./assistant-records";
import AssistantFormPanel from "./AssistantFormPanel.vue";
import AssistantSettingsCard from "@/views/website-inquiries/ai-reviews/components/AssistantSettingsCard.vue";
import AssistantUsageRecords from "@/views/website-inquiries/ai-reviews/components/AssistantUsageRecords.vue";
import CostOverview from "@/views/website-inquiries/ai-reviews/components/CostOverview.vue";
import WebsiteCandidateDialog from "@/views/resources/website/components/WebsiteCandidateDialog.vue";
import WebsiteKnowledgePanel from "@/views/resources/website/components/WebsiteKnowledgePanel.vue";
import WebsiteKnowledgeImports from "@/views/resources/website/components/WebsiteKnowledgeImports.vue";

interface HostNode {
  tag: string;
  props: Record<string, unknown>;
  text?: string;
  parent?: HostNode;
  children: HostNode[];
  scrollTop?: number;
  scrollHeight?: number;
  clientHeight?: number;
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
    data: () => ({ textarea: { focus: vi.fn(), setSelectionRange: vi.fn() } }),
    methods: { focus: vi.fn() },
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
  app.component("ElDropdown", {
    render(this: ComponentPublicInstance) {
      return h("div", this.$attrs, [this.$slots.default?.(), this.$slots.dropdown?.()]);
    },
  });
  app.component("ElDropdownMenu", passThrough());
  app.component("ElDropdownItem", passThrough("button"));
  app.component("ElIcon", passThrough("i"));
  app.component("ElTag", passThrough("span"));
  app.component("ElSelect", passThrough("select"));
  app.component("ElAutocomplete", { render: () => h("autocomplete") });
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

function makeDraftMessage(turn = makeTurn()) {
  return { turnId: turn.id, role: "user" as const, content: turn.question };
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
        messages: [{ turnId: "11111111-1111-4111-8111-111111111111", role: "user" }],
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
          },
          {
            number: 2,
            depart: "大理",
            via: [],
            end: "丽江",
            overnight: "丽江",
          },
        ],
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

async function selectExistingInquiry(root: HostNode) {
  const select=findAll(root,n=>n.tag==="select" && n.props.placeholder==="websiteAssistant.form.selectInquiryPlaceholder")[0]!;
  (select.props["onUpdate:modelValue"] as (id:string)=>void)("inq");
  await flush();
}

beforeEach(() => {
  vi.clearAllMocks();
  resetAssistantRuntime();
  Object.assign(mocks.userInfo, { username:"coordinator",roles:["COORDINATOR"],scope:"website" });
  mocks.inquiries.mockResolvedValue({list:[{ id:"inq",businessUnit:"website",canEdit:true,canCreateItinerary:true }]});
  mocks.hasPerm.mockReturnValue(true);
  mocks.messageBoxConfirm.mockResolvedValue("confirm");
});

afterEach(() => {
  vi.useRealTimers();
  unmountActive?.();
  unmountActive = null;
});

describe("assistant intake records", () => {
  const summary: AssistantRecordSummary = {
    turnId: "new", seq: 6, attempt: 1, kind: "correct", version: 3,
    recordedAt: "2026-12-30T08:00:00.000Z", saved: false,
  };
  const detail: AssistantRecordDetail = {
    question: "Change day three only", answer: "Preview updated", original: [], stage: "done", saved: null,
    fields: { pax: 2, contactChannel: "Email" },
    before: { pax: 2 },
    rawReply: '{"days":[{"number":3,"transport":[],"guide":"FR","internal":77,"noStay":false}],"pax":null,"hotelStars":4}',
    invalidFields: [{ path: ["days", 0, "internal"], code: "invalid_type" }],
  };

  it("compares by explicit day and keeps false, null, omitted fields and invalid raw values distinct", () => {
    const rows = intakeRows(detail);
    expect(rows.find((r) => r.field === "guide")).toMatchObject({ day: 3, reply: "FR", after: undefined });
    expect(rows.find((r) => r.field === "noStay")?.reply).toBe(false);
    expect(rows.find((r) => r.field === "hotelStars")?.reply).toBe(4);
    expect(rows.find((r) => r.field === "transport")?.reply).toEqual([]);
    expect(rows.find((r) => r.field === "pax")).toMatchObject({ changed: false, reply: null, after: 2 });
    expect(rows.find((r) => r.field === "contactChannel")).toMatchObject({ changed: true, reply: undefined, after: "Email" });
    expect(invalidValues(detail)).toEqual([{ path: "days[0].internal", value: 77, code: "invalid_type" }]);
    expect(intakeRows({ ...detail, rawReply: "not JSON" }).find((r) => r.field === "pax")?.after).toBe(2);
  });

  it("loads just the selected attempt and drops a late response when stepping back", async () => {
    let release!: (data: AssistantRecordDetail) => void;
    mocks.intakeRecord.mockReturnValueOnce(new Promise((resolve) => { release = resolve; }))
      .mockResolvedValueOnce(detail);
    const records = [{ ...summary, attempt: 2 }, summary];
    const app = renderer.createApp({ render: () => h(AssistantIntakeRecords, { sessionId: "session", records }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    expect(mocks.intakeRecord.mock.calls).toEqual([["session", "new", 2]]);
    const previous = findAll(root, (node) => node.tag === "button" && textOf(node).includes("records.previous"))[0]!;
    (previous.props.onClick as () => void)();
    await flush();
    expect(mocks.intakeRecord).toHaveBeenLastCalledWith("session", "new", 1);
    release({ ...detail, question: "stale" });
    await flush();
    expect(textOf(root)).toContain("Change day three only");
    expect(textOf(root)).not.toContain("stale");
    expect(textOf(root)).toContain("days[0].internal");
    (findAll(root, (n) => n.tag === "radio-group")[0]!.props.onSelect as (v: string) => void)("raw");
    await flush();
    expect(textOf(root)).toContain(detail.rawReply);
    expect(mocks.sendTurn).not.toHaveBeenCalled();
    expect(mocks.changeForm).not.toHaveBeenCalled();
  });
});

describe("assistant inquiry creation by current identity", () => {
  afterEach(() => {
    Object.assign(mocks.userInfo, { scope: "website", username: "coordinator", roles: ["COORDINATOR"] });
  });

  it.each([
    ["website", "coordinator", ["COORDINATOR"], true, true],
    ["website", "manager", ["BUSINESS_MANAGER"], true, true],
    ["headquarters", "mango", ["ROOT"], true, true],
    ["headquarters", "murphy", ["BOSS"], true, true],
    ["headquarters", "murphy", ["BOSS"], false, false],
    ["headquarters", "sunrise", ["BOSS"], true, true],
    ["headquarters", "other", ["BOSS"], true, false],
    ["headquarters", "murphy", ["ADMIN"], true, false],
    ["headquarters", "mango", ["ROOT", "BOSS"], true, false],
    ["headquarters", "other", ["ROOT"], true, false],
    ["linxi", "manager", ["BUSINESS_MANAGER"], true, false],
    ["website", "resource", ["RESOURCE_MANAGER"], true, false],
    ["website", "manager", ["BUSINESS_MANAGER"], false, false],
  ] as const)("checks %s %s %j with itinerary permission %s", async (scope, username, roles, allowed, visible) => {
    Object.assign(mocks.userInfo, { scope, username, roles });
    mocks.hasPerm.mockImplementation((key) => key !== "website:itinerary:create" || allowed);
    const session = makeSessionDetail({intakeRecords:[{
      turnId:"original", seq:1, attempt:1, kind:"entry", version:null, recordedAt:"2026-12-30T08:00:00Z", saved:false,
    }]});
    mocks.sessions.mockResolvedValue({ enabled: true, list: [session], total: 1, page: 1, pageSize: 50 });
    mocks.sessionDetail.mockResolvedValue(session);
    useAssistantRuntime().state.dialogOpen = true;
    const app = renderer.createApp({ render: () => h(AssistantChatDialog, { modelValue: true }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();
    const createButton = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.modeAppend"))[0];
    expect(Boolean(createButton)).toBe(visible);
    expect(textOf(root).includes("websiteAssistant.intake.new")).toBe(visible);
    expect(textOf(root).includes("websiteAssistant.records.title")).toBe(visible);
    expect(mocks.intakeRecord).not.toHaveBeenCalled();
    expect(findAll(root, (n) => n.tag === "checkbox")).toHaveLength(0);
    if (!createButton) return;
    expect(createButton.props.disabled).not.toBe(true);
    (createButton.props.onClick as () => void)();
    await flush();
    const boxes = findAll(root, (n) => n.tag === "checkbox");
    expect(boxes).toHaveLength(2);
    const nextButton = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.nextStep"))[0]!;
    expect(nextButton.props.disabled).toBe(true);
    (boxes[0]!.props.onToggle as (value: boolean) => void)(true);
    await flush();
    expect(nextButton.props.disabled).toBe(false);
    expect(mocks.startForm).not.toHaveBeenCalled();
  });

  it("selects replies only when appending to an existing inquiry and hides the composer", async () => {
    const older = makeTurn({ id: "older", seq: 1, question: "Hello, from Australia", answer: "18:30" });
    const latest = makeTurn({ id: "latest", seq: 2, question: "Flight changed to 19:45", answer: "19:45" });
    const session = makeSessionDetail({turns:[older,latest]});
    mocks.sessions.mockResolvedValue({enabled:true,list:[session],total:1});
    mocks.sessionDetail.mockResolvedValue(session);
    const task = makeFormTask();
    task.payload!.corrections = ["两位", "换成法语", "第一天"];
    task.payload!.questionsBefore = { 0: ["几位同行？"], 2: ["改哪天？", "几位同行？"] };
    mocks.startForm.mockResolvedValue(task);
    useAssistantRuntime().state.dialogOpen = true;
    const app=renderer.createApp({render:()=>h(AssistantChatDialog,{modelValue:true})});
    registerStubs(app);
    const root=createHostNode("root");
    app.mount(root);
    unmountActive=()=>app.unmount();
    await flush();
    (findAll(root,n=>n.props["data-stub"]==="dialog")[0]!.props.onOpened as ()=>void)();
    await flush();
    const act=async(key:string,i=0)=>{
      (findAll(root,n=>n.tag==="button" && textOf(n).includes("websiteAssistant.form."+key))[i]!.props.onClick as ()=>void)();
      await flush();
    };
    await act("modeAppend");
    (findAll(root,n=>n.tag==="checkbox")[3]!.props.onToggle as (v:boolean)=>void)(true);
    await flush();
    const boxes=findAll(root,n=>n.tag==="checkbox");
    expect(boxes.map(n=>n.props.checked)).toEqual([false,false,false,true]);
    expect(findAll(root,n=>n.props["aria-label"]==="websiteAssistant.send")).toHaveLength(0);
    expect(textOf(root)).toContain("websiteAssistant.form.onlyReply");
    expect(textOf(root)).toContain("websiteAssistant.form.addOriginals");
    await act("addRound", 1);
    await act("addRound");
    expect(textOf(root)).not.toContain("websiteAssistant.form.onlyReply");
    expect(mocks.startForm).not.toHaveBeenCalled();
    await act("nextStep");
    expect(textOf(root)).toContain("websiteAssistant.form.selectedMessagesCount");
    expect(textOf(root)).toContain("websiteAssistant.form.reviewSources");
    expect(textOf(root)).toContain(latest.answer);
    expect(textOf(root)).not.toContain(older.answer);
    expect(findAll(root,n=>n.props["aria-label"]==="websiteAssistant.send")).toHaveLength(0);
    expect(textOf(root)).toContain("websiteAssistant.form.startCheck");
    await selectExistingInquiry(root);
    await act("startCheck");
    expect(mocks.startForm.mock.calls[0]![0].messages).toEqual([
      {turnId:older.id,role:"user"},{turnId:latest.id,role:"user"},{turnId:latest.id,role:"assistant"},
    ]);
    const sources = findAll(root, n => n.tag === "section" && textOf(n).includes("websiteAssistant.form.reviewSources")).at(-1)!;
    const messages = findAll(sources, n => n.tag === "article").map(textOf);
    expect(messages).toEqual([
      "websiteAssistant.form.userMessage " + task.payload!.original[0],
      "websiteAssistant.form.aiReply 几位同行？",
      "websiteAssistant.form.supplementTitle 两位",
      "websiteAssistant.form.supplementTitle 换成法语",
      "websiteAssistant.form.aiReply 改哪天？\n几位同行？",
      "websiteAssistant.form.supplementTitle 第一天",
    ]);
  });

  it.each([true,false])("starts dedicated intake and revises one form until explicit confirmation, shortcut=%s", async (shortcut) => {
    const empty=makeSessionDetail({intake:true,rounds:0,turns:[]});
    const task=makeFormTask();
    task.payload!.start.guided=true;
    task.payload!.preview.questions=["请补充客源国家或地区。"];
    const incomplete=makeSessionDetail({intake:true,turns:[makeTurn({id:task.id,kind:"form",metrics:{formId:task.id},answer:"旧版本的追问"})],tasks:[task.id]});
    const ready=structuredClone(task);
    ready.state="ready";
    ready.version=2;
    ready.payload!.fields.country="加拿大";
    ready.payload!.preview.issues=[];
    ready.payload!.preview.questions=[];
    const result={inquiryId:"inq",itineraryId:"it",code:"INQ-20261231-01",itineraryCode:"WIT-20261231-01"};
    mocks.sessions.mockResolvedValue({enabled:true,list:[],total:0});
    mocks.createSession.mockResolvedValue(empty);
    mocks.sessionDetail.mockResolvedValueOnce(empty).mockResolvedValueOnce(incomplete).mockResolvedValueOnce({...incomplete,rounds:2}).mockResolvedValue({...incomplete,tasks:[],results:[result],intakeClosed:true});
    mocks.startForm.mockResolvedValueOnce(task);
    mocks.getForm.mockResolvedValueOnce(task).mockResolvedValueOnce(ready);
    mocks.changeForm.mockResolvedValueOnce(ready);
    mocks.confirmForm.mockResolvedValueOnce({...ready,state:"created",result,payload:null});
    if(shortcut) startAssistantInquiry();
    else useAssistantRuntime().state.dialogOpen=true;
    const app=renderer.createApp({ render: () => h(AssistantChatDialog, { modelValue: true }) });
    registerStubs(app);
    const root=createHostNode("root");
    app.mount(root);
    unmountActive=()=>app.unmount();
    await flush();
    (findAll(root,n=>n.props["data-stub"]==="dialog")[0]!.props.onOpened as ()=>void)();
    await flush();
    const click=async(key:string)=>{
      const button=findAll(root,n=>n.tag==="button" && (n.props["aria-label"]===key||textOf(n).includes(key)))[0]!;
      (button.props.onClick as ()=>void)();
      await flush();
    };
    if(!shortcut) await click("websiteAssistant.intake.new");
    expect(mocks.createSession).toHaveBeenCalledWith({intake:true});
    expect(textOf(root)).toContain("websiteAssistant.form.intakeIntro");
    expect(textOf(root)).toContain("websiteAssistant.intake.whatsapp");
    expect(textOf(root)).not.toContain("websiteAssistant.form.modeAppend");
    const type=async(value:string)=>{
      const composer=findAll(root,n=>n.tag==="input"&&n.props.placeholder==="websiteAssistant.form.intakePlaceholder")[0]!;
      (composer.props.onInput as (v:string)=>void)(value);
      await flush();
    };
    const letter="Hi, I'm Lee Sullivan. Two days in Kunming.";
    await type(letter);
    (findAll(root,n=>n.tag==="checkbox")[0]!.props.onToggle as (v:boolean)=>void)(true);
    await click("websiteAssistant.send");
    expect(mocks.startForm).toHaveBeenCalledWith({sessionId:empty.id,requestId:expect.any(String),question:letter,asOriginal:true});
    expect(mocks.sendTurn).not.toHaveBeenCalled();
    expect(textOf(root)).toContain("请补充客源国家或地区。");
    expect(textOf(root)).not.toContain("旧版本的追问");
    expect(textOf(root)).not.toContain("websiteAssistant.intake.confirm");
    expect(textOf(root)).not.toContain("websiteAssistant.intake.whatsapp");
    await type("加拿大");
    await click("websiteAssistant.send");
    expect(mocks.changeForm).toHaveBeenCalledWith(task.id,{version:1,action:"correct",requestId:expect.any(String),note:"加拿大"});
    expect(mocks.startForm).toHaveBeenCalledTimes(1);
    expect(textOf(root)).toContain("加拿大");
    await type("等一下");
    await click("websiteAssistant.intake.confirm");
    expect(mocks.confirmForm).not.toHaveBeenCalled();
    await type("");
    await click("websiteAssistant.intake.confirm");
    expect(mocks.confirmForm).toHaveBeenCalledWith(task.id,ready.version);
    expect(textOf(root)).toContain(result.itineraryCode);
    expect(textOf(root)).not.toContain("websiteAssistant.intake.confirm");
    expect(findAll(root,n=>n.props["aria-label"]==="websiteAssistant.send")).toHaveLength(0);
  });

  it("keeps questions selectable for context and sends only the messages chosen by the planner", async () => {
    const letter = makeTurn({ id: "letter", seq: 1, question: "A trip in May", answer: "Which country?",
      metrics: { entry: true, intake: true, resources: "empty" } });
    const update = makeTurn({ id: "update", seq: 2, question: "From France", answer: "Check the form",
      metrics: { entry: true, intake: true, previewHint: true } });
    const session = makeSessionDetail({ rounds: 2, turns: [letter, update] });
    mocks.sessions.mockResolvedValue({enabled:true,list:[session],total:1});
    mocks.sessionDetail.mockResolvedValue(session);
    mocks.startForm.mockResolvedValue(makeFormTask());
    useAssistantRuntime().state.dialogOpen = true;
    const app=renderer.createApp({render:()=>h(AssistantChatDialog,{modelValue:true})});
    registerStubs(app);
    const root=createHostNode("root");
    app.mount(root);
    unmountActive=()=>app.unmount();
    await flush();
    (findAll(root,n=>n.props["data-stub"]==="dialog")[0]!.props.onOpened as ()=>void)();
    await flush();
    const act=async(key:string,i=0)=>{
      (findAll(root,n=>n.tag==="button" && textOf(n).includes("websiteAssistant.form."+key))[i]!.props.onClick as ()=>void)();
      await flush();
    };
    expect(textOf(root)).not.toContain("websiteAssistant.form.useReply");
    expect(textOf(root)).toContain("websiteAssistant.form.previewHint");
    expect(textOf(root)).not.toContain("websiteAssistant.retrievalStatus.resourcesEmpty");
    expect(findAll(root,n=>n.tag==="button" && textOf(n).includes("websiteAssistant.form.modeAppend"))).toHaveLength(1);
    await act("modeAppend");
    const sources = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form.addRound"));
    expect(sources).toHaveLength(2);
    expect(textOf(sources[0]!)).toContain(letter.question);
    expect(textOf(sources[1]!)).toContain(update.question);
    expect(textOf(root)).toContain(letter.answer);
    expect(textOf(root)).not.toContain(update.answer);
    expect(findAll(root,n=>n.tag==="checkbox").map(n=>n.props.checked)).toEqual([false, false, false]);
    await act("addRound", 1);
    expect(findAll(root,n=>n.tag==="checkbox").map(n=>n.props.checked)).toEqual([false, false, true]);
    await act("addRound");
    await act("nextStep");
    expect(textOf(root)).not.toContain(letter.answer);
    await selectExistingInquiry(root);
    await act("startCheck");
    expect(mocks.startForm.mock.calls[0]![0].messages).toEqual([
      {turnId:letter.id,role:"user"},{turnId:update.id,role:"user"},
    ]);
  });

  it("opens an existing receipt only on demand with no stale action on the old reply",async()=>{
    const result={inquiryId:"inquiry",itineraryId:"draft",code:"INQ-20261230-01",itineraryCode:"WIT-20261230-01",duration:2,startDate:"2027-01-04",serviceDates:["2027-01-04","2027-01-08"]};
    const session = makeSessionDetail({
      results: [result],
      rounds: 3,
      turns: [
        makeTurn({ seq: 1, state: "failed", metrics: { failure: "insufficient_balance" } }),
        makeTurn({ id: "latest", seq: 2 }),
        makeTurn({ id: "form", kind: "form", seq: 3 }),
      ],
    });
    mocks.sessions.mockResolvedValue({enabled:true,list:[session],total:1});
    mocks.sessionDetail.mockResolvedValue(session);
    useAssistantRuntime().state.dialogOpen=true;
    const app=renderer.createApp({render:()=>h(AssistantChatDialog,{modelValue:true})});
    registerStubs(app);
    const root=createHostNode("root");
    app.mount(root);
    unmountActive=()=>app.unmount();
    await flush();
    (findAll(root,n=>n.props["data-stub"]==="dialog")[0]!.props.onOpened as ()=>void)();
    await flush();
    expect(textOf(root)).toContain("websiteAssistant.form.modeAppend");
    expect(textOf(root)).toContain(result.itineraryCode);
    expect(textOf(root)).toContain("websiteAssistant.turnStates.pastNoBalance");
    expect(textOf(root)).not.toContain("websiteAssistant.form.useOriginal");
    expect(textOf(root)).not.toContain("common.retry");
    expect(textOf(root)).toContain("websiteWorkspace.serviceDatesWithCount");
    expect(textOf(root)).toContain("2027-01-08");
    expect(textOf(root)).not.toContain("websiteAssistant.form.useReply");
    expect(mocks.openInNewTab).not.toHaveBeenCalled();
    for (const key of ["openDraftItinerary","openBoundInquiry"]) {
      (findAll(root,n=>n.tag==="button" && textOf(n).includes("websiteAssistant.form."+key))[0]!.props.onClick as ()=>void)();
    }
    expect(mocks.openInNewTab.mock.calls).toEqual([
      [{name:"InquiryItineraries",params:{inquiryId:"inquiry"},query:{module:"website",itineraryId:"draft"}},{reuse:true}],
      [{name:"WebsiteInquiryList",query:{inquiryId:"inquiry"}},{reuse:true}],
    ]);
    expect(mocks.startForm).not.toHaveBeenCalled();
  });

  it.each([false, true])("submits only checked messages in conversation order, include question: %s", async (includeQuestion) => {
    const turn = makeTurn();
    const session = makeSessionDetail({
      turns: [
        turn,
        makeTurn({ id: "invalid", answer: INVALIDATED_ANSWER_MARKER }),
        makeTurn({ id: "form", kind: "form" }),
        makeTurn({ id: "empty", answer: "" }),
      ],
    });
    mocks.sessions.mockResolvedValue({ enabled: true, list: [session], total: 1, page: 1, pageSize: 50 });
    mocks.sessionDetail.mockResolvedValue(session);
    mocks.startForm.mockResolvedValue(makeFormTask());
    useAssistantRuntime().state.dialogOpen = true;
    const app = renderer.createApp({ render: () => h(AssistantChatDialog, { modelValue: true }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();
    const click = async (name: string) => {
      const btn = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + name))[0]!;
      (btn.props.onClick as () => void)();
      await flush();
    };
    await click("modeAppend");
    const checks = findAll(root, n => n.tag === "checkbox");
    expect(checks).toHaveLength(4);
    (checks[1]!.props.onToggle as (v: boolean) => void)(true);
    if (includeQuestion) (checks[0]!.props.onToggle as (v: boolean) => void)(true);
    await flush();
    await click("nextStep");
    expect(textOf(root)).toContain("websiteAssistant.form.aiReply");
    expect(textOf(root).includes("websiteAssistant.form.userMessage")).toBe(includeQuestion);
    await selectExistingInquiry(root);
    await click("startCheck");
    expect(mocks.startForm).toHaveBeenCalledTimes(1);
    expect(mocks.startForm.mock.calls[0]![0].messages).toEqual([
      ...(includeQuestion ? [{ turnId: turn.id, role: "user" }] : []),
      { turnId: turn.id, role: "assistant" },
    ]);
  });

  it.each([true, false])("explains exhausted credit without printing raw errors, then allows manual selection (no credit: %s)", async (noBalance) => {
    const emptySession = makeSessionDetail({ id: "empty-session", rounds: 0, turns: [] });
    const failedTurn = makeTurn({
      id: "turn-failed",
      session_id: "failed-session",
      seq: 1,
      state: "failed",
      answer: "未能完成本轮，请稍后重试",
      metrics: noBalance ? { failure: "insufficient_balance" } : {},
      attempts: 1,
    });
    const failedSession = makeSessionDetail({ id: "failed-session", rounds: 1, turns: [failedTurn] });
    mocks.sessions.mockResolvedValue({
      enabled: true,
      list: [emptySession, failedSession],
      total: 2,
      page: 1,
      pageSize: 50,
    });
    mocks.sessionDetail
      .mockResolvedValueOnce(emptySession)
      .mockResolvedValueOnce(failedSession);
    useAssistantRuntime().state.dialogOpen = true;
    const app = renderer.createApp({ render: () => h(AssistantChatDialog, { modelValue: true }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();

    // 空新会话不展示多余引导提示，无可选消息时不显示追加入口
    expect(textOf(root)).not.toContain("websiteAssistant.emptyTurnsHint");
    const emptyCreateBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.modeAppend"))[0]!;
    expect(emptyCreateBtn).toBeUndefined();

    // 切换到失败轮次：仅显示失败状态与重试按钮，不重复输出冗长失败正文
    const sessionItems = findAll(root, (n) => String(n.props.class ?? "").includes("assistant-session-item"));
    (sessionItems[1]!.props.onClick as () => void)();
    await flush();
    expect(textOf(root)).toContain(noBalance ? "websiteAssistant.turnStates.noBalance" : "websiteAssistant.turnStates.failed");
    expect(textOf(root)).not.toContain("未能完成本轮，请稍后重试");
    const retryBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("common.retry"))[0]!;
    expect(retryBtn).toBeDefined();

    const useOriginal = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.modeAppend"))[0]!;
    (useOriginal.props.onClick as () => void)();
    await flush();
    (findAll(root,n=>n.tag==="checkbox")[0]!.props.onToggle as (v:boolean)=>void)(true);
    await flush();
    expect(findAll(root, (n) => n.tag === "checkbox").map((n) => n.props.checked)).toEqual([true]);
    expect(textOf(root)).not.toContain("common.retry");
    expect(textOf(root)).not.toContain("websiteAssistant.form.useOriginal");
    expect(mocks.startForm).not.toHaveBeenCalled();
    const cancelBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("common.cancel"))[0]!;
    (cancelBtn.props.onClick as () => void)();
    await flush();
    expect(findAll(root, (n) => n.tag === "checkbox")).toHaveLength(0);
  });

  it.each(["append", "source"])("keeps assignment separate from task ownership in %s mode", async (mode) => {
    Object.assign(mocks.userInfo, { scope: "headquarters", username: "mango", roles: ["ROOT"] });
    useAssistantRuntime().state.dialogOpen = true;
    if (mode === "source") setAssistantExplicitSource({ channel: "whatsapp", id: "wa", version: 2 });
    mocks.owners.mockResolvedValue([{ id: "other", name: "Coordinator" }]);
    mocks.inquiries.mockResolvedValue({ list: [{ id: "inq", businessUnit: "website", canEdit: true, canCreateItinerary: true }] });
    mocks.startForm.mockResolvedValue(makeFormTask());
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, { sessionId: "s", sessionReadOnly: false, selectedMessages: [makeDraftMessage()], task: null }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const check = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.startCheck"))[0]!;
    expect(check.props.disabled).toBe(true);
    expect(mocks.owners).not.toHaveBeenCalled();
    await selectExistingInquiry(root);
    if (mode === "source") {
      (findAll(root, (n) => n.tag === "checkbox")[0]!.props.onToggle as (v: boolean) => void)(true);
    }
    await flush();
    expect(check.props.disabled).toBe(false);
    (check.props.onClick as () => void)();
    await flush();
    const request = mocks.startForm.mock.calls[0]![0];
    expect(request.ownerId).toBeUndefined();
    expect(request.inquiryId).toBe("inq");
    expect(request.source?.id).toBe(mode === "source" ? "wa" : undefined);
  });
});

describe("assistant helpers & runtime security invariants", () => {
  it("parses untrusted text into fact/experience/pending sections without interpreting HTML", () => {
    const raw =
      "资源事实：<script>alert(1)</script> 开放时间 08:30-17:30\n计调经验：早出发避峰\n待核事项：核对电瓶车价格";
    const sections = parseStructuredAnswer(raw);
    expect(sections.map((s) => s.kind)).toEqual(["fact", "experience", "pending"]);
    expect(sections[0]!.lines[0]).toContain("<script>alert(1)</script>");
    expect(parseStructuredAnswer(raw, "经验：早")[1]!.lines).toEqual(["计调经验：早出发避峰"]);
  });

  it("blocks jumping to invalidated, expired, uncited, or unauthorized citations", () => {
    const validTurn = makeTurn();
    const citedSrc = validTurn.sources[0]!;
    const perms = ["website:knowledge:list", "website:config:list"];

    expect(getCitationTarget(citedSrc, validTurn, perms, "2026-12-24")).toEqual({
      name: "WebsiteResources",
      query: { tab: "knowledge", entryId: citedSrc.id, sourceVersion: "1" },
    });
    const attraction = { ...citedSrc, kind: "attraction", title: "松赞林寺", verified: false };
    expect(getCitationTarget(attraction, validTurn, perms, "2026-12-24")?.query).toEqual({
      tab: "attractions", keyword: attraction.title, attractionId: attraction.id, sourceVersion: "1",
    });
    expect(getCitationTarget({ ...citedSrc, kind: "journey" }, validTurn, perms, "2026-12-24")?.query)
      .toMatchObject({ tab: "routes", view: "journeys" });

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

  it("validates dotted Bailian keys, rejects masked values, and distinguishes zero vs missing usage", () => {
    expect(isValidBailianKey("sk-synthetic.workspace.mock")).toBe(true);
    expect(isValidBailianKey("••••mock")).toBe(false);
    expect(isValidBailianKey("sk-short")).toBe(false);
    expect(isValidBailianWorkspace("ws-abc1234")).toBe(true);
    expect(isValidBailianWorkspace("invalid-ws")).toBe(false);

    expect(formatCountOrMissing(0)).toBe("0");
    expect(formatCountOrMissing(null)).toBe("-");
    expect(formatCountOrMissing(undefined)).toBe("-");
    expect(formatCnyCost("0").display).toBe("RMB 0.00");
    expect(formatCnyCost(null).display).toBe("-");
    expect(formatCnyCost("0.000525")).toEqual({
      display: "RMB 0.00",
      exact: "RMB 0.000525",
      isSmall: true,
    });
    expect(formatCostShare("1.00", "2.00", 0, 0)).toBe("50.0%");
    expect(formatCostShare("1.00", "2.00", 1, 0)).toBe("-");
  });

  it("clamps floating widget inside viewport and resets all in-memory state on account switch/logout", () => {
    const bounds = { left: 54, top: 0, bottom: 1161 };
    const saved = { x: 240, y: 580 };
    expect(clampFloatingPosition(saved, 1011, 1225, 60, 16, bounds, true)).toEqual({x:70, y:1085});
    expect(clampFloatingPosition(saved, 1011, 1225, 60, 16, bounds)).toEqual(saved);
    expect(clampFloatingPosition({ x: 735, y: 573 }, 1011, 1225, 60, 16, bounds, true)).toEqual({x:735, y:573});
    expect(defaultFloatingPosition(1280, 800)).toEqual({ x: 16, y: 724 });
    expect(clampFloatingPosition({ x: 0, y: 1250 }, 1011, 1225, 60, 16, { left: 54, top: 0, bottom: 1161 })).toEqual({x:70,y:1085});
    expect(clampFloatingPosition({ x: 1, y: 1 }, 1280, 720, 60, 16, { left: 224, top: 80 })).toEqual({x:240,y:96});
    expect(clampFloatingPosition({ x: 2000, y: 2000 }, 375, 667)).toEqual({ x: 299, y: 591 });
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
    button.getBoundingClientRect = () => ({ left: 100, top: 100, width: 60, height: 60 });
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

  it("renders blinking mascot avatar with reduced-motion static fallback on floating trigger", async () => {
    const app = renderer.createApp({ render: () => h(AssistantFloatingWidget) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const button = findAll(root, (n) => n.tag === "button")[0]!;
    const source = findAll(button, (n) => n.tag === "source")[0]!;
    const img = findAll(button, (n) => n.tag === "img")[0]!;

    expect(button.props["aria-label"]).toBe("websiteAssistant.triggerAriaLabel");
    expect(source.props.media).toBe("(prefers-reduced-motion: reduce)");
    expect(String(source.props.srcset)).toContain("xiaoxi.webp");
    expect(String(img.props.src)).toContain("xiaoxi-blink.webp");
    expect(img.props.alt).toBe("");
    expect(img.props.draggable).toBe("false");
    expect(textOf(root)).not.toContain("小熹");
  });

  it("transitions active turn avatar from search to writing to static without remounting, and keeps history static", async () => {
    vi.useFakeTimers();
    const doneTurn = makeTurn({ id: "turn-done", seq: 1, state: "done", metrics: { stage: "answer" } });
    const failedTurn = makeTurn({ id: "turn-failed", seq: 2, state: "failed", metrics: { stage: "answer" } });
    const stoppedTurn = makeTurn({ id: "turn-stopped", seq: 3, state: "stopped", metrics: { stage: "answer" } });
    const searchingTurn = makeTurn({
      id: "turn-running",
      seq: 4,
      state: "running",
      answer: "",
      metrics: { stage: "search", resources: true },
    });
    const sessionSearching1 = makeSessionDetail({
      rounds: 4,
      turns: [doneTurn, failedTurn, stoppedTurn, searchingTurn],
    });
    const sessionSearching2 = makeSessionDetail({
      rounds: 4,
      turns: [
        doneTurn,
        failedTurn,
        stoppedTurn,
        { ...searchingTurn, metrics: { stage: "search", resources: true, knowledge: true } },
      ],
    });
    const sessionAnswering1 = makeSessionDetail({
      rounds: 4,
      turns: [
        doneTurn,
        failedTurn,
        stoppedTurn,
        { ...searchingTurn, answer: "部分回答", metrics: { stage: "answer", resources: "found", knowledge: "found" } },
      ],
    });
    const sessionDone = makeSessionDetail({
      rounds: 4,
      turns: [
        doneTurn,
        failedTurn,
        stoppedTurn,
        { ...searchingTurn, state: "done", answer: "完整回答", metrics: { stage: "answer", resources: "found", knowledge: "found" } },
      ],
    });
    const directAnswerSession = makeSessionDetail({
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      title: "直接生成会话",
      rounds: 1,
      turns: [
        makeTurn({
          id: "turn-direct-answer",
          session_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          seq: 1,
          state: "running",
          answer: "",
          metrics: { stage: "answer" },
        }),
      ],
    });

    mocks.sessions.mockResolvedValue({
      enabled: true,
      list: [sessionSearching1, directAnswerSession],
      total: 2,
      page: 1,
      pageSize: 50,
    });
    mocks.sessionDetail
      .mockResolvedValueOnce(sessionSearching1)
      .mockResolvedValueOnce(sessionSearching2)
      .mockResolvedValueOnce(sessionAnswering1)
      .mockResolvedValueOnce(sessionDone)
      .mockResolvedValueOnce(directAnswerSession);

    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    runtime.state.selectedSessionId = sessionSearching1.id;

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

    const pictures = () => findAll(root, (n) => n.tag === "picture");
    expect(pictures()).toHaveLength(4);

    // 历史消息（done/failed/stopped，即便 stage 仍为 answer）均保持静态头像
    for (let i = 0; i < 3; i += 1) {
      const pic = pictures()[i]!;
      const src = findAll(pic, (n) => n.tag === "source")[0]!;
      const img = findAll(pic, (n) => n.tag === "img")[0]!;
      expect(String(src.props.srcset)).toContain("xiaoxi.webp");
      expect(String(img.props.src)).toContain("xiaoxi.webp");
    }

    // 当前轮检索阶段显示翻书动画，减少动态效果显示静态阅读图
    const runningImgBeforePoll = findAll(pictures()[3]!, (n) => n.tag === "img")[0]!;
    const runningSrcBeforePoll = findAll(pictures()[3]!, (n) => n.tag === "source")[0]!;
    expect(String(runningSrcBeforePoll.props.srcset)).toContain("xiaoxi-reading.webp");
    expect(String(runningImgBeforePoll.props.src)).toContain("xiaoxi-turn.webp");
    expect(runningImgBeforePoll.props.alt).toBe("");
    expect(runningImgBeforePoll.props.draggable).toBe("false");

    // 第一次轮询仍处于 search 阶段：复用同一 <img> 节点引用（不重建/重启图片）
    await vi.advanceTimersByTimeAsync(2000);
    await flush();
    const runningImgAfterPoll = findAll(pictures()[3]!, (n) => n.tag === "img")[0]!;
    expect(runningImgAfterPoll).toBe(runningImgBeforePoll);
    expect(String(runningImgAfterPoll.props.src)).toContain("xiaoxi-turn.webp");

    // 第二次轮询进入 answer 阶段（含部分回答）：切为写字动效，减少动态效果切为持笔静态图，且复用同一图片节点
    await vi.advanceTimersByTimeAsync(2000);
    await flush();
    const runningImgOnAnswer = findAll(pictures()[3]!, (n) => n.tag === "img")[0]!;
    const runningSrcOnAnswer = findAll(pictures()[3]!, (n) => n.tag === "source")[0]!;
    expect(runningImgOnAnswer).toBe(runningImgBeforePoll);
    expect(String(runningSrcOnAnswer.props.srcset)).toContain("xiaoxi-writing.webp");
    expect(String(runningImgOnAnswer.props.src)).toContain("xiaoxi-write.webp");

    // 第三次轮询进入 done 状态：立即恢复静态头像（即使 stage 仍为 answer）
    await vi.advanceTimersByTimeAsync(2000);
    await flush();
    const runningImgOnDone = findAll(pictures()[3]!, (n) => n.tag === "img")[0]!;
    const runningSrcOnDone = findAll(pictures()[3]!, (n) => n.tag === "source")[0]!;
    expect(runningImgOnDone).toBe(runningImgBeforePoll);
    expect(String(runningSrcOnDone.props.srcset)).toContain("xiaoxi.webp");
    expect(String(runningImgOnDone.props.src)).toContain("xiaoxi.webp");

    // 切换到跳过检索直接生成答案的会话：直接展示写字动效 / 持笔静态图
    const sessionItems = findAll(root, (n) => String(n.props.class ?? "").includes("assistant-session-item"));
    expect(sessionItems).toHaveLength(2);
    (sessionItems[1]!.props.onClick as () => void)();
    await flush();
    expect(pictures()).toHaveLength(1);
    expect(String(findAll(pictures()[0]!, (n) => n.tag === "source")[0]!.props.srcset)).toContain("xiaoxi-writing.webp");
    expect(String(findAll(pictures()[0]!, (n) => n.tag === "img")[0]!.props.src)).toContain("xiaoxi-write.webp");

    // 生成答案阶段点击停止：状态变为 stopped（即便 stage 仍为 answer）后立即停笔恢复静态头像
    mocks.stopTurn.mockResolvedValueOnce({ id: "turn-direct-answer" });
    mocks.sessionDetail.mockResolvedValueOnce({
      ...directAnswerSession,
      turns: [
        {
          ...directAnswerSession.turns[0]!,
          state: "stopped",
          answer: "已停止生成",
          metrics: { stage: "answer" },
        },
      ],
    });
    const stopBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.stopWaiting"))[0]!;
    (stopBtn.props.onClick as () => void)();
    await flush();
    expect(mocks.stopTurn).toHaveBeenCalledWith(directAnswerSession.id, "turn-direct-answer");
    expect(String(findAll(pictures()[0]!, (n) => n.tag === "source")[0]!.props.srcset)).toContain("xiaoxi.webp");
    expect(String(findAll(pictures()[0]!, (n) => n.tag === "img")[0]!.props.src)).toContain("xiaoxi.webp");
    expect(textOf(root)).not.toContain("小熹");
  });

  it("scrolls messages to the bottom on open and after sending a message", async () => {
    const initial = makeSessionDetail();
    const afterSend = makeSessionDetail({
      rounds: 2,
      turns: [
        makeTurn({ id: "turn-1", seq: 1 }),
        makeTurn({ id: "turn-2", seq: 2, question: "新问题", answer: "新答复" }),
      ],
    });
    mocks.sessions.mockResolvedValue({
      enabled: true,
      list: [initial],
      total: 1,
      page: 1,
      pageSize: 50,
    });
    mocks.sessionDetail.mockResolvedValue(initial);
    mocks.sendTurn.mockResolvedValueOnce(afterSend);

    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    runtime.state.selectedSessionId = initial.id;

    const app = renderer.createApp({
      render: () => h(AssistantChatDialog, { modelValue: true }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    const messagesEl = findAll(root, (n) => String(n.props.class ?? "").includes("assistant-messages"))[0]!;
    messagesEl.scrollTop = 0;
    messagesEl.scrollHeight = 1200;
    messagesEl.clientHeight = 500;

    // 打开弹窗后自动滚到底部
    const dialog = findAll(root, (n) => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();
    expect(messagesEl.scrollTop).toBe(1200);

    // 模拟用户先向上滚动，再发送新消息 -> 发送并收到答复后自动滚回最新底部
    messagesEl.scrollTop = 100;
    messagesEl.scrollHeight = 1800;
    const composer = findAll(
      root,
      (n) => n.tag === "input" && String(n.props.placeholder).startsWith("websiteAssistant.inputPlaceholder"),
    )[0]!;
    (composer.props.onInput as (val: string) => void)("新问题");
    await flush();
    const sendBtn = findAll(root, (n) => n.tag === "button" && n.props["aria-label"] === "websiteAssistant.send")[0]!;
    (sendBtn.props.onClick as () => void)();
    await flush();
    expect(messagesEl.scrollTop).toBe(1800);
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
      expect(useAssistantRuntime().state.position).toEqual({ x: 1204, y: 724 });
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

    const composer = () => findAll(
      root,
      (n) => n.tag === "input" && String(n.props.placeholder).startsWith("websiteAssistant.inputPlaceholder"),
    )[0];
    const type = async (text: string) => {
      (composer()!.props.onInput as (val: string) => void)(text);
      await vi.advanceTimersByTimeAsync(300);
      await flush();
    };
    const press = async (key: string, mods: Partial<KeyboardEvent> = {}) => {
      const preventDefault = vi.fn();
      const stopPropagation = vi.fn();
      (composer()?.props.onKeydown as ((event: Partial<KeyboardEvent>) => void) | undefined)?.({
        key,
        preventDefault,
        stopPropagation,
        ...mods,
      });
      await flush();
      return { preventDefault, stopPropagation };
    };
    const options = () => findAll(root, (n) => n.props.role === "option");
    return { runtime, root, composer, type, press, options };
  }

  it("uses Enter for newline and Cmd/Ctrl+Enter to send with platform-adapted shortcut hints", async () => {
    const prevNav = globalThis.navigator;
    const setPlatform = (platform: string) => {
      Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: { userAgentData: { platform }, platform, userAgent: platform },
      });
    };
    try {
      setPlatform("macOS");
      const macSession = makeSessionDetail();
      const mac = await openMentions(macSession);
      expect(mac.composer()?.props.placeholder).toBe("websiteAssistant.inputPlaceholder");
      expect(textOf(mac.root)).toContain('websiteAssistant.inputHint:{"shortcut":"⌘+Enter"}');
      const macSendBtn = findAll(
        mac.root,
        (n) => n.tag === "button" && n.props["aria-label"] === "websiteAssistant.send",
      )[0]!;
      expect(macSendBtn.props.title).toBe(
        'websiteAssistant.sendWithShortcut:{"shortcut":"⌘+Enter"}',
      );

      await mac.type("多行\n问题");
      const enterRes = await mac.press("Enter");
      expect(enterRes.preventDefault).not.toHaveBeenCalled();
      expect(mocks.sendTurn).not.toHaveBeenCalled();

      const composingRes = await mac.press("Enter", { metaKey: true, isComposing: true });
      expect(composingRes.preventDefault).not.toHaveBeenCalled();
      expect(mocks.sendTurn).not.toHaveBeenCalled();

      const cmdEnterRes = await mac.press("Enter", { metaKey: true });
      expect(cmdEnterRes.preventDefault).toHaveBeenCalledTimes(1);
      expect(mocks.sendTurn).toHaveBeenCalledTimes(1);

      unmountActive?.();
      unmountActive = null;
      resetAssistantRuntime();
      mocks.sendTurn.mockClear();

      setPlatform("Windows");
      const winSession = makeSessionDetail();
      const win = await openMentions(winSession);
      expect(win.composer()?.props.placeholder).toBe("websiteAssistant.inputPlaceholder");
      expect(textOf(win.root)).toContain('websiteAssistant.inputHint:{"shortcut":"Ctrl+Enter"}');
      const winSendBtn = findAll(
        win.root,
        (n) => n.tag === "button" && n.props["aria-label"] === "websiteAssistant.send",
      )[0]!;
      expect(winSendBtn.props.title).toBe(
        'websiteAssistant.sendWithShortcut:{"shortcut":"Ctrl+Enter"}',
      );

      await win.type("Windows 发送");
      const winEnterRes = await win.press("Enter");
      expect(winEnterRes.preventDefault).not.toHaveBeenCalled();
      expect(mocks.sendTurn).not.toHaveBeenCalled();

      const ctrlEnterRes = await win.press("Enter", { ctrlKey: true });
      expect(ctrlEnterRes.preventDefault).toHaveBeenCalledTimes(1);
      expect(mocks.sendTurn).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(globalThis, "navigator", {
        configurable: true,
        value: prevNav,
      });
    }
  });

  it("continues a filtered list without repeating a session that moved between pages", async () => {
    const first = makeSessionDetail();
    const next = makeSessionDetail({ id: "another" });
    const { root } = await openMentions(first);
    const field = findAll(root, n => n.props.placeholder === "websiteAssistant.searchSessionsPlaceholder")[0]!;
    mocks.sessions.mockResolvedValueOnce({ enabled: true, list: [first], page: 1, pageSize: 1, total: 2 });
    (field.props.onInput as (v: string) => void)("丽江");
    await vi.advanceTimersByTimeAsync(300);
    await flush();
    const more = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.mentionMore"))[0]!;
    mocks.sessions.mockResolvedValueOnce({ enabled: true, list: [first, next], page: 2, pageSize: 1, total: 2 });
    (more.props.onClick as () => void)();
    await flush();
    expect(mocks.sessions).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: "丽江", page: 2 }));
    expect(findAll(root, n => String(n.props.class).includes("assistant-session-item"))).toHaveLength(2);
  });

  it("highlights literal matches and jumps to the earliest reply on every result click", async () => {
    const result = makeSessionDetail({
      title: "A+B? day trips",
      turns: [
        makeTurn({ id: "one", question: "Day 1", answer: "建议：a+b? day 1" }),
        makeTurn({ id: "two", question: "A+B? day 2" }),
      ],
    });
    const { root } = await openMentions(result);
    const field = findAll(root, n => n.props.placeholder === "websiteAssistant.searchSessionsPlaceholder")[0]!;
    const messages = findAll(root, n => String(n.props.class).includes("assistant-messages"))[0]!;
    const scrollIntoView = vi.fn();
    Object.assign(messages, {
      querySelector: (selector: string) => {
        const first = findAll(messages, n => n.tag === selector)[0];
        return first && { scrollIntoView: () => scrollIntoView(textOf(first)) };
      },
    });
    mocks.sessions.mockResolvedValueOnce({ enabled: true, list: [{ ...result, searchSnippet: "a+b? day 1" }] });
    (field.props.onInput as (v: string) => void)(" A+B? ");
    await vi.advanceTimersByTimeAsync(300);
    await flush();
    expect(mocks.sessions).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: "A+B?" }));
    const item = findAll(root, n => String(n.props.class).includes("assistant-session-item"))[0]!;
    expect(findAll(item, n => n.tag === "mark").map(textOf)).toEqual(["A+B?", "a+b?"]);
    expect(findAll(messages, n => n.tag === "mark").map(textOf)).toEqual(["a+b?", "A+B?"]);
    for (let i = 0; i < 2; i++) {
      (item.props.onClick as () => void)();
      await flush();
    }
    expect(scrollIntoView.mock.calls).toEqual([["a+b?"], ["a+b?"]]);
    mocks.sessions.mockResolvedValueOnce({ enabled: true, list: [result] });
    (field.props.onInput as (v: string) => void)("");
    await vi.advanceTimersByTimeAsync(300);
    await flush();
    expect(findAll(root, n => n.tag === "mark")).toHaveLength(0);
  });

  it("cannot send a new session's draft to a stale detail while switching or after failure", async () => {
    const first = makeSessionDetail();
    const next = makeSessionDetail({ id: "other" });
    const { root, runtime, press } = await openMentions(first, [first, next]);
    runtime.setDraft(next.id, "B only");
    let fail!: (cause: Error) => void;
    mocks.sessionDetail.mockReturnValueOnce(new Promise((_, reject) => { fail = reject; }));
    const items = findAll(root, (node) => String(node.props.class).includes("assistant-session-item"));
    (items[1]!.props.onClick as () => void)();
    await press("Enter", { metaKey: true });
    fail(new Error("offline"));
    await flush();
    await press("Enter", { metaKey: true });
    expect(mocks.sendTurn).not.toHaveBeenCalled();
    expect(runtime.getDraft(next.id)).toBe("B only");
    mocks.sessionDetail.mockResolvedValueOnce(next);
    (items[1]!.props.onClick as () => void)();
    await flush();
    await press("Enter", { ctrlKey: true });
    expect(mocks.sendTurn).toHaveBeenCalledWith(next.id, expect.objectContaining({ question: "B only" }));
  });

  it.each([false, true])("keeps edits made while waiting for a reply, timeout=%s", async (timeout) => {
    const current = makeSessionDetail();
    const { composer, type, press, runtime } = await openMentions(current);
    let finish!: () => void;
    mocks.sendTurn.mockImplementationOnce((_id, payload) => new Promise((resolve, reject) => {
      const after = makeSessionDetail({ turns: [makeTurn({ id: payload.requestId })] });
      mocks.sessionDetail.mockResolvedValueOnce(after);
      finish = () => timeout
        ? reject(new ApiError("timeout", { code: ApiErrorCode.REQUEST_TIMEOUT }))
        : resolve(after);
    }));
    await type("first");
    await press("Enter", { metaKey: true });
    expect(composer()?.props.value).toBe("");
    await type("second");
    finish();
    await flush();
    expect(runtime.getDraft(current.id)).toBe("second");
  });

  it.each(["", "下一条"])("restores a rejected message only if the input is still empty (%s)", async (next) => {
    const { composer, type, press } = await openMentions(makeSessionDetail());
    let fail!: () => void;
    mocks.sendTurn.mockImplementationOnce(() => new Promise((_, reject) => {
      fail = () => reject(new Error("offline"));
    }));
    await type(" 推荐一下大理的 ");
    await press("Enter", { ctrlKey: true });
    expect(composer()?.props.value).toBe("");
    if (next) await type(next);
    fail();
    await flush();
    expect(composer()?.props.value).toBe(next || " 推荐一下大理的 ");
  });

  it("does not clear identical new text or restore an accepted turn after a network failure", async () => {
    const { composer, type, press } = await openMentions(makeSessionDetail());
    let fail!: () => void;
    mocks.sendTurn.mockImplementationOnce((_id, payload) => new Promise((_, reject) => {
      mocks.sessionDetail.mockResolvedValueOnce(makeSessionDetail({ turns: [makeTurn({ id: payload.requestId })] }));
      fail = () => reject(new Error("offline"));
    }));
    await type("大理");
    await press("Enter", { metaKey: true });
    await type("大理");
    await vi.advanceTimersByTimeAsync(2000);
    expect(composer()?.props.value).toBe("大理");
    await type("");
    fail();
    await flush();
    expect(composer()?.props.value).toBe("");
  });

  it("leaves the next draft intact when retrying a failed turn", async () => {
    const turn = makeTurn({ state: "failed" });
    const { root, type, composer } = await openMentions(makeSessionDetail({ turns: [turn] }));
    await type("下一条");
    const retry = findAll(root, n => n.tag === "button" && textOf(n).includes("common.retry"))[0]!;
    (retry.props.onClick as () => void)();
    await flush();
    expect(mocks.sendTurn).toHaveBeenCalledWith(turn.session_id, expect.objectContaining({ retry: true, question: turn.question }));
    expect(composer()?.props.value).toBe("下一条");
  });

  it("recovers sending after the window closes during a request", async () => {
    const current = makeSessionDetail();
    const { root, type, press, runtime } = await openMentions(current);
    let finish!: (detail: AssistantSessionDetail) => void;
    mocks.sendTurn.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    await type("first");
    await press("Enter", { metaKey: true });
    const dialog = findAll(root, (node) => node.props["data-stub"] === "dialog")[0]!;
    runtime.state.dialogOpen = false;
    (dialog.props.onClosed as () => void)();
    finish(current);
    await flush();
    mocks.sessions.mockResolvedValueOnce({ enabled: true, list: [current], total: 1 });
    runtime.state.dialogOpen = true;
    (dialog.props.onOpened as () => void)();
    await flush();
    await type("next");
    await press("Enter", { ctrlKey: true });
    expect(mocks.sendTurn).toHaveBeenCalledTimes(2);
  });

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
  it("offers a revised source excerpt for comparison and only replaces the text when selected", async () => {
    const task = makeFormTask({ state: "ready" });
    const payload = task.payload!;
    const short = "D1 昆明，D2 大理。";
    const full = "Hello.\r\n" + short + "\r\nThank you.";
    const prefix = "客户邮件\n";
    payload.preview.issues = [];
    payload.original = [prefix + full + "\n计调补充"];
    payload.fields.originalMessage = short;
    payload.letterOptions = [{ id: 1, start: prefix.length, end: prefix.length + full.length }];
    mocks.changeForm.mockResolvedValue({ ...task, version: 2 });
    const app = renderer.createApp({ render: () => h(AssistantFormPanel, {
      task, sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [],
    }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const click = async (name: string) => {
      const button = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + name))[0]!;
      expect(button.props.disabled).toBeFalsy();
      (button.props.onClick as () => void)();
      await flush();
    };
    await click("compareLetter");
    const dialog = findAll(root, n => n.props["data-stub"] === "dialog")[0]!;
    (dialog.props.onOpened as () => void)();
    await flush();
    expect(textOf(dialog)).toContain("Thank you.");
    expect(payload.fields.originalMessage).toBe(short);
    await click("replaceLetter");
    expect(mocks.changeForm).not.toHaveBeenCalled();
    await click("submitSupplement");
    const sent = mocks.changeForm.mock.calls[0]![1];
    expect(sent.patch).toEqual({ originalMessage: full });
    expect(sent.note).toBeUndefined();
    expect(mocks.sendTurn).not.toHaveBeenCalled();
    expect(mocks.confirmForm).not.toHaveBeenCalled();
  });

  it("can review a cleared overnight city, undo its restore and submit just that day's edit without touching the questions", async () => {
    const task = makeFormTask({ state: "ready" });
    const payload = task.payload!;
    payload.preview.questions = ["Which train?", "Which train?"];
    payload.preview.issues = [];
    payload.fields.days![0]!.overnight = "";
    payload.previousFields = structuredClone(payload.fields);
    payload.previousFields.days![0]!.overnight = "大理";
    mocks.changeForm.mockResolvedValue({ ...task, version: 2 });
    const app = renderer.createApp({ render: () => h(AssistantFormPanel, {
      task, sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [],
    }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const action = async (name: string) => {
      const node = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + name))[0]!;
      (node.props.onClick as () => void)();
      await flush();
    };
    expect(textOf(root).split("Which train?")).toHaveLength(3);
    await action("restoreValue");
    expect(textOf(root)).toContain("websiteAssistant.form.valueRestored");
    await action("undoRestore");
    expect(textOf(root)).toContain("websiteAssistant.form.confirmCreate");
    await action("restoreValue");
    await action("submitSupplement");
    expect(mocks.changeForm).toHaveBeenCalledTimes(1);
    const sent = mocks.changeForm.mock.calls[0]![1];
    expect(sent.patch).toEqual({ days: [payload.previousFields.days![0]] });
    expect(sent.note).toBeUndefined();
    expect(payload.fields.days![0]!.overnight).toBe("");
    expect(payload.preview.questions).toEqual(["Which train?", "Which train?"]);
    expect(mocks.sendTurn).not.toHaveBeenCalled();
  });

  it("updates selected service dates with the earliest date and matching day count without asking the model", async () => {
    const task = makeFormTask({state: "ready"});
    task.payload!.preview.issues = [];
    task.payload!.fields.startDate = "2027-05-03";
    mocks.changeForm.mockResolvedValue({...task, version:2});
    const app=renderer.createApp({render:()=>h(AssistantFormPanel,{sessionId:task.session_id,sessionReadOnly:false,selectedMessages:[],task})});
    registerStubs(app);
    const root=createHostNode("root");
    app.mount(root);
    unmountActive=()=>app.unmount();
    await flush();
    (findAll(root,n=>n.tag==="switch")[0]!.props.onChange as (value:boolean)=>void)(true);
    await flush();
    const toggle=findAll(root,n=>n.tag==="checkbox" && textOf(n).includes("websiteInquiry.serviceDates.toggle"))[0]!;
    (toggle.props.onToggle as (value:boolean)=>void)(true);
    await flush();
    const picker=()=>findAll(root,n=>n.tag==="date-picker")[0]!;
    expect(picker().props.value).toEqual(["2027-05-03"]);
    (picker().props.onChange as (dates:string[])=>void)(["2027-05-06","2027-05-01","2027-05-06"]);
    await flush();
    expect(picker().props.value).toEqual(["2027-05-01","2027-05-06"]);
    expect(findAll(root, n => n.tag === "time").map(n => n.props.datetime)).toEqual(["2027-05-01","2027-05-06"]);
    const submit=findAll(root,n=>n.tag==="button" && textOf(n).includes("websiteAssistant.form.submitSupplement"))[0]!;
    (submit.props.onClick as ()=>void)();
    await flush();
    const sent=mocks.changeForm.mock.calls[0]![1];
    expect(sent.patch).toEqual({serviceDates:["2027-05-01","2027-05-06"],startDate:"2027-05-01",plannedDays:2});
    expect(sent.note).toBeUndefined();
    expect(task.payload!.fields.startDate).toBe("2027-05-03");
    expect(task.payload!.fields.serviceDates).toBeUndefined();
  });

  it("uses the selected inquiry's service days and waits for the planner to resolve a conflicting calendar", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    const task = makeFormTask();
    const payload = task.payload!;
    payload.start.inquiryId = "existing";
    payload.fields.plannedDays = 5;
    payload.fields.startDate = "2027-05-03";
    payload.fields.country = "仅出现在所选消息中的国家";
    const serviceDates = ["2027-05-01", "2027-05-06"];
    Object.assign(payload.preview.inquiry, { plannedDays: 2, startDate: serviceDates[0], serviceDates });
    payload.preview.issues = ["日期冲突"];
    payload.preview.locations = [{ field: "inquiryCalendar", message: "日期冲突" }];
    mocks.changeForm.mockResolvedValue({ ...task, version: 2 });
    const app = renderer.createApp({ render: () => h(AssistantFormPanel, {
      task, sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [],
    }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    expect(findAll(root, n => n.tag === "time").map(n=>n.props.datetime)).toEqual(serviceDates);
    expect(textOf(root)).toContain("2027-05-03");
    expect(textOf(root)).not.toContain(payload.fields.country);
    expect(mocks.changeForm).not.toHaveBeenCalled();
    const use = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form.useCalendar"))[0]!;
    (use.props.onClick as () => void)();
    await flush();
    const change = mocks.changeForm.mock.calls[0]![1];
    expect(change.patch).toEqual({ plannedDays: 2, startDate: serviceDates[0], serviceDates });
    expect(change.note).toBeUndefined();
    expect(mocks.confirmForm).not.toHaveBeenCalled();
  });

  it("restores unsent form edits only for the same identity, task and version", async () => {
    const runtime = useAssistantRuntime();
    runtime.state.dialogOpen = true;
    const initial = makeFormTask({ state: "ready" });
    initial.payload!.preview.destinationNames = ["成都", "重庆"];
    initial.payload!.preview.issues = [];
    const current = ref<AssistantFormTask | null>(initial);
    const app = renderer.createApp({
      render: () => current.value ? h(AssistantFormPanel, {
        sessionId: initial.session_id, sessionReadOnly: false, selectedMessages: [], task: current.value,
      }) : null,
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const buttons = (key: string) => findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + key));
    const note = () => findAll(root, n => n.props.id === "assistant-correction-note")[0]!;
    const putChanges = async () => {
      (note().props.onInput as (value: string) => void)("再核对一次住宿");
      (buttons("useCities")[0]!.props.onClick as () => void)();
      await flush();
      expect(mocks.changeForm).not.toHaveBeenCalled();
    };
    const reopen = async (task: AssistantFormTask) => {
      current.value = null;
      await flush();
      current.value = task;
      await flush();
    };
    await putChanges();
    await reopen(initial);
    expect(note().props.value).toBe("再核对一次住宿");
    expect(textOf(root)).toContain("websiteAssistant.form.restoredEdits");
    expect(textOf(root)).toContain("成都、重庆");
    expect(buttons("confirmCreate")).toHaveLength(0);
    expect(buttons("submitSupplement")).toHaveLength(1);
    await reopen({ ...initial, version: 2 });
    expect(buttons("confirmCreate")).toHaveLength(1);
    expect(note().props.value).toBe("");
    await putChanges();
    resetAssistantRuntime();
    await reopen({ ...initial, version: 2 });
    expect(buttons("confirmCreate")).toHaveLength(1);
    expect(note().props.value).toBe("");
    expect(mocks.changeForm).not.toHaveBeenCalled();
  });

  it("makes the discard action explicit and keeps editing without submitting a cancellation", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    const task = makeFormTask();
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [], task,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const cancel = findAll(root,n=>n.tag==="button" && textOf(n).includes("websiteAssistant.form.cancelTask"))[0]!;
    mocks.messageBoxConfirm.mockRejectedValueOnce("cancel");
    await (cancel.props.onClick as () => Promise<void>)();
    expect(mocks.messageBoxConfirm).toHaveBeenCalledWith("websiteAssistant.form.cancelConfirm",
      "websiteAssistant.form.discardTitle",
      expect.objectContaining({
        cancelButtonText: "websiteAssistant.form.keepEditing",
        confirmButtonText: "websiteAssistant.form.discardPreview",
      }));
    expect(mocks.changeForm).not.toHaveBeenCalled();
    await (cancel.props.onClick as () => Promise<void>)();
    expect(mocks.changeForm).toHaveBeenCalledWith(task.id, { action: "cancel", version: task.version });
  });
  it("shows every service day and the unmodified question, with no detail controls", async () => {
    const task = makeFormTask();
    const days = task.payload!.fields.days!;
    task.payload!.fields.plannedDays = 3;
    days[1]!.number = 3;
    const preview = task.payload!.preview;
    const question = "酒店自订吗？\\n\\n需要导游吗？\\n酒店自订吗？";
    preview.questions = [question];
    preview.locations = days.map(d => ({ day: d.number, field: "depart", message: "D" + d.number + " 出发城市未找到" }));
    preview.issues = preview.locations.map(l => l.message);
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [], task,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    expect(textOf(root)).toContain(question);
    expect(textOf(root)).toContain('websiteAssistant.form.issuesTitle:{"count":2}');
    const rows = findAll(root, n => n.props["data-city-day"] !== undefined);
    expect(rows.map(row => row.props["data-city-day"])).toEqual([1, 2, 3]);
    expect(textOf(rows[0]!)).toContain("昆明 → 大理");
    expect(textOf(rows[1]!)).toContain("websiteAssistant.form.cityUnknown");
    expect(textOf(rows[2]!)).toContain("大理 → 丽江");
    expect(textOf(root)).not.toContain("websiteAssistant.form.guide");
    expect(textOf(root)).not.toContain("websiteAssistant.form.pendingHotelNights");
    expect(textOf(root)).toContain("websiteAssistant.form.chooseChannel");
    expect(mocks.changeForm).not.toHaveBeenCalled();
  });

  it("updates the preview once when only the proposed cities are accepted", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    const task = makeFormTask();
    task.payload!.preview.destinationNames = ["昆明", "大理", "丽江"];
    mocks.changeForm.mockResolvedValueOnce(makeFormTask({ version: 2 }));
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [], task,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const button = findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form.useCities"))[0]!;
    (button.props.onClick as () => void)();
    await flush();
    expect(mocks.changeForm).toHaveBeenCalledTimes(1);
    const sent = mocks.changeForm.mock.calls[0]![1];
    expect(sent.patch).toEqual({ destinations: ["昆明", "大理", "丽江"] });
    expect(sent.note).toBeUndefined();
    expect(mocks.confirmForm).not.toHaveBeenCalled();
  });

  it("opens a missing city inline from the incomplete preview without submitting an empty edit", async () => {
    mocks.hasPerm.mockImplementation((key) => key !== "website:config:list");
    useAssistantRuntime().state.dialogOpen = true;
    const task = makeFormTask();
    task.payload!.fields.days!.pop();
    task.payload!.preview.issues = ["请选择客户所在的国家或地区"];
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [], task,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const buttons = (key: string) => findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + key));
    (buttons("pickCity")[0]!.props.onClick as () => void)();
    await flush();
    const row = findAll(root, n => n.props["data-city-day"] === 2)[0]!;
    const form = findAll(row, n => n.tag === "form")[0]!;
    expect(form).toBeDefined();
    expect(buttons("submitSupplement")).toHaveLength(0);
    expect(mocks.changeForm).not.toHaveBeenCalled();
    const departure = findAll(form, n => n.props.label === "websiteItineraryUi.departureCity")[0]!;
    (findAll(departure, n => n.tag === "input")[0]!.props.onInput as (val: string) => void)("大理");
    await flush();
    expect(buttons("submitSupplement")).toHaveLength(1);
    expect(buttons("confirmCreate")).toHaveLength(0);
    expect(buttons("sameCity")).toHaveLength(1);
    (buttons("sameCity")[0]!.props.onClick as () => void)();
    await flush();
    expect(buttons("sameCity")).toHaveLength(0);
    expect(textOf(row)).not.toContain("→");
    expect(textOf(row)).toContain("大理");
    expect(textOf(row)).not.toContain("websiteItineraryUi.guideLanguage");
    expect(mocks.changeForm).not.toHaveBeenCalled();
  });

  it("reuses the original note alongside field edits, adds missing days and blocks stale confirmation", async () => {
    mocks.hasPerm.mockImplementation((key) => key !== "website:config:list");
    useAssistantRuntime().state.dialogOpen = true;
    const task = makeFormTask({ state: "ready" });
    const note = "第一天在翠湖和昆明周边玩玩 第二天-第四天在大理 第四天-第七天在丽江 第八天返回昆明 送机";
    task.payload!.corrections = [note];
    task.payload!.questionsBefore = { 0: ["一共几天？", "从哪里出发？"] };
    task.payload!.fields.plannedDays = 8;
    task.payload!.fields.days = [];
    task.payload!.preview.issues = [];
    mocks.changeForm.mockResolvedValue({ ...task, version: 2 });
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: task.session_id, sessionReadOnly: false, selectedMessages: [], task,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const buttons = (key: string) => findAll(root, n => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + key));
    const record = findAll(root, n => n.tag === "details" && textOf(n).includes(note))[0]!;
    expect(findAll(record, n => n.tag === "p").map(textOf)).toEqual(["一共几天？", "从哪里出发？"]);
    expect(textOf(record).indexOf("从哪里出发？")).toBeLessThan(textOf(record).indexOf(note));
    expect(buttons("confirmCreate")).toHaveLength(1);
    (buttons("reuseNote")[0]!.props.onClick as () => void)();
    (findAll(root, n => n.tag === "switch")[0]!.props.onChange as (val: boolean) => void)(true);
    await flush();
    expect(buttons("confirmCreate")).toHaveLength(0);
    const form = findAll(root, n => n.tag === "form")[0]!;
    const name = findAll(form, n => n.tag === "input")[0]!;
    (name.props.onInput as (val: string) => void)("李女士");
    expect(findAll(root, n => n.props["data-city-day"] !== undefined)).toHaveLength(8);
    for (const day of [4, 8]) {
      const row = findAll(root, n => n.props["data-city-day"] === day)[0]!;
      (findAll(row, n => n.tag === "button")[0]!.props.onClick as () => void)();
      await flush();
      const departure = findAll(row, n => n.props.label === "websiteItineraryUi.departureCity")[0]!;
      (findAll(departure, n => n.tag === "input")[0]!.props.onInput as (val: string) => void)(day === 4 ? "大理" : "丽江");
      await flush();
    }
    (buttons("submitSupplement")[0]!.props.onClick as () => void)();
    await flush();
    expect(mocks.changeForm.mock.calls[0]![1]).toMatchObject({
      note, action: "correct", version: 1,
      patch: { customerName: "李女士", days: [{ number: 4, depart: "大理" }, { number: 8, depart: "丽江" }] },
    });
    expect(task.payload!.fields.days).toEqual([]);
    expect(mocks.confirmForm).not.toHaveBeenCalled();
    (name.props.onInput as (val: string) => void)("");
    (findAll(root, n => n.tag === "switch")[0]!.props.onChange as (val: boolean) => void)(false);
    await flush();
    expect(textOf(root)).toContain("websiteAssistant.form.pendingEdits");
    expect(buttons("confirmCreate")).toHaveLength(0);
    (buttons("submitSupplement")[0]!.props.onClick as () => void)();
    await flush();
    expect(mocks.changeForm.mock.calls[1]![1].note).toBeUndefined();
    expect(mocks.changeForm.mock.calls[1]![1].patch.customerName).toBe("");
  });

  it("shows confirm button only when ready with empty issues, recovers confirm timeout via GET, and handles cross-session move", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    const incomplete = makeFormTask({ state: "incomplete", version: 1 });
    const onUpdateTask = vi.fn();

    const app = renderer.createApp({
      render: () =>
        h(AssistantFormPanel, {
          sessionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          sessionReadOnly: false,
          selectedMessages: [makeDraftMessage()],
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
        preview: { ...incomplete.payload!.preview, issues: [], questions: ["用哪种语言？", "还有别的安排吗？", "用哪种语言？"] },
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
          selectedMessages: [makeDraftMessage()],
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

    const questions = findAll(root2, n => n.tag === "div" && n.props["aria-live"] === "polite")[0]!;
    expect(findAll(questions, n => n.tag === "p").map(textOf)).toEqual(movedTask.payload!.preview.questions);
    expect(textOf(root2)).not.toContain("websiteAssistant.form.clearUnresolved");
    const revision = assistantInquiryRevision.value;
    const confirmBtn = findAll(root2, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.confirmCreate"))[0]!;
    (confirmBtn.props.onClick as () => void)();
    await flush();

    expect(assistantInquiryRevision.value).toBe(revision + 1);
    expect(mocks.confirmForm).toHaveBeenCalledWith(movedTask.id, 2);
    expect(mocks.getForm).toHaveBeenCalledWith(movedTask.id);
    expect(mocks.startForm).not.toHaveBeenCalled();
    expect(mocks.openInNewTab).not.toHaveBeenCalled();
    expect(onUpdateTask).toHaveBeenCalledWith(createdResult);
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

  it("reuses the same form request after a timeout and failed lookup", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    mocks.startForm.mockRejectedValueOnce(new ApiError("timeout", { code: ApiErrorCode.REQUEST_TIMEOUT }))
      .mockResolvedValueOnce(makeFormTask());
    mocks.getForm.mockRejectedValueOnce(new Error("unavailable"));
    const turn = makeTurn();
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        sessionReadOnly: false, selectedMessages: [makeDraftMessage(turn)], task: null,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    await selectExistingInquiry(root);
    const check = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.startCheck"))[0]!;
    (check.props.onClick as () => void)();
    await flush();
    expect(mocks.getForm).toHaveBeenCalledWith(mocks.startForm.mock.calls[0]![0].requestId);
    (check.props.onClick as () => void)();
    await flush();
    expect(mocks.startForm).toHaveBeenCalledTimes(2);
    expect(mocks.startForm.mock.calls[1]![0]).toEqual(mocks.startForm.mock.calls[0]![0]);
  });

  it("retries an unconfirmed correction with its original id and blocks edits while processing", async () => {
    useAssistantRuntime().state.dialogOpen = true;
    const initial = makeFormTask();
    const task = ref(initial);
    mocks.changeForm.mockRejectedValueOnce(new ApiError("timeout", { code: ApiErrorCode.REQUEST_TIMEOUT }))
      .mockResolvedValueOnce(makeFormTask({ state: "processing", version: 2, payload: null }));
    mocks.getForm.mockRejectedValueOnce(new Error("unavailable"));
    const app = renderer.createApp({
      render: () => h(AssistantFormPanel, {
        sessionId: initial.session_id, sessionReadOnly: false, selectedMessages: [], task: task.value,
        "onUpdate:task": (next: AssistantFormTask | null) => { if (next) task.value = next; },
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const input = findAll(root, (n) => n.props.id === "assistant-correction-note")[0]!;
    (input.props.onInput as (text: string) => void)("改为两人");
    await flush();
    const buttons = (label: string) => findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form." + label));
    for (let i = 0; i < 2; i++) {
      (buttons("submitSupplement")[0]!.props.onClick as () => void)();
      await flush();
    }
    expect(mocks.getForm).toHaveBeenCalledWith(initial.id);
    expect(mocks.changeForm).toHaveBeenCalledTimes(2);
    expect(mocks.changeForm.mock.calls[1]).toEqual(mocks.changeForm.mock.calls[0]);
    expect(buttons("submitSupplement")).toHaveLength(0);
    expect(buttons("confirmCreate")).toHaveLength(0);
    expect(buttons("cancelTask")).toHaveLength(1);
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
          selectedMessages: [makeDraftMessage()],
          task: null,
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    await selectExistingInquiry(root);
    const checkBtn = findAll(root, (n) => n.tag === "button" && textOf(n).includes("websiteAssistant.form.startCheck"))[0]!;
    (checkBtn.props.onClick as () => void)();
    await flush();

    expect(textOf(root)).toContain("websiteAssistant.form.openBoundInquiry");
  });
});

describe("AI settings read-only vs mango, Bailian dotted key, 9-view usage, and resource import 409 preservation", () => {
  it("renders AssistantSettingsCard read-only for Business Manager and preserves dotted Bailian key for mango", async () => {
    const serverSettings: AssistantSettings = {
      version: 2,
      assistant: true,
      imports: true,
      vectors: false,
      workspace: "ws-demo1234",
      region: "cn-beijing",
      model: "qwen3.7-text-embedding",
      dimensions: 1024,
      maskedKey: "••••mock",
      chatModel: "deepseek-flash",
      checks: {},
      installedAt: "2026-12-24T00:00:00.000Z",
      cutover: "2026-12-25T00:00:00.000Z",
    };
    mocks.settings.mockResolvedValue(serverSettings);

    // 独立站负责人无 manage 权限 -> 只读，无保存/检查按钮
    mocks.hasPerm.mockImplementation((perm) => perm !== "website:ai-review:manage");
    const appReadOnly = renderer.createApp({ render: () => h(AssistantSettingsCard) });
    registerStubs(appReadOnly);
    const roRoot = createHostNode("root");
    appReadOnly.mount(roRoot);
    unmountActive = () => appReadOnly.unmount();
    await flush();

    expect(findAll(roRoot, (n) => n.tag === "button")).toHaveLength(0);
    expect(textOf(roRoot)).toContain("••••mock");
    appReadOnly.unmount();

    // 总部 mango -> 可编辑，输入框不回填掩码，提交点号密钥成功
    mocks.hasPerm.mockReturnValue(true);
    mocks.saveSettings.mockResolvedValueOnce({ ...serverSettings, version: 3 });
    const appAdmin = renderer.createApp({ render: () => h(AssistantSettingsCard) });
    registerStubs(appAdmin);
    const adminRoot = createHostNode("root");
    appAdmin.mount(adminRoot);
    unmountActive = () => appAdmin.unmount();
    await flush();

    const inputs = findAll(adminRoot, (n) => n.tag === "input");
    const keyInput = inputs.find((i) => String(i.props.placeholder).includes("bailianKeyPlaceholder"))!;
    expect(keyInput.props.value).toBe("");
    (keyInput.props.onInput as (v: string) => void)("sk-synthetic.workspace.mock");
    await flush();

    const saveBtn = findAll(adminRoot, (n) => n.tag === "button" && textOf(n).includes("saveButton"))[0]!;
    (saveBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.saveSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 2,
        key: "sk-synthetic.workspace.mock",
      }),
    );
  });

  it("queries /website/assistant/usage with missing usage/cost indicators and zero vs unknown distinction", async () => {
    const usageResponse: AssistantUsageResponse = {
      currency: "CNY",
      cutover: "2026-12-25T00:00:00.000Z",
      total: 1,
      page: 1,
      pageSize: 20,
      summary: {
        calls: 5,
        activeDays: 2,
        activeSessions: 2,
        rounds: 3,
        input: 1000,
        output: 200,
        tokens: 1200,
        cacheHit: 100,
        cost: "0.05",
        missingCost: 1,
        missingUsage: 0,
        sessionCost: null,
        turnCost: null,
        retries: 1,
        retryCost: "0.01",
        failures: 1,
        timeouts: 0,
        successRate: 0.8,
        meanMs: 1200,
        p95Ms: 2500,
      },
      list: [
        {
          key: "assistant",
          calls: 5,
          activeDays: 2,
          activeSessions: 2,
          rounds: 3,
          input: 1000,
          output: 200,
          tokens: 1200,
          cost: "0.05",
          missingCost: 1,
          missingUsage: 0,
        },
      ],
    };
    mocks.usage.mockResolvedValue(usageResponse);

    const app = renderer.createApp({ render: () => h(AssistantUsageRecords) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();

    expect(mocks.usage).toHaveBeenCalledWith(expect.objectContaining({ view: "people", feature: "assistant" }));
    expect(textOf(root)).toContain("missingCostCount");
    expect(textOf(root)).not.toContain("beijingTimeNotice");

    app.unmount();
    mocks.usage.mockClear();

    const overviewApp = renderer.createApp({ render: () => h(CostOverview) });
    registerStubs(overviewApp);
    const overviewRoot = createHostNode("root");
    overviewApp.mount(overviewRoot);
    unmountActive = () => overviewApp.unmount();
    await flush();

    expect(mocks.usage).toHaveBeenCalledWith(expect.objectContaining({ view: "features", pageSize: 50 }));
    expect(textOf(overviewRoot)).not.toContain("missingCostCount");
    expect(textOf(overviewRoot)).not.toContain("missingUsageCount");
  });

  it("sorts exact costs numerically, leaving missing costs and the total last", async () => {
    const features = ["review", "language", "suggestion", "translation", "tripCard", "assistant", "knowledge"];
    const costs = ["2", "10", "0.004", "0.001", null, "0", "1"];
    mocks.usage.mockResolvedValue({
      list: features.map((key, i) => ({ key, cost: costs[i] })),
      summary: { calls: 7, cost: "13.005" },
    });
    const app = renderer.createApp({ render: () => h(CostOverview) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    const table = findAll(root, (node) => node.props.class === "stub-table")[0]!;
    const sort = async (order: string | null) => {
      (table.props.onSortChange as (sort: { order: string | null }) => void)({ order });
      await nextTick();
      return (table.props.rows as { feature: string }[]).map((row) => row.feature);
    };
    expect(await sort("descending")).toEqual([
      "language", "review", "knowledge", "suggestion", "translation", "assistant", "tripCard", "total",
    ]);
    expect(await sort("ascending")).toEqual([
      "assistant", "translation", "suggestion", "knowledge", "review", "language", "tripCard", "total",
    ]);
    expect(await sort(null)).toEqual([...features, "total"]);
    expect(mocks.usage).toHaveBeenCalledTimes(1);
  });

  async function mountKnowledge(view: "live" | "review" | "mine", highlightEntryId?: string) {
    if (!highlightEntryId) mocks.entries.mockResolvedValue({ list: [], total: 0 });
    mocks.batchEntries.mockImplementation(async (_action, items) => ({ completed: items.length, failed: [], pending: 0 }));
    const app = renderer.createApp({ render: () => h(WebsiteKnowledgePanel, { view, highlightEntryId, sourceVersion: 4 }) });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    unmountActive = () => app.unmount();
    await flush();
    return root;
  }

  it.each([4, 5, null])("looks up a cited entry outside page one and verifies the revision (%s)", async (version) => {
    const entry = { id: "target", version, state: "published", content: { title: "公交", body: "目标正文" } };
    mocks.entries.mockImplementation(async ({ entryId }) => entryId
      ? { list: version ? [entry] : [], total: version ? 1 : 0 }
      : { list: [{ ...entry, id: "other", content: { title: "公交" } }], total: 131 });
    const root = await mountKnowledge("live", entry.id);
    expect(mocks.entries).toHaveBeenCalledWith({ view: "live", entryId: entry.id, page: 1, pageSize: 1 });
    expect(mocks.entries).toHaveBeenCalledTimes(2);
    if (version === 4) {
      expect(textOf(root)).toContain("目标正文");
    } else {
      expect(textOf(root)).not.toContain("目标正文");
      expect(mocks.messageWarning).toHaveBeenCalledWith("websiteAssistant.citationUnavailable");
    }
  });

  async function mountReview() {
    const root = await mountKnowledge("review");
    return findAll(root, (n) => n.tag === "button" && textOf(n).includes("actions.publishAll"))[0];
  }

  it("submits only the eligible drafts on this page once and never submits replacement rows", async () => {
    const draft = { owner_id: "user-1", version: 1, state: "draft" };
    mocks.entries.mockResolvedValueOnce({ total: 47, list: [
      { ...draft, id: "first" }, { ...draft, id: "returned", state: "returned", version: 3 },
      { ...draft, id: "missing", sourceMissing: true }, { ...draft, id: "sent", state: "submitted" },
      { ...draft, id: "other", owner_id: "other" }, { ...draft, id: "review", state: "review" },
    ] }).mockResolvedValueOnce({ total: 47, list: [{ ...draft, id: "replacement" }] });
    const root = await mountKnowledge("mine");
    const button = findAll(root, (n) => n.tag === "button" && textOf(n).includes("actions.submitPage"))[0]!;
    expect(textOf(button)).toContain('{"count":3}');
    expect(textOf(root)).not.toContain("actions.approvePage");
    const click = button.props.onClick as () => void;
    click();
    click();
    await flush();
    expect(mocks.messageBoxConfirm).toHaveBeenCalledTimes(1);
    expect(mocks.batchEntries.mock.calls).toEqual([["submit", [
      { id: "first", version: 1 }, { id: "returned", version: 3 }, { id: "review", version: 1 },
    ]]]);
    expect(mocks.submitEntry).not.toHaveBeenCalled();
    expect(mocks.approveEntry).not.toHaveBeenCalled();
    expect(mocks.entries).toHaveBeenCalledTimes(2);
    expect(mocks.messageSuccess).toHaveBeenCalledWith(expect.stringContaining('submitPageResult:{"completed":3,"total":3}'));
  });

  it("offers an explicit all option and resets review filters without listing drafts", async () => {
    const root = await mountKnowledge("review");
    const select = findAll(root, n => n.tag === "select")[0]!;
    const values = findAll(select, n => n.tag === "option").map(n => n.props.value);
    expect(values).toEqual(["", "submitted", "approved", "returned", "published", "disabled", "review"]);
    expect(select.props.modelValue).toBe("");
    for (const state of ["approved", ""]) {
      (select.props["onUpdate:modelValue"] as (value: string) => void)(state);
      (select.props.onChange as () => void)();
      await flush();
      expect(mocks.entries).toHaveBeenLastCalledWith(expect.objectContaining({ view: "review", state: state || undefined, page: 1 }));
    }
  });

  it("opens all reviews, skips ineligible entries and keeps approval separate from publication", async () => {
    const row = { state: "submitted", version: 3 };
    mocks.entries.mockResolvedValueOnce({ total: 47, list: [
      { ...row, id: "conflict" }, { ...row, id: "missing", sourceMissing: true },
      { ...row, id: "done", state: "approved" }, { ...row, id: "last", version: 5 },
    ] });
    mocks.batchEntries.mockResolvedValueOnce({ completed: 1, failed: [{ id: "conflict", message: "changed" }], pending: 0 });
    const root = await mountKnowledge("review");
    expect(mocks.entries).toHaveBeenCalledWith(expect.objectContaining({ view: "review", state: undefined }));
    expect(textOf(root)).not.toContain("actions.submitPage");
    const button = findAll(root, (n) => n.tag === "button" && textOf(n).includes("actions.approvePage"))[0]!;
    const click = button.props.onClick as () => void;
    mocks.messageBoxConfirm.mockRejectedValueOnce("cancel");
    click();
    await flush();
    expect(mocks.approveEntry).not.toHaveBeenCalled();
    click();
    await flush();
    expect(mocks.batchEntries.mock.calls).toEqual([["approve", [
      { id: "conflict", version: 3 }, { id: "last", version: 5 },
    ]]]);
    expect(mocks.approveEntry).not.toHaveBeenCalled();
    expect(mocks.messageWarning).toHaveBeenCalledWith(expect.stringContaining('approvePageResult:{"completed":1,"total":2}'));
    expect(mocks.publishEntry).not.toHaveBeenCalled();
    expect(mocks.submitEntry).not.toHaveBeenCalled();
    expect(button.props.disabled).toBe(true);
  });

  it("returns to the last available review page after approving its final entry", async () => {
    mocks.entries.mockResolvedValueOnce({ total: 21, list: [] })
      .mockResolvedValueOnce({ total: 21, list: [{ id: "final", state: "submitted", version: 7 }] })
      .mockResolvedValueOnce({ total: 20, list: [] })
      .mockResolvedValueOnce({ total: 20, list: [{ id: "next", state: "submitted", version: 2 }] });
    const root = await mountKnowledge("review");
    const pager = findAll(root, (n) => n.props.class === "stub-pagination")[0]!;
    (pager.props["onUpdate:page"] as (page: number) => void)(2);
    await flush();
    const button = findAll(root, (n) => n.tag === "button" && textOf(n).includes("actions.approvePage"))[0]!;
    (button.props.onClick as () => void)();
    await flush();
    expect(mocks.batchEntries.mock.calls).toEqual([["approve", [{ id: "final", version: 7 }]]]);
    expect(mocks.entries.mock.calls.map(([query]) => query.page)).toEqual([1, 2, 2, 1]);
  });

  it("does not let a publisher approve the page without review access", async () => {
    mocks.hasPerm.mockImplementation((perm) => perm !== "website:knowledge:review");
    const root = await mountKnowledge("review");
    expect(textOf(root)).not.toContain("actions.approvePage");
    expect(textOf(root)).toContain("actions.publishAll");
  });

  it("collects all approved revisions before publishing once, skips missing sources and continues on conflict", async () => {
    const button = await mountReview();
    const approved = { state: "approved", version: 5 };
    mocks.entries.mockResolvedValueOnce({
      list: [{ ...approved, id: "old", published: 2 }, { ...approved, id: "missing", sourceMissing: true }],
      total: 4,
    }).mockResolvedValueOnce({
      list: [{ ...approved, id: "conflict" }, { ...approved, id: "last", version: 8 }], total: 4,
    });
    mocks.batchEntries.mockResolvedValueOnce({ completed: 2, pending: 1, failed: [{ id: "conflict", message: "changed" }] });
    const click = button!.props.onClick as () => void;
    click();
    click();
    await flush();
    expect(mocks.entries.mock.calls.slice(1, 3)).toEqual([1, 2].map((page) => [
      { view: "review", state: "approved", page, pageSize: 100 },
    ]));
    expect(mocks.entries.mock.invocationCallOrder[2]).toBeLessThan(mocks.messageBoxConfirm.mock.invocationCallOrder[0]!);
    expect(mocks.messageBoxConfirm).toHaveBeenCalledTimes(1);
    expect(mocks.messageBoxConfirm.mock.calls[0]![0]).toContain('publishAllConfirm:{"count":3}');
    expect(mocks.batchEntries.mock.calls).toEqual([["publish", [
      { id: "old", version: 5 }, { id: "conflict", version: 5 }, { id: "last", version: 8 },
    ]]]);
    expect(mocks.publishEntry).not.toHaveBeenCalled();
    expect(mocks.messageWarning.mock.calls[0]![0]).toContain('publishResult:{"published":2,"total":3}');
    expect(mocks.messageWarning.mock.calls[0]![0]).toContain("publishIndexPending");
    expect(mocks.messageWarning.mock.calls[0]![0]).toContain("changed");
    expect(mocks.entries).toHaveBeenCalledTimes(4);
  });

  it("sends one write per 100 approved revisions and refreshes only once", async () => {
    const button = await mountReview();
    const rows = Array.from({ length: 101 }, (_, i) => ({ id: String(i), version: 2, state: "approved" }));
    mocks.entries.mockResolvedValueOnce({ list: rows.slice(0, 100), total: 101 })
      .mockResolvedValueOnce({ list: rows.slice(100), total: 101 });
    (button!.props.onClick as () => void)();
    await flush();
    expect(mocks.batchEntries.mock.calls.map(([action, items]) => [action, items.length])).toEqual([
      ["publish", 100], ["publish", 1],
    ]);
    expect(mocks.entries).toHaveBeenCalledTimes(4);
    expect(mocks.publishEntry).not.toHaveBeenCalled();
  });

  it("does not publish an empty list or a cancelled batch", async () => {
    const button = await mountReview();
    const click = button!.props.onClick as () => void;
    click();
    await flush();
    expect(mocks.messageBoxConfirm).not.toHaveBeenCalled();
    mocks.entries.mockResolvedValueOnce({ list: [{ id: "one", state: "approved", version: 2 }], total: 1 });
    mocks.messageBoxConfirm.mockRejectedValueOnce("cancel");
    click();
    await flush();
    expect(mocks.messageBoxConfirm).toHaveBeenCalledTimes(1);
    expect(mocks.batchEntries).not.toHaveBeenCalled();
    expect(mocks.publishEntry).not.toHaveBeenCalled();
    expect(mocks.messageError).not.toHaveBeenCalled();
  });

  it("aborts when pagination shifts and stops on an uncertain publish result without retrying", async () => {
    const button = await mountReview();
    const click = button!.props.onClick as () => void;
    const first = { id: "one", state: "approved", version: 2 };
    mocks.entries.mockResolvedValueOnce({ list: [first], total: 2 })
      .mockResolvedValueOnce({ list: [first], total: 2 });
    click();
    await flush();
    expect(mocks.messageBoxConfirm).not.toHaveBeenCalled();
    expect(mocks.messageError).toHaveBeenCalledWith("websiteKnowledge.messages.publishListChanged");
    mocks.entries.mockResolvedValueOnce({ list: [first, { ...first, id: "two" }], total: 2 });
    mocks.batchEntries.mockRejectedValueOnce(new ApiError("timeout", { code: ApiErrorCode.REQUEST_TIMEOUT }));
    click();
    await flush();
    expect(mocks.batchEntries.mock.calls).toEqual([["publish", [{ id: "one", version: 2 }, { id: "two", version: 2 }]]]);
    expect(mocks.messageWarning).toHaveBeenCalledWith(expect.stringContaining("timeout"));
    expect(mocks.entries).toHaveBeenLastCalledWith(expect.objectContaining({ view: "review", page: 1, state: undefined }));
  });

  it("hides batch publication from reviewers without publish access", async () => {
    mocks.hasPerm.mockImplementation((perm) => perm !== "website:knowledge:publish");
    expect(await mountReview()).toBeUndefined();
  });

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
      expect(inputs()).toHaveLength(3);
      expect(findAll(root, (n) => n.tag === "autocomplete")).toHaveLength(1);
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

  async function renderMixedSelection() {
    const list = makeParts(2);
    const part = list[1]!;
    part.state = "done";
    part.candidates = (["resource", "archive", "question", "knowledge"] as const).map((kind) => ({
      id: kind, part_id: part.id, kind, state: "pending", version: 2, config_version: 1,
      content: { kind, title: kind, body: "说明", category: "交通", target: "", field: "", value: "", conditions: "" },
    }));
    mocks.fileParts.mockResolvedValueOnce({ list, total: 2, configVersion: 1 });
    const root = renderExtractPage(list);
    await flush();
    const toggle = async (index: number, checked = true) => {
      const box = findAll(root, (n) => n.tag === "checkbox")[index]!;
      (box.props.onToggle as (v: boolean) => void)(checked);
      await flush();
    };
    const click = async (key: string) => {
      const button = findAll(root, (n) => n.tag === "button" && textOf(n).includes("imports." + key))[0]!;
      expect(button.props.disabled).toBeFalsy();
      (button.props.onClick as () => void)();
      await flush();
    };
    return { root, toggle, click };
  }

  it("offers only applicable actions, counting each selected type and clearing without writing", async () => {
    const { root, toggle, click } = await renderMixedSelection();
    expect(textOf(root)).toContain('pendingOnPage:{"count":4}');
    expect(textOf(root)).not.toMatch(/imports\.(extractSelected|ignoreSelected|clearSelection|toDraftSelected)/);
    await toggle(0);
    expect(extractAllButton(root)).toBeUndefined();
    expect(textOf(root)).toContain('extractSelected:{"count":1}');
    expect(textOf(root)).not.toContain("imports.ignoreSelected");
    await toggle(1);
    await toggle(2);
    expect(textOf(root)).toContain('commitResources:{"count":1}');
    expect(textOf(root)).not.toContain("imports.toDraftSelected");
    await toggle(3);
    expect(textOf(root)).toContain('toDraftSelected:{"count":1}');
    expect(textOf(root)).not.toContain("imports.mergeToDraft");
    await toggle(4);
    expect(textOf(root)).toContain('separateDrafts:{"count":2}');
    expect(textOf(root)).toContain('mergeToDraft:{"count":2}');
    expect(textOf(root)).toContain('ignoreSelected:{"count":4}');
    await toggle(1, false);
    expect(textOf(root)).not.toContain("imports.commitResources");
    await click("clearSelection");
    expect(extractAllButton(root)).toBeDefined();
    expect(findAll(root, (n) => n.tag === "checkbox" && Boolean(n.props.checked))).toHaveLength(0);
    expect(mocks.decideCandidates).not.toHaveBeenCalled();
    expect(mocks.extractParts).not.toHaveBeenCalled();
  });

  it("selects only pending candidates on this page without changing segment selection or writing", async () => {
    const { root, toggle, click } = await renderMixedSelection();
    await toggle(1);
    await click("selectPage");
    expect(textOf(root)).toContain('ignoreSelected:{"count":4}');
    expect(textOf(root)).toContain('separateDrafts:{"count":2}');
    expect(textOf(root)).not.toContain("imports.extractSelected");
    expect(textOf(root)).not.toContain("imports.clearSelection");
    await toggle(0);
    await click("deselectPage");
    expect(textOf(root)).toContain('extractSelected:{"count":1}');
    expect(textOf(root)).not.toContain("imports.ignoreSelected");
    expect(mocks.fileParts).toHaveBeenCalledTimes(1);
    expect(mocks.decideCandidates).not.toHaveBeenCalled();
    expect(mocks.extractParts).not.toHaveBeenCalled();
  });

  it("keeps manual choices when filling the 100 candidate limit and skips processed entries", async () => {
    const list = makeParts(1);
    const part = list[0]!;
    part.state = "done";
    part.candidates = Array.from({ length: 102 }, (_, i) => ({
      id: String(i), part_id: part.id, kind: "knowledge", state: i === 0 ? "drafted" : "pending",
      version: 1, config_version: 1,
      content: { kind: "knowledge", title: String(i), body: "说明", category: "交通", target: "", field: "", value: "", conditions: "" },
    }));
    const root = renderExtractPage(list);
    await flush();
    const boxes = () => findAll(root, (n) => n.tag === "checkbox");
    (boxes().at(-1)!.props.onToggle as (checked: boolean) => void)(true);
    await flush();
    const fill = findAll(root, (n) => n.tag === "button" && textOf(n).includes("imports.selectUpTo"))[0]!;
    (fill.props.onClick as () => void)();
    await flush();
    expect(boxes().filter((box) => box.props.checked)).toHaveLength(100);
    expect(boxes().at(-1)!.props.checked).toBe(true);
    expect(textOf(root)).toContain('ignoreSelected:{"count":100}');
  });

  it("hides page selection without review permission", async () => {
    mocks.hasPerm.mockImplementation((perm) => perm !== "website:knowledge:review");
    const { root } = await renderMixedSelection();
    expect(textOf(root)).not.toContain("imports.selectPage");
  });

  it("clears both selections on a filter change or page turn even if the same rows return", async () => {
    const { root, toggle, click } = await renderMixedSelection();
    await toggle(0);
    await click("selectPage");
    const filter = findAll(root, (n) => n.tag === "select")[0]!;
    (filter.props["onUpdate:modelValue"] as (value: string) => void)("resource");
    (filter.props.onChange as () => void)();
    await flush();
    expect(mocks.fileParts).toHaveBeenLastCalledWith("file", expect.objectContaining({ kind: "resource", page: 1 }));
    expect(textOf(root)).not.toContain("imports.clearSelection");
    expect(textOf(root)).toContain("imports.selectPage");
    await toggle(0);
    await click("selectPage");
    const pager = findAll(root, (n) => n.props.class === "stub-pagination").at(-1)!;
    (pager.props["onUpdate:page"] as (page: number) => void)(2);
    await flush();
    expect(mocks.fileParts).toHaveBeenLastCalledWith("file", expect.objectContaining({ page: 2 }));
    expect(textOf(root)).not.toContain("imports.clearSelection");
    expect(textOf(root)).toContain("imports.selectPage");
  });

  it("only removes the saved draft from a mixed selection", async () => {
    const { root, toggle, click } = await renderMixedSelection();
    await toggle(0);
    await toggle(1);
    await toggle(3);
    await click("toDraftSelected");
    mocks.decideCandidates.mockResolvedValueOnce({ id: "file", resultId: "draft" });
    const save = findAll(root, (n) => n.tag === "button" && textOf(n).includes("common.save"))[0]!;
    (save.props.onClick as () => void)();
    await flush();
    expect(mocks.decideCandidates).toHaveBeenCalledExactlyOnceWith("file", expect.objectContaining({
      action: "draft", items: [{ id: "question", version: 2 }],
    }));
    expect(textOf(root)).toContain('commitResources:{"count":1}');
    expect(textOf(root)).toContain('extractSelected:{"count":1}');
    expect(textOf(root)).not.toContain("imports.toDraftSelected");
  });

  it("confirms candidate types before ignoring and leaves selected segments untouched", async () => {
    const { root, toggle, click } = await renderMixedSelection();
    await toggle(0);
    await toggle(1);
    await toggle(2);
    mocks.messageBoxConfirm.mockRejectedValueOnce("cancel");
    await click("ignoreSelected");
    const prompt = mocks.messageBoxConfirm.mock.calls[0]![0];
    expect(prompt).toContain("kinds.resource × 1");
    expect(prompt).toContain("kinds.archive × 1");
    expect(mocks.decideCandidates).not.toHaveBeenCalled();
    expect(textOf(root)).toContain('ignoreSelected:{"count":2}');
    mocks.decideCandidates.mockResolvedValueOnce({ id: "file" });
    await click("ignoreSelected");
    expect(mocks.decideCandidates).toHaveBeenCalledExactlyOnceWith("file", {
      action: "ignore", items: [{ id: "resource", version: 2 }, { id: "archive", version: 2 }],
    });
    expect(textOf(root)).toContain('extractSelected:{"count":1}');
    expect(textOf(root)).not.toContain("imports.ignoreSelected");
  });

  it("keeps pending candidates after extraction and respects resource write permissions", async () => {
    mocks.hasPerm.mockImplementation((perm) => perm !== "website:config:update");
    const { root, toggle, click } = await renderMixedSelection();
    await toggle(0);
    await toggle(1);
    await toggle(3);
    expect(textOf(root)).not.toContain("imports.commitResources");
    mocks.extractParts.mockResolvedValueOnce({ results: [{ state: "done" }] });
    await click("extractSelected");
    expect(mocks.extractParts).toHaveBeenCalledExactlyOnceWith("file", ["0"]);
    expect(textOf(root)).not.toContain("imports.extractSelected");
    expect(textOf(root)).toContain('toDraftSelected:{"count":1}');
    expect(textOf(root)).toContain('ignoreSelected:{"count":2}');
  });

  it.each(["review", "download"])("lists files without granting upload to %s", async (action) => {
    mocks.hasPerm.mockImplementation((perm) => ["website:knowledge:list", "website:knowledge:" + action].includes(perm));
    const root = renderExtractPage(makeParts(1));
    await flush();
    expect(mocks.files).toHaveBeenCalledTimes(1);
    expect(mocks.fileParts).toHaveBeenCalledTimes(1);
    expect(textOf(root)).toContain("test.txt");
    expect(textOf(root)).not.toContain("imports.uploadButton");
    expect(extractAllButton(root)).toBeUndefined();
    expect(mocks.limits).not.toHaveBeenCalled();
  });

  it("offers only retry when it covers all remaining segments", async () => {
    const list = makeParts(2);
    list[0]!.state = "failed";
    list[1]!.state = "done";
    const root = renderExtractPage(list);
    await flush();
    expect(extractAllButton(root)).toBeUndefined();
    expect(textOf(root)).toContain('retryFailed:{"count":1}');
  });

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
    const pager = findAll(root, (n) => n.props.class === "stub-pagination").at(-1)!;
    (pager.props["onUpdate:page"] as (page: number) => void)(2);
    await flush();
    expect(textOf(root)).not.toContain("imports.extractSummary");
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
    expect(extractAllButton(root)).toBeUndefined();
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
    await clickButton("imports.toDraft");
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
    expect(merge()).toBeUndefined();
    click(2);
    click(3);
    await flush();
    expect(textOf(merge())).toContain('"count":2');
    (merge().props.onClick as () => void)();
    await flush();
    const inputs = findAll(root, (n) => n.tag === "input").map((node) => node.props.value);
    expect(inputs).toContain("晴天");
    expect(inputs).toContain("相同正文");
    expect(textOf(root)).toContain("imports.mergeWarning");
    expect(textOf(root)).toContain("步行 / 距离 / 50米");
    const add = () => findAll(root, (n) => n.tag === "button" && textOf(n).includes("imports.addValue"));
    expect(add()).toHaveLength(1);
    (add()[0]!.props.onClick as () => void)();
    await flush();
    expect(add()).toHaveLength(0);
    expect(findAll(root, (n) => n.tag === "input").map((node) => node.props.value)).toContain("相同正文\n\n步行 / 距离 / 50米");
    expect(textOf(root)).toContain("imports.deduplicated");
  });

  it.each(["finish", "stop", "changed"])("saves each candidate with its own source, title and edits (%s)", async (mode) => {
    const list = makeParts(2);
    for (const [index, part] of list.entries()) {
      part.state = "done";
      part.candidates = [{
        id: "c" + index, kind: "knowledge", state: "pending", version: 1, config_version: 1, part_id: part.id,
        content: { kind: "knowledge", title: "标题" + index, body: "正文" + index, category: "住宿", target: "酒店", field: "距离", value: index ? "50米" : "待确认", conditions: "条件" + index },
      }];
    }
    const root = renderExtractPage(list);
    await flush();
    for (const box of findAll(root, (n) => n.tag === "checkbox")) (box.props.onToggle as (v: boolean) => void)(true);
    await flush();
    const click = async (key: string) => {
      const button = findAll(root, (n) => n.tag === "button" && textOf(n).includes(key))[0]!;
      (button.props.onClick as () => void)();
      await flush();
    };
    const dialog = () => findAll(root, (n) => n.props["data-stub"] === "dialog")[0];
    await click("imports.separateDrafts");
    expect(textOf(dialog()!)).not.toContain("imports.reviewValues");
    const category = findAll(dialog()!, (n) => n.tag === "autocomplete")[0]!;
    (category.props["onUpdate:modelValue"] as (text: string) => void)("自定义分类");
    mocks.decideCandidates.mockResolvedValue({ id: "file", resultId: "draft" });
    if (mode === "changed") {
      const updated = structuredClone(list);
      updated[1]!.candidates[0]!.version++;
      mocks.fileParts.mockResolvedValueOnce({ list: updated, total: 2 });
    }
    await click("imports.saveNext");
    expect(mocks.decideCandidates).toHaveBeenNthCalledWith(1, "file", {
      action: "draft", items: [{ id: "c0", version: 1 }],
      content: expect.objectContaining({ title: "标题0", body: "正文0", category: "自定义分类", conditions: "条件0", parts: ["0"] }),
    });
    if (mode === "changed") {
      expect(dialog()).toBeUndefined();
      expect(mocks.messageWarning).toHaveBeenCalledWith("websiteKnowledge.imports.reviewInterrupted");
      return;
    }
    expect(textOf(dialog()!)).toContain("imports.reviewValues");
    if (mode === "stop") {
      await click("common.cancel");
      expect(mocks.decideCandidates).toHaveBeenCalledTimes(1);
      expect(findAll(root, (n) => n.tag === "checkbox" && Boolean(n.props.checked))).toHaveLength(1);
      return;
    }
    await click("common.save");
    expect(mocks.decideCandidates).toHaveBeenNthCalledWith(2, "file", {
      action: "draft", items: [{ id: "c1", version: 1 }],
      content: expect.objectContaining({ title: "标题1", body: "正文1", category: "住宿", conditions: "条件1", parts: ["1"] }),
    });
    expect(dialog()).toBeUndefined();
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
    const sharedRecord: CatalogPlace = {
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
