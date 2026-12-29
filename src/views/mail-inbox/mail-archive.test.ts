/* eslint vue/one-component-per-file: off, vue/require-default-prop: off -- Component tests provide lightweight Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  defineComponent,
  h,
  nextTick,
  type ComponentPublicInstance,
} from "vue";
import type { PageResult } from "@/types/common";
import type { MailDetail, MailThread as MailThreadItem } from "@/types/mail";

const mocks = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  mailboxes: vi.fn(),
  list: vi.fn(),
  detail: vi.fn(),
  messageBody: vi.fn(),
  read: vi.fn(),
  setArchived: vi.fn(),
  deleteMessage: vi.fn(),
  blockSender: vi.fn(),
  blacklist: vi.fn(),
  removeBlacklist: vi.fn(),
  openDraft: vi.fn(),
  download: vi.fn(),
  unreadRefresh: vi.fn(),
  routerReplace: vi.fn(),
}));

const userState = vi.hoisted(() => ({
  userInfo: {
    userId: "user-1",
    identityId: "id-1",
    perms: ["mail:thread:list", "mail:message:delete"],
  },
}));

const routeState = vi.hoisted(() => ({
  query: {} as Record<string, string | undefined>,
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
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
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
      for (const k of Object.keys(route.query)) {
        delete route.query[k];
      }
      Object.assign(route.query, next);
      return Promise.resolve();
    },
  };
  return {
    useRoute: () => route,
    useRouter: () => router,
  };
});
vi.mock("@/stores/mail-unread", () => ({
  useMailUnreadStore: () => ({ refresh: mocks.unreadRefresh }),
}));
vi.mock("@/stores/user", () => ({
  useUserStore: () => userState,
}));
vi.mock("@/views/whatsapp/notes-drafts", () => ({
  removeNotesDraft: vi.fn(),
}));
vi.mock("./MailBlacklistDialog.vue", () => ({
  default: defineComponent({ props: { modelValue: Boolean, mailbox: String }, render: () => null }),
}));
vi.mock("./MailBlockSenderDialog.vue", () => ({
  default: defineComponent({ props: { modelValue: Boolean, detail: Object, candidates: Array }, render: () => null }),
}));
vi.mock("@/services/mail.service", () => ({
  mailService: {
    mailboxes: mocks.mailboxes,
    list: mocks.list,
    detail: mocks.detail,
    messageBody: mocks.messageBody,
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
vi.mock("@/components/PageShell/index.vue", () => ({
  default: defineComponent({
    render(this: ComponentPublicInstance) {
      return h("div", { "data-page-shell": "true" }, [
        this.$slots.actions?.(),
        this.$slots.default?.(),
      ]);
    },
  }),
}));
vi.mock("@/components/SectionCard/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return h("div", { "data-section-card": "true" }, this.$slots.default?.());
    },
  }),
}));
vi.mock("@/components/TableToolbar/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return h("div", { "data-toolbar": "true" }, this.$slots.default?.());
    },
  }),
}));
vi.mock("@/components/FeedbackState/index.vue", () => ({
  default: defineComponent({
    props: { type: String, title: String, description: String, retryable: Boolean },
    render(this: ComponentPublicInstance & { type?: string; title?: string; description?: string }) {
      return h("div", { "data-feedback": this.type ?? "empty" }, [this.title, this.description].filter(Boolean).join(" "));
    },
  }),
}));
vi.mock("@/components/FilterBar/index.vue", () => ({
  default: defineComponent({
    emits: ["reset"],
    setup(_, { emit, slots }) {
      return () => h("div", { "data-filter-bar": "true" }, [
        h("div", { "data-filter-fields": "true" }, slots.default?.()),
        h("div", { "data-filter-actions": "true" }, [
          slots.actions?.(),
          h("button", { "data-reset": "true", onClick: () => emit("reset") }, "common.reset"),
        ]),
      ]);
    },
  }),
}));
vi.mock("@/components/InboxListLoadMore/index.vue", () => ({
  default: defineComponent({
    props: { hasMore: Boolean, busy: Boolean, loading: Boolean, error: String },
    emits: ["load-more"],
    setup(props, { emit }) {
      return () => h("button", {
        "data-load-more": "true",
        "data-has-more": String(Boolean(props.hasMore)),
        disabled: !props.hasMore || props.busy,
        onClick: () => emit("load-more"),
      }, "load-more");
    },
  }),
}));
vi.mock("@/views/website-inquiries/components/InboxSplitLayout.vue", () => ({
  default: defineComponent({
    props: { hasInfo: Boolean },
    setup(props, { slots, expose }) {
      expose({ closeOverlayList: vi.fn() });
      return () => h("div", { "data-split-layout": "true", "data-has-info": String(Boolean(props.hasInfo)) }, [
        slots.filters?.(),
        h("div", { "data-pane": "list" }, slots.list?.()),
        h("div", { "data-pane": "reader" }, slots.default?.()),
        h("div", { "data-pane": "info" }, slots.info?.()),
      ]);
    },
  }),
}));
vi.mock("./MailThreadList.vue", () => ({
  default: defineComponent({
    props: { threads: { type: Array, default: () => [] }, selected: String, showMailbox: Boolean },
    emits: ["select"],
    setup(props, { emit }) {
      return () => h("ul", { "data-thread-list": "true" }, (props.threads as MailThreadItem[]).map(thread =>
        h("li", { "data-thread-id": thread.id, "data-archived": String(thread.archived) }, [
          h("button", { "data-open-thread": thread.id, onClick: () => emit("select", thread.id) }, thread.subject),
        ]),
      ));
    },
  }),
}));
vi.mock("./MailCustomerInfo.vue", () => ({
  default: defineComponent({
    props: { detail: Object, sourceId: String },
    setup(props) {
      return () => h("div", {
        "data-customer-info": (props.detail as MailDetail | undefined)?.id ?? "",
      }, "customer-info");
    },
  }),
}));
vi.mock("./MailSignature.vue", () => ({
  default: defineComponent({ render: () => null }),
}));

import { useRoute } from "vue-router";
import { ApiError } from "@/api/request";
import MailInbox from "./index.vue";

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
  createElement: tag => ({ kind: "element", tag, props: {}, style: {}, children: [] }),
  createText: text => ({ kind: "text", text, children: [] }),
  createComment: text => ({ kind: "comment", text, children: [] }),
  setText(node, text) { node.text = text; },
  setElementText(node, text) { node.children = [{ kind: "text", text, parent: node, children: [] }]; },
  patchProp(el, key, _prev, next) {
    if (!el.props) el.props = {};
    el.props[key] = next;
  },
  querySelector: () => null,
  parentNode: node => node.parent ?? null,
  nextSibling: node => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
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

async function flush() {
  for (let i = 0; i < 8; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeThread(patch: Partial<MailThreadItem> = {}): MailThreadItem {
  return {
    id: "thread-1",
    mailbox: "biz@lynxtour.cn",
    subject: "Yunnan Trip",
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
    ...patch,
  };
}

function makeDetail(patch: Partial<MailDetail> = {}): MailDetail {
  const base = makeThread(patch);
  return {
    ...base,
    canArchive: true,
    canDeleteMessage: false,
    canReply: true,
    sendBlockedReason: null,
    canAssign: false,
    assignmentBlockedReason: null,
    canCreateInquiry: false,
    canUpdateCustomer: true,
    canCreateLedger: false,
    ledger: null,
    signature: null,
    assignments: [],
    messages: [
      {
        id: "msg-1",
        threadId: base.id,
        direction: "inbound",
        state: "received",
        isRead: true,
        occurredAt: "2026-12-01T08:00:00Z",
        originalId: null,
        internetId: "<msg-1@example.com>",
        sender: { email: "alice@example.com", name: "Alice" },
        recipients: [{ email: base.mailbox }],
        replyTo: [],
        cc: [],
        subject: base.subject,
        body: "Hello Yunnan",
        hasOriginal: false,
        quotedHistory: [],
        signature: null,
        attachments: [],
        version: 1,
      },
    ],
    ...patch,
  };
}

const cleanups: (() => void)[] = [];

function mountInbox(initialQuery: Record<string, string> = {}) {
  const route = useRoute();
  for (const key of Object.keys(route.query)) {
    delete route.query[key];
  }
  Object.assign(route.query, initialQuery);

  const root: HostNode = { kind: "element", tag: "root", children: [] };
  const app = renderer.createApp(MailInbox);
  app.config.globalProperties.$t = (key: string) => key;

  app.component("ElFormItem", defineComponent({
    props: { label: String },
    setup(props, { slots }) {
      return () => h("div", { "data-form-item": props.label }, slots.default?.());
    },
  }));
  app.component("ElInput", defineComponent({
    props: { modelValue: String },
    emits: ["update:modelValue"],
    setup(props, { emit }) {
      return () => h("input", {
        "data-input": "keyword",
        value: props.modelValue ?? "",
        onInput: (value: string) => emit("update:modelValue", value),
      });
    },
  }));
  app.component("ElSelect", defineComponent({
    inheritAttrs: false,
    props: { modelValue: String, disabled: Boolean },
    emits: ["update:modelValue", "change"],
    setup(props, { attrs, emit, slots }) {
      return () => h("select", {
        ...attrs,
        value: props.modelValue ?? "",
        disabled: props.disabled,
        onChange: (value: string) => {
          emit("update:modelValue", value);
          emit("change", value);
        },
      }, slots.default?.());
    },
  }));
  app.component("ElOption", defineComponent({
    props: { value: String, label: String },
    setup(props) {
      return () => h("option", { value: props.value }, props.label);
    },
  }));
  app.component("ElButton", defineComponent({
    inheritAttrs: false,
    props: { disabled: Boolean, loading: Boolean },
    setup(props, { attrs, slots }) {
      return () => h("button", {
        ...attrs,
        disabled: props.disabled || props.loading,
        "data-loading": String(Boolean(props.loading)),
        onClick: attrs.onClick,
      }, slots.default?.());
    },
  }));
  app.component("ElTag", defineComponent({
    setup(_, { slots }) {
      return () => h("span", { "data-tag": "true" }, slots.default?.());
    },
  }));
  app.component("ElIcon", defineComponent({ render: () => null }));
  app.component("ElAlert", defineComponent({ render: () => null }));
  app.directive("loading", {});
  app.mount(root);
  let unmounted = false;
  const unmount = () => {
    if (unmounted) return;
    unmounted = true;
    app.unmount();
  };
  cleanups.push(unmount);

  function getSelectInFormItem(label: string) {
    const item = findNodes(root, n => n.props?.["data-form-item"] === label)[0];
    expect(item, `form item ${label} should exist`).toBeDefined();
    const select = findNodes(item!, n => n.tag === "select")[0];
    expect(select, `select in ${label} should exist`).toBeDefined();
    return select!;
  }

  function changeSelect(label: string, value: string) {
    const select = getSelectInFormItem(label);
    (select.props?.onChange as (val: string) => void)(value);
  }

  function changeMailbox(value: string) {
    const toolbar = findNodes(root, n => n.props?.["data-toolbar"] === "true")[0];
    const select = findNodes(toolbar!, n => n.tag === "select")[0];
    expect(select, "mailbox select should exist").toBeDefined();
    (select!.props?.onChange as (val: string) => void)(value);
  }

  function setKeyword(value: string) {
    const input = findNodes(root, n => n.props?.["data-input"] === "keyword")[0];
    expect(input).toBeDefined();
    (input!.props?.onInput as (val: string) => void)(value);
  }

  function clickReset() {
    const reset = findNodes(root, n => n.props?.["data-reset"] === "true")[0];
    expect(reset).toBeDefined();
    (reset!.props?.onClick as () => void)();
  }

  function clickLoadMore() {
    const btn = findNodes(root, n => n.props?.["data-load-more"] === "true")[0];
    expect(btn).toBeDefined();
    (btn!.props?.onClick as () => void)();
  }

  function clickThread(id: string) {
    const btn = findNodes(root, n => n.props?.["data-open-thread"] === id)[0];
    expect(btn, `thread ${id} row should exist`).toBeDefined();
    (btn!.props?.onClick as () => void)();
  }

  function findArchiveButton(labelKey: "mail.archiveThread" | "mail.restoreThread") {
    return findNodes(root, n => n.tag === "button" && collectText(n).trim() === labelKey)[0];
  }

  function threadIds() {
    return findNodes(root, n => typeof n.props?.["data-thread-id"] === "string")
      .map(n => String(n.props?.["data-thread-id"]));
  }

  return {
    root,
    route,
    getSelectInFormItem,
    changeSelect,
    changeMailbox,
    setKeyword,
    clickReset,
    clickLoadMore,
    clickThread,
    findArchiveButton,
    threadIds,
    unmount,
  };
}

const originalDocument = globalThis.document;

beforeEach(() => {
  Object.values(mocks).forEach(fn => fn.mockReset());
  vi.stubGlobal("document", { hidden: false, getElementById: () => null });
  mocks.mailboxes.mockResolvedValue({
    mailboxes: ["biz@lynxtour.cn", "vip@lynxtour.cn"],
    canSwitch: true,
  });
  mocks.list.mockResolvedValue({
    list: [makeThread()],
    total: 1,
    page: 1,
    pageSize: 20,
  });
  mocks.detail.mockResolvedValue(makeDetail());
  mocks.read.mockResolvedValue({ id: "thread-1" });
});

afterEach(() => {
  while (cleanups.length) cleanups.pop()?.();
  vi.useRealTimers();
  if (originalDocument === undefined) {
    vi.unstubAllGlobals();
  } else {
    vi.stubGlobal("document", originalDocument);
  }
});

describe("MailInbox 搜索结果阅读位置", () => {
  function detailWithHistory() {
    const detail = makeDetail();
    const first = detail.messages[0]!;
    first.body = "Earlier message…";
    first.bodyDeferred = true;
    detail.messages.push({ ...first, id: "msg-2", body: "Take your time again", bodyDeferred: undefined });
    return detail;
  }

  async function openResult(detail: MailDetail, keyword: string) {
    vi.useFakeTimers();
    mocks.detail.mockResolvedValue(detail);
    const ctx = mountInbox();
    await flush();
    ctx.setKeyword(keyword);
    await nextTick();
    await vi.advanceTimersByTimeAsync(250);
    ctx.clickThread(detail.id);
    await flush();
    const toggles = () => findNodes(ctx.root, n => n.tag === "button" && n.props?.["aria-expanded"] !== undefined);
    return { ...ctx, toggles, expanded: () => toggles().map(n => n.props?.["aria-expanded"]) };
  }

  it("展开首封匹配的长邮件，手动收起后轮询不重新展开", async () => {
    const detail = detailWithHistory();
    detail.searchMatches = [{ sourceMessageId: "msg-1" }, { sourceMessageId: "msg-2" }];
    mocks.messageBody.mockResolvedValue({ body: "Earlier message… Take your time", replyContent: null });
    const ctx = await openResult(detail, "take your time");
    expect(mocks.detail).toHaveBeenCalledWith(detail.id, "take your time");
    expect(ctx.expanded()).toEqual([true, false]);
    expect(mocks.messageBody).toHaveBeenCalledExactlyOnceWith(detail.id, "msg-1", "current");
    expect(findNodes(ctx.root, n => n.tag === "mark").map(collectText)).toContain("Take your time");
    (ctx.toggles()[0]!.props!.onClick as () => void)();
    await flush();
    mocks.detail.mockResolvedValue({ ...detail, version: detail.version + 1 });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(mocks.detail).toHaveBeenCalledTimes(2);
    expect(ctx.expanded()).toEqual([false, false]);
    expect(mocks.messageBody).toHaveBeenCalledTimes(1);
  });

  it("上一条和下一条切换匹配邮件，计数按钮可重新打开当前命中", async () => {
    const detail = detailWithHistory();
    detail.searchMatches = [{ sourceMessageId: "msg-1" }, { sourceMessageId: "msg-2" }];
    mocks.messageBody.mockResolvedValue({ body: "Take your time", replyContent: null });
    const ctx = await openResult(detail, "take your time");
    const button = (text: string) => findNodes(ctx.root, n => n.tag === "button" && collectText(n).trim() === text)[0]!;
    expect(button("common.previousMatch").props!.disabled).toBe(true);
    expect(button("1/2")).toBeDefined();
    (button("common.nextMatch").props!.onClick as () => void)();
    await flush();
    expect(ctx.expanded()).toEqual([false, true]);
    expect(button("common.nextMatch").props!.disabled).toBe(true);
    (ctx.toggles()[1]!.props!.onClick as () => void)();
    await flush();
    (button("2/2").props!.onClick as () => void)();
    await flush();
    expect(ctx.expanded()).toEqual([false, true]);
    (button("common.previousMatch").props!.onClick as () => void)();
    await flush();
    expect(ctx.expanded()).toEqual([true, false]);
    expect(mocks.messageBody).toHaveBeenCalledTimes(1);
  });

  it("命中引用时按原信和位置取正文，只展开对应引用", async () => {
    const detail = detailWithHistory();
    detail.searchMatches = [{ sourceMessageId: "msg-2", quotePosition: 3 }];
    detail.messages[0]!.quotedHistory = [{
      sourceMessageId: "msg-2", position: 3, body: "Preview…", bodyDeferred: true,
      sender: "sender@example.test", sentAt: "2026-12-01", subject: null, to: null, cc: null,
    }];
    mocks.messageBody.mockResolvedValue({ body: "Earlier quote", replyContent: null });
    const ctx = await openResult(detail, "quote");
    expect(ctx.expanded()).toEqual([true, false, false]);
    expect(mocks.messageBody).toHaveBeenCalledExactlyOnceWith(detail.id, "msg-2", 3);
  });

  it("不足 3 个字符时不查询，取消未发出的搜索，已生效的搜索仅恢复一次原列表", async () => {
    vi.useFakeTimers();
    const ctx = mountInbox();
    await flush();
    mocks.list.mockClear();

    for (const input of ["A", " Al ", " A🌄 "]) {
      ctx.setKeyword(input);
      await vi.advanceTimersByTimeAsync(250);
    }
    ctx.setKeyword("Ali");
    await vi.advanceTimersByTimeAsync(100);
    ctx.setKeyword("Al");
    await vi.advanceTimersByTimeAsync(250);
    expect(mocks.list).not.toHaveBeenCalled();

    ctx.setKeyword(" Ali ");
    await vi.advanceTimersByTimeAsync(250);
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ keyword: "Ali" }));
    ctx.clickThread("thread-1");
    await flush();
    expect(mocks.detail).toHaveBeenCalledWith("thread-1", "Ali");

    ctx.setKeyword("Al");
    await flush();
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: "", page: 1 }));
    expect(ctx.route.query.thread).toBeUndefined();
    ctx.setKeyword("");
    await vi.advanceTimersByTimeAsync(250);
    expect(mocks.list).toHaveBeenCalledTimes(2);
  });

  it("短关键词不传给邮件详情，也不高亮或改变默认展开位置", async () => {
    const ctx = await openResult(detailWithHistory(), " Ta ");
    expect(mocks.detail).toHaveBeenCalledExactlyOnceWith("thread-1");
    expect(ctx.expanded()).toEqual([false, true]);
    expect(findNodes(ctx.root, n => n.tag === "mark")).toHaveLength(0);
  });

  it.each(["", "Alice"])("未搜索或仅命中联系人时仍展开最后一封（%s）", async (keyword) => {
    const ctx = await openResult(detailWithHistory(), keyword);
    expect(ctx.expanded()).toEqual([false, true]);
    expect(mocks.messageBody).not.toHaveBeenCalled();
  });
});

describe("MailInbox 会话归档筛选与操作", () => {
  it("默认选择未归档且放在视图右侧、重置左侧；无视图权限的身份也可切换归档状态", async () => {
    const managerCtx = mountInbox();
    await flush();

    const fieldLabels = findNodes(managerCtx.root, n => typeof n.props?.["data-form-item"] === "string")
      .map(n => String(n.props?.["data-form-item"]));
    expect(fieldLabels).toEqual(["common.keywords", "whatsapp.view", "mail.archiveStatus"]);
    expect(managerCtx.getSelectInFormItem("mail.archiveStatus").props?.value).toBe("unarchived");
    expect(mocks.list).toHaveBeenLastCalledWith({
      keyword: "",
      mailbox: "biz@lynxtour.cn",
      view: "all",
      archiveStatus: "unarchived",
      page: 1,
      pageSize: 20,
    });
    managerCtx.unmount();

    vi.clearAllMocks();
    mocks.mailboxes.mockResolvedValue({ mailboxes: ["biz@lynxtour.cn"], canSwitch: false });
    mocks.list.mockResolvedValue({ list: [], total: 0, page: 1, pageSize: 20 });

    const coordCtx = mountInbox();
    await flush();

    const coordLabels = findNodes(coordCtx.root, n => typeof n.props?.["data-form-item"] === "string")
      .map(n => String(n.props?.["data-form-item"]));
    expect(coordLabels).toEqual(["common.keywords", "mail.archiveStatus"]);
    expect(mocks.list).toHaveBeenLastCalledWith({
      keyword: "",
      mailbox: undefined,
      view: undefined,
      archiveStatus: "unarchived",
      page: 1,
      pageSize: 20,
    });

    coordCtx.changeSelect("mail.archiveStatus", "archived");
    await flush();

    expect(mocks.list).toHaveBeenLastCalledWith({
      keyword: "",
      mailbox: undefined,
      view: undefined,
      archiveStatus: "archived",
      page: 1,
      pageSize: 20,
    });
    coordCtx.unmount();
  });

  it("支持邮箱、关键词、视图与归档状态组合筛选，切换归档状态或重置时重置分页并恢复未归档", async () => {
    vi.useFakeTimers();
    const page1 = Array.from({ length: 20 }, (_, i) => makeThread({ id: `t-${i + 1}`, subject: `Thread ${i + 1}` }));
    const page2 = [makeThread({ id: "t-21", subject: "Thread 21" })];
    mocks.list.mockImplementation(async (params: { page: number; archiveStatus?: string }) => {
      if (params.archiveStatus === "archived") {
        return { list: [makeThread({ id: "arch-1", archived: true, subject: "Archived Thread" })], total: 1, page: 1, pageSize: 20 };
      }
      if (params.page === 2) return { list: page2, total: 21, page: 2, pageSize: 20 };
      return { list: page1, total: 21, page: 1, pageSize: 20 };
    });

    const ctx = mountInbox();
    await flush();

    // 加载第 2 页后，切换到「已归档」必须回到第 1 页并按服务端总数关闭 loadMore
    ctx.clickLoadMore();
    await flush();
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, pageSize: 20, archiveStatus: "unarchived" }));

    ctx.changeMailbox("vip@lynxtour.cn");
    await flush();
    ctx.changeSelect("whatsapp.view", "mine");
    ctx.changeSelect("mail.archiveStatus", "archived");
    ctx.setKeyword("Alice");
    await nextTick();
    vi.advanceTimersByTime(250);
    await flush();

    expect(mocks.list).toHaveBeenLastCalledWith({
      keyword: "Alice",
      mailbox: "vip@lynxtour.cn",
      view: "mine",
      archiveStatus: "archived",
      page: 1,
      pageSize: 20,
    });
    const loadMoreBtn = findNodes(ctx.root, n => n.props?.["data-load-more"] === "true")[0];
    expect(loadMoreBtn?.props?.["data-has-more"]).toBe("false");

    // 打开已归档会话后点击重置：回到未归档、全部视图、空关键词，清掉 thread/message，保留邮箱
    ctx.clickThread("arch-1");
    await flush();
    expect(ctx.route.query.thread).toBe("arch-1");

    ctx.clickReset();
    await flush();

    expect(ctx.getSelectInFormItem("mail.archiveStatus").props?.value).toBe("unarchived");
    expect(ctx.getSelectInFormItem("whatsapp.view").props?.value).toBe("all");
    expect(ctx.route.query.mailbox).toBe("vip@lynxtour.cn");
    expect(ctx.route.query.thread).toBeUndefined();
    expect(ctx.route.query.message).toBeUndefined();
    expect(mocks.list).toHaveBeenLastCalledWith({
      keyword: "",
      mailbox: "vip@lynxtour.cn",
      view: "all",
      archiveStatus: "unarchived",
      page: 1,
      pageSize: 20,
    });
    ctx.unmount();
  });

  it("canArchive 为 false 时不展示归档或恢复操作", async () => {
    mocks.detail.mockResolvedValueOnce(makeDetail({ id: "thread-1", archived: false, canArchive: false }));
    const ctx = mountInbox({ mailbox: "biz@lynxtour.cn", thread: "thread-1", message: "msg-1" });
    await flush();

    expect(ctx.findArchiveButton("mail.archiveThread")).toBeUndefined();
    expect(ctx.findArchiveButton("mail.restoreThread")).toBeUndefined();
    expect(mocks.setArchived).not.toHaveBeenCalled();
    ctx.unmount();

    mocks.detail.mockResolvedValueOnce(makeDetail({ id: "thread-2", archived: true, canArchive: false }));
    const ctxArchived = mountInbox({ mailbox: "biz@lynxtour.cn", thread: "thread-2", message: "msg-1" });
    await flush();

    expect(ctxArchived.findArchiveButton("mail.archiveThread")).toBeUndefined();
    expect(ctxArchived.findArchiveButton("mail.restoreThread")).toBeUndefined();
    ctxArchived.unmount();
  });

  it("归档成功时防止重复提交、刷新当前列表和总数、移除会话并清空详情/客户面板与 URL 的 thread/message", async () => {
    const pending = deferred<{ id: string; archived: boolean; version: number }>();
    mocks.setArchived.mockReturnValueOnce(pending.promise);
    mocks.list
      .mockResolvedValueOnce({
        list: [makeThread({ id: "thread-1" }), makeThread({ id: "thread-2", subject: "Stay" })],
        total: 2,
        page: 1,
        pageSize: 20,
      })
      .mockResolvedValueOnce({
        list: [makeThread({ id: "thread-2", subject: "Stay" })],
        total: 1,
        page: 1,
        pageSize: 20,
      });
    mocks.detail.mockResolvedValueOnce(makeDetail({ id: "thread-1", version: 2, archived: false, canArchive: true }));

    const ctx = mountInbox({ mailbox: "biz@lynxtour.cn", thread: "thread-1", message: "msg-1" });
    await flush();

    expect(ctx.threadIds()).toEqual(["thread-1", "thread-2"]);
    expect(findNodes(ctx.root, n => n.props?.["data-customer-info"] === "thread-1")).toHaveLength(1);

    const archiveBtn = ctx.findArchiveButton("mail.archiveThread");
    expect(archiveBtn).toBeDefined();
    // 连续触发两次点击，仅发起一次请求
    (archiveBtn!.props?.onClick as () => void)();
    await nextTick();
    const loadingBtn = ctx.findArchiveButton("mail.archiveThread");
    expect(loadingBtn?.props?.disabled).toBe(true);
    (loadingBtn!.props?.onClick as () => void)();
    expect(mocks.setArchived).toHaveBeenCalledTimes(1);
    expect(mocks.setArchived).toHaveBeenCalledWith("thread-1", { version: 2, archived: true });

    pending.resolve({ id: "thread-1", archived: true, version: 3 });
    await flush();

    expect(mocks.success).toHaveBeenCalledWith("mail.threadArchived");
    expect(ctx.threadIds()).toEqual(["thread-2"]);
    expect(findNodes(ctx.root, n => typeof n.props?.["data-customer-info"] === "string")).toHaveLength(0);
    expect(ctx.route.query.mailbox).toBe("biz@lynxtour.cn");
    expect(ctx.route.query.thread).toBeUndefined();
    expect(ctx.route.query.message).toBeUndefined();
    expect(ctx.getSelectInFormItem("mail.archiveStatus").props?.value).toBe("unarchived");
    ctx.unmount();
  });

  it("在已归档列表点击恢复到未归档成功后刷新已归档列表并清空详情与 URL 定位", async () => {
    mocks.list
      .mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({
        list: [makeThread({ id: "arch-1", archived: true, version: 5, subject: "Archived One" })],
        total: 1,
        page: 1,
        pageSize: 20,
      })
      .mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 });
    mocks.detail.mockResolvedValueOnce(makeDetail({ id: "arch-1", archived: true, version: 5, canArchive: true }));
    mocks.setArchived.mockResolvedValueOnce({ id: "arch-1", archived: false, version: 6 });

    const ctx = mountInbox({ mailbox: "biz@lynxtour.cn" });
    await flush();

    ctx.changeSelect("mail.archiveStatus", "archived");
    await flush();
    expect(ctx.threadIds()).toEqual(["arch-1"]);

    ctx.clickThread("arch-1");
    await flush();

    const restoreBtn = ctx.findArchiveButton("mail.restoreThread");
    expect(restoreBtn).toBeDefined();
    (restoreBtn!.props?.onClick as () => void)();
    await flush();

    expect(mocks.setArchived).toHaveBeenCalledWith("arch-1", { version: 5, archived: false });
    expect(mocks.success).toHaveBeenCalledWith("mail.threadRestored");
    expect(ctx.threadIds()).toEqual([]);
    expect(ctx.route.query.mailbox).toBe("biz@lynxtour.cn");
    expect(ctx.route.query.thread).toBeUndefined();
    expect(ctx.route.query.message).toBeUndefined();
    expect(ctx.getSelectInFormItem("mail.archiveStatus").props?.value).toBe("archived");
    ctx.unmount();
  });

  it("409 版本冲突时保留列表、显示服务端提示并刷新版本；404 时重新读取列表；其他失败保留列表", async () => {
    mocks.list
      .mockResolvedValueOnce({ list: [makeThread({ id: "thread-1", version: 2 })], total: 1, page: 1, pageSize: 20 })
      .mockResolvedValueOnce({ list: [], total: 0, page: 1, pageSize: 20 });
    mocks.detail
      .mockResolvedValueOnce(makeDetail({ id: "thread-1", version: 2, archived: false, canArchive: true }))
      .mockResolvedValueOnce(makeDetail({ id: "thread-1", version: 3, archived: false, canArchive: true }));

    // 1) 403 普通失败：保留列表和详情，不刷新列表
    mocks.setArchived.mockRejectedValueOnce(new ApiError("无归档权限", { status: 403, code: "AUTH_FORBIDDEN" }));
    const ctx = mountInbox({ mailbox: "biz@lynxtour.cn", thread: "thread-1", message: "msg-1" });
    await flush();

    (ctx.findArchiveButton("mail.archiveThread")!.props?.onClick as () => void)();
    await flush();
    expect(mocks.error).toHaveBeenLastCalledWith("无归档权限");
    expect(ctx.threadIds()).toEqual(["thread-1"]);
    expect(mocks.list).toHaveBeenCalledTimes(1);
    expect(mocks.detail).toHaveBeenCalledTimes(1);

    // 2) 409 版本冲突：保留列表、显示服务端提示并刷新详情版本到 3
    mocks.setArchived.mockRejectedValueOnce(new ApiError("会话已更新，请重试", { status: 409, code: "CONFLICT" }));
    (ctx.findArchiveButton("mail.archiveThread")!.props?.onClick as () => void)();
    await flush();
    expect(mocks.error).toHaveBeenLastCalledWith("会话已更新，请重试");
    expect(ctx.threadIds()).toEqual(["thread-1"]);
    expect(mocks.list).toHaveBeenCalledTimes(1);
    expect(mocks.detail).toHaveBeenCalledTimes(2);

    // 3) 用刷新后的 version=3 再次提交，遇到 404 时显示服务端提示并重新拉取当前列表
    mocks.setArchived.mockRejectedValueOnce(new ApiError("会话不存在", { status: 404, code: "NOT_FOUND" }));
    (ctx.findArchiveButton("mail.archiveThread")!.props?.onClick as () => void)();
    await flush();
    expect(mocks.setArchived).toHaveBeenLastCalledWith("thread-1", { version: 3, archived: true });
    expect(mocks.error).toHaveBeenLastCalledWith("会话不存在");
    expect(mocks.list).toHaveBeenCalledTimes(2);
    expect(ctx.threadIds()).toEqual([]);
    expect(ctx.route.query.thread).toBeUndefined();
    ctx.unmount();
  });

  it("切换归档状态后丢弃上一组筛选的在途旧响应和后台轮询响应，防止写回列表", async () => {
    vi.useFakeTimers();
    const initialList = deferred<PageResult<MailThreadItem>>();
    const archivedList = deferred<PageResult<MailThreadItem>>();
    const stalePoll = deferred<PageResult<MailThreadItem>>();
    const backToUnarchived = deferred<PageResult<MailThreadItem>>();

    mocks.list
      .mockReturnValueOnce(initialList.promise)
      .mockReturnValueOnce(archivedList.promise)
      .mockReturnValueOnce(stalePoll.promise)
      .mockReturnValueOnce(backToUnarchived.promise);

    const ctx = mountInbox();
    await flush();

    // 初始未归档请求仍在途，用户立即切换到「已归档」
    ctx.changeSelect("mail.archiveStatus", "archived");
    await flush();

    archivedList.resolve({
      list: [makeThread({ id: "arch-only", archived: true, subject: "Archived Only" })],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    await flush();
    expect(ctx.threadIds()).toEqual(["arch-only"]);

    // 较晚返回的旧「未归档」响应不得覆盖已归档列表
    initialList.resolve({
      list: [makeThread({ id: "stale-unarchived", archived: false, subject: "Stale" })],
      total: 50,
      page: 1,
      pageSize: 20,
    });
    await flush();
    expect(ctx.threadIds()).toEqual(["arch-only"]);

    // 触发 30 秒后台轮询（针对已归档），在途时切回「未归档」
    vi.advanceTimersByTime(30_000);
    await flush();
    expect(mocks.list).toHaveBeenCalledTimes(3);

    ctx.changeSelect("mail.archiveStatus", "unarchived");
    await flush();
    backToUnarchived.resolve({
      list: [makeThread({ id: "fresh-unarchived", archived: false, subject: "Fresh" })],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    await flush();
    expect(ctx.threadIds()).toEqual(["fresh-unarchived"]);

    // 后台轮询旧响应晚到，不得覆盖当前「未归档」列表
    stalePoll.resolve({
      list: [makeThread({ id: "stale-poll-archived", archived: true, subject: "Stale Poll" })],
      total: 10,
      page: 1,
      pageSize: 20,
    });
    await flush();
    expect(ctx.threadIds()).toEqual(["fresh-unarchived"]);
    ctx.unmount();
  });

  it("保留从询盘直接打开已归档会话的能力，默认列表仍查未归档", async () => {
    mocks.list.mockResolvedValueOnce({
      list: [makeThread({ id: "unarchived-1", archived: false })],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    mocks.detail.mockResolvedValueOnce(makeDetail({
      id: "archived-direct",
      mailbox: "vip@lynxtour.cn",
      archived: true,
      canArchive: true,
    }));

    const ctx = mountInbox({ mailbox: "vip@lynxtour.cn", thread: "archived-direct", message: "msg-1" });
    await flush();

    expect(mocks.detail).toHaveBeenCalledWith("archived-direct");
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({
      mailbox: "vip@lynxtour.cn",
      archiveStatus: "unarchived",
    }));
    expect(ctx.route.query.thread).toBe("archived-direct");
    expect(ctx.findArchiveButton("mail.restoreThread")).toBeDefined();
    expect(findNodes(ctx.root, n => n.props?.["data-customer-info"] === "archived-direct")).toHaveLength(1);
    ctx.unmount();
  });
});
