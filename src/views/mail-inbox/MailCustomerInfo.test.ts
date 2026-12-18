/* eslint vue/one-component-per-file: off, vue/require-default-prop: off -- Component tests provide lightweight Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  defineComponent,
  h,
  nextTick,
  ref,
  type ComponentPublicInstance,
  type VNode,
  type Ref,
} from "vue";
import type { MailDetail } from "@/types/mail";
import type { UserInfo } from "@/types/user";
import type { InboxBusinessCandidate, WebsiteInquiry, WebsiteInquiryInput } from "@/types/website";

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  customerNotes: vi.fn(),
  saveCustomerNotes: vi.fn(),
  deleteMessage: vi.fn(),
  messageBody: vi.fn(),
  inquiry: vi.fn(),
  detail: vi.fn(),
  businessLinkCandidates: vi.fn(),
  linkBusiness: vi.fn(),
  websiteConfig: vi.fn(),
  websiteInquiry: vi.fn(),
  openUserPage: vi.fn(),
}));

const userState = vi.hoisted(() => ({
  userInfo: {
    userId: "coord-1",
    identityId: "id-1",
    username: "coord1",
    scope: "website",
    roles: ["COORDINATOR"],
    perms: [
      "mail:thread:list",
      "mail:thread:update",
      "mail:inquiry:create",
      "website:inquiry:list",
      "website:inquiry:create",
      "ledger:direct:list",
      "ledger:direct:create",
      "ledger:direct:update",
    ],
    allowedRoutes: ["WebsiteInquiryList", "WebsiteLedger"],
  } as UserInfo,
}));

vi.mock("element-plus", () => ({
  ElMessage: { success: mocks.success, warning: mocks.warning, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}));
vi.mock("@element-plus/icons-vue", () => ({
  ArrowRight: defineComponent({ render: () => null }),
  Paperclip: defineComponent({ render: () => null }),
  Search: defineComponent({ render: () => null }),
  Box: defineComponent({ render: () => null }),
  CircleClose: defineComponent({ render: () => null }),
  WarningFilled: defineComponent({ render: () => null }),
  InfoFilled: defineComponent({ render: () => null }),
}));
vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn(), resolve: vi.fn() }),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key) }),
}));
vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
  translateIfExists: () => undefined,
}));
vi.mock("@/utils/user-interaction", () => ({
  openUserPage: mocks.openUserPage,
  isUserInput: () => false,
}));
vi.mock("@/stores/user", async () => {
  const { reactive } = await import("vue");
  const store = reactive({ userInfo: userState.userInfo });
  return { useUserStore: () => store };
});
vi.mock("@/services/mail.service", () => ({
  mailService: {
    customerNotes: mocks.customerNotes,
    deleteMessage: mocks.deleteMessage,
    messageBody: mocks.messageBody,
    saveCustomerNotes: mocks.saveCustomerNotes,
    inquiry: mocks.inquiry,
    detail: mocks.detail,
    businessLinkCandidates: mocks.businessLinkCandidates,
    linkBusiness: mocks.linkBusiness,
  },
}));
vi.mock("@/services/website.service", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  websiteService: {
    config: mocks.websiteConfig,
    inquiry: mocks.websiteInquiry,
  },
}));
vi.mock("@/views/whatsapp/components/AssignDialog.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("@/views/whatsapp/components/CustomerNotesPanel.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("@/views/whatsapp/useCustomerNotes", () => ({
  useCustomerNotes: () => ({
    saving: ref(false),
    dirty: ref(false),
    entry: ref(null),
    select: vi.fn(),
    load: vi.fn(),
    save: vi.fn(),
  }),
}));
vi.mock("@/components/SectionCard/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return this.$slots.default?.();
    },
  }),
}));

let editorProps: { modelValue: boolean; onSave?: (input: WebsiteInquiryInput) => Promise<void> } | null = null;
vi.mock("@/views/website-inquiries/components/WebsiteInquiryEditor.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    props: { modelValue: Boolean },
    setup(props, { attrs }) {
      return () => {
        editorProps = {
          modelValue: Boolean(props.modelValue),
          onSave: attrs.onSave as ((input: WebsiteInquiryInput) => Promise<void>) | undefined,
        };
        return props.modelValue ? h("div", { "data-inquiry-editor": "open" }) : null;
      };
    },
  }),
}));

import { useUserStore } from "@/stores/user";
import MailCustomerInfo from "./MailCustomerInfo.vue";
import MailThread from "./MailThread.vue";
import { ApiError } from "@/api/request";

type HostNode = {
  kind: "element" | "text" | "comment";
  tag?: string;
  text?: string;
  props?: Record<string, unknown>;
  style?: Record<string, string>;
  parent?: HostNode;
  children: HostNode[];
};

let teleportRoot: HostNode | null = null;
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
  querySelector: () => teleportRoot,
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

function makeMailDetail(patch: Partial<MailDetail> = {}): MailDetail {
  return {
    id: "thread-1",
    mailbox: "biz@lynxtour.cn",
    subject: "China Trip",
    customerEmail: "alice@example.com",
    customerName: "Alice",
    lastAt: "2026-12-01T08:00:00Z",
    unreadCount: 0,
    ownerId: "coord-1",
    ownerName: "计调甲",
    inquiryId: null,
    sourceMessageId: "msg-1",
    assignmentLocked: false,
    archived: false,
    version: 2,
    canArchive: true,
    canDeleteMessage: false,
    messages: [
      {
        id: "msg-1",
        threadId: "thread-1",
        direction: "inbound",
        state: "received",
        isRead: true,
        occurredAt: "2026-12-01T08:00:00Z",
        originalId: null,
        internetId: "<1@example.com>",
        sender: { email: "alice@example.com", name: "Alice" },
        recipients: [{ email: "biz@lynxtour.cn" }],
        replyTo: [],
        cc: [],
        subject: "China Trip",
        body: "Hello",
        signature: null,
        attachments: [],
        version: 1,
        hasOriginal: false,
        quotedHistory: [],
      },
    ],
    assignments: [],
    canReply: true,
    sendBlockedReason: null,
    canAssign: true,
    assignmentBlockedReason: null,
    canCreateInquiry: true,
    canUpdateCustomer: true,
    canCreateLedger: false,
    canLinkInquiry: true,
    canLinkLedger: true,
    ledger: null,
    signature: null,
    ...patch,
  };
}

function makeInquiry(patch: Partial<WebsiteInquiry> = {}): WebsiteInquiry {
  return {
    id: "inq-created-1",
    code: "INQ-MAIL-001",
    businessUnit: "website",
    countryItemId: "c-1",
    countryCode: "US",
    countryOrRegion: "USA",
    customerName: "Alice",
    plannedDays: 4,
    requirements: "Hello",
    ownerId: "coord-1",
    owner: "计调甲",
    contactInfo: "alice@example.com",
    receivedAt: "2026-12-01 16:00",
    contactChannel: "Email",
    whatsappSourceId: "",
    websiteInquiryNo: "",
    landingPage: "",
    acquisitionSource: "",
    startDate: "2026-12-20",
    pax: 2,
    destinations: [],
    internalRemark: "",
    status: "new",
    lostReason: "",
    hasActiveTour: false,
    version: 1,
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T08:00:00Z",
    ...patch,
  };
}

function mountMailInfo(initialDetail: MailDetail, onRefreshDetail?: () => Promise<void>) {
  const detailRef = ref<MailDetail>(initialDetail);
  const changed = vi.fn();
  const refreshDetail = vi.fn(onRefreshDetail ?? (async () => {}));
  const root: HostNode = { kind: "element", tag: "root", children: [] };
  teleportRoot = { kind: "element", tag: "body", parent: root, children: [] };
  root.children.push(teleportRoot);

  const host = defineComponent({
    setup() {
      return () => h(MailCustomerInfo, {
        detail: detailRef.value,
        sourceId: "msg-1",
        refreshDetail,
        onChanged: changed,
      });
    },
  });
  const app = renderer.createApp(host);
  app.config.globalProperties.$t = (key: string, params?: unknown) =>
    (params && typeof params === "object" ? `${key}:${JSON.stringify(params)}` : key);
  const passthrough = defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return this.$slots.default?.();
    },
  });
  app.component("SectionCard", passthrough);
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
  for (const name of [
    "ElForm", "ElFormItem", "ElDescriptions", "ElDescriptionsItem", "ElTag", "ElSelect", "ElOption", "ElIcon",
  ]) {
    app.component(name, passthrough);
  }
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

  return {
    root,
    detailRef,
    refreshDetail,
    changed,
    unmount: () => app.unmount(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  editorProps = null;
  const store = useUserStore();
  store.userInfo = { ...userState.userInfo };
  mocks.websiteConfig.mockResolvedValue({ cities: [] });
  mocks.customerNotes.mockResolvedValue({
    conversationId: "thread-1",
    version: 2,
    customerName: "Alice",
    countryItemId: "c-1",
    plannedDays: 4,
    startDate: "2026-12-20",
    pax: 2,
    contactInfo: "alice@example.com",
    destinations: [],
    requirements: "Hello",
    internalRemark: "",
    updatedAt: null,
  });
  mocks.inquiry.mockResolvedValue({ inquiryId: "inq-created-1", created: true });
  mocks.websiteInquiry.mockResolvedValue(makeInquiry());
  mocks.linkBusiness.mockResolvedValue({ inquiryId: "inq-created-1", ledgerId: "led-solo-1", changed: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("MailCustomerInfo 邮件收件箱关联已有询盘与台账", () => {
  it("独立台账且邮件无询盘：按现有流程新建询盘后返回确认并提交最新会话版本，成功后刷新详情与改派锁", async () => {
    const standaloneLedger: InboxBusinessCandidate = {
      id: "led-solo-1",
      ownerId: "coord-1",
      ownerName: "计调甲",
      inquiryId: null,
      inquiryCode: null,
      customerName: null,
      contactInfo: null,
      startDate: null,
      pax: null,
      destinations: null,
      inquiryStatus: null,
      ledgerId: "led-solo-1",
      orderNo: "DL-MAIL-SOLO",
      itinerary: "成都四日定制",
      departureDate: "2027-02-01",
      orderStatus: "unconverted",
      reviewedAt: null,
      workflowStatus: "pending_operation",
      locksAssignment: true,
      disabledReason: null,
    };
    mocks.businessLinkCandidates
      .mockResolvedValueOnce({ list: [standaloneLedger], total: 1, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 });

    let refreshStep = 0;
    const ctx = mountMailInfo(makeMailDetail({ version: 2 }), async () => {
      refreshStep++;
      if (refreshStep === 1) {
        // 新建询盘后会话版本升至 3，已带 inquiryId，但台账尚未关联
        ctx.detailRef.value = makeMailDetail({
          version: 3,
          inquiryId: "inq-created-1",
          canCreateInquiry: false,
          canLinkInquiry: false,
          canLinkLedger: true,
        });
      } else {
        // 关联台账成功后会话版本升至 4，显示台账编号且锁定改派
        ctx.detailRef.value = makeMailDetail({
          version: 4,
          inquiryId: "inq-created-1",
          ledger: { id: "led-solo-1", orderNo: "DL-MAIL-SOLO" },
          assignmentLocked: true,
          canAssign: false,
          assignmentBlockedReason: "locked",
          canCreateInquiry: false,
          canLinkInquiry: false,
          canLinkLedger: false,
        });
      }
    });
    await flush();

    // 点击「关联已有台账」-> 选独立台账 -> 进入补选询盘步骤
    clickButton(ctx.root, "inboxBusinessLink.linkExistingLedger");
    await flush();
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.channels.mail");
    expect(collectText(ctx.root)).toContain("DL-MAIL-SOLO");
    clickButton(ctx.root, "inboxBusinessLink.selectAction");
    await flush();
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.createInquiryForLedger");

    // 走现有新建询盘流程，保存后返回待确认台账页
    clickButton(ctx.root, "inboxBusinessLink.createInquiryForLedger");
    await flush();
    expect(editorProps?.modelValue).toBe(true);

    const onSave = editorProps?.onSave as (input: WebsiteInquiryInput) => Promise<void>;
    await onSave({
      countryItemId: "c-1",
      customerName: "Alice",
      plannedDays: 4,
      requirements: "Hello",
      contactInfo: "alice@example.com",
      receivedAt: "2026-12-01 16:00",
      contactChannel: "Email",
      whatsappSourceId: "",
      websiteInquiryNo: "",
      landingPage: "",
      acquisitionSource: "",
      startDate: "2026-12-20",
      pax: 2,
      destinations: [],
      internalRemark: "",
      lostReason: "",
    });
    await flush();

    // 已区分新建成功与待确认台账，此时尚未调用 PUT /business-links，且仅拉取一次询盘摘要
    expect(mocks.linkBusiness).not.toHaveBeenCalled();
    expect(mocks.websiteInquiry).toHaveBeenCalledTimes(1);
    expect(collectText(ctx.root)).toContain("inboxBusinessLink.createdInquiryNotice");
    expect(collectText(ctx.root)).toContain("INQ-MAIL-001");
    expect(collectText(ctx.root)).toContain("DL-MAIL-SOLO");

    // 勾选改派锁确认后提交，使用刷新后的最新 version=3
    clickButton(ctx.root, "inboxBusinessLink.assignmentLockConfirmLabel");
    await flush();
    clickButton(ctx.root, "inboxBusinessLink.confirmSubmit");
    await flush();

    expect(mocks.linkBusiness).toHaveBeenCalledTimes(1);
    expect(mocks.linkBusiness).toHaveBeenCalledWith("thread-1", {
      inquiryId: "inq-created-1",
      ledgerId: "led-solo-1",
      version: 3,
      confirmAssignmentLock: true,
    });
    expect(ctx.refreshDetail).toHaveBeenCalledTimes(2);

    // 刷新后右栏显示询盘编号、台账编号和锁定状态，禁用改派并隐藏关联入口
    const finalText = collectText(ctx.root);
    const [reassign] = findNodes(ctx.root, node => node.tag === "button" && collectText(node) === "whatsapp.reassign");
    expect(reassign?.props?.disabled).toBe(true);
    expect(findNodes(ctx.root, node => node.props?.content === "inboxAssignment.locked" && node.props?.disabled === false)).toHaveLength(1);
    expect(mocks.websiteInquiry).toHaveBeenCalledTimes(2);
    expect(finalText).toContain("INQ-MAIL-001");
    expect(finalText).toContain("DL-MAIL-SOLO");
    expect(finalText).toContain("inboxBusinessLink.locked");
    expect(finalText).not.toContain("inboxBusinessLink.linkExistingLedger");
    ctx.unmount();
  });

  it("缺台账查看权时邮件右栏隐藏台账编号与台账入口", async () => {
    const store = useUserStore();
    store.userInfo = {
      ...userState.userInfo,
      perms: ["mail:thread:list", "website:inquiry:list"],
      allowedRoutes: ["WebsiteInquiryList"],
    };
    const ctx = mountMailInfo(makeMailDetail({
      inquiryId: "inq-created-1",
      ledger: { id: "led-secret", orderNo: "DL-NO-ACCESS" },
      canLinkInquiry: false,
      canLinkLedger: false,
    }));
    await flush();
    const text = collectText(ctx.root);
    expect(text).toContain("INQ-MAIL-001");
    expect(text).not.toContain("DL-NO-ACCESS");
    expect(text).not.toContain("inboxBusinessLink.linkExistingLedger");
    ctx.unmount();
  });
});

function mountThread(detail: Ref<MailDetail>, refresh = vi.fn()) {
  vi.stubGlobal("document", { getElementById: () => null });
  const root: HostNode = { kind: "element", tag: "root", children: [] };
  const app = renderer.createApp({ render: () => h(MailThread, { detail: detail.value, onRefresh: refresh }) });
  app.config.globalProperties.$t = (key: string) => key;
  app.component("ElButton", defineComponent({ setup: (_, { slots }) => () => h("button", slots.default?.()) }));
  for (const name of ["ElTag", "ElIcon", "ElAlert"]) app.component(name, defineComponent({ render: () => null }));
  app.mount(root);
  return { root, unmount: () => { app.unmount(); vi.unstubAllGlobals(); } };
}

it("loads long turns on demand and retries a failed quote using its actual source", async () => {
  const detail = ref(makeMailDetail());
  const latest = detail.value.messages[0]!;
  latest.hasOriginal = true;
  detail.value.messages.unshift({
    ...latest,
    id: "earlier",
    body: "Preview…",
    bodyDeferred: true,
    quotedHistory: [{
      sourceMessageId: latest.id, position: 4, sender: "Quoted guest",
      sentAt: "", to: null, cc: null, subject: null, body: "History…", bodyDeferred: true,
    }],
  });
  const { root, unmount } = mountThread(detail);
  try {
    expect(collectText(root)).toContain("Hello");
    expect(mocks.messageBody).not.toHaveBeenCalled();
    mocks.messageBody.mockResolvedValueOnce({ body: "Full earlier text" });
    clickButton(root, "Preview…");
    await flush();
    expect(mocks.messageBody).toHaveBeenCalledWith("thread-1", "earlier", "current");
    expect(collectText(root)).toContain("Full earlier text");
    clickButton(root, "alice@example.com");
    await flush();
    clickButton(root, "Preview…");
    await flush();
    expect(mocks.messageBody).toHaveBeenCalledOnce();
    mocks.messageBody.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce({ body: "Full history" });
    clickButton(root, "History…");
    await flush();
    expect(collectText(root)).toContain("Offline");
    clickButton(root, "common.retry");
    await flush();
    expect(mocks.messageBody).toHaveBeenLastCalledWith("thread-1", latest.id, 4);
    expect(collectText(root)).toContain("Full history");
    mocks.messageBody.mockResolvedValueOnce({ body: "Original text" });
    const original = findNodes(root, node => node.tag === "details").at(-1)!;
    (original.props!.onToggle as (event: unknown) => void)({ currentTarget: { open: true } });
    await flush();
    expect(mocks.messageBody).toHaveBeenLastCalledWith("thread-1", latest.id, "original");
    expect(collectText(root)).toContain("Original text");
  } finally {
    unmount();
  }
});

it("deletes against the version shown before confirmation and refreshes on conflict", async () => {
  const detail = ref(makeMailDetail({ canDeleteMessage: true, canReply: false, version: 2 }));
  const refresh = vi.fn();
  let confirm!: () => void;
  mocks.confirm.mockReturnValueOnce(new Promise<void>(resolve => { confirm = resolve; }));
  mocks.deleteMessage.mockRejectedValueOnce(new ApiError("版本变化", { status: 409, code: "CONFLICT" }));
  const { root, unmount } = mountThread(detail, refresh);
  try {
    clickButton(root, "common.delete");
    detail.value = { ...detail.value, version: 3 };
    await nextTick();
    confirm();
    await flush();
    expect(mocks.deleteMessage).toHaveBeenCalledWith("thread-1", "msg-1", 2, undefined);
    expect(refresh).toHaveBeenCalledOnce();
  } finally {
    unmount();
  }
});
