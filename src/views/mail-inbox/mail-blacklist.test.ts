/* eslint vue/one-component-per-file: off, vue/require-default-prop: off -- Component tests use lightweight Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  defineComponent,
  h,
  nextTick,
  reactive,
  type ComponentPublicInstance,
} from "vue";
import { ApiError } from "@/api/request";
import zhCn from "@/lang/package/zh-cn.json";
import type { MailDetail, MailReadingMessage } from "@/types/mail";

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  blockSender: vi.fn(),
  blacklist: vi.fn(),
  removeBlacklist: vi.fn(),
  mailboxes: vi.fn(),
  list: vi.fn(),
  detail: vi.fn(),
  read: vi.fn(),
  setArchived: vi.fn(),
  deleteMessage: vi.fn(),
  openDraft: vi.fn(),
  download: vi.fn(),
  unreadRefresh: vi.fn(),
  removeNotesDraft: vi.fn(),
  routerReplace: vi.fn(),
}));

const routeState = vi.hoisted(() => ({
  query: {} as Record<string, string | undefined>,
}));

const userState = vi.hoisted(() => ({
  userInfo: {
    userId: "user-1",
    identityId: "id-1",
    perms: ["mail:thread:list", "mail:message:delete"],
  },
}));

vi.mock("element-plus", () => ({
  ElMessage: {
    success: mocks.success,
    info: mocks.info,
    warning: mocks.warning,
    error: mocks.error,
  },
  ElMessageBox: { confirm: mocks.confirm },
}));

vi.mock("@element-plus/icons-vue", () => ({
  ArrowRight: defineComponent({ render: () => null }),
  Message: defineComponent({ render: () => null }),
  Search: defineComponent({ render: () => null }),
  Paperclip: defineComponent({ render: () => null }),
}));

function resolveZh(key: string, params?: Record<string, unknown>): string {
  let cursor: unknown = zhCn;
  for (const part of key.split(".")) {
    cursor = cursor && typeof cursor === "object" ? (cursor as Record<string, unknown>)[part] : undefined;
  }
  if (typeof cursor !== "string") return key;
  return cursor.replace(/\{(\w+)\}/g, (_, k) => String(params?.[k] ?? ""));
}

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: resolveZh }),
}));
vi.mock("@/lang/utils", () => ({
  translate: resolveZh,
  translateIfExists: () => undefined,
}));

vi.mock("vue-router", async () => {
  const { reactive: makeReactive } = await import("vue");
  const route = makeReactive({ query: routeState.query });
  const router = {
    replace(target: { query?: Record<string, string | undefined> }) {
      mocks.routerReplace(target);
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(target.query ?? {})) {
        if (v !== undefined) next[k] = v;
      }
      for (const k of Object.keys(route.query)) delete route.query[k];
      Object.assign(route.query, next);
      return Promise.resolve();
    },
  };
  return { useRoute: () => route, useRouter: () => router };
});

vi.mock("@/stores/mail-unread", () => ({
  useMailUnreadStore: () => ({ refresh: mocks.unreadRefresh }),
}));
vi.mock("@/stores/user", async () => {
  const { reactive: makeReactive } = await import("vue");
  const store = makeReactive(userState);
  return { useUserStore: () => store };
});
vi.mock("@/views/whatsapp/notes-drafts", () => ({
  removeNotesDraft: mocks.removeNotesDraft,
}));
vi.mock("@/services/mail.service", () => ({
  mailService: {
    mailboxes: mocks.mailboxes,
    list: mocks.list,
    detail: mocks.detail,
    read: mocks.read,
    setArchived: mocks.setArchived,
    deleteMessage: mocks.deleteMessage,
    blockSender: mocks.blockSender,
    blacklist: mocks.blacklist,
    removeBlacklist: mocks.removeBlacklist,
    openDraft: mocks.openDraft,
    download: mocks.download,
  },
}));
vi.mock("@/services/website.service", () => ({
  websiteErrorMessage: (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)),
}));

vi.mock("@/components/AppDialog/index.vue", () => ({
  default: defineComponent({
    props: { modelValue: Boolean, title: { type: String, default: "" } },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: boolean; title: string }) {
      if (!this.modelValue) return null;
      return h("dialog", { title: this.title }, [
        this.title,
        ...(this.$slots.default?.() ?? []),
        ...(this.$slots.footer?.() ?? []),
      ]);
    },
  }),
}));

const tableRowsRef = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));

vi.mock("@/components/DataTable/index.vue", () => ({
  default: defineComponent({
    props: { data: { type: Array, default: () => [] }, error: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { data: Record<string, unknown>[]; error: string }) {
      tableRowsRef.rows = this.data;
      return h("data-table", { error: this.error }, this.$slots.default?.());
    },
  }),
}));

vi.mock("@/components/Pagination/index.vue", () => ({
  default: defineComponent({
    props: { page: Number, limit: Number, total: Number },
    emits: ["update:page", "update:limit"],
    render(this: ComponentPublicInstance & { page: number; limit: number; total: number }) {
      return h("pagination", {
        page: this.page,
        limit: this.limit,
        total: this.total,
        onChangePage: (next: number) => this.$emit("update:page", next),
      });
    },
  }),
}));

vi.mock("@/components/RowActions/index.vue", () => ({
  default: defineComponent({
    render(this: ComponentPublicInstance) {
      return h("div", this.$slots.default?.());
    },
  }),
}));
vi.mock("@/components/TableToolbar/index.vue", () => ({
  default: defineComponent({
    emits: ["refresh"],
    render(this: ComponentPublicInstance) {
      return h("div", { "data-toolbar": "true" }, this.$slots.default?.());
    },
  }),
}));
vi.mock("@/components/PageShell/index.vue", () => ({
  default: defineComponent({
    render(this: ComponentPublicInstance) {
      return h("div", [this.$slots.actions?.(), this.$slots.default?.()]);
    },
  }),
}));
vi.mock("@/components/SectionCard/index.vue", () => ({
  default: defineComponent({
    render(this: ComponentPublicInstance) {
      return h("div", this.$slots.default?.());
    },
  }),
}));
vi.mock("@/components/FilterBar/index.vue", () => ({
  default: defineComponent({
    render(this: ComponentPublicInstance) {
      return h("div", { class: "filter-bar" }, [this.$slots.default?.(), this.$slots.actions?.()]);
    },
  }),
}));
vi.mock("@/components/FeedbackState/index.vue", () => ({
  default: defineComponent({ render: () => h("div") }),
}));
vi.mock("@/components/InboxListLoadMore/index.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("@/components/NameAvatar/index.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("@/views/website-inquiries/components/InboxSplitLayout.vue", () => ({
  default: defineComponent({
    render(this: ComponentPublicInstance) {
      return h("div", [this.$slots.filters?.(), this.$slots.list?.(), this.$slots.default?.(), this.$slots.info?.()]);
    },
  }),
}));
vi.mock("./MailCustomerInfo.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("./MailThreadList.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("./MailSignature.vue", () => ({
  default: defineComponent({ render: () => null }),
}));

import { useUserStore } from "@/stores/user";
import { extractBlockCandidates, hasMultipleBlockSenders } from "./mail-blacklist";
import MailBlockSenderDialog from "./MailBlockSenderDialog.vue";
import MailBlacklistDialog from "./MailBlacklistDialog.vue";
import MailInboxPage from "./index.vue";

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
    if (target.parent) target.parent.children.splice(target.parent.children.indexOf(target), 1);
  },
  insert(target, parent, anchor) {
    if (target.parent) target.parent.children.splice(target.parent.children.indexOf(target), 1);
    target.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index < 0) parent.children.push(target);
    else parent.children.splice(index, 0, target);
  },
});

function textOf(node: HostNode): string {
  return [node.text ?? "", ...node.children.map(textOf)].filter(Boolean).join(" ");
}

function findAll(node: HostNode, predicate: (item: HostNode) => boolean): HostNode[] {
  return [
    ...(predicate(node) ? [node] : []),
    ...node.children.flatMap((child) => findAll(child, predicate)),
  ];
}

function registerStubs(app: ReturnType<typeof renderer.createApp>) {
  app.config.globalProperties.$t = resolveZh as typeof app.config.globalProperties.$t;
  app.directive("loading", {});
  app.component("ElButton", {
    props: { disabled: Boolean, loading: Boolean, type: { type: String, default: "" } },
    emits: ["click"],
    render(this: ComponentPublicInstance & { disabled: boolean; loading: boolean; type: string }) {
      return h(
        "button",
        {
          disabled: this.disabled,
          loading: this.loading,
          type: this.type,
          onClick: () => {
            if (!this.disabled) this.$emit("click");
          },
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElRadioGroup", {
    props: { modelValue: { type: String, default: "" } },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: string }) {
      return h(
        "radio-group",
        {
          modelValue: this.modelValue,
          onSelect: (next: string) => this.$emit("update:modelValue", next),
        },
        this.$slots.default?.(),
      );
    },
  });
  app.component("ElRadio", {
    props: { value: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { value: string }) {
      return h("radio", { value: this.value }, this.$slots.default?.());
    },
  });
  app.component("ElTooltip", {
    props: { content: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { content: string }) {
      return h("tooltip", { content: this.content }, this.$slots.default?.());
    },
  });
  app.component("ElTag", {
    render(this: ComponentPublicInstance) {
      return h("tag", this.$slots.default?.());
    },
  });
  app.component("ElFormItem", {
    render(this: ComponentPublicInstance) {
      return h("form-item", this.$slots.default?.());
    },
  });
  app.component("ElInput", {
    render: () => h("input"),
  });
  app.component("ElSelect", {
    render(this: ComponentPublicInstance) {
      return h("select", this.$slots.default?.());
    },
  });
  app.component("ElOption", {
    render: () => h("option"),
  });
  app.component("ElIcon", {
    render: () => h("icon"),
  });
  app.component("ElAlert", {
    render: () => h("alert"),
  });
  app.component("ElTableColumn", {
    props: { label: { type: String, default: "" }, prop: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { label: string; prop: string }) {
      return h(
        "column",
        { label: this.label },
        tableRowsRef.rows.map((row) =>
          h(
            "cell",
            { rowId: row.id },
            this.$slots.default ? this.$slots.default({ row }) : String(row[this.prop] ?? ""),
          ),
        ),
      );
    },
  });
}

function makeMessage(patch: Partial<MailReadingMessage> = {}): MailReadingMessage {
  return {
    id: "m-1",
    threadId: "t-1",
    direction: "inbound",
    state: "received",
    isRead: true,
    occurredAt: "2026-12-17T01:00:00.000Z",
    originalId: null,
    internetId: "inet-1",
    sender: { email: "alice@external.com", name: "Alice" },
    recipients: [{ email: "biz@lynxtour.cn" }],
    replyTo: [{ email: "reply@other.com" }],
    cc: [{ email: "cc@other.com" }],
    subject: "First inquiry",
    body: "Hello",
    hasOriginal: false,
    quotedHistory: [
      {
        sourceMessageId: "m-1",
        position: 1,
        sender: "quoted@history.com",
        sentAt: "2026-12-16 10:00",
        to: null,
        cc: null,
        subject: "Old",
        body: "Quoted body",
      },
    ],
    signature: null,
    attachments: [],
    version: 1,
    ...patch,
  };
}

function makeDetail(patch: Partial<MailDetail> = {}): MailDetail {
  return {
    id: "t-1",
    mailbox: "biz@lynxtour.cn",
    subject: "Trip inquiry",
    customerEmail: "alice@external.com",
    customerName: "Alice",
    lastAt: "2026-12-17T02:00:00.000Z",
    unreadCount: 0,
    ownerId: "user-1",
    ownerName: "计调甲",
    inquiryId: null,
    sourceMessageId: "m-1",
    archived: false,
    version: 3,
    canArchive: true,
    canDeleteMessage: true,
    messages: [makeMessage()],
    assignments: [],
    canReply: true,
    sendBlockedReason: null,
    canAssign: false,
    assignmentBlockedReason: "permission",
    canCreateInquiry: false,
    canUpdateCustomer: true,
    canCreateLedger: false,
    ledger: null,
    signature: null,
    ...patch,
  };
}

async function flush() {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

let activeUnmount: (() => void) | null = null;

beforeEach(() => {
  vi.clearAllMocks();
  tableRowsRef.rows = [];
  for (const key of Object.keys(routeState.query)) delete routeState.query[key];
  vi.stubGlobal("document", { hidden: false, getElementById: () => null });
  const store = useUserStore();
  store.userInfo = {
    roles: [],
    userId: "user-1",
    identityId: "id-1",
    perms: ["mail:thread:list", "mail:message:delete"],
  };
});

afterEach(() => {
  activeUnmount?.();
  activeUnmount = null;
  vi.unstubAllGlobals();
});

it("空收件箱也可写新邮件，发信与黑名单权限彼此独立", async () => {
  mocks.mailboxes.mockResolvedValue({ mailboxes: ["sales@example.test"], canSwitch: false });
  mocks.list.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 20 });
  const app = renderer.createApp({ render: () => h(MailInboxPage) });
  registerStubs(app);
  const root = createHostNode("root");
  app.mount(root);
  activeUnmount = () => app.unmount();
  await flush();
  const actions = () => findAll(root, n => n.type === "button")
    .map(n => textOf(n).trim()).filter(label => ["新邮件", "黑名单"].includes(label));
  expect(actions()).toEqual(["黑名单"]);
  const user = useUserStore();
  user.userInfo.perms.push("mail:message:send");
  await flush();
  expect(actions()).toEqual(["新邮件", "黑名单"]);
  user.userInfo.perms = ["mail:thread:list", "mail:message:send"];
  await flush();
  expect(actions()).toEqual(["新邮件"]);
});

describe("extractBlockCandidates", () => {
  it("picks latest external received email by sender.email, excludes own mailbox, replyTo, cc, quotedHistory, and outbound messages", () => {
    const detail = makeDetail({
      mailbox: "biz@lynxtour.cn",
      messages: [
        makeMessage({ id: "m-old", occurredAt: "2026-12-16T08:00:00Z", sender: { email: "first@ext.com" }, subject: "Oldest" }),
        makeMessage({ id: "m-own", occurredAt: "2026-12-17T01:00:00Z", sender: { email: "BIZ@lynxtour.cn" } }),
        makeMessage({ id: "m-sent", direction: "outbound", state: "sent", occurredAt: "2026-12-17T01:30:00Z", sender: { email: "sales@lynxtour.cn" } }),
        makeMessage({ id: "m-new", occurredAt: "2026-12-17T02:00:00Z", sender: { email: "second@ext.com" }, replyTo: [{ email: "different@reply.com" }], subject: "Latest" }),
      ],
    });

    const candidates = extractBlockCandidates(detail, ["biz@lynxtour.cn", "sales@lynxtour.cn"]);
    expect(candidates.map((m) => m.id)).toEqual(["m-new", "m-old"]);
    expect(candidates[0]!.sender.email).toBe("second@ext.com");
    expect(hasMultipleBlockSenders(candidates)).toBe(true);

    // No external received messages -> empty
    const onlyOwn = makeDetail({
      messages: [makeMessage({ id: "m-self", sender: { email: "biz@lynxtour.cn" } })],
    });
    expect(extractBlockCandidates(onlyOwn)).toEqual([]);
  });
});

describe("MailBlockSenderDialog & MailInbox block flow", () => {
  it("supports multi-sender selection, cancel without request, 409 conflict keeping drafts without retry, and 201 removing thread & local drafts", async () => {
    const m1 = makeMessage({ id: "m-1", occurredAt: "2026-12-16T08:00:00Z", sender: { email: "first@ext.com" }, subject: "Subject A" });
    const m2 = makeMessage({ id: "m-2", occurredAt: "2026-12-17T02:00:00Z", sender: { email: "second@ext.com" }, subject: "Subject B" });
    const detail = makeDetail({ version: 7, messages: [m1, m2] });
    const candidates = extractBlockCandidates(detail);

    const dialogState = reactive({ open: true, blocked: 0, conflicts: 0 });
    const app = renderer.createApp({
      render: () =>
        h(MailBlockSenderDialog, {
          modelValue: dialogState.open,
          detail,
          candidates,
          "onUpdate:modelValue": (next: boolean) => { dialogState.open = next; },
          onBlocked: () => { dialogState.blocked += 1; },
          onConflict: () => { dialogState.conflicts += 1; },
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();

    // Lists receiving mailbox, default latest sender, and impacts
    const initialText = textOf(root);
    expect(initialText).toContain("biz@lynxtour.cn");
    expect(initialText).toContain("second@ext.com");
    expect(initialText).toContain("移除整个会话");

    // Cancel does not send any request
    const cancelBtn = findAll(root, (n) => n.type === "button" && textOf(n).includes("取消"))[0]!;
    (cancelBtn.props.onClick as () => void)();
    await flush();
    expect(mocks.blockSender).not.toHaveBeenCalled();
    expect(dialogState.open).toBe(false);

    // Reopen, switch to earlier sender m-1, hit 409 conflict -> warns, no auto-retry
    dialogState.open = true;
    await flush();
    const radioGroup = findAll(root, (n) => n.type === "radio-group")[0]!;
    (radioGroup.props.onSelect as (id: string) => void)("m-1");
    await flush();
    expect(textOf(root)).toContain("first@ext.com");

    mocks.blockSender.mockRejectedValueOnce(new ApiError("存在发送中的邮件，请先核实发送状态", { code: "CONFLICT", status: 409 }));
    const confirmBtn = findAll(root, (n) => n.type === "button" && textOf(n).includes("确认拉黑"))[0]!;
    (confirmBtn.props.onClick as () => void)();
    await flush();
    expect(mocks.blockSender).toHaveBeenCalledTimes(1);
    expect(mocks.blockSender).toHaveBeenCalledWith("t-1", "m-1", { version: 7, sender: "first@ext.com" });
    expect(mocks.warning).toHaveBeenCalledWith("存在发送中的邮件，请先核实发送状态");
    expect(dialogState.conflicts).toBe(1);
    expect(dialogState.blocked).toBe(0);

    // Full MailInbox integration: 201 clears selected thread, removes local notes drafts, refreshes list & unread
    activeUnmount();
    activeUnmount = null;

    Object.assign(routeState.query, { mailbox: "biz@lynxtour.cn", thread: "t-1" });
    mocks.mailboxes.mockResolvedValue({ mailboxes: ["biz@lynxtour.cn"], canSwitch: true });
    mocks.list.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 20 });
    mocks.detail.mockResolvedValue(detail);
    mocks.blockSender.mockResolvedValueOnce({ id: "bl-9", threadId: "t-1", mailbox: "biz@lynxtour.cn", sender: "second@ext.com" });

    const pageApp = renderer.createApp({ render: () => h(MailInboxPage) });
    registerStubs(pageApp);
    const pageRoot = createHostNode("root");
    pageApp.mount(pageRoot);
    activeUnmount = () => pageApp.unmount();
    await flush();

    // Open block dialog from MailThread header button and confirm
    const blockBtn = findAll(pageRoot, (n) => n.type === "button" && textOf(n).trim() === "拉黑")[0]!;
    (blockBtn.props.onClick as () => void)();
    await flush();
    const pageConfirmBtn = findAll(pageRoot, (n) => n.type === "button" && textOf(n).includes("确认拉黑"))[0]!;
    (pageConfirmBtn.props.onClick as () => void)();
    await flush();

    expect(mocks.removeNotesDraft).toHaveBeenCalledWith("mail:user-1:id-1", "m-1");
    expect(mocks.removeNotesDraft).toHaveBeenCalledWith("mail:user-1:id-1", "m-2");
    expect(mocks.unreadRefresh).toHaveBeenCalled();
    expect(routeState.query.thread).toBeUndefined();
  });
});

describe("MailBlacklistDialog", () => {
  it("paginates by current mailbox, handles removal + empty last page + 404, and clears old list on mailbox switch", async () => {
    mocks.blacklist
      .mockResolvedValueOnce({
        list: [{ id: "bl-1", sender: "a@spam.com", blockedAt: "2026-12-17T01:00:00Z" }],
        total: 21,
        page: 1,
        pageSize: 20,
      })
      .mockResolvedValueOnce({
        list: [{ id: "bl-21", sender: "last@spam.com", blockedAt: "2026-12-16T01:00:00Z" }],
        total: 21,
        page: 2,
        pageSize: 20,
      })
      // After deleting last item on page 2 -> page 2 returns empty with total 20 -> steps back to page 1!
      .mockResolvedValueOnce({
        list: [],
        total: 20,
        page: 2,
        pageSize: 20,
      })
      .mockResolvedValueOnce({
        list: [{ id: "bl-1", sender: "a@spam.com", blockedAt: "2026-12-17T01:00:00Z" }],
        total: 20,
        page: 1,
        pageSize: 20,
      })
      // After 404 on remove -> refreshes list
      .mockResolvedValueOnce({
        list: [],
        total: 0,
        page: 1,
        pageSize: 20,
      })
      // After mailbox switch -> loads new mailbox
      .mockResolvedValueOnce({
        list: [{ id: "bl-other", sender: "other@spam.com", blockedAt: "2026-12-17T03:00:00Z" }],
        total: 1,
        page: 1,
        pageSize: 20,
      });

    const state = reactive({ open: false, mailbox: "biz@lynxtour.cn" });
    const app = renderer.createApp({
      render: () =>
        h(MailBlacklistDialog, {
          modelValue: state.open,
          mailbox: state.mailbox,
          "onUpdate:modelValue": (next: boolean) => { state.open = next; },
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();

    state.open = true;
    await flush();
    expect(mocks.blacklist).toHaveBeenNthCalledWith(1, { mailbox: "biz@lynxtour.cn", page: 1, pageSize: 20 });
    expect(textOf(root)).toContain("a@spam.com");

    // Go to page 2
    const pagination = findAll(root, (n) => n.type === "pagination")[0]!;
    (pagination.props.onChangePage as (p: number) => void)(2);
    await flush();
    expect(textOf(root)).toContain("last@spam.com");

    // Remove last item on page 2 -> steps back to page 1 automatically
    mocks.confirm.mockResolvedValueOnce("confirm");
    mocks.removeBlacklist.mockResolvedValueOnce({ id: "bl-21" });
    const removeBtn = findAll(root, (n) => n.type === "button" && textOf(n).includes("移除"))[0]!;
    (removeBtn.props.onClick as () => void)();
    await flush();
    expect(mocks.removeBlacklist).toHaveBeenCalledWith("bl-21");
    expect(mocks.blacklist).toHaveBeenNthCalledWith(4, { mailbox: "biz@lynxtour.cn", page: 1, pageSize: 20 });
    expect(textOf(root)).toContain("a@spam.com");

    // 404 on remove shows info and refreshes
    mocks.confirm.mockResolvedValueOnce("confirm");
    mocks.removeBlacklist.mockRejectedValueOnce(new ApiError("记录不存在", { code: "NOT_FOUND", status: 404 }));
    const removeBtn2 = findAll(root, (n) => n.type === "button" && textOf(n).includes("移除"))[0]!;
    (removeBtn2.props.onClick as () => void)();
    await flush();
    expect(mocks.info).toHaveBeenCalled();

    // Switch mailbox -> immediately clears old mailbox rows and loads new mailbox
    state.mailbox = "sales@lynxtour.cn";
    await flush();
    expect(mocks.blacklist).toHaveBeenLastCalledWith({ mailbox: "sales@lynxtour.cn", page: 1, pageSize: 20 });
    expect(textOf(root)).toContain("other@spam.com");
    expect(textOf(root)).not.toContain("a@spam.com");
  });
});
