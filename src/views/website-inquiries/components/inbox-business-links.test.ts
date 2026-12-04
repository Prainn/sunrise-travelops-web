/* eslint vue/one-component-per-file: off, vue/require-default-prop: off -- Renderer tests define explicit Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computed,
  createRenderer,
  createSSRApp,
  defineComponent,
  effectScope,
  h,
  nextTick,
  ref,
  type ComponentPublicInstance,
  type VNode,
} from "vue";
import { renderToString } from "vue/server-renderer";
import { ApiError } from "@/api/request";
import type { UserInfo } from "@/types/user";
import type { InboxBusinessCandidate, WebsiteInquiry } from "@/types/website";

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  waCandidates: vi.fn(),
  waLink: vi.fn(),
  mailCandidates: vi.fn(),
  mailLink: vi.fn(),
  websiteInquiry: vi.fn(),
}));

const userState = vi.hoisted(() => ({
  userInfo: {
    userId: "coord-1",
    identityId: "id-1",
    username: "coord1",
    scope: "website",
    roles: ["COORDINATOR"],
    perms: ["website:inquiry:list", "ledger:direct:list", "ledger:direct:create", "ledger:direct:update"],
    allowedRoutes: ["WebsiteInquiryList", "WebsiteLedger"],
  } as UserInfo,
}));

vi.mock("element-plus", () => ({
  ElMessage: {
    success: mocks.success,
    warning: mocks.warning,
    error: mocks.error,
  },
}));
vi.mock("@element-plus/icons-vue", () => ({
  Search: defineComponent({ render: () => null }),
  Box: defineComponent({ render: () => null }),
  CircleClose: defineComponent({ render: () => null }),
  WarningFilled: defineComponent({ render: () => null }),
  InfoFilled: defineComponent({ render: () => null }),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key) }),
}));
vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
  translateIfExists: () => undefined,
}));
vi.mock("@/stores/user", async () => {
  const { reactive: vueReactive } = await import("vue");
  const store = vueReactive({ userInfo: userState.userInfo });
  return { useUserStore: () => store };
});
vi.mock("@/services/whatsapp.service", () => ({
  whatsappService: {
    businessLinkCandidates: mocks.waCandidates,
    linkBusiness: mocks.waLink,
  },
}));
vi.mock("@/services/mail.service", () => ({
  mailService: {
    businessLinkCandidates: mocks.mailCandidates,
    linkBusiness: mocks.mailLink,
  },
}));
vi.mock("@/services/website.service", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  websiteService: {
    inquiry: mocks.websiteInquiry,
  },
}));

import { useUserStore } from "@/stores/user";
import InboxBusinessLinks from "./InboxBusinessLinks.vue";
import InboxBusinessLinkDialog from "./InboxBusinessLinkDialog.vue";
import {
  useInboxBusinessLink,
  useLinkedInquirySummary,
  type InboxBusinessLinkContext,
} from "./useInboxBusinessLink";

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

async function flush() {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

function makeCandidate(patch: Partial<InboxBusinessCandidate> = {}): InboxBusinessCandidate {
  return {
    id: "inq-1",
    ownerId: "coord-1",
    ownerName: "计调甲",
    inquiryId: "inq-1",
    inquiryCode: "INQ-20261201-001",
    customerName: "Alice",
    contactInfo: "+1-555-0100",
    startDate: "2026-12-20",
    pax: 2,
    destinations: ["city-1"],
    inquiryStatus: "new",
    ledgerId: null,
    orderNo: null,
    itinerary: null,
    departureDate: null,
    orderStatus: null,
    reviewedAt: null,
    workflowStatus: null,
    locksAssignment: false,
    disabledReason: null,
    ...patch,
  };
}

function makeContext(patch: Partial<InboxBusinessLinkContext> = {}): InboxBusinessLinkContext {
  return {
    channel: "whatsapp",
    conversationId: "conv-1",
    version: 3,
    customerLabel: "Alice",
    customerContact: "+1-555-0100",
    ownerId: "coord-1",
    ownerName: "计调甲",
    inquiryId: null,
    ledger: null,
    canLinkInquiry: true,
    canLinkLedger: true,
    canCreateInquiry: true,
    assignmentLocked: false,
    ...patch,
  };
}

function makeInquiry(patch: Partial<WebsiteInquiry> = {}): WebsiteInquiry {
  return {
    id: "inq-existing",
    code: "INQ-20261201-099",
    businessUnit: "website",
    countryItemId: "c-1",
    countryCode: "US",
    countryOrRegion: "USA",
    customerName: "Alice",
    plannedDays: 5,
    requirements: "Beijing tour",
    ownerId: "coord-1",
    owner: "计调甲",
    contactInfo: "+1-555-0100",
    receivedAt: "2026-12-01 10:00",
    contactChannel: "WhatsApp",
    whatsappSourceId: "",
    websiteInquiryNo: "",
    landingPage: "",
    acquisitionSource: "",
    startDate: "2026-12-20",
    pax: 2,
    destinations: [],
    internalRemark: "",
    status: "planning",
    lostReason: "",
    hasActiveTour: false,
    version: 1,
    createdAt: "2026-12-01T02:00:00Z",
    updatedAt: "2026-12-01T02:00:00Z",
    ...patch,
  };
}

function setUser(patch: Partial<UserInfo>) {
  const store = useUserStore();
  store.userInfo = {
    userId: "coord-1",
    identityId: "id-1",
    username: "coord1",
    scope: "website",
    roles: ["COORDINATOR"],
    perms: ["website:inquiry:list", "ledger:direct:list", "ledger:direct:create", "ledger:direct:update"],
    allowedRoutes: ["WebsiteInquiryList", "WebsiteLedger"],
    ...patch,
  };
}

function registerDialogStubs(app: ReturnType<typeof renderer.createApp>) {
  app.config.globalProperties.$t = (key: string, params?: unknown) =>
    (params && typeof params === "object" ? `${key}:${JSON.stringify(params)}` : key);
  const passthrough = defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return this.$slots.default?.();
    },
  });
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
  for (const name of ["ElForm", "ElFormItem", "ElDescriptions", "ElDescriptionsItem", "ElTag", "ElTooltip", "ElIcon"]) {
    app.component(name, passthrough);
  }
  app.component("ElInput", defineComponent({
    inheritAttrs: false,
    props: { modelValue: String, placeholder: String },
    emits: ["update:modelValue", "clear"],
    setup(props, { attrs, emit, slots }) {
      return () => h("div", { "data-input": "keyword", placeholder: props.placeholder }, [
        h("input", {
          value: props.modelValue ?? "",
          placeholder: props.placeholder,
          onInput: (value: string) => emit("update:modelValue", value),
          onClear: () => emit("clear"),
          onKeydown: attrs.onKeydown,
        }),
        slots.append?.(),
      ]);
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
        "data-checked": String(Boolean(props.modelValue)),
        disabled: props.disabled,
        onClick: () => emit("update:modelValue", !props.modelValue),
      }, slots.default?.());
    },
  }));
  app.component("ElButton", defineComponent({
    inheritAttrs: false,
    props: { disabled: Boolean, loading: Boolean, type: String },
    setup(props, { attrs, slots }) {
      return () => h("button", {
        disabled: props.disabled || props.loading,
        "data-btn-type": props.type ?? "",
        "aria-label": attrs["aria-label"],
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
        if (!rows.length && slots.empty) {
          return h("div", { "data-table-empty": "true" }, slots.empty());
        }
        const collectColumns = (vnodes: VNode[]): VNode[] => {
          const cols: VNode[] = [];
          for (const vnode of vnodes) {
            if (!vnode || typeof vnode !== "object") continue;
            if (Array.isArray(vnode.children)) {
              cols.push(...collectColumns(vnode.children as VNode[]));
            }
            if (vnode.props && ("label" in vnode.props || "prop" in vnode.props)) {
              cols.push(vnode);
            }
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
  app.component("ElPagination", defineComponent({
    inheritAttrs: false,
    props: { currentPage: Number, pageSize: Number, total: Number },
    emits: ["update:currentPage", "update:pageSize", "current-change", "size-change"],
    setup(props, { emit }) {
      return () => h("div", {
        "data-pagination": "true",
        "data-total": props.total,
        "data-page": props.currentPage,
        onNextPage: () => {
          const next = (props.currentPage ?? 1) + 1;
          emit("update:currentPage", next);
          emit("current-change", next);
        },
      }, `page:${props.currentPage}/${props.total}`);
    },
  }));
  app.directive("loading", {});
}

beforeEach(() => {
  vi.clearAllMocks();
  setUser({});
  mocks.waCandidates.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 20 });
  mocks.waLink.mockResolvedValue({ inquiryId: "inq-1", ledgerId: null, changed: true });
  mocks.mailCandidates.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 20 });
  mocks.mailLink.mockResolvedValue({ inquiryId: "inq-1", ledgerId: null, changed: true });
  mocks.websiteInquiry.mockResolvedValue(makeInquiry());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("InboxBusinessLinks 右栏入口与权限展示", () => {
  async function renderSidebar(props: Record<string, unknown>) {
    const app = createSSRApp({
      render: () => h(InboxBusinessLinks, props as never),
    });
    app.config.globalProperties.$t = (key: string) => key;
    const passthrough = defineComponent({
      inheritAttrs: false,
      render(this: ComponentPublicInstance) { return this.$slots.default?.(); },
    });
    for (const name of ["ElDescriptions", "ElDescriptionsItem"]) app.component(name, passthrough);
    app.component("ElButton", defineComponent({
      inheritAttrs: false,
      props: { disabled: Boolean },
      setup(btnProps, { slots }) {
        return () => h("button", { disabled: btnProps.disabled }, slots.default?.());
      },
    }));
    return renderToString(app);
  }

  it("按服务端能力在新增询盘和创建台账旁展示关联入口", async () => {
    const html = await renderSidebar({
      mayCreateInquiry: true,
      inquiryId: null,
      inquiryCode: null,
      ledger: null,
      canCreateInquiry: true,
      canLinkInquiry: true,
      canViewInquiry: true,
      canCreateLedger: false,
      canLinkLedger: true,
      needsOwner: false,
      busy: false,
    });
    expect(html).toContain("websiteInquiry.log.actions.inquiry_created");
    expect(html).toContain("inboxBusinessLink.linkExistingInquiry");
    expect(html).toContain("whatsapp.createLedger");
    expect(html).toContain("inboxBusinessLink.linkExistingLedger");
  });

  it("已关联时显示询盘编号和台账编号，未分配或归档只读时隐藏关联入口", async () => {
    const html = await renderSidebar({
      mayCreateInquiry: true,
      inquiryId: "inq-1",
      inquiryCode: "INQ-20261201-001",
      ledger: { orderNo: "DL-20261201-001" },
      canCreateInquiry: false,
      canLinkInquiry: false,
      canViewInquiry: true,
      canCreateLedger: false,
      canLinkLedger: false,
      needsOwner: false,
      busy: false,
    });
    expect(html).toContain("INQ-20261201-001");
    expect(html).toContain("DL-20261201-001");
    expect(html).not.toContain("inboxBusinessLink.linkExistingInquiry");
    expect(html).not.toContain("inboxBusinessLink.linkExistingLedger");
  });

  it("缺台账查看权时隐藏台账编号与全部台账入口", async () => {
    setUser({
      perms: ["website:inquiry:list"],
      allowedRoutes: ["WebsiteInquiryList"],
    });
    const html = await renderSidebar({
      mayCreateInquiry: false,
      inquiryId: "inq-1",
      inquiryCode: "INQ-20261201-001",
      ledger: { orderNo: "DL-SECRET-001" },
      canCreateInquiry: false,
      canLinkInquiry: false,
      canViewInquiry: true,
      canCreateLedger: true,
      canLinkLedger: true,
      needsOwner: false,
      busy: false,
    });
    expect(html).toContain("INQ-20261201-001");
    expect(html).toContain("inboxBusinessLink.noLedgerPermission");
    expect(html).not.toContain("DL-SECRET-001");
    expect(html).not.toContain("whatsapp.createLedger");
    expect(html).not.toContain("inboxBusinessLink.linkExistingLedger");
  });
});

describe("InboxBusinessLinkDialog 与状态机交互", () => {
  function mountDialog(options: {
    context?: InboxBusinessLinkContext;
    linkedInquiry?: WebsiteInquiry | null;
    onRefresh?: () => Promise<void> | void;
    onRequestCreateInquiry?: () => Promise<boolean> | boolean;
  } = {}) {
    const contextRef = ref<InboxBusinessLinkContext | null>(options.context ?? makeContext());
    const linkedInquiryRef = ref<WebsiteInquiry | null>(options.linkedInquiry ?? null);
    const onRefresh = vi.fn(options.onRefresh ?? (() => Promise.resolve()));
    const onRequestCreateInquiry = vi.fn(options.onRequestCreateInquiry ?? (() => true));
    const scope = effectScope();
    const controller = scope.run(() => useInboxBusinessLink({
      context: computed(() => contextRef.value),
      linkedInquiry: linkedInquiryRef,
      reloadLinkedInquiry: async () => {
        if (!contextRef.value?.inquiryId) return null;
        const record = await mocks.websiteInquiry(contextRef.value.inquiryId);
        linkedInquiryRef.value = record;
        return record;
      },
      onRefresh,
      onRequestCreateInquiry,
    }))!;

    const root: HostNode = { kind: "element", tag: "root", children: [] };
    const host = defineComponent({
      setup() {
        return () => h(InboxBusinessLinkDialog, {
          context: contextRef.value,
          controller,
        });
      },
    });
    const app = renderer.createApp(host);
    registerDialogStubs(app);
    app.mount(root);

    return {
      root,
      contextRef,
      linkedInquiryRef,
      controller,
      onRefresh,
      onRequestCreateInquiry,
      unmount() {
        app.unmount();
        scope.stop();
      },
    };
  }

  it("区分计调与独立站负责人候选范围与总数，禁选有原因的候选，支持搜索分页与失败重试", async () => {
    mocks.waCandidates
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce({
        list: [makeCandidate({ id: "inq-1", inquiryCode: "INQ-001" })],
        total: 25,
        page: 1,
        pageSize: 20,
      })
      .mockResolvedValueOnce({
        list: [makeCandidate({ id: "inq-2", inquiryCode: "INQ-002", customerName: "Bob" })],
        total: 25,
        page: 2,
        pageSize: 20,
      });

    const ctx = mountDialog();
    ctx.controller.open("inquiry");
    await flush();

    // 首次加载失败显示重试，不自动关联
    expect(ctx.controller.loadError.value).toBe("network down");
    expect(mocks.waLink).not.toHaveBeenCalled();

    // 重试加载第 1 页（计调范围 + 总数 25）
    await ctx.controller.loadCandidates();
    await flush();
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.scopeOwn");
    expect(collectText(ctx.root)).toContain('inboxBusinessLink.totalCount:{"total":25}');
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.channels.whatsapp");
    expect(collectText(ctx.root)).toContain("Alice");
    expect(collectText(ctx.root)).toContain("计调甲");

    // 翻页到第 2 页携带关键词
    ctx.controller.keyword.value = "Bob";
    ctx.controller.paginate({ page: 2, limit: 20 });
    await flush();
    expect(mocks.waCandidates).toHaveBeenLastCalledWith("conv-1", {
      kind: "inquiry",
      keyword: "Bob",
      page: 2,
      pageSize: 20,
    });

    // 切换身份为独立站负责人：清空旧候选与选择，重新打开后显示全站范围和禁选原因
    setUser({
      userId: "mgr-1",
      identityId: "id-mgr",
      scope: "website",
      roles: ["BUSINESS_MANAGER"],
      perms: ["website:inquiry:list", "ledger:direct:list", "ledger:direct:update"],
    });
    await flush();
    expect(ctx.controller.visible.value).toBe(false);
    expect(ctx.controller.candidates.value).toEqual([]);
    expect(ctx.controller.total.value).toBe(0);

    mocks.waCandidates.mockResolvedValueOnce({
      list: [
        makeCandidate({
          id: "inq-foreign",
          inquiryId: "inq-foreign",
          inquiryCode: "INQ-OTHER",
          ownerId: "coord-2",
          ownerName: "计调乙",
          disabledReason: "收客计调与会话负责人不一致",
        }),
      ],
      total: 12,
      page: 1,
      pageSize: 20,
    });
    ctx.controller.open("inquiry");
    await flush();
    const text = collectText(ctx.root);
    expect(text).toContain("inboxBusinessLink.scopeAll");
    expect(text).toContain("收客计调与会话负责人不一致");

    // 点击禁选候选无法进入确认页
    ctx.controller.selectCandidate(ctx.controller.candidates.value[0]!);
    expect(ctx.controller.step.value).toBe("select-inquiry");
    ctx.unmount();
  });

  it("方向一（从询盘进入）：含已关联台账组合须确认改派锁，返回改选后仅提交最后确认记录并刷新详情", async () => {
    const first = makeCandidate({
      id: "inq-1",
      inquiryId: "inq-1",
      inquiryCode: "INQ-001",
      ledgerId: "led-1",
      orderNo: "DL-001",
      locksAssignment: true,
    });
    const second = makeCandidate({
      id: "inq-2",
      inquiryId: "inq-2",
      inquiryCode: "INQ-002",
      ledgerId: "led-2",
      orderNo: "DL-002",
      locksAssignment: true,
    });
    mocks.waCandidates.mockResolvedValue({ list: [first, second], total: 2, page: 1, pageSize: 20 });

    const ctx = mountDialog();
    ctx.controller.open("inquiry");
    await flush();

    // 先选第一条，返回后再选第二条
    ctx.controller.selectCandidate(first);
    await flush();
    expect(ctx.controller.step.value).toBe("confirm");
    expect(collectText(ctx.root)).toContain("INQ-001");
    expect(collectText(ctx.root)).toContain("DL-001");
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.assignmentLockWarning");
    expect(ctx.controller.canSubmit.value).toBe(false);

    ctx.controller.backToSelection();
    await flush();
    ctx.controller.selectCandidate(second);
    await flush();
    expect(ctx.controller.canSubmit.value).toBe(false);

    // 勾选改派锁确认后提交，并发二次点击只发一次请求
    let resolveSubmit!: (value: { inquiryId: string; ledgerId: string | null; changed: boolean }) => void;
    mocks.waLink.mockImplementationOnce(() => new Promise((resolve) => { resolveSubmit = resolve; }));

    ctx.controller.lockConfirmed.value = true;
    await flush();
    expect(ctx.controller.canSubmit.value).toBe(true);

    const p1 = ctx.controller.submit();
    const p2 = ctx.controller.submit();
    expect(mocks.waLink).toHaveBeenCalledTimes(1);
    expect(mocks.waLink).toHaveBeenCalledWith("conv-1", {
      inquiryId: "inq-2",
      ledgerId: "led-2",
      version: 3,
      confirmAssignmentLock: true,
    });

    resolveSubmit({ inquiryId: "inq-2", ledgerId: "led-2", changed: true });
    await Promise.all([p1, p2]);
    expect(ctx.onRefresh).toHaveBeenCalledTimes(1);
    expect(ctx.controller.visible.value).toBe(false);
    ctx.unmount();
  });

  it("缺台账查看权时隐藏台账编号但仍按锁定标志要求确认，且不传 ledgerId", async () => {
    setUser({
      perms: ["website:inquiry:list"],
      allowedRoutes: ["WebsiteInquiryList"],
    });
    const candidate = makeCandidate({
      id: "inq-locked",
      inquiryId: "inq-locked",
      inquiryCode: "INQ-LOCK",
      ledgerId: "led-hidden",
      orderNo: "DL-HIDDEN",
      locksAssignment: true,
    });
    mocks.mailCandidates.mockResolvedValue({ list: [candidate], total: 1, page: 1, pageSize: 20 });
    mocks.mailLink.mockResolvedValue({ inquiryId: "inq-locked", ledgerId: null, changed: false });

    const ctx = mountDialog({
      context: makeContext({ channel: "mail", conversationId: "thread-1", canLinkLedger: false }),
    });
    ctx.controller.open("inquiry");
    await flush();

    // 候选中不显示台账编号
    expect(collectText(ctx.root)).not.toContain("DL-HIDDEN");
    ctx.controller.selectCandidate(candidate);
    await flush();
    expect(collectText(ctx.root)).not.toContain("DL-HIDDEN");
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.assignmentLockWarning");

    ctx.controller.lockConfirmed.value = true;
    await ctx.controller.submit();
    expect(mocks.mailLink).toHaveBeenCalledWith("thread-1", {
      inquiryId: "inq-locked",
      version: 3,
      confirmAssignmentLock: true,
    });
    // 重复提交同一组合（changed: false）按已关联成功处理并刷新
    expect(mocks.success).toHaveBeenCalledWith("inboxBusinessLink.alreadyLinked");
    expect(ctx.onRefresh).toHaveBeenCalledTimes(1);
    ctx.unmount();
  });

  it("方向二（从台账进入）：已有询盘直接确认；独立台账优先采用本会话已有询盘", async () => {
    const pairedLedger = makeCandidate({
      id: "led-paired",
      inquiryId: "inq-orig",
      inquiryCode: "INQ-ORIG",
      ledgerId: "led-paired",
      orderNo: "DL-PAIRED",
      orderStatus: "unconverted",
      workflowStatus: "pending_operation",
      locksAssignment: true,
    });
    const standaloneLedger = makeCandidate({
      id: "led-solo",
      inquiryId: null,
      inquiryCode: null,
      customerName: null,
      contactInfo: null,
      ledgerId: "led-solo",
      orderNo: "DL-SOLO",
      itinerary: "北京五日游",
      departureDate: "2026-12-25",
      orderStatus: "unconverted",
      workflowStatus: "pending_confirmation",
      locksAssignment: true,
    });
    mocks.mailCandidates.mockResolvedValue({ list: [pairedLedger, standaloneLedger], total: 2, page: 1, pageSize: 20 });

    // 2A：已有询盘的台账
    const ctx1 = mountDialog({
      context: makeContext({ channel: "mail", conversationId: "thread-a", version: 5 }),
    });
    ctx1.controller.open("ledger");
    await flush();
    expect(collectText(ctx1.root)).toContain("DL-SOLO");
    expect(collectText(ctx1.root)).toContain("北京五日游");
    expect(collectText(ctx1.root)).toContain("2026-12-25");

    ctx1.controller.selectCandidate(pairedLedger);
    await flush();
    expect(ctx1.controller.step.value).toBe("confirm");
    ctx1.controller.lockConfirmed.value = true;
    await ctx1.controller.submit();
    expect(mocks.mailLink).toHaveBeenCalledWith("thread-a", {
      inquiryId: "inq-orig",
      ledgerId: "led-paired",
      version: 5,
      confirmAssignmentLock: true,
    });
    ctx1.unmount();

    // 2B：独立台账（草稿/待审核、已审核、已操作均允许）且会话已有询盘，优先采用本会话询盘
    mocks.mailLink.mockClear();
    const ctx2 = mountDialog({
      context: makeContext({ channel: "mail", conversationId: "thread-b", inquiryId: "inq-existing", version: 7 }),
      linkedInquiry: makeInquiry({ id: "inq-existing", code: "INQ-20261201-099" }),
    });
    ctx2.controller.open("ledger");
    await flush();
    ctx2.controller.selectCandidate(standaloneLedger);
    await flush();
    expect(ctx2.controller.step.value).toBe("confirm");
    expect(collectText(ctx2.root)).toContain("INQ-20261201-099");
    expect(collectText(ctx2.root)).toContain("inboxBusinessLink.adoptedConversationInquiry");

    ctx2.controller.lockConfirmed.value = true;
    await ctx2.controller.submit();
    expect(mocks.mailLink).toHaveBeenCalledWith("thread-b", {
      inquiryId: "inq-existing",
      ledgerId: "led-solo",
      version: 7,
      confirmAssignmentLock: true,
    });
    ctx2.unmount();
  });

  it.each([true, false])("补建询盘返回 created=%s 后，重新选择从台账开始", async (created) => {
    const standaloneOperated = makeCandidate({
      id: "led-operated",
      inquiryId: null,
      inquiryCode: null,
      customerName: null,
      ledgerId: "led-operated",
      orderNo: "DL-OP-01",
      itinerary: "上海三日",
      departureDate: "2027-01-05",
      orderStatus: "converted",
      workflowStatus: "operated",
      locksAssignment: true,
    });
    const inquiryWithOtherLedger = makeCandidate({
      id: "inq-taken",
      inquiryId: "inq-taken",
      inquiryCode: "INQ-TAKEN",
      ledgerId: "led-other",
      orderNo: "DL-OTHER",
    });
    const inquiryFree = makeCandidate({
      id: "inq-free",
      inquiryId: "inq-free",
      inquiryCode: "INQ-FREE",
      ledgerId: null,
    });
    mocks.waCandidates
      .mockResolvedValueOnce({ list: [standaloneOperated], total: 1, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ list: [inquiryWithOtherLedger, inquiryFree], total: 2, page: 1, pageSize: 20 });

    const ctx = mountDialog({
      context: makeContext({ channel: "whatsapp", conversationId: "conv-solo", version: 2 }),
    });
    ctx.controller.open("ledger");
    await flush();

    // 选独立台账 -> 保留待关联台账并转入补选询盘
    ctx.controller.selectCandidate(standaloneOperated);
    await flush();
    expect(ctx.controller.step.value).toBe("select-inquiry");
    expect(ctx.controller.pendingLedger.value?.orderNo).toBe("DL-OP-01");

    // 已有其他台账的询盘禁选
    expect(ctx.controller.disabledReasonOf(inquiryWithOtherLedger)).toBe("inboxBusinessLink.conflictWithPendingLedger");
    ctx.controller.selectCandidate(inquiryWithOtherLedger);
    expect(ctx.controller.step.value).toBe("select-inquiry");

    // 走新建询盘流程，中途取消不提交台账
    await ctx.controller.requestCreateInquiry();
    expect(ctx.onRequestCreateInquiry).toHaveBeenCalledTimes(1);
    expect(ctx.controller.visible.value).toBe(false);
    ctx.controller.resumeAfterInquiryCancelled();
    await flush();
    expect(ctx.controller.visible.value).toBe(true);
    expect(ctx.controller.step.value).toBe("select-inquiry");
    expect(mocks.waLink).not.toHaveBeenCalled();

    // 再次发起新建询盘并完成创建：刷新版本后返回确认页，清晰区分已建询盘与待确认台账
    await ctx.controller.requestCreateInquiry();
    ctx.contextRef.value = makeContext({
      channel: "whatsapp",
      conversationId: "conv-solo",
      inquiryId: "inq-created",
      version: 3,
      canLinkInquiry: false,
      canLinkLedger: true,
    });
    mocks.websiteInquiry.mockResolvedValueOnce(makeInquiry({ id: "inq-created", code: "INQ-NEW-01" }));
    await ctx.controller.resumeAfterInquiryCreated("inq-created", created);
    await flush();

    expect(ctx.controller.visible.value).toBe(true);
    expect(ctx.controller.step.value).toBe("confirm");
    expect(ctx.controller.selectedInquiry.value?.newlyCreated).toBe(created);
    expect(collectText(ctx.root)).toContain("INQ-NEW-01");
    expect(collectText(ctx.root)).toContain("DL-OP-01");

    ctx.controller.backToSelection();
    await flush();
    expect(ctx.controller.step.value).toBe("select-ledger");
    expect(mocks.waCandidates).toHaveBeenLastCalledWith("conv-solo", expect.objectContaining({ kind: "ledger", page: 1 }));

    // 此时若点取消，不提交待关联台账
    ctx.controller.cancel();
    await flush();
    expect(mocks.waLink).not.toHaveBeenCalled();
    expect(ctx.controller.pendingLedger.value).toBeNull();
    ctx.unmount();
  });

  it("切换咨询清空前一份候选和选择并丢弃旧请求，提交只针对最后确认的当前会话", async () => {
    let resolveOld!: (value: { list: InboxBusinessCandidate[]; total: number; page: number; pageSize: number }) => void;
    mocks.waCandidates
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce({
        list: [makeCandidate({ id: "inq-c2", inquiryId: "inq-c2", inquiryCode: "INQ-C2" })],
        total: 1,
        page: 1,
        pageSize: 20,
      });

    const ctx = mountDialog({
      context: makeContext({ conversationId: "conv-1", version: 1 }),
    });
    ctx.controller.open("inquiry");

    // 在旧咨询请求返回前切换到 conv-2
    ctx.contextRef.value = makeContext({ conversationId: "conv-2", version: 9, customerLabel: "Charlie" });
    await flush();

    // 旧咨询响应迟到不得污染当前候选
    resolveOld({
      list: [makeCandidate({ id: "inq-stale", inquiryId: "inq-stale", inquiryCode: "INQ-STALE" })],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    await flush();
    expect(ctx.controller.candidates.value).toEqual([]);
    expect(ctx.controller.visible.value).toBe(false);

    // 在 conv-2 上重新打开、选择并提交
    ctx.controller.open("inquiry");
    await flush();
    ctx.controller.selectCandidate(ctx.controller.candidates.value[0]!);
    await ctx.controller.submit();

    expect(mocks.waLink).toHaveBeenCalledWith("conv-2", {
      inquiryId: "inq-c2",
      version: 9,
      confirmAssignmentLock: false,
    });
    ctx.unmount();
  });

  it("处理 409 版本/归属/占用冲突并刷新重选，处理 403 缺权限收起失效入口", async () => {
    const candidate = makeCandidate({ id: "inq-1", inquiryId: "inq-1" });
    mocks.waCandidates.mockResolvedValue({ list: [candidate], total: 1, page: 1, pageSize: 20 });

    const ctx = mountDialog();
    ctx.controller.open("inquiry");
    await flush();
    ctx.controller.selectCandidate(candidate);

    // 409 冲突：提示原因、刷新详情、退回候选重新加载
    mocks.waLink.mockRejectedValueOnce(new ApiError("conflict", { code: "CONFLICT", status: 409, serverMessage: "会话已更新，请刷新" }));
    ctx.onRefresh.mockImplementationOnce(async () => {
      ctx.contextRef.value = makeContext({ version: 4 });
    });
    await ctx.controller.submit();
    await flush();
    expect(mocks.warning).toHaveBeenCalledWith('inboxBusinessLink.conflictRefresh:{"message":"会话已更新，请刷新"}');
    expect(ctx.onRefresh).toHaveBeenCalledTimes(1);
    expect(ctx.controller.step.value).toBe("select-inquiry");
    expect(ctx.controller.visible.value).toBe(true);

    // 403 缺权限：提示原因、刷新详情并收起弹窗
    ctx.controller.selectCandidate(candidate);
    mocks.waLink.mockRejectedValueOnce(new ApiError("forbidden", { code: "AUTH_FORBIDDEN", status: 403, serverMessage: "无权维护此会话的业务关联" }));
    ctx.onRefresh.mockImplementationOnce(async () => {
      ctx.contextRef.value = makeContext({ canLinkInquiry: false, canLinkLedger: false });
    });
    await ctx.controller.submit();
    await flush();
    expect(mocks.error).toHaveBeenCalledWith("无权维护此会话的业务关联");
    expect(ctx.controller.visible.value).toBe(false);
    ctx.unmount();
  });

  it("useLinkedInquirySummary 按 inquiryId 懒加载编号并在切换身份或无权时清空", async () => {
    const inquiryId = ref<string | null>("inq-1");
    const canView = ref(true);
    mocks.websiteInquiry.mockResolvedValueOnce(makeInquiry({ id: "inq-1", code: "INQ-LOADED-1" }));

    const scope = effectScope();
    const state = scope.run(() => useLinkedInquirySummary(inquiryId, canView))!;
    await flush();
    expect(state.code.value).toBe("INQ-LOADED-1");

    // 失去查看权限后清空编号
    canView.value = false;
    await flush();
    expect(state.code.value).toBeNull();

    // 身份切换清空缓存
    canView.value = true;
    mocks.websiteInquiry.mockResolvedValueOnce(makeInquiry({ id: "inq-1", code: "INQ-LOADED-2" }));
    await flush();
    expect(state.code.value).toBe("INQ-LOADED-2");

    setUser({ userId: "coord-2", identityId: "id-2" });
    mocks.websiteInquiry.mockRejectedValueOnce(new ApiError("not found", { code: "NOT_FOUND", status: 404 }));
    await flush();
    expect(state.code.value).toBeNull();

    // inquiryId 从空变为新值且紧接着显式 reload 时去重，只请求一次
    mocks.websiteInquiry.mockClear();
    inquiryId.value = null;
    await flush();
    let resolveNew!: (value: WebsiteInquiry) => void;
    mocks.websiteInquiry.mockReturnValueOnce(new Promise((resolve) => { resolveNew = resolve; }));
    inquiryId.value = "inq-dedup";
    const reloadPromise = state.reload();
    await flush();
    expect(mocks.websiteInquiry).toHaveBeenCalledTimes(1);
    resolveNew(makeInquiry({ id: "inq-dedup", code: "INQ-DEDUP" }));
    expect((await reloadPromise)?.code).toBe("INQ-DEDUP");
    expect(state.code.value).toBe("INQ-DEDUP");
    scope.stop();
  });

  it("新建询盘后点击重新选择会清空询盘候选与筛选条件，权限失效时不重开弹窗", async () => {
    const ledger = makeCandidate({ id: "led-solo", ledgerId: "led-solo", orderNo: "DL-SOLO", inquiryId: null, inquiryCode: null });
    const inquiryCandidate = makeCandidate({ id: "inq-old", inquiryId: "inq-old", inquiryCode: "INQ-OLD", ledgerId: null });
    mocks.waCandidates
      .mockResolvedValueOnce({ list: [ledger], total: 1, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ list: [inquiryCandidate], total: 1, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ list: [ledger], total: 1, page: 1, pageSize: 20 });
    const ctx = mountDialog({
      context: makeContext({ canCreateInquiry: true }),
      linkedInquiry: null,
      onRequestCreateInquiry: () => true,
    });

    ctx.controller.open("ledger");
    await flush();
    ctx.controller.selectCandidate(ledger);
    await flush();
    ctx.controller.setKeyword("old-query");
    ctx.controller.setPage(2);

    await ctx.controller.requestCreateInquiry();
    expect(ctx.controller.visible.value).toBe(false);
    await ctx.controller.resumeAfterInquiryCreated("inq-existing", false);
    expect(ctx.controller.step.value).toBe("confirm");
    expect(ctx.controller.selectedInquiry.value?.newlyCreated).toBe(false);

    ctx.controller.backToSelection();
    expect(ctx.controller.step.value).toBe("select-ledger");
    expect(ctx.controller.keyword.value).toBe("");
    expect(ctx.controller.page.value).toBe(1);
    expect(ctx.controller.candidates.value).toEqual([]);
    await flush();

    // 等待建单期间失去 canLinkLedger 权限，取消时不再重开失效弹窗
    ctx.controller.selectCandidate(ledger);
    await flush();
    await ctx.controller.requestCreateInquiry();
    ctx.contextRef.value = makeContext({ canLinkLedger: false });
    ctx.controller.resumeAfterInquiryCancelled();
    expect(ctx.controller.visible.value).toBe(false);
    ctx.unmount();
  });
});
