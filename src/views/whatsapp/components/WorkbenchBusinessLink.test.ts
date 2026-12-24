/* eslint vue/one-component-per-file: off, vue/require-default-prop: off -- Component tests provide lightweight Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  defineComponent,
  h,
  nextTick,
  ref,
  shallowRef,
  type ComponentPublicInstance,
  type VNode,
} from "vue";
import type { UserInfo } from "@/types/user";
import type { InboxBusinessCandidate, WebsiteInquiry } from "@/types/website";
import type { WhatsappConversationDetail } from "@/types/whatsapp";

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  businessLinkCandidates: vi.fn(),
  linkBusiness: vi.fn(),
  inquiryPrefill: vi.fn(),
  createInquiry: vi.fn(),
  actions: vi.fn(),
  integration: vi.fn(),
  websiteConfig: vi.fn(),
  websiteInquiry: vi.fn(),
  reloadSelected: vi.fn(),
  refreshNow: vi.fn(),
  selectConversation: vi.fn(),
}));

const workbenchState = vi.hoisted(() => ({
  selectedId: { value: "wa-1" },
  detail: null as WhatsappConversationDetail | null,
}));

const userState = vi.hoisted(() => ({
  userInfo: {
    userId: "coord-1",
    identityId: "id-1",
    username: "coord1",
    scope: "website",
    roles: ["COORDINATOR"],
    perms: [
      "whatsapp:conversation:list",
      "whatsapp:conversation:update",
      "whatsapp:inquiry:create",
      "website:inquiry:list",
      "website:inquiry:create",
      "ledger:direct:list",
      "ledger:direct:create",
      "ledger:direct:update",
    ],
    allowedRoutes: ["WebsiteInquiryList", "WebsiteLedger"],
    formAccess: {
      viewAllWhatsapp: false,
      assignSeriesOwner: false,
      assignTourCollector: false,
      delegateDirectLedger: false,
      delegateShengxuLedger: false,
    },
  } as UserInfo,
}));

vi.mock("element-plus", () => ({
  ElMessage: { success: mocks.success, warning: mocks.warning, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}));
vi.mock("@element-plus/icons-vue", () => ({
  Search: defineComponent({ render: () => null }),
  Box: defineComponent({ render: () => null }),
  CircleClose: defineComponent({ render: () => null }),
  WarningFilled: defineComponent({ render: () => null }),
  InfoFilled: defineComponent({ render: () => null }),
}));
vi.mock("vue-router", () => ({
  useRoute: () => ({ name: "WhatsappInbox", query: {} }),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), resolve: vi.fn() }),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key) }),
}));
vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
  translateIfExists: () => undefined,
}));
vi.mock("@/utils/user-interaction", () => ({
  openUserPage: vi.fn(),
  isUserInput: () => false,
}));
vi.mock("@/utils/client-operation-log", () => ({
  recordClientOperation: vi.fn(),
}));
vi.mock("@/stores/user", async () => {
  const { reactive } = await import("vue");
  const store = reactive({ userInfo: userState.userInfo });
  return { useUserStore: () => store };
});
vi.mock("@/stores/whatsapp-notifications", () => ({
  useWhatsappNotificationsStore: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/stores/whatsapp-stream", () => ({
  useWhatsappStreamStore: () => ({ subscribe: () => () => {}, retry: vi.fn() }),
}));
vi.mock("@/services/whatsapp.service", () => ({
  whatsappService: {
    businessLinkCandidates: mocks.businessLinkCandidates,
    linkBusiness: mocks.linkBusiness,
    inquiryPrefill: mocks.inquiryPrefill,
    createInquiry: mocks.createInquiry,
    actions: mocks.actions,
    integration: mocks.integration,
    customerNotes: vi.fn().mockResolvedValue({}),
    saveCustomerNotes: vi.fn(),
  },
}));
vi.mock("@/services/website.service", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  websiteService: {
    config: mocks.websiteConfig,
    inquiry: mocks.websiteInquiry,
  },
}));

const sharedDetailRef = shallowRef<WhatsappConversationDetail | null>(null);
const sharedSelectedIdRef = ref("wa-1");

vi.mock("../useWhatsappWorkbench", () => ({
  useWhatsappWorkbench: () => ({
    keyword: ref(""),
    search: ref(""),
    isKeywordShort: ref(false),
    applyKeyword: vi.fn(),
    view: ref(undefined),
    state: ref(undefined),
    conversations: ref([]),
    list: {
      loading: ref(false),
      error: ref(""),
      hasMore: ref(false),
      busy: ref(false),
      loadingMore: ref(false),
      loadMoreError: ref(""),
      loadMore: vi.fn(),
    },
    selectedId: sharedSelectedIdRef,
    detail: sharedDetailRef,
    messages: ref([]),
    pending: ref([]),
    hasOlder: ref(false),
    olderLoading: ref(false),
    loadOlder: vi.fn(),
    retryingIds: ref(new Set<string>()),
    threadLoading: ref(false),
    threadError: ref(null),
    start: vi.fn(),
    selectConversation: mocks.selectConversation,
    reloadSelected: mocks.reloadSelected,
    refreshNow: mocks.refreshNow,
    applyCustomerNotes: vi.fn(),
    sendText: vi.fn(),
    sendImages: vi.fn(),
    sendDocument: vi.fn(),
    sendReaction: vi.fn(),
    resubmitPending: vi.fn(),
    discardPending: vi.fn(),
    retryMessage: vi.fn(),
    markDisplayed: vi.fn(),
  }),
}));
vi.mock("../useCustomerNotes", () => ({
  useCustomerNotes: () => ({
    conversationId: ref(""),
    dirty: ref(false),
    entry: ref(null),
    select: vi.fn(),
    load: vi.fn(),
    save: vi.fn(),
  }),
}));
vi.mock("./AssignDialog.vue", () => ({ default: defineComponent({ render: () => null }) }));
vi.mock("./CustomerNotesPanel.vue", () => ({ default: defineComponent({ render: () => null }) }));
vi.mock("./ConversationList.vue", () => ({ default: defineComponent({ render: () => null }) }));
vi.mock("./ConversationThread.vue", () => ({ default: defineComponent({ render: () => null }) }));
vi.mock("@/components/FilterBar/index.vue", () => ({ default: defineComponent({ render: () => null }) }));
vi.mock("@/components/PageShell/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) { return this.$slots.default?.(); },
  }),
}));
vi.mock("@/components/SectionCard/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) { return this.$slots.default?.(); },
  }),
}));
vi.mock("@/components/FeedbackState/index.vue", () => ({ default: defineComponent({ render: () => null }) }));
vi.mock("@/views/website-inquiries/components/InboxSplitLayout.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return [this.$slots.list?.(), this.$slots.banner?.(), this.$slots.default?.(), this.$slots.info?.()];
    },
  }),
}));
vi.mock("@/views/website-inquiries/components/WebsiteInquiryEditor.vue", () => ({
  default: defineComponent({ render: () => null }),
}));

import { useUserStore } from "@/stores/user";
import WorkbenchPage from "./WorkbenchPage.vue";

type HostNode = {
  kind: "element" | "text" | "comment";
  tag?: string;
  text?: string;
  props?: Record<string, unknown>;
  style?: Record<string, string>;
  parent?: HostNode;
  children: HostNode[];
};

const renderer = createRenderer<HostNode, HostNode>({
  createElement: (tag) => ({ kind: "element", tag, props: {}, style: {}, children: [] }),
  createText: (text) => ({ kind: "text", text, children: [] }),
  createComment: (text) => ({ kind: "comment", text, children: [] }),
  setText(node, text) { node.text = text; },
  setElementText(node, text) { node.children = [{ kind: "text", text, parent: node, children: [] }]; },
  patchProp(el, key, _prev, next) {
    if (!el.props) el.props = {};
    el.props[key] = next;
  },
  parentNode: (node) => node.parent ?? null,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  remove(node) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
  },
  insert(node, parent, anchor) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
    node.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index < 0) parent.children.push(node);
    else parent.children.splice(index, 0, node);
  },
});

function collectText(node: HostNode): string {
  if (node.kind === "text") return node.text ?? "";
  return node.children.map(collectText).join(" ");
}

function findNodes(node: HostNode, predicate: (item: HostNode) => boolean): HostNode[] {
  const result: HostNode[] = [];
  if (predicate(node)) result.push(node);
  for (const child of node.children) result.push(...findNodes(child, predicate));
  return result;
}

function clickButton(root: HostNode, textMatch: string) {
  const target = findNodes(root, (node) =>
    node.tag === "button" && collectText(node).includes(textMatch),
  )[0];
  expect(target, `button containing "${textMatch}" should exist`).toBeDefined();
  expect(target?.props?.disabled).not.toBe(true);
  (target?.props?.onClick as (() => void) | undefined)?.();
}

async function flush() {
  for (let i = 0; i < 8; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

function makeWhatsappDetail(patch: Partial<WhatsappConversationDetail> = {}): WhatsappConversationDetail {
  return {
    id: "wa-1",
    accountId: "acc-1",
    contactId: "contact-1",
    ownerId: "coord-1",
    ownerName: "计调甲",
    inquiryId: null,
    state: "open",
    version: 4,
    assignmentLockedAt: null,
    previousId: null,
    createdAt: "2026-12-01T01:00:00Z",
    archivedAt: null,
    updatedAt: "2026-12-01T01:00:00Z",
    name: "Alice",
    title: "Alice",
    phone: "+1-555-0100",
    bsuid: null,
    lastInboundAt: "2026-12-01T01:00:00Z",
    unreadCount: 0,
    tours: [],
    currentConversationId: "wa-1",
    ledger: null,
    hasFormedTours: false,
    replyWindowExpiresAt: null,
    sendBlockedReason: null,
    capabilities: {
      canReply: true,
      canAssign: true,
      assignmentBlockedReason: null,
      canCreateInquiry: true,
      canCreateLedger: false,
      canLinkInquiry: true,
      canLinkLedger: true,
      canStartConsultation: false,
      canUpdateCustomer: true,
      canConfirmFailed: false,
    },
    ...patch,
  };
}

function makeInquiry(patch: Partial<WebsiteInquiry> = {}): WebsiteInquiry {
  return {
    id: "inq-wa-1",
    code: "INQ-WA-001",
    businessUnit: "website",
    countryItemId: "c-1",
    countryCode: "US",
    countryOrRegion: "USA",
    customerName: "Alice",
    plannedDays: 3,
    requirements: "Hi",
    ownerId: "coord-1",
    owner: "计调甲",
    contactInfo: "+1-555-0100",
    receivedAt: "2026-12-01 09:00",
    contactChannel: "WhatsApp",
    whatsappSourceId: "",
    websiteInquiryNo: "",
    landingPage: "",
    acquisitionSource: "",
    startDate: "2026-12-20",
    pax: 2,
    destinations: [],
    internalRemark: "",
    status: "quoted",
    lostReason: "",
    hasActiveTour: false,
    version: 1,
    createdAt: "2026-12-01T01:00:00Z",
    updatedAt: "2026-12-01T01:00:00Z",
    ...patch,
  };
}

function mountWorkbench() {
  const root: HostNode = { kind: "element", tag: "root", children: [] };
  const app = renderer.createApp(WorkbenchPage);
  app.config.globalProperties.$t = (key: string, params?: unknown) =>
    (params && typeof params === "object" ? `${key}:${JSON.stringify(params)}` : key);
  const passthrough = defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return [
        this.$slots.list?.(),
        this.$slots.banner?.(),
        this.$slots.default?.(),
        this.$slots.info?.(),
        this.$slots.notes?.(),
      ];
    },
  });
  for (const name of [
    "PageShell", "FilterBar", "SectionCard", "FeedbackState", "InboxSplitLayout",
    "ElForm", "ElFormItem", "ElDescriptions", "ElDescriptionsItem", "ElTag", "ElSelect", "ElOption", "ElIcon",
  ]) {
    app.component(name, passthrough);
  }
  app.component("ElDialog", defineComponent({
    inheritAttrs: false,
    props: { modelValue: Boolean, title: String },
    setup(props, { slots }) {
      return () => (props.modelValue
        ? h("div", { "data-dialog": "true", "data-title": props.title }, [
          slots.default?.(),
          slots.footer?.(),
        ])
        : null);
    },
  }));
  app.component("ElTooltip", defineComponent({
    props: { disabled: Boolean, content: String },
    setup(props, { slots }) {
      return () => h("div", { content: props.content, disabled: props.disabled }, slots.default?.());
    },
  }));
  app.component("ElInput", defineComponent({
    inheritAttrs: false,
    props: { modelValue: String },
    setup(_, { slots }) {
      return () => h("div", {}, slots.append?.());
    },
  }));
  app.component("ElAlert", defineComponent({
    props: { title: String, type: String },
    setup(props) {
      return () => h("div", { "data-alert": props.type }, props.title);
    },
  }));
  app.component("ElCheckbox", defineComponent({
    props: { modelValue: Boolean, disabled: Boolean },
    emits: ["update:modelValue"],
    setup(props, { emit, slots }) {
      return () => h("button", {
        "data-checkbox": "lock",
        disabled: props.disabled,
        onClick: () => emit("update:modelValue", !props.modelValue),
      }, slots.default?.());
    },
  }));
  app.component("ElButton", defineComponent({
    inheritAttrs: false,
    props: { disabled: Boolean, loading: Boolean },
    setup(props, { attrs, slots }) {
      return () => h("button", {
        disabled: props.disabled || props.loading,
        onClick: attrs.onClick,
      }, slots.default?.());
    },
  }));
  app.component("ElTableColumn", defineComponent({
    props: { label: String, prop: String },
    setup(props, { slots }) {
      return () => h("column-def", { label: props.label, prop: props.prop, renderCell: slots.default });
    },
  }));
  app.component("ElTable", defineComponent({
    inheritAttrs: false,
    props: { data: { type: Array, default: () => [] } },
    setup(props, { slots }) {
      return () => {
        const rows = props.data as Record<string, unknown>[];
        if (!rows.length && slots.empty) return h("div", {}, slots.empty());
        const collectColumns = (vnodes: VNode[]): VNode[] => {
          const cols: VNode[] = [];
          for (const vnode of vnodes) {
            if (!vnode || typeof vnode !== "object") continue;
            if (Array.isArray(vnode.children)) cols.push(...collectColumns(vnode.children as VNode[]));
            if (vnode.props && ("label" in vnode.props || "prop" in vnode.props)) cols.push(vnode);
          }
          return cols;
        };
        const columns = collectColumns(slots.default?.() ?? []);
        return h("div", { "data-table": "true" }, rows.map((row) =>
          h("div", { "data-row-id": String(row.id) }, columns.map((col) => {
            const colSlots = col.children as { default?: (scope: { row: Record<string, unknown> }) => VNode[] } | null;
            if (colSlots?.default) return h("span", {}, colSlots.default({ row }));
            const propName = col.props?.prop as string | undefined;
            return h("span", {}, propName ? String(row[propName] ?? "") : "");
          })),
        ));
      };
    },
  }));
  app.component("ElPagination", defineComponent({ render: () => null }));
  app.directive("loading", {});
  app.mount(root);
  return { root, unmount: () => app.unmount() };
}

beforeEach(() => {
  vi.clearAllMocks();
  const store = useUserStore();
  store.userInfo = { ...userState.userInfo };
  sharedSelectedIdRef.value = "wa-1";
  sharedDetailRef.value = makeWhatsappDetail();
  workbenchState.detail = sharedDetailRef.value;
  mocks.websiteConfig.mockResolvedValue({ cities: [] });
  mocks.actions.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 100 });
  mocks.websiteInquiry.mockResolvedValue(makeInquiry());
  mocks.linkBusiness.mockResolvedValue({ inquiryId: "inq-wa-1", ledgerId: "led-wa-1", changed: true });
  mocks.reloadSelected.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("WhatsApp WorkbenchPage 关联已有询盘与台账", () => {
  it("从询盘进入完成含台账组合关联，确认改派锁后提交当前会话并刷新业务编号与改派状态", async () => {
    const candidate: InboxBusinessCandidate = {
      id: "inq-wa-1",
      ownerId: "coord-1",
      ownerName: "计调甲",
      inquiryId: "inq-wa-1",
      inquiryCode: "INQ-WA-001",
      customerName: "Alice",
      contactInfo: "+1-555-0100",
      startDate: "2026-12-20",
      pax: 2,
      destinations: [],
      inquiryStatus: "quoted",
      ledgerId: "led-wa-1",
      orderNo: "DL-WA-001",
      itinerary: "北京长城",
      departureDate: "2026-12-20",
      orderStatus: "unconverted",
      reviewedAt: null,
      workflowStatus: "pending_operation",
      locksAssignment: true,
      disabledReason: null,
    };
    mocks.businessLinkCandidates.mockResolvedValue({ list: [candidate], total: 1, page: 1, pageSize: 20 });
    mocks.reloadSelected.mockImplementationOnce(async () => {
      sharedDetailRef.value = makeWhatsappDetail({
        version: 5,
        inquiryId: "inq-wa-1",
        ledger: { id: "led-wa-1", orderNo: "DL-WA-001" },
        assignmentLockedAt: "2026-12-01T09:00:00Z",
        capabilities: {
          ...makeWhatsappDetail().capabilities,
          canAssign: false,
          assignmentBlockedReason: "locked",
          canCreateInquiry: false,
          canLinkInquiry: false,
          canLinkLedger: false,
        },
      });
    });

    const ctx = mountWorkbench();
    await flush();

    // 点击右栏「关联已有询盘」
    clickButton(ctx.root, "inboxBusinessLink.linkExistingInquiry");
    await flush();
    expect(mocks.businessLinkCandidates).toHaveBeenCalledWith("wa-1", {
      kind: "inquiry",
      keyword: undefined,
      page: 1,
      pageSize: 20,
    });
    expect(collectText(ctx.root)).toContain("INQ-WA-001");
    expect(collectText(ctx.root)).toContain("DL-WA-001");

    // 选择该组合 -> 确认页展示改派锁提示 -> 勾选并提交
    clickButton(ctx.root, "inboxBusinessLink.selectAction");
    await flush();
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.assignmentLockWarning");

    clickButton(ctx.root, "inboxBusinessLink.assignmentLockConfirmLabel");
    await flush();
    clickButton(ctx.root, "inboxBusinessLink.confirmSubmit");
    await flush();

    expect(mocks.linkBusiness).toHaveBeenCalledWith("wa-1", {
      inquiryId: "inq-wa-1",
      ledgerId: "led-wa-1",
      version: 4,
      confirmAssignmentLock: true,
    });
    expect(mocks.reloadSelected).toHaveBeenCalledTimes(1);

    // 刷新后展示询盘编号和台账编号，禁用改派并隐藏关联入口
    const finalText = collectText(ctx.root);
    const [reassign] = findNodes(ctx.root, node => node.tag === "button" && collectText(node) === "whatsapp.reassign");
    expect(reassign?.props?.disabled).toBe(true);
    expect(findNodes(ctx.root, node => node.props?.content === "inboxAssignment.locked" && node.props?.disabled === false)).toHaveLength(1);
    expect(finalText).toContain("INQ-WA-001");
    expect(finalText).toContain("DL-WA-001");
    expect(finalText).not.toContain("inboxBusinessLink.linkExistingInquiry");
    expect(finalText).not.toContain("inboxBusinessLink.linkExistingLedger");
    ctx.unmount();
  });

  it("归档或未分配 WhatsApp 会话按权限隐藏关联入口并保留已有信息展示", async () => {
    sharedDetailRef.value = makeWhatsappDetail({
      state: "archived",
      inquiryId: "inq-wa-1",
      ledger: { id: "led-wa-1", orderNo: "DL-WA-ARCHIVED" },
      capabilities: {
        ...makeWhatsappDetail().capabilities,
        canAssign: false,
        assignmentBlockedReason: "archived",
        canCreateInquiry: false,
        canLinkInquiry: false,
        canLinkLedger: false,
      },
    });
    const ctx = mountWorkbench();
    await flush();

    const text = collectText(ctx.root);
    expect(text).toContain("INQ-WA-001");
    expect(text).toContain("DL-WA-ARCHIVED");
    expect(text).not.toContain("inboxBusinessLink.linkExistingInquiry");
    expect(text).not.toContain("inboxBusinessLink.linkExistingLedger");
    ctx.unmount();
  });
});
