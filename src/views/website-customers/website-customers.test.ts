/* eslint vue/one-component-per-file: off -- Renderer stubs are declared inline for isolated component tests. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRenderer, defineComponent, nextTick, type ComponentPublicInstance } from "vue";
import { ApiError } from "@/api/request";
import type { MailDetail, MailThread } from "@/types/mail";
import type { WebsiteCustomerItem, WebsiteCustomerSource } from "@/types/website-customer";
import type { WhatsappConversationItem } from "@/types/whatsapp";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
  updateMailSource: vi.fn(),
  updateWhatsappSource: vi.fn(),
  mailboxes: vi.fn(),
  mailList: vi.fn(),
  mailDetail: vi.fn(),
  mailRead: vi.fn(),
  whatsappConversations: vi.fn(),
  whatsappMarkRead: vi.fn(),
  openInNewTab: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  perms: [
    "website:customer:list",
    "website:customer:update",
    "mail:thread:list",
    "whatsapp:conversation:list",
  ] as string[],
  allowedRoutes: ["WebsiteCustomerList", "MailInbox", "WhatsappInbox"] as string[],
}));

vi.mock("@/services/website-customer.service", () => ({
  websiteCustomerService: {
    list: mocks.list,
    update: mocks.update,
    updateMailSource: mocks.updateMailSource,
    updateWhatsappSource: mocks.updateWhatsappSource,
  },
}));
vi.mock("@/services/mail.service", () => ({
  mailService: {
    mailboxes: mocks.mailboxes,
    list: mocks.mailList,
    detail: mocks.mailDetail,
    read: mocks.mailRead,
  },
}));
vi.mock("@/services/whatsapp.service", () => ({
  whatsappService: {
    conversations: mocks.whatsappConversations,
    markRead: mocks.whatsappMarkRead,
  },
}));
vi.mock("@/composables", () => ({
  useOpenInNewTab: () => mocks.openInNewTab,
  useRefreshOnActivated: vi.fn(),
}));
vi.mock("@/stores/user", () => ({
  useUserStore: () => ({
    userInfo: {
      scope: "website",
      roles: ["COORDINATOR"],
      userId: "user-1",
      perms: mocks.perms,
      allowedRoutes: mocks.allowedRoutes,
    },
  }),
}));
vi.mock("@/utils/permission", () => ({
  hasUserPermission: (_user: unknown, permission: string) => mocks.perms.includes(permission),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
  }),
}));
vi.mock("element-plus", () => ({
  ElMessage: { error: mocks.error, success: mocks.success },
}));
vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
}));
vi.mock("@/components/PageShell/index.vue", () => ({
  default: { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } },
}));
vi.mock("@/components/SectionCard/index.vue", () => ({
  default: { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } },
}));
vi.mock("@/components/TableToolbar/index.vue", () => ({
  default: { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } },
}));
vi.mock("@/components/RowActions/index.vue", () => ({
  default: { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } },
}));
vi.mock("@/components/AppDialog/index.vue", () => ({
  default: {
    props: { modelValue: Boolean },
    render(this: ComponentPublicInstance & { modelValue: boolean }) {
      return this.modelValue ? [this.$slots.default?.(), this.$slots.footer?.()] : null;
    },
  },
}));

let filterReset: (() => void) | undefined;
let paginateHandler: ((q: { page: number; limit: number }) => void) | undefined;
let updatePageHandler: ((value: number) => void) | undefined;
let updateLimitHandler: ((value: number) => void) | undefined;
let keywordInputUpdate: ((value: string) => void) | undefined;
let dropdownCommandHandler: ((source: WebsiteCustomerSource) => void) | undefined;

vi.mock("@/components/FilterBar/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        filterReset = attrs.onReset as (() => void) | undefined;
        return slots.default?.();
      };
    },
  }),
}));

vi.mock("@/components/Pagination/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    setup(_, { attrs }) {
      return () => {
        paginateHandler = attrs.onPagination as ((q: { page: number; limit: number }) => void) | undefined;
        updatePageHandler = attrs["onUpdate:page"] as ((value: number) => void) | undefined;
        updateLimitHandler = attrs["onUpdate:limit"] as ((value: number) => void) | undefined;
        return null;
      };
    },
  }),
}));

vi.mock("@/components/DataTable/index.vue", () => ({
  default: defineComponent({
    props: { data: { type: Array, default: () => [] } },
    setup(props, { slots }) {
      return () =>
        (props.data as unknown[]).map((row) =>
          slots.default?.().map((column) => {
            const children = column.children as { default?: (scope: { row: unknown }) => unknown } | null;
            return children?.default?.({ row }) ?? null;
          }),
        );
    },
  }),
}));

import {
  CUSTOMER_EMPTY_CELL,
  customerDisplayName,
  customerErrorMessage,
  customerOptionDescription,
  customerSourceRoute,
  formatCustomerDateTime,
  groupCustomerSources,
} from "./customer-helpers";
import WebsiteCustomerList from "./index.vue";
import WebsiteCustomerEditorDialog from "./components/WebsiteCustomerEditorDialog.vue";
import WebsiteCustomerSourcesDialog from "./components/WebsiteCustomerSourcesDialog.vue";

type HostNode = { parent?: HostNode; children: HostNode[] };
const renderer = createRenderer<HostNode, HostNode>({
  createElement: () => ({ children: [] }),
  createText: () => ({ children: [] }),
  createComment: () => ({ children: [] }),
  setText: () => {},
  setElementText: () => {},
  patchProp: () => {},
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

function makeCustomer(patch: Partial<WebsiteCustomerItem> = {}): WebsiteCustomerItem {
  return {
    id: "cust-1",
    name: "Alice",
    countryName: "USA",
    tourCount: 2,
    sources: [],
    lastContactAt: "2026-11-10T02:30:00.000Z",
    lastBookedAt: "2026-11-09T08:15:00.000Z",
    lastDepartureDate: "2026-12-20",
    preferences: "Quiet hotel",
    lastFollowerName: "Lin",
    canEdit: true,
    version: 3,
    ...patch,
  };
}

async function flush() {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

let unmount: (() => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.perms = [
    "website:customer:list",
    "website:customer:update",
    "mail:thread:list",
    "whatsapp:conversation:list",
  ];
  mocks.allowedRoutes = ["WebsiteCustomerList", "MailInbox", "WhatsappInbox"];
  filterReset = undefined;
  paginateHandler = undefined;
  updatePageHandler = undefined;
  updateLimitHandler = undefined;
  keywordInputUpdate = undefined;
  dropdownCommandHandler = undefined;
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.useRealTimers();
});

describe("website customer helpers", () => {
  it("formats dates in Asia/Shanghai, preserves unnamed fallback, and renders empty cells as em dash", () => {
    expect(customerDisplayName("", "未命名客户")).toBe("未命名客户");
    expect(customerDisplayName("   ", "未命名客户")).toBe("未命名客户");
    expect(customerDisplayName("Bob", "未命名客户")).toBe("Bob");
    expect(formatCustomerDateTime(null)).toBe(CUSTOMER_EMPTY_CELL);
    expect(formatCustomerDateTime("invalid")).toBe(CUSTOMER_EMPTY_CELL);
    expect(formatCustomerDateTime("2026-11-10T02:30:00.000Z")).toBe("2026-11-10 10:30");
  });

  it("maps openable mail and WhatsApp sources to exact inbox query params and blocks unopenable or unauthorized sources", () => {
    const mailSource: WebsiteCustomerSource = {
      channel: "mail",
      id: "msg-original-1",
      threadId: "thread-1",
      canOpen: true,
    };
    const waSource: WebsiteCustomerSource = {
      channel: "whatsapp",
      id: "conv-1",
      threadId: null,
      canOpen: true,
    };
    const hiddenMail: WebsiteCustomerSource = {
      channel: "mail",
      id: null,
      threadId: null,
      canOpen: false,
    };

    expect(customerSourceRoute(mailSource, ["MailInbox"])).toEqual({
      name: "MailInbox",
      query: { thread: "thread-1", message: "msg-original-1" },
    });
    expect(customerSourceRoute(waSource, ["WhatsappInbox"])).toEqual({
      name: "WhatsappInbox",
      query: { conversationId: "conv-1" },
    });
    expect(customerSourceRoute(hiddenMail, ["MailInbox"])).toBeNull();
    expect(customerSourceRoute(mailSource, ["WhatsappInbox"])).toBeNull();
    expect(customerSourceRoute(waSource, ["MailInbox"])).toBeNull();

    const grouped = groupCustomerSources([mailSource, waSource, hiddenMail]);
    expect(grouped.mail).toHaveLength(2);
    expect(grouped.whatsapp).toHaveLength(1);
  });

  it("builds distinguishable customer summary text and localized 409 fallback", () => {
    const summary = customerOptionDescription(
      { countryName: "UK", tourCount: 3, lastBookedAt: "2026-11-09T08:15:00.000Z" },
      (key, params) => {
        if (key === "websiteCustomer.summarySeparator") return "，";
        if (key === "websiteCustomer.tourCountLabel") return `${params?.count} 团`;
        if (key === "websiteCustomer.lastBookedSummary") return `最近成团 ${params?.time}`;
        return key;
      },
    );
    expect(summary).toBe("UK，3 团，最近成团 2026-11-09 16:15");
    expect(
      customerErrorMessage(new ApiError("conflict", { code: "CONFLICT", status: 409 })),
    ).toBe("common.versionConflict");
    expect(
      customerErrorMessage(
        new ApiError("conflict", { code: "CONFLICT", status: 409, serverMessage: "客户资料已更新，请刷新" }),
      ),
    ).toBe("客户资料已更新，请刷新");
  });
});

describe("WebsiteCustomerList", () => {
  function mountList() {
    const buttons: Array<{ text: string; onClick?: () => void }> = [];
    const app = renderer.createApp(WebsiteCustomerList);
    app.config.globalProperties.$t = (key: string) => key;
    const passthrough = defineComponent({
      render(this: ComponentPublicInstance) {
        return this.$slots.default?.();
      },
    });
    for (const name of ["ElFormItem", "ElTableColumn", "ElTag", "ElIcon", "ElDropdownMenu", "ElDropdownItem"]) {
      app.component(name, passthrough);
    }
    app.component("ElDropdown", defineComponent({
      inheritAttrs: false,
      setup(_, { attrs, slots }) {
        return () => {
          dropdownCommandHandler = attrs.onCommand as ((source: WebsiteCustomerSource) => void) | undefined;
          return [slots.default?.(), slots.dropdown?.()];
        };
      },
    }));
    app.component("ElInput", defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        return () => {
          keywordInputUpdate = attrs["onUpdate:modelValue"] as ((value: string) => void) | undefined;
          return null;
        };
      },
    }));
    app.component("ElButton", defineComponent({
      inheritAttrs: false,
      setup(_, { attrs, slots }) {
        return () => {
          const text = slots.default?.().map((node) => String(node.children ?? "")).join("").trim() ?? "";
          buttons.push({ text, onClick: attrs.onClick as (() => void) | undefined });
          return null;
        };
      },
    }));
    const root: HostNode = { children: [] };
    app.mount(root);
    unmount = () => app.unmount();
    return { buttons };
  }

  it("loads paginated customers, handles page changes, and resets search back to page 1", async () => {
    vi.useFakeTimers();
    mocks.list.mockResolvedValue({
      list: [makeCustomer({ tourCount: 0, lastBookedAt: null, lastDepartureDate: null })],
      total: 45,
      page: 1,
      pageSize: 20,
    });
    mountList();
    await flush();

    expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, keyword: undefined });

    mocks.list.mockResolvedValueOnce({ list: [], total: 45, page: 2, pageSize: 50 });
    updatePageHandler?.(2);
    updateLimitHandler?.(50);
    paginateHandler?.({ page: 2, limit: 50 });
    await flush();
    expect(mocks.list).toHaveBeenLastCalledWith({ page: 2, pageSize: 50, keyword: undefined });

    mocks.list.mockResolvedValueOnce({ list: [], total: 1, page: 1, pageSize: 50 });
    keywordInputUpdate?.("Alice");
    await flush();
    vi.advanceTimersByTime(300);
    await flush();
    expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 50, keyword: "Alice" });

    mocks.list.mockResolvedValueOnce({ list: [], total: 45, page: 1, pageSize: 50 });
    filterReset?.();
    await flush();
    vi.advanceTimersByTime(500);
    await flush();
    expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, pageSize: 50, keyword: undefined });
    expect(mocks.list).toHaveBeenCalledTimes(4);
    expect(mocks.mailRead).not.toHaveBeenCalled();
    expect(mocks.whatsappMarkRead).not.toHaveBeenCalled();
  });

  it("hides edit and source controls for read-only rows and routes multi-source selection to exact inbox records", async () => {
    const mail1: WebsiteCustomerSource = { channel: "mail", id: "msg-1", threadId: "th-1", canOpen: true };
    const mail2: WebsiteCustomerSource = { channel: "mail", id: "msg-2", threadId: "th-2", canOpen: true };
    const wa1: WebsiteCustomerSource = { channel: "whatsapp", id: "wa-1", threadId: null, canOpen: true };

    mocks.list.mockResolvedValueOnce({
      list: [
        makeCustomer({ id: "ro-1", canEdit: false, sources: [mail1, mail2, wa1] }),
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    const { buttons } = mountList();
    await flush();

    // Former coordinator with canEdit=false gets no edit or source-management action.
    expect(buttons.some((b) => b.text === "common.edit")).toBe(false);
    expect(buttons.some((b) => b.text === "websiteCustomer.manageSources")).toBe(false);

    // Selecting a specific mail source opens MailInbox with exact thread + message IDs.
    dropdownCommandHandler?.(mail2);
    expect(mocks.openInNewTab).toHaveBeenCalledWith({
      name: "MailInbox",
      query: { thread: "th-2", message: "msg-2" },
    });

    // Clicking the WhatsApp source opens WhatsappInbox with conversationId.
    const waButton = buttons.find((b) => b.text === "websiteCustomer.channels.whatsapp");
    waButton?.onClick?.();
    expect(mocks.openInNewTab).toHaveBeenCalledWith({
      name: "WhatsappInbox",
      query: { conversationId: "wa-1" },
    });
  });
});

describe("WebsiteCustomerEditorDialog", () => {
  function mountEditor(customer: WebsiteCustomerItem) {
    let model: Record<string, string> = {};
    let saveClick: (() => Promise<void>) | undefined;
    const saved = vi.fn();
    const visibility = vi.fn();
    const app = renderer.createApp(WebsiteCustomerEditorDialog, {
      modelValue: true,
      customer,
      onSaved: saved,
      "onUpdate:modelValue": visibility,
    });
    app.config.globalProperties.$t = (key: string) => key;
    const passthrough = defineComponent({
      render(this: ComponentPublicInstance) {
        return this.$slots.default?.();
      },
    });
    for (const name of ["ElFormItem", "ElInput", "ElAlert"]) app.component(name, passthrough);
    app.component("ElForm", defineComponent({
      props: { model: { type: Object, required: true } },
      setup(props, { slots, expose }) {
        expose({ validate: () => Promise.resolve(true) });
        return () => {
          model = props.model as Record<string, string>;
          return slots.default?.();
        };
      },
    }));
    app.component("ElButton", defineComponent({
      inheritAttrs: false,
      setup(_, { attrs }) {
        return () => {
          if (attrs.type === "primary" && !attrs.link) {
            saveClick = attrs.onClick as (() => Promise<void>) | undefined;
          }
          return null;
        };
      },
    }));
    const root: HostNode = { children: [] };
    app.mount(root);
    unmount = () => app.unmount();
    return {
      getModel: () => model,
      save: () => saveClick?.(),
      saved,
      visibility,
    };
  }

  it("keeps user input on 409 version conflict and never retries with stale version", async () => {
    const customer = makeCustomer({ name: "Old Name", preferences: "Old pref", version: 5 });
    const ctx = mountEditor(customer);
    await flush();

    ctx.getModel().name = "  New Name  ";
    ctx.getModel().preferences = "  ";
    mocks.update.mockRejectedValueOnce(
      new ApiError("conflict", {
        code: "CONFLICT",
        status: 409,
        serverMessage: "客户资料已更新，请刷新",
      }),
    );

    await ctx.save();
    await flush();

    expect(mocks.update).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledWith("cust-1", {
      name: "New Name",
      preferences: "",
      version: 5,
    });
    expect(ctx.getModel().name).toBe("  New Name  ");
    expect(ctx.getModel().preferences).toBe("  ");
    expect(ctx.visibility).not.toHaveBeenCalledWith(false);
    expect(ctx.saved).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("客户资料已更新，请刷新");
  });
});

describe("WebsiteCustomerSourcesDialog", () => {
  it("selects an inbound mail message read-only without marking read, updates version on link, and preserves state on 409", async () => {
    const mailThread: MailThread = {
      id: "thread-1",
      mailbox: "sales@example.com",
      subject: "Yunnan trip",
      customerEmail: "alice@example.com",
      customerName: "Alice",
      lastAt: "2026-11-10T02:30:00.000Z",
      unreadCount: 2,
      ownerId: "user-1",
      ownerName: "Lin",
      inquiryId: null,
      sourceMessageId: "msg-in-1",
      archived: false,
      version: 1,
    };
    const mailDetail: MailDetail = {
      ...mailThread,
      canArchive: false,
      canDeleteMessage: false,
      canReply: true,
      sendBlockedReason: null,
      canAssign: false,
      assignmentBlockedReason: null,
      canCreateInquiry: false,
      canUpdateCustomer: false,
      canCreateLedger: false,
      ledger: null,
      signature: null,
      assignments: [],
      messages: [
        {
          id: "msg-in-1",
          threadId: "thread-1",
          direction: "inbound",
          state: "received",
          isRead: false,
          occurredAt: "2026-11-10T02:00:00.000Z",
          originalId: null,
          internetId: null,
          sender: { email: "alice@example.com", name: "Alice" },
          recipients: [],
          replyTo: [],
          cc: [],
          subject: "Yunnan trip",
          body: "Hello",
          authoredBody: "Hello",
          quotedHistory: [],
          signature: null,
          attachments: [],
          version: 1,
        },
        {
          id: "msg-out-1",
          threadId: "thread-1",
          direction: "outbound",
          state: "sent",
          isRead: true,
          occurredAt: "2026-11-10T02:30:00.000Z",
          originalId: null,
          internetId: null,
          sender: { email: "sales@example.com", name: "Lin" },
          recipients: [],
          replyTo: [],
          cc: [],
          subject: "Re: Yunnan trip",
          body: "Reply",
          authoredBody: "Reply",
          quotedHistory: [],
          signature: null,
          attachments: [],
          version: 1,
        },
      ],
    };
    const waConversation: WhatsappConversationItem = {
      id: "wa-conv-1",
      accountId: "acc-1",
      contactId: "ct-1",
      ownerId: "user-1",
      ownerName: "Lin",
      inquiryId: null,
      state: "open",
      version: 1,
      assignmentLockedAt: null,
      previousId: null,
      createdAt: "2026-11-01T00:00:00.000Z",
      archivedAt: null,
      updatedAt: "2026-11-10T02:30:00.000Z",
      name: "Alice",
      title: "Alice",
      phone: "+123456",
      bsuid: null,
      lastInboundAt: "2026-11-10T02:30:00.000Z",
    };

    mocks.mailboxes.mockResolvedValue({ mailboxes: ["sales@example.com"], canSwitch: false });
    mocks.mailList.mockResolvedValue({ list: [mailThread], total: 1, page: 1, pageSize: 10 });
    mocks.mailDetail.mockResolvedValue(mailDetail);
    mocks.whatsappConversations.mockResolvedValue({ list: [waConversation], total: 1, page: 1, pageSize: 10 });

    const actions = new Map<string, () => Promise<void> | void>();
    const unlinkActions: Array<() => Promise<void> | void> = [];
    const updated = vi.fn();
    const customer = makeCustomer({
      version: 7,
      sources: [{ channel: "whatsapp", id: "wa-conv-1", threadId: null, canOpen: true }],
    });

    const app = renderer.createApp(WebsiteCustomerSourcesDialog, {
      modelValue: true,
      customer,
      onUpdated: updated,
    });
    app.config.globalProperties.$t = (key: string) => key;
    const passthrough = defineComponent({
      render(this: ComponentPublicInstance) {
        return this.$slots.default?.();
      },
    });
    for (const name of ["ElAlert", "ElTag", "ElTabs", "ElTabPane", "ElForm", "ElFormItem", "ElInput", "ElSelect", "ElOption", "ElTableColumn"]) {
      app.component(name, passthrough);
    }
    app.component("ElButton", defineComponent({
      inheritAttrs: false,
      setup(_, { attrs, slots }) {
        return () => {
          const text = slots.default?.().map((node) => String(node.children ?? "")).join("").trim() ?? "";
          if (text && attrs.onClick) {
            actions.set(text, attrs.onClick as () => void);
            if (text === "websiteCustomer.unlinkSource") {
              unlinkActions.push(attrs.onClick as () => void);
            }
          }
          return null;
        };
      },
    }));
    const root: HostNode = { children: [] };
    app.mount(root);
    unmount = () => app.unmount();
    await flush();

    // Capture the initially rendered WhatsApp unlink handler before linking mail adds another unlink button.
    const whatsappUnlink = unlinkActions[0];
    expect(whatsappUnlink).toBeTypeOf("function");

    // Open thread to inspect inbound messages (read-only: never marks read).
    await actions.get("websiteCustomer.selectThread")?.();
    await flush();
    expect(mocks.mailDetail).toHaveBeenCalledWith("thread-1");
    expect(mocks.mailRead).not.toHaveBeenCalled();

    // Link inbound mail message -> sends included: true and current version, then refreshes list.
    mocks.updateMailSource.mockResolvedValueOnce({ version: 8 });
    await actions.get("websiteCustomer.linkSource")?.();
    await flush();
    expect(mocks.updateMailSource).toHaveBeenCalledWith("cust-1", "msg-in-1", {
      included: true,
      version: 7,
    });
    expect(updated).toHaveBeenCalledTimes(1);

    // 409 conflict on unlink does not auto-retry with old version.
    mocks.updateWhatsappSource.mockRejectedValueOnce(
      new ApiError("conflict", {
        code: "CONFLICT",
        status: 409,
        serverMessage: "客户资料已更新，请刷新",
      }),
    );
    await whatsappUnlink?.();
    await flush();
    expect(mocks.updateWhatsappSource).toHaveBeenCalledTimes(1);
    expect(mocks.updateWhatsappSource).toHaveBeenCalledWith("cust-1", "wa-conv-1", {
      included: false,
      version: 8,
    });
    expect(mocks.error).toHaveBeenCalledWith("客户资料已更新，请刷新");
    expect(mocks.mailRead).not.toHaveBeenCalled();
    expect(mocks.whatsappMarkRead).not.toHaveBeenCalled();
  });
});
