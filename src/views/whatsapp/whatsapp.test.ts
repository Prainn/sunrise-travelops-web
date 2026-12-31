import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSSRApp, effectScope, h, nextTick, reactive } from "vue";
import { renderToString } from "vue/server-renderer";
import { ApiError } from "@/api/request";
import type { WhatsappConversationDetail, WhatsappMessage, WhatsappStreamSignal } from "@/types/whatsapp";
import type { InboxCustomerNotes, WebsiteInquiryInput } from "@/types/website";

const service = vi.hoisted(() => ({
  conversations: vi.fn(),
  conversation: vi.fn(),
  messages: vi.fn(),
  markRead: vi.fn(),
  sendText: vi.fn(),
  sendReaction: vi.fn(),
  sendVehicle: vi.fn(),
  sendImageBatch: vi.fn(),
  uploadDocument: vi.fn(),
  sendDocument: vi.fn(),
  updateRuntime: vi.fn(),
  retryMessage: vi.fn(),
  customerNotes: vi.fn(),
  saveCustomerNotes: vi.fn(),
}));
vi.mock("@/services/whatsapp.service", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  whatsappService: service,
}));
const stream = vi.hoisted(() => ({
  isLive: true,
  listeners: new Set<(signal: unknown) => void>(),
  subscribe(listener: (signal: unknown) => void) {
    stream.listeners.add(listener);
    return () => stream.listeners.delete(listener);
  },
}));
vi.mock("@/stores/whatsapp-stream", () => ({ useWhatsappStreamStore: () => stream }));
const notifications = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("@/stores/whatsapp-notifications", () => ({ useWhatsappNotificationsStore: () => notifications }));
vi.mock("@/lang/utils", () => ({ translate: (key: string) => key, translateIfExists: () => undefined }));
vi.mock("@/stores/user", async () => {
  const { reactive } = await import("vue");
  const store = reactive({ userInfo: { userId: "user-1", identityId: "identity-1", scope: "website", roles: [], perms: [] } });
  return { useUserStore: () => store };
});

import { createI18n } from "vue-i18n";
import en from "@/lang/package/en.json";
import zhCn from "@/lang/package/zh-cn.json";
import { useUserStore } from "@/stores/user";
import { whatsappInquiryInput } from "@/services/whatsapp.service";
import { canConfirmFailedMessage, canRetryMessage, compareSeq, documentPreviewType, hasPendingMedia, hasUnreplacedPlaceholder, linkedConversationId, mergeLatestPage, messageDocument, messageSourceLabel, messageReply, sortMessages, maxSeq, threadAccess, threadMessages } from "./message-utils";
import { useCustomerNotes } from "./useCustomerNotes";
import { useWhatsappSearchWindow } from "./useWhatsappSearchWindow";
import { useWhatsappWorkbench } from "./useWhatsappWorkbench";
import ReplyPreview from "./components/ReplyPreview.vue";
import { MAX_DOCUMENT_BYTES } from "@/constants";
import { clearDocumentDrafts, validateDocumentFile } from "./document-draft";
import { useDocumentDrafts } from "./useDocumentDrafts";
import { useRuntimeSwitches } from "@/composables/useRuntimeSwitches";

const BIG_SEQ = "9007199254740993";
const doc = { visibilityState: "visible", hasFocus: vi.fn(() => true), addEventListener: vi.fn(), removeEventListener: vi.fn() };

function message(patch: Partial<WhatsappMessage>): WhatsappMessage {
  return {
    id: "m-1", seq: "1", accountId: "a", conversationId: "c-1", providerId: null, taskId: null, clientRequestId: null,
    retryOf: null, direction: "inbound", source: "customer", kind: "text", text: "hi", attachment: null, status: "received",
    actorId: null, actorIdentityId: null, occurredAt: "2026-11-06T00:00:00Z", createdAt: "", updatedAt: "", errorCode: null,
    ...patch,
  };
}
const detail = (id = "c-1") => ({
  id, state: "open", version: 1, unreadCount: 0, tours: [], capabilities: { canReply: true, canAssign: false, assignmentBlockedReason: "permission" as const, canCreateInquiry: false, canCreateLedger: false, canStartConsultation: false },
}) as unknown as WhatsappConversationDetail;
const page = <T>(list: T[]) => ({ list, total: list.length, page: 1, pageSize: 50 });
const networkError = () => new ApiError("network", { code: "NETWORK_ERROR" });
const conflict = () => new ApiError("conflict", { code: "CONFLICT", status: 409, serverMessage: "已超出24小时回复窗口" });
async function flush() { for (let i = 0; i < 6; i++) { await Promise.resolve(); await nextTick(); } }
async function settle() { for (let i = 0; i < 10; i++) await flush(); }
const emit = (signal: WhatsappStreamSignal) => stream.listeners.forEach((listener) => listener(signal));
const callsOf = (fn: { mock: { calls: unknown[] } }) => fn.mock.calls.length;

let scope: ReturnType<typeof effectScope>;
function setup() {
  scope = effectScope();
  return scope.run(() => useWhatsappWorkbench())!;
}

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("localStorage", memoryStorage());
  doc.visibilityState = "visible";
  doc.hasFocus.mockReturnValue(true);
  for (const fn of Object.values(service)) fn.mockReset();
  stream.listeners.clear();
  stream.isLive = true;
  notifications.refresh.mockClear();
  service.conversations.mockResolvedValue(page([{ id: "c-1", unreadCount: 2 }]));
  service.conversation.mockImplementation(async (id: string) => detail(id));
  service.messages.mockResolvedValue(page([message({ id: "m-2", seq: BIG_SEQ }), message({ id: "m-1", seq: "1" })]));
  service.markRead.mockResolvedValue({ lastSeq: BIG_SEQ });
});
afterEach(() => {
  scope?.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("消息序号与合并", () => {
  it("补录旧消息按发生时间展示，增量游标仍取最大入库序号", () => {
    const newest = message({ id: "new", seq: "1", occurredAt: "2026-11-10T01:31:11Z" });
    const history = message({ id: "history", seq: "2", occurredAt: "2026-11-06T06:00:00Z" });
    const sameTime = message({ id: "tie", seq: "3", occurredAt: history.occurredAt });
    expect(sortMessages([newest, sameTime, history]).map((item) => item.id)).toEqual(["history", "tie", "new"]);
    expect(maxSeq([newest, history, sameTime])).toBe("3");
  });
  it("用 BigInt 比较超出安全整数的序号", () => {
    expect(compareSeq("9007199254740993", "9007199254740992")).toBe(1);
  });

  it("重取最新页时移除服务端已合并的手机临时行并更新状态", () => {
    const current = [message({ id: "old", seq: "1" }), message({ id: "temp-mobile", seq: "5", source: "mobile" }), message({ id: "m-6", seq: "6", status: "sent" })];
    const latest = [message({ id: "m-6", seq: "6", status: "read" }), message({ id: "m-4", seq: "4" })];
    const merged = mergeLatestPage(current, latest, false);
    expect(merged.map((item) => item.id)).toEqual(["old", "m-4", "m-6"]);
    expect(merged.at(-1)?.status).toBe("read");
  });
});

describe("文档预览", () => {
  const meta = { id: "d-1", fileName: "行程.pdf", mimeType: "application/pdf", sizeBytes: 10 };

  it("PDF/DOCX 可预览，DOC 只提示下载", () => {
    expect(documentPreviewType(meta)).toBe("pdf");
    expect(documentPreviewType({ fileName: "a.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe("docx");
    expect(documentPreviewType({ fileName: "a.doc", mimeType: "application/msword" })).toBeUndefined();
    expect(documentPreviewType({ fileName: "旧.DOCX", mimeType: "" })).toBe("docx");
  });

  it("已归档的入站文档可打开，归档中需要重取", () => {
    const archived = message({ kind: "document", attachment: { document: meta, documentArchive: { state: "available" } } });
    const archiving = message({ kind: "document", attachment: { fileName: "a.pdf", documentArchive: { state: "processing" } } });
    expect(messageDocument(archived)).toEqual(meta);
    expect(messageDocument(archiving)).toBeUndefined();
    expect(hasPendingMedia(archiving)).toBe(true);
    expect(hasPendingMedia(archived)).toBe(false);
  });
});

describe("来源与重试能力", () => {
  const t = (key: string, values?: Record<string, unknown>) => (values ? `${key}:${String(values.name)}` : key);

  it("手机端消息标记为手机端发送，不显示具体员工", () => {
    expect(messageSourceLabel(message({ source: "mobile", direction: "outbound", actorName: "张三" }), t)).toBe("whatsapp.sources.mobile");
    expect(messageSourceLabel(message({ source: "system", direction: "outbound", actorName: "李四" }), t)).toBe("whatsapp.systemBy:李四");
  });

  it("结果未知不提供重发，只有未重试过的明确失败可重试，且失败的非 PDF 文档不允许重发", () => {
    const failed = message({ id: "f", source: "system", direction: "outbound", status: "failed" });
    expect(canRetryMessage({ ...failed, status: "unknown" }, new Set(), true)).toBe(false);
    expect(canRetryMessage(failed, new Set(), true)).toBe(true);
    expect(canRetryMessage(failed, new Set(["f"]), true)).toBe(false);
    expect(canRetryMessage(failed, new Set(), false)).toBe(false);
    expect(canRetryMessage({
      ...failed,
      kind: "document",
      attachment: { document: { id: "d-1", fileName: "quote.pdf", mimeType: "application/pdf", sizeBytes: 100 } },
    }, new Set(), true)).toBe(true);
    expect(canRetryMessage({
      ...failed,
      kind: "document",
      attachment: { document: { id: "d-2", fileName: "quote.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", sizeBytes: 100 } },
    }, new Set(), true)).toBe(false);
  });

  it("结果待核实满 10 分钟的系统消息仅主管可确认未送达", () => {
    const updatedAt = "2026-11-06T00:00:00Z";
    const unknown = message({ source: "system", direction: "outbound", status: "unknown", updatedAt });
    const due = Date.parse(updatedAt) + 10 * 60_000;
    expect(canConfirmFailedMessage(unknown, true, due)).toBe(true);
    expect(canConfirmFailedMessage(unknown, true, due - 1)).toBe(false);
    expect(canConfirmFailedMessage(unknown, false, due)).toBe(false);
    expect(canConfirmFailedMessage({ ...unknown, status: "failed" }, true, due)).toBe(false);
    expect(canConfirmFailedMessage({ ...unknown, source: "mobile" }, true, due)).toBe(false);
  });
});

describe("历史咨询只读", () => {
  const capabilities = { canReply: true, canAssign: false, assignmentBlockedReason: "permission" as const, canCreateInquiry: false, canCreateLedger: false, canStartConsultation: false, canUpdateCustomer: false, canConfirmFailed: false };

  it("归档咨询始终只读，即使服务端能力误报可回复，并提供进入新咨询入口", () => {
    expect(threadAccess({ id: "old", state: "archived", currentConversationId: "new", capabilities }))
      .toEqual({ isReadOnly: true, canCompose: false, currentConversationId: "new" });
  });

  it("当前咨询按回复能力开放输入，不显示新咨询跳转", () => {
    expect(threadAccess({ id: "c", state: "open", currentConversationId: "c", capabilities }))
      .toEqual({ isReadOnly: false, canCompose: true, currentConversationId: null });
    expect(threadAccess({ id: "c", state: "closed", currentConversationId: "c", capabilities: { ...capabilities, canReply: false } }).canCompose).toBe(false);
  });
});

describe("会话建询盘请求体", () => {
  it("删除负责人、状态、流失原因和业务，并携带会话版本", () => {
    const input = {
      businessUnit: "website", ownerId: "owner-x", status: "quoted", lostReason: "x", countryItemId: "country-1",
      customerName: "Tom", plannedDays: 4, requirements: "trip", contactInfo: "bsuid-1", receivedAt: null, contactChannel: "WhatsApp",
      whatsappSourceId: "", websiteInquiryNo: "", landingPage: "", acquisitionSource: "", startDate: "2026-11-21", pax: null,
      serviceDates: ["2026-11-21", "2026-11-23", "2026-11-24", "2026-11-26"],
      destinations: [], internalRemark: "",
    } as WebsiteInquiryInput;
    const body = whatsappInquiryInput(input, 3);
    for (const key of ["ownerId", "status", "lostReason", "businessUnit"]) expect(body).not.toHaveProperty(key);
    expect(body).toMatchObject({ version: 3, countryItemId: "country-1", customerName: "Tom", serviceDates: input.serviceDates });
  });
});

describe("WhatsApp 会话搜索定位", () => {
  function openSearch() {
    const thread = reactive({
      keyword: "Chengdu",
      detail: detail(),
      messages: [message({ id: "live", seq: "9007199254741999" })],
      hasOlder: true,
      loadOlder: vi.fn(async () => false),
    });
    const reveal = vi.fn(() => true);
    const failed = vi.fn();
    scope = effectScope();
    const navigation = scope.run(() => useWhatsappSearchWindow({ thread, reveal, failed, unavailable: vi.fn() }))!;
    return { thread, navigation, reveal, failed };
  }

  it("直接读取目标前后两页，刷新时保留所选消息，不影响实时消息列表", async () => {
    const { thread, navigation, reveal } = openSearch();
    const target = message({ id: "old", seq: BIG_SEQ });
    const nearby = message({ id: "nearby", seq: "9007199254740991" });
    service.messages.mockResolvedValueOnce({ ...page([nearby]), total: 300 })
      .mockResolvedValueOnce({ ...page([target]), total: 400 });
    thread.detail.searchMatches = [target, nearby];
    await flush();
    expect(service.messages).toHaveBeenCalledTimes(2);
    expect(service.messages).toHaveBeenNthCalledWith(1, "c-1", { page: 1, pageSize: 25, beforeSeq: BIG_SEQ });
    expect(service.messages).toHaveBeenNthCalledWith(2, "c-1", { page: 1, pageSize: 25, afterSeq: "9007199254740992" });
    expect(reveal).toHaveBeenCalledWith("old");
    expect(navigation.isHistory.value).toBe(true);
    expect(navigation.hasNewer.value).toBe(true);
    expect(thread.messages.map(m => m.id)).toEqual(["live"]);
    await navigation.select(1);
    expect(reveal).toHaveBeenLastCalledWith("nearby");
    thread.detail.searchMatches = [thread.messages[0]!, target, nearby];
    await flush();
    expect(navigation.index.value).toBe(2);
    expect(reveal).toHaveBeenCalledTimes(2);
    expect(service.messages).toHaveBeenCalledTimes(2);
    service.messages.mockResolvedValueOnce(page([message({ id: "older", seq: "1" })]));
    await navigation.loadOlder();
    expect(navigation.hasOlder.value).toBe(false);
    expect(navigation.items.value[0]?.id).toBe("older");
    await navigation.select(0);
    expect(navigation.isHistory.value).toBe(false);
    expect(reveal).toHaveBeenLastCalledWith("live");
  });

  it("切回已加载的消息后，迟到的历史页不能覆盖当前位置", async () => {
    const { thread, navigation, reveal } = openSearch();
    let release!: (value: unknown) => void;
    service.messages.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    thread.detail.searchMatches = [message({ id: "m-1" }), thread.messages[0]!];
    await nextTick();
    expect(navigation.isBusy.value).toBe(true);
    await navigation.select(1);
    release(page([]));
    await flush();
    expect(reveal).toHaveBeenCalledExactlyOnceWith("live");
    expect(navigation.isHistory.value).toBe(false);
    thread.keyword = "";
    await flush();
    expect(navigation.matches.value).toEqual([]);
  });

  it("会话已打开时用新关键词查询详情，忽略旧请求的失败", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    let reject!: (error: unknown) => void;
    service.conversation.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
    workbench.keyword.value = " Chengdu ";
    await vi.advanceTimersByTimeAsync(300);
    expect(service.conversation).toHaveBeenLastCalledWith("c-1", "Chengdu");
    workbench.keyword.value = "Kunming";
    await vi.advanceTimersByTimeAsync(300);
    reject(networkError());
    await flush();
    expect(service.conversation).toHaveBeenLastCalledWith("c-1", "Kunming");
    expect(workbench.detail.value?.id).toBe("c-1");
    expect(workbench.threadError.value).toBeNull();
  });
});

describe("useWhatsappWorkbench", () => {
  it("去掉首尾空白后满 3 个字符才搜索，删回 2 个字符时仅恢复一次原列表", async () => {
    const workbench = setup();
    workbench.view.value = "mine";
    workbench.start();
    await flush();
    service.conversations.mockClear();

    for (const input of [" ", "丽", " 丽🌄 "]) {
      workbench.keyword.value = input;
      workbench.applyKeyword();
      await vi.advanceTimersByTimeAsync(300);
    }
    expect(workbench.isKeywordShort.value).toBe(true);
    expect(workbench.search.value).toBe("");
    expect(service.conversations).not.toHaveBeenCalled();

    workbench.keyword.value = " 丽🌄江 ";
    expect(workbench.isKeywordShort.value).toBe(false);
    await vi.advanceTimersByTimeAsync(299);
    expect(service.conversations).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(workbench.search.value).toBe("丽🌄江");
    expect(service.conversations).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ keyword: "丽🌄江", view: "mine" }));

    workbench.keyword.value = "丽江古城";
    workbench.keyword.value = "丽江";
    workbench.applyKeyword();
    await flush();
    expect(workbench.search.value).toBe("");
    expect(service.conversations).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: undefined, view: "mine" }));
    workbench.keyword.value = "";
    await vi.advanceTimersByTimeAsync(300);
    expect(service.conversations).toHaveBeenCalledTimes(2);
  });

  it("满 3 个字符后回车立即搜索且不重复请求", async () => {
    const workbench = setup();
    workbench.start();
    await flush();
    service.conversations.mockClear();
    workbench.keyword.value = "ABC";
    workbench.applyKeyword();
    await flush();
    expect(service.conversations).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ keyword: "ABC" }));
    await vi.advanceTimersByTimeAsync(300);
    expect(service.conversations).toHaveBeenCalledTimes(1);
  });

  it("历史翻页复用在途请求，并与实时补页的结果一起保留", async () => {
    const workbench = setup();
    const all = Array.from({ length: 251 }, (_, index) => message({ id: `m-${index + 1}`, seq: String(index + 1) }));
    const current = all.slice(0, 150);
    service.messages.mockResolvedValueOnce({ ...page(current.slice(-50).reverse()), total: current.length });
    await workbench.selectConversation("c-1");

    let release!: () => void;
    const gap = new Promise<void>((resolve) => { release = resolve; });
    service.messages.mockImplementation(async (_id, query) => {
      if (query.beforeSeq) {
        const older = current.filter((item) => compareSeq(item.seq, query.beforeSeq) < 0).reverse();
        return { ...page(older.slice(0, 50)), total: older.length };
      }
      if (query.afterSeq) {
        await gap;
        const newer = all.filter((item) => compareSeq(item.seq, query.afterSeq) > 0);
        return { ...page(newer.slice(0, 50)), total: newer.length };
      }
      return { ...page(all.slice(-50).reverse()), total: all.length };
    });
    const refresh = workbench.reloadSelected();
    await flush();
    expect(service.messages).toHaveBeenCalledWith("c-1", expect.objectContaining({ afterSeq: "150" }));
    expect(await Promise.all([workbench.loadOlder(), workbench.loadOlder()])).toEqual([true, true]);
    expect(service.messages.mock.calls.filter(([, query]) => query.beforeSeq === "101")).toHaveLength(1);
    expect(workbench.hasOlder.value).toBe(true);
    release();
    await refresh;

    expect(workbench.messages.value).toEqual(all.slice(50));
    expect(await workbench.loadOlder()).toBe(true);
    expect(workbench.messages.value).toEqual(all);
    expect(workbench.hasOlder.value).toBe(false);
  });

  it("切换会话后丢弃旧会话的在途历史页", async () => {
    const workbench = setup();
    service.messages.mockResolvedValueOnce({ ...page([message({ seq: "2" })]), total: 2 });
    await workbench.selectConversation("c-1");
    let release!: () => void;
    service.messages.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => { release = resolve; });
      return page([message({ id: "old", seq: "1" })]);
    });
    const history = workbench.loadOlder();
    const next = message({ id: "new", seq: "3", conversationId: "c-2" });
    service.messages.mockResolvedValueOnce(page([next]));
    await workbench.selectConversation("c-2");
    release();

    expect(await history).toBe(false);
    expect(workbench.messages.value).toEqual([next]);
    expect(workbench.olderLoading.value).toBe(false);
  });

  it("积压超过5页分轮续取，已读不越过尚未补齐的消息", async () => {
    const workbench = setup();
    service.messages.mockResolvedValueOnce(page([message({ id: "m-1", seq: "1" })]));
    await workbench.selectConversation("c-1");
    const all = Array.from({ length: 651 }, (_, index) => message({ id: `m-${index + 1}`, seq: String(index + 1) }));
    service.messages.mockImplementation(async (_id, query) => {
      const selected = query.afterSeq ? all.filter((row) => BigInt(row.seq) > BigInt(query.afterSeq)) : [...all].reverse();
      return { list: selected.slice(0, 50), total: selected.length, page: 1, pageSize: 50 };
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    service.messages.mockImplementation(async (_id, query) => {
      if (query.afterSeq === "251") await gate;
      const selected = query.afterSeq ? all.filter((row) => BigInt(row.seq) > BigInt(query.afterSeq)) : [...all].reverse();
      return { list: selected.slice(0, 50), total: selected.length, page: 1, pageSize: 50 };
    });
    await workbench.reloadSelected();
    await settle();
    // 达到单批上限后主动发出下一批，不等待新的事件；尚未返回时已读不越过已取得的行。
    expect(maxSeq(workbench.messages.value)).toBe("251");
    expect(service.messages.mock.calls.some(([, query]) => query.afterSeq === "251")).toBe(true);
    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenLastCalledWith("c-1", "251");
    // A local successful send can append an outbox row ahead of the incoming backlog.
    workbench.messages.value = [...workbench.messages.value, message({ id: "own-send", seq: "700", direction: "outbound" })];
    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenCalledTimes(1);
    release();
    await settle();
    expect(workbench.messages.value.filter((row) => row.id !== "own-send").map((row) => row.seq)).toEqual(all.map((row) => row.seq));
    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenLastCalledWith("c-1", "651");
    expect(service.messages.mock.calls.filter(([, query]) => query.afterSeq).every(([, query]) => query.page === 1)).toBe(true);
  });

  it("同查询网络失败保留列表，权限失效清空列表与会话", async () => {
    const workbench = setup();
    workbench.start();
    await flush();
    await workbench.selectConversation("c-1");
    service.conversations.mockRejectedValueOnce(networkError());
    workbench.refreshNow();
    await flush();
    expect(workbench.conversations.value).toHaveLength(1);
    expect(workbench.list.total.value).toBe(1);
    expect(workbench.list.error.value).not.toBe("");
    expect(workbench.detail.value?.id).toBe("c-1");
    service.conversations.mockRejectedValueOnce(new ApiError("forbidden", { status: 403, code: "AUTH_FORBIDDEN" }));
    workbench.refreshNow();
    await flush();
    expect(workbench.conversations.value).toEqual([]);
    expect(workbench.detail.value).toBeNull();
  });

  it("更换筛选后失败不沿用上个查询的结果", async () => {
    const workbench = setup();
    workbench.start();
    await flush();
    service.conversations.mockRejectedValue(networkError());
    workbench.view.value = "unassigned";
    await flush();
    expect(workbench.conversations.value).toEqual([]);
    expect(workbench.list.total.value).toBe(0);
  });

  it("只有展示后显式标记已读，后台刷新不标记", async () => {
    const workbench = setup();
    workbench.start();
    await flush();
    await workbench.selectConversation("c-1");
    workbench.refreshNow();
    await flush();
    expect(service.markRead).not.toHaveBeenCalled();

    doc.hasFocus.mockReturnValue(false);
    await workbench.markDisplayed("c-1", false);
    expect(service.markRead).not.toHaveBeenCalled();

    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenCalledExactlyOnceWith("c-1", BIG_SEQ);
    expect(notifications.refresh).not.toHaveBeenCalled();
    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenCalledTimes(1);

    doc.visibilityState = "hidden";
    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenCalledTimes(1);
  });

  it("实时流断开时，已读成功后立即刷新未读总数，失败时允许重试", async () => {
    stream.isLive = false;
    const workbench = setup();
    workbench.start();
    await workbench.selectConversation("c-1");
    service.markRead.mockRejectedValueOnce(networkError());
    await workbench.markDisplayed("c-1", true);
    expect(notifications.refresh).not.toHaveBeenCalled();
    await workbench.markDisplayed("c-1", true);
    await workbench.markDisplayed("c-1", true);
    expect(notifications.refresh).toHaveBeenCalledTimes(1);
  });

  it("结果不明的发送只能用同一请求编号再次提交，明确拒绝不可再提交", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    service.sendText.mockRejectedValueOnce(networkError());
    expect((await workbench.sendText("hello")).kind).toBe("uncertain");
    const [, firstId] = service.sendText.mock.calls[0]!;
    expect(workbench.pending.value[0]).toMatchObject({ state: "uncertain", clientRequestId: firstId });

    service.sendText.mockResolvedValueOnce(message({ id: "m-out", seq: "10", direction: "outbound", source: "system", status: "queued", clientRequestId: firstId }));
    expect((await workbench.resubmitPending(firstId))?.kind).toBe("queued");
    expect(service.sendText.mock.calls[1]?.[1]).toBe(firstId);
    expect(workbench.pending.value).toEqual([]);

    service.sendText.mockRejectedValueOnce(conflict());
    const feedback = await workbench.sendText("late");
    expect(feedback).toEqual({ kind: "rejected", message: "已超出24小时回复窗口" });
    expect(workbench.resubmitPending(workbench.pending.value[0]!.clientRequestId)).toBeUndefined();
    expect(service.sendText).toHaveBeenCalledTimes(3);
  });

  it("表情回应保留目标和请求编号，未知结果不允许换表情重复提交", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    const target = message({ id: "customer-message", providerId: "provider-original" });
    service.sendReaction.mockRejectedValueOnce(networkError());
    expect((await workbench.sendReaction(target, "👍"))?.kind).toBe("uncertain");
    const requestId = service.sendReaction.mock.calls[0]![2];
    expect(workbench.sendReaction(target, "❤️")).toBeUndefined();
    service.sendReaction.mockResolvedValueOnce(message({ id: "reaction", seq: "12", kind: "reaction", clientRequestId: requestId }));
    await workbench.resubmitPending(requestId);
    expect(service.sendReaction.mock.calls[1]).toEqual(["c-1", target.id, requestId, "👍"]);
    expect(service.sendText).not.toHaveBeenCalled();
  });
  it("引用回复的未知提交保留原目标、文字和幂等编号", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    const replyTo = { id: "original", text: "客户原文", kind: "text", direction: "inbound" as const, source: "customer" as const };
    service.sendText.mockRejectedValueOnce(networkError());
    await workbench.sendText("*回复*", replyTo);
    const requestId = workbench.pending.value[0]!.clientRequestId;
    expect(workbench.pending.value[0]!.replyTo).toEqual(replyTo);
    expect(service.sendText.mock.calls[0]).toEqual(["c-1", requestId, "*回复*", "original"]);
    service.sendText.mockResolvedValueOnce(message({ id: "quoted", seq: "30", clientRequestId: requestId, attachment: { replyTo } }));
    await workbench.resubmitPending(requestId);
    expect(service.sendText.mock.calls[1]).toEqual(service.sendText.mock.calls[0]);
    expect(messageReply(workbench.messages.value.find((item) => item.id === "quoted")!)).toEqual(replyTo);
    expect(workbench.pending.value).toHaveLength(0);
    expect(messageReply(message({ attachment: { replyTo: { text: "broken" } } }))).toBeUndefined();
  });

  it("车型按钮引用只展示点中的缩略图和已填写的说明，空说明不重复车型名", async () => {
    const replyTo = { id: "carousel", kind: "carousel", text: "哪吒U", source: "system", direction: "outbound" };
    for (const description of ["驾驶舱", ""]) {
      const vehiclePhoto = { position: 2, description, thumbnailUrl: "https://media.example.test/seat-thumb.jpg" };
      const reply = messageReply(message({ kind: "reply", text: "This one", attachment: { replyTo: { ...replyTo, vehiclePhoto } } }))!;
      const app = createSSRApp({ render: () => h(ReplyPreview, { reply, jumpable: true }) });
      app.use(createI18n({ legacy: false, locale: "zh-cn", messages: { "zh-cn": zhCn } }));
      const html = await renderToString(app);
      expect(html).toContain(vehiclePhoto.thumbnailUrl);
      expect(html.match(/哪吒U/g)).toHaveLength(1);
      expect(html.includes("驾驶舱")).toBe(Boolean(description));
      expect(html).toContain("跳到引用的原消息");
    }
    expect(messageReply(message({ kind: "reply", attachment: { replyTo } }))).toEqual(replyTo);
  });

  it("车型轮播按版本发送，结果未知时重用同一编号", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    const photos = ["a", "b"].map(assetId => ({ assetId, description: "", originalUrl: assetId, thumbnailUrl: assetId }));
    const vehicle = { id: "v1", name: "宇通38座", version: "snapshot", photos };
    service.sendVehicle.mockRejectedValueOnce(networkError());
    await workbench.sendVehicle(vehicle);
    const id = workbench.pending.value[0]!.clientRequestId;
    expect(service.sendVehicle).toHaveBeenCalledWith("c-1", id, vehicle.id, vehicle.version);
    service.sendVehicle.mockResolvedValueOnce(message({ id: "vehicle", kind: "carousel", seq: "13", clientRequestId: id }));
    await workbench.resubmitPending(id);
    expect(service.sendVehicle.mock.calls[1]).toEqual(service.sendVehicle.mock.calls[0]);
    expect(workbench.pending.value).toEqual([]);
  });

  it("多图结果未知时原样重提整组编号，资源过期 404 标记需重新上传", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    const images = ["m-1", "m-2"].map((mediaAssetId) => ({ mediaAssetId, name: `${mediaAssetId}.jpg`, mimeType: "image/jpeg", thumbnailUrl: null }));
    const replyTo = { id: "original", text: "客户原文", kind: "text", direction: "inbound" as const, source: "customer" as const };
    service.sendImageBatch.mockRejectedValueOnce(networkError());
    await workbench.sendImages(images, "说明", replyTo);
    const [input] = service.sendImageBatch.mock.calls[0]!.slice(1);
    expect(input.images.map((image: { mediaAssetId: string }) => image.mediaAssetId)).toEqual(["m-1", "m-2"]);
    expect(new Set([...input.images.map((image: { clientRequestId: string }) => image.clientRequestId), input.textMessage.clientRequestId]).size).toBe(3);
    expect(input.textMessage.text).toBe("说明");
    expect(input.replyToMessageId).toBe("original");
    expect(workbench.pending.value[0]!.state).toBe("uncertain");
    service.sendImageBatch.mockResolvedValueOnce({ messages: [
      message({ id: "i-1", seq: "40", kind: "image", clientRequestId: input.images[0].clientRequestId }),
      message({ id: "i-2", seq: "41", kind: "image", clientRequestId: input.images[1].clientRequestId }),
      message({ id: "t-1", seq: "42", clientRequestId: input.textMessage.clientRequestId }),
    ] });
    await workbench.resubmitPending(workbench.pending.value[0]!.clientRequestId);
    expect(service.sendImageBatch.mock.calls[1]).toEqual(service.sendImageBatch.mock.calls[0]);
    expect(workbench.messages.value.filter((item) => ["i-1", "i-2", "t-1"].includes(item.id))).toHaveLength(3);
    expect(workbench.pending.value).toHaveLength(0);

    service.sendImageBatch.mockRejectedValueOnce(new ApiError("gone", { code: "NOT_FOUND", status: 404 }));
    await workbench.sendImages(images, "");
    expect(service.sendImageBatch.mock.calls[2]![1].textMessage).toBeUndefined();
    expect(workbench.pending.value[0]).toMatchObject({ state: "rejected", isExpired: true });
  });

  it("失败重试生成新编号，结果不明时复用该编号；unknown 不请求重试", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    const failed = message({ id: "f-1", seq: "3", direction: "outbound", source: "system", status: "failed", clientRequestId: "orig" });

    service.retryMessage.mockRejectedValueOnce(networkError());
    expect((await workbench.retryMessage(failed)).kind).toBe("uncertain");
    service.retryMessage.mockResolvedValueOnce(message({ id: "r-1", seq: "11", retryOf: "f-1", status: "queued" }));
    expect((await workbench.retryMessage(failed)).kind).toBe("queued");
    const [first, second] = service.retryMessage.mock.calls;
    expect(first?.[2]).not.toBe("orig");
    expect(second?.[2]).toBe(first?.[2]);

    await workbench.retryMessage({ ...failed, id: "u-1", status: "unknown" });
    expect(service.retryMessage).toHaveBeenCalledTimes(2);
  });

  it("切换身份清空会话缓存并丢弃旧身份的在途响应", async () => {
    const workbench = setup();
    workbench.start();
    await flush();
    await workbench.selectConversation("c-1");
    expect(workbench.detail.value?.id).toBe("c-1");

    let resolveLate!: (value: unknown) => void;
    service.conversation.mockImplementationOnce(() => new Promise((resolve) => { resolveLate = resolve; }));
    void workbench.selectConversation("c-2");
    useUserStore().userInfo.identityId = "identity-2";
    await flush();
    expect(workbench.selectedId.value).toBe("");
    expect(workbench.detail.value).toBeNull();
    expect(workbench.messages.value).toEqual([]);

    resolveLate(detail("c-2"));
    await flush();
    expect(workbench.detail.value).toBeNull();
  });

  it("会话读取失败时不保留上一会话内容", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    service.conversation.mockRejectedValueOnce(new ApiError("not found", { code: "NOT_FOUND", status: 404 }));
    await workbench.selectConversation("c-9");
    expect(workbench.detail.value).toBeNull();
    expect(workbench.messages.value).toEqual([]);
    expect(workbench.threadError.value?.kind).toBe("not-found");
  });
});

describe("工作台实时刷新", () => {
  async function started() {
    const workbench = setup();
    workbench.start();
    await settle();
    await workbench.selectConversation("c-1");
    return workbench;
  }

  it("只订阅全局流，正常连接时不周期轮询；卸载后取消订阅", async () => {
    const workbench = await started();
    expect(stream.listeners.size).toBe(1);
    const list = callsOf(service.conversations);
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(callsOf(service.conversations)).toBe(list);
    expect(service.conversation).toHaveBeenCalledTimes(1);
    workbench.stop();
    expect(stream.listeners.size).toBe(0);
    emit({ type: "sync" });
    await settle();
    expect(callsOf(service.conversations)).toBe(list);
  });

  it("ready/resync 全量校准，同批重复信号合并为每个资源一次请求", async () => {
    await started();
    const list = callsOf(service.conversations);
    emit({ type: "sync" });
    emit({ type: "sync" });
    emit({ type: "conversation", conversationId: "c-1", reasons: ["message"] });
    await settle();
    expect(callsOf(service.conversations)).toBe(list + 1);
    expect(service.conversation).toHaveBeenCalledTimes(2);
    expect(service.markRead).not.toHaveBeenCalled();
  });

  it("其他会话变化只刷新列表；当前会话重取最新页以更新已有消息状态", async () => {
    const workbench = await started();
    emit({ type: "conversation", conversationId: "c-2", reasons: ["message"] });
    await settle();
    expect(service.conversation).toHaveBeenCalledTimes(1);
    service.messages.mockResolvedValue(page([message({ id: "m-2", seq: BIG_SEQ, status: "read" }), message({ id: "m-1", seq: "1" })]));
    emit({ type: "conversation", conversationId: "c-1", reasons: ["status"] });
    await settle();
    expect(service.conversation).toHaveBeenCalledTimes(2);
    expect(service.messages.mock.calls.at(-1)?.[1]).toEqual({ page: 1, pageSize: 50 });
    expect(workbench.messages.value.find((row) => row.id === "m-2")?.status).toBe("read");
  });

  it("进行中的刷新又失效时，结束后补跑一次", async () => {
    await started();
    let resolveList!: (value: unknown) => void;
    service.conversations.mockImplementationOnce(() => new Promise((resolve) => { resolveList = resolve; }));
    const list = callsOf(service.conversations);
    emit({ type: "conversation", conversationId: "c-2", reasons: ["message"] });
    await settle();
    emit({ type: "conversation", conversationId: "c-3", reasons: ["message"] });
    emit({ type: "summary" });
    await settle();
    expect(callsOf(service.conversations)).toBe(list + 1);
    resolveList(page([{ id: "c-1", unreadCount: 0 }]));
    await settle();
    expect(callsOf(service.conversations)).toBe(list + 2);
  });

  it("流正常时读取失败保留错误并有限退避重试，不恢复高频轮询", async () => {
    const workbench = await started();
    service.conversations.mockRejectedValueOnce(networkError()).mockRejectedValueOnce(networkError());
    const list = callsOf(service.conversations);
    emit({ type: "conversation", conversationId: "c-2", reasons: ["message"] });
    await settle();
    expect(workbench.list.error.value).not.toBe("");
    await vi.advanceTimersByTimeAsync(2_000);
    expect(callsOf(service.conversations)).toBe(list + 2);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(callsOf(service.conversations)).toBe(list + 3);
    expect(workbench.list.error.value).toBe("");
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(callsOf(service.conversations)).toBe(list + 3);
  });

  it("权限范围变化先停止展示旧详情；仍有权限时恢复，403 时清空", async () => {
    const workbench = await started();
    let resolveDetail!: (value: unknown) => void;
    service.conversation.mockImplementationOnce(() => new Promise((resolve) => { resolveDetail = resolve; }));
    emit({ type: "access" });
    await flush();
    expect(workbench.detail.value).toBeNull();
    expect(workbench.messages.value).toEqual([]);
    expect(workbench.selectedId.value).toBe("c-1");
    resolveDetail(detail("c-1"));
    await settle();
    expect(workbench.detail.value?.id).toBe("c-1");
    expect(workbench.messages.value).toHaveLength(2);

    service.conversation.mockRejectedValueOnce(new ApiError("forbidden", { code: "AUTH_FORBIDDEN", status: 403 }));
    emit({ type: "access" });
    await settle();
    expect(workbench.detail.value).toBeNull();
    expect(workbench.messages.value).toEqual([]);
    expect(workbench.threadError.value?.kind).toBe("forbidden");
  });

  it("权限变化前发出的旧详情响应不能覆盖重新确认的结果", async () => {
    const workbench = await started();
    let resolveOld!: (value: unknown) => void;
    service.conversation.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    emit({ type: "conversation", conversationId: "c-1", reasons: ["message"] });
    await settle();
    service.conversation.mockRejectedValueOnce(new ApiError("not found", { code: "NOT_FOUND", status: 404 }));
    emit({ type: "access" });
    await settle();
    resolveOld(detail("c-1"));
    await settle();
    expect(workbench.detail.value).toBeNull();
    expect(workbench.threadError.value?.kind).toBe("not-found");
  });

  it("共享已读推送引起的重取在序号未前进时不再次标记已读", async () => {
    const workbench = await started();
    await workbench.markDisplayed("c-1", true);
    expect(service.markRead).toHaveBeenCalledTimes(1);
    emit({ type: "conversation", conversationId: "c-1", reasons: ["read"] });
    await settle();
    await workbench.markDisplayed("c-1", false);
    expect(service.markRead).toHaveBeenCalledTimes(1);
  });

  it("切换筛选从首批读取，忽略上一筛选尚未返回的追加请求", async () => {
    service.conversations.mockResolvedValueOnce({ ...page([{ id: "c-1", unreadCount: 2 }]), total: 36, pageSize: 20 });
    const workbench = await started();
    let resolveOld!: (value: unknown) => void;
    service.conversations.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    const pending = workbench.list.loadMore();
    expect(service.conversations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, pageSize: 20 }));
    service.conversations.mockResolvedValue(page([{ id: "c-9", unreadCount: 0 }]));
    workbench.view.value = "unassigned";
    await settle();
    resolveOld(page([{ id: "stale", unreadCount: 0 }]));
    await pending;
    expect(service.conversations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, pageSize: 20, view: "unassigned" }));
    expect(workbench.conversations.value.map((row) => row.id)).toEqual(["c-9"]);
  });

  it("滚动每次追加 20 条并去重，实时更新保留已加载范围与打开的会话", async () => {
    service.conversations.mockResolvedValueOnce({ ...page([{ id: "c-1", unreadCount: 2 }]), total: 36, pageSize: 20 });
    const workbench = await started();
    const secondPage = { list: [{ id: "c-1", unreadCount: 2 }, { id: "c-21", unreadCount: 0 }], total: 36, page: 2, pageSize: 20 };
    let resolveSecondPage!: (result: typeof secondPage) => void;
    service.conversations.mockImplementationOnce(() => new Promise((resolve) => { resolveSecondPage = resolve; }));

    const pending = workbench.list.loadMore();
    void workbench.list.loadMore();
    expect(service.conversations).toHaveBeenCalledTimes(2);
    expect(service.conversations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, pageSize: 20 }));
    expect(workbench.list.loadingMore.value).toBe(true);
    expect(workbench.conversations.value.map((row) => row.id)).toEqual(["c-1"]);

    resolveSecondPage(secondPage);
    await pending;
    expect(workbench.conversations.value.map((row) => row.id)).toEqual(["c-1", "c-21"]);
    expect(workbench.list.hasMore.value).toBe(false);
    expect(workbench.selectedId.value).toBe("c-1");

    service.conversations.mockResolvedValue({ ...secondPage, page: 1, pageSize: 40, total: 35 });
    emit({ type: "conversation", conversationId: "c-21", reasons: ["message"] });
    await settle();
    expect(service.conversations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, pageSize: 40 }));
    expect(workbench.conversations.value.map((row) => row.id)).toEqual(["c-1", "c-21"]);
    expect(workbench.list.total.value).toBe(35);
  });

  it("追加失败保留已有会话，重试请求同一批", async () => {
    service.conversations.mockResolvedValueOnce({ ...page([{ id: "c-1", unreadCount: 2 }]), total: 36, pageSize: 20 });
    const workbench = await started();
    service.conversations.mockRejectedValueOnce(networkError());
    await workbench.list.loadMore();
    expect(workbench.conversations.value.map((row) => row.id)).toEqual(["c-1"]);
    expect(workbench.list.loadMoreError.value).not.toBe("");

    service.conversations.mockResolvedValueOnce({ ...page([{ id: "c-21", unreadCount: 0 }]), total: 36, page: 2, pageSize: 20 });
    await workbench.list.loadMore();
    expect(service.conversations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, pageSize: 20 }));
    expect(workbench.list.loadMoreError.value).toBe("");
    expect(workbench.conversations.value.map((row) => row.id)).toEqual(["c-1", "c-21"]);
  });

  it("重新可见时校准当前会话一次", async () => {
    await started();
    const handler = doc.addEventListener.mock.calls.findLast(([name]) => name === "visibilitychange")?.[1] as () => void;
    doc.visibilityState = "hidden";
    handler();
    await settle();
    expect(service.conversation).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible";
    handler();
    await settle();
    expect(service.conversation).toHaveBeenCalledTimes(2);
  });

  it("保存客户资料后列表和聊天标题使用服务端返回的标题", async () => {
    service.conversations.mockResolvedValueOnce(page([{ id: "c-1", version: 1, unreadCount: 2, title: "Previous title" }]));
    const workbench = await started();
    workbench.applyCustomerNotes({ conversationId: "c-1", customerName: "Profile name", title: "@customer", version: 2 });
    expect(workbench.detail.value).toMatchObject({ name: "Profile name", title: "@customer" });
    expect(workbench.conversations.value.find(row => row.id === "c-1")).toMatchObject({ title: "@customer" });
  });
});

describe("消息气泡与交互", () => {
  it("新回应更新已加载的旧消息，保留原始分页行而不重复显示", () => {
    const original = message({ id: "original", presentation: { text: "hi", editedAt: null, hidden: false, interaction: null, targetMessageId: null, emoji: null, reactions: [] } });
    const reaction = message({ id: "reaction", seq: "99", kind: "reaction", direction: "outbound", presentation: { text: "", editedAt: null, hidden: true, interaction: "reaction", targetMessageId: "original", emoji: "👍", reactions: [] } });
    expect(threadMessages([reaction])).toHaveLength(1);
    const visible = threadMessages([original, reaction]);
    expect(visible).toHaveLength(1);
    expect(visible[0]!.presentation!.reactions[0]!.emoji).toBe("👍");
    expect(original.presentation!.reactions).toEqual([]);
    const stale = message({ ...original, presentation: visible[0]!.presentation });
    expect(threadMessages([stale, { ...reaction, status: "failed", presentation: { ...reaction.presentation!, hidden: false } }])[0]!.presentation!.reactions).toEqual([]);
    const removal = message({ ...reaction, id: "removal", seq: "100", presentation: { ...reaction.presentation!, emoji: "" } });
    expect(threadMessages([original, reaction, removal])[0]!.presentation!.reactions).toEqual([]);
  });
});

describe("useCustomerNotes", () => {
  const notes = (patch: Partial<InboxCustomerNotes> = {}): InboxCustomerNotes => ({
    conversationId: "c-1", version: 1, customerName: "Tom", countryItemId: null, plannedDays: null, startDate: null, pax: null,
    contactInfo: "bsuid-1", destinations: [], requirements: "hi", internalRemark: "", updatedAt: null, ...patch,
  });
  function setupNotes(options: Parameters<typeof useCustomerNotes>[0] = { service, page: "WhatsappInbox" }) {
    scope = effectScope();
    return scope.run(() => useCustomerNotes(options))!;
  }

  it("按会话隔离草稿，切换回来保留未保存输入，晚到的旧响应不覆盖", async () => {
    let resolveFirst!: (value: InboxCustomerNotes) => void;
    service.customerNotes.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
    service.customerNotes.mockImplementation(async (id: string) => notes({ conversationId: id, customerName: id }));
    const state = setupNotes();
    state.select("c-1", 1);
    void state.load("c-1", true);
    await flush();
    resolveFirst(notes({ customerName: "stale" }));
    await flush();
    expect(state.entry.value!.form.customerName).toBe("c-1");

    state.entry.value!.form.internalRemark = "draft";
    state.select("c-2", 1);
    await flush();
    expect(state.entry.value!.form).toMatchObject({ customerName: "c-2", internalRemark: "" });
    state.select("c-1", 2);
    await flush();
    expect(state.entry.value!.form.internalRemark).toBe("draft");
  });

  it("全量提交版本和空白字段；409 保留输入且不自动重试", async () => {
    service.customerNotes.mockResolvedValue(notes());
    service.saveCustomerNotes.mockRejectedValueOnce(conflict());
    const state = setupNotes();
    state.select("c-1", 1);
    await flush();
    state.entry.value!.form.customerName = "";
    const result = await state.save();
    expect(service.saveCustomerNotes).toHaveBeenCalledExactlyOnceWith("c-1", {
      version: 1, customerName: "", countryItemId: null, plannedDays: null, startDate: null, pax: null,
      contactInfo: "bsuid-1", destinations: [], requirements: "hi", internalRemark: "",
    });
    expect(result?.kind).toBe("conflict");
    expect(state.entry.value).toMatchObject({ conflict: true, form: { customerName: "" } });
    await state.load("c-1");
    expect(service.customerNotes).toHaveBeenCalledTimes(1);
    expect(await state.save()).toBeUndefined();

    await state.load("c-1", true);
    expect(state.entry.value).toMatchObject({ conflict: false, form: { customerName: "Tom" } });
  });

  it("未保存修改写入缓存，刷新页面后恢复；保存成功后清除", async () => {
    service.customerNotes.mockResolvedValue(notes());
    service.saveCustomerNotes.mockResolvedValue(notes({ version: 2, internalRemark: "draft" }));
    const first = setupNotes();
    first.select("c-1", 1);
    await flush();
    first.entry.value!.form.internalRemark = "draft";
    await flush();
    scope.stop();

    const reloaded = setupNotes();
    reloaded.select("c-1", 1);
    await flush();
    expect(reloaded.entry.value).toMatchObject({ conflict: false, version: 1, form: { internalRemark: "draft" } });
    await reloaded.save();
    await flush();
    scope.stop();

    const afterSave = setupNotes();
    afterSave.select("c-1", 2);
    await flush();
    expect(afterSave.dirty.value).toBe(false);
  });

  it("缓存草稿版本已过期时按冲突恢复，确认刷新后清除；其他身份读不到", async () => {
    const user = useUserStore();
    user.userInfo.identityId = "identity-1";
    service.customerNotes.mockResolvedValue(notes());
    const first = setupNotes();
    first.select("c-1", 1);
    await flush();
    first.entry.value!.form.internalRemark = "draft";
    await flush();
    scope.stop();

    user.userInfo.identityId = "identity-2";
    const other = setupNotes();
    other.select("c-1", 1);
    await flush();
    expect(other.dirty.value).toBe(false);
    scope.stop();
    user.userInfo.identityId = "identity-1";

    service.customerNotes.mockResolvedValue(notes({ version: 3 }));
    const stale = setupNotes();
    stale.select("c-1", 3);
    await flush();
    expect(stale.entry.value).toMatchObject({ conflict: true, form: { internalRemark: "draft" } });
    await stale.load("c-1", true);
    await flush();
    scope.stop();

    const cleared = setupNotes();
    cleared.select("c-1", 3);
    await flush();
    expect(cleared.dirty.value).toBe(false);
  });

  it("保存成功以服务端返回的称呼和版本为准", async () => {
    service.customerNotes.mockResolvedValue(notes());
    service.saveCustomerNotes.mockResolvedValue(notes({ version: 2, customerName: "WhatsApp Tom" }));
    const state = setupNotes();
    state.select("c-1", 1);
    await flush();
    state.entry.value!.form.customerName = "";
    expect((await state.save())?.kind).toBe("saved");
    expect(state.entry.value).toMatchObject({ version: 2, form: { customerName: "WhatsApp Tom" } });
    expect(state.dirty.value).toBe(false);
  });

  it("邮件同会话保存一封来信后，清除其余干净来信缓存并将脏来信记为冲突", async () => {
    service.customerNotes.mockResolvedValue(notes({ version: 1 }));
    service.saveCustomerNotes.mockResolvedValue(notes({ version: 2, customerName: "Updated" }));
    const state = setupNotes({
      page: "MailInbox",
      service: {
        customerNotes: (id) => service.customerNotes(id),
        saveCustomerNotes: (id, input) => service.saveCustomerNotes(id, input),
      },
    });
    state.select("m-clean", 1);
    await flush();
    state.select("m-dirty", 1);
    await flush();
    state.entry.value!.form.internalRemark = "unsaved";
    state.select("m-active", 1);
    await flush();
    state.entry.value!.form.customerName = "Updated";

    expect((await state.save())?.kind).toBe("saved");
    service.customerNotes.mockClear();
    service.customerNotes.mockResolvedValue(notes({ version: 2, customerName: "Updated" }));

    state.select("m-clean", 1);
    await flush();
    expect(service.customerNotes).toHaveBeenCalledWith("m-clean");
    expect(state.entry.value?.version).toBe(2);

    state.select("m-dirty", 1);
    await flush();
    expect(state.entry.value?.conflict).toBe(true);
  });
});

describe("linkedConversationId", () => {
  it("locates a new Feishu conversation on a mounted or cached workbench only once", () => {
    expect(linkedConversationId(true, "c-2", "c-1")).toBe("c-2");
    expect(linkedConversationId(true, "c-2", "c-2")).toBe("");
    expect(linkedConversationId(false, "c-2", "c-1")).toBe("");
    expect(linkedConversationId(true, ["c-2"], "c-1")).toBe("");
    expect(linkedConversationId(true, undefined, "c-1")).toBe("");
  });
});

describe("文档发送", () => {
  const upload = (patch: Record<string, unknown> = {}) => ({
    id: "doc-1", fileName: "行程.pdf", mimeType: "application/pdf", sizeBytes: 1024, expiresAt: "2099-01-01T00:00:00Z", ...patch,
  });

  it("文档只接受单个 PDF，扩展名不区分大小写，上限 20 MiB", () => {
    expect(validateDocumentFile({ name: "Quote.PDF", size: MAX_DOCUMENT_BYTES })).toBeNull();
    expect(validateDocumentFile({ name: "a.Docx", size: 1 })).toBe("type");
    expect(validateDocumentFile({ name: "a.doc", size: 1 })).toBe("type");
    expect(validateDocumentFile({ name: "a.pdf", size: MAX_DOCUMENT_BYTES + 1 })).toBe("size");
    expect(validateDocumentFile({ name: "a.pdf.txt", size: 1 })).toBe("type");
  });

  it("草稿按会话隔离，上传结果写回发起会话；移除或切换身份后丢弃迟到结果", async () => {
    clearDocumentDrafts();
    const drafts = useDocumentDrafts();
    let resolveFirst!: (value: unknown) => void;
    service.uploadDocument
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(upload({ id: "doc-2", fileName: "b.pdf" }));
    const first = drafts.upload("c-1", new File(["x"], "a.pdf"));
    expect(drafts.get("c-1")?.state).toBe("uploading");
    await drafts.upload("c-2", new File(["y"], "b.pdf"));
    resolveFirst(upload());
    await first;
    expect(drafts.get("c-1")).toMatchObject({ state: "ready", upload: { id: "doc-1" } });
    expect(drafts.get("c-2")).toMatchObject({ state: "ready", upload: { id: "doc-2" } });

    service.uploadDocument.mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }));
    const late = drafts.upload("c-1", new File(["z"], "c.pdf"));
    drafts.remove("c-1");
    resolveFirst(upload({ id: "doc-3" }));
    await late;
    expect(drafts.get("c-1")).toBeUndefined();

    useUserStore().userInfo.identityId = "identity-2";
    expect(drafts.get("c-2")).toBeUndefined();
    useUserStore().userInfo.identityId = "identity-1";
  });

  it("文档先于文字入队且编号不同；结果未知原样重提，过期 404 标记需重新上传", async () => {
    const workbench = setup();
    await workbench.selectConversation("c-1");
    service.sendDocument.mockRejectedValueOnce(networkError());
    await workbench.sendDocument(upload(), "请查收");
    const [id, input] = service.sendDocument.mock.calls[0]!;
    expect(id).toBe("c-1");
    expect(Object.keys(input)).toEqual(["documentId", "clientRequestId", "textMessage"]);
    expect(input.documentId).toBe("doc-1");
    expect(input.textMessage).toMatchObject({ text: "请查收" });
    expect(input.textMessage.clientRequestId).not.toBe(input.clientRequestId);
    expect(workbench.pending.value[0]!.state).toBe("uncertain");

    service.sendDocument.mockResolvedValueOnce({ messages: [
      message({ id: "d-1", seq: "50", direction: "outbound", source: "system", kind: "document", text: "", status: "queued", clientRequestId: input.clientRequestId }),
      message({ id: "t-1", seq: "51", direction: "outbound", source: "system", status: "queued", clientRequestId: input.textMessage.clientRequestId }),
    ] });
    await workbench.resubmitPending(workbench.pending.value[0]!.clientRequestId);
    expect(service.sendDocument.mock.calls[1]).toEqual(service.sendDocument.mock.calls[0]);
    expect(workbench.pending.value).toHaveLength(0);
    expect(workbench.messages.value.filter((item) => ["d-1", "t-1"].includes(item.id))).toHaveLength(2);

    service.sendDocument.mockRejectedValueOnce(new ApiError("gone", { code: "NOT_FOUND", status: 404 }));
    await workbench.sendDocument(upload(), "");
    expect(service.sendDocument.mock.calls[2]![1].textMessage).toBeUndefined();
    expect(workbench.pending.value[0]).toMatchObject({ state: "rejected", isExpired: true });
  });
});

describe("接入状态运行开关", () => {
  const runtime = { environment: "dev" as const, version: 3, inboundAvailable: true, outboundAvailable: true, inboundEnabled: true, outboundEnabled: false };

  it("只提交被修改的开关和版本，以返回值回填，保存中拒绝并发操作", async () => {
    const switches = useRuntimeSwitches(vi.fn(), { whatsapp: service.updateRuntime });
    switches.sync(runtime);
    expect(switches.fields).toEqual(["inbound", "outbound"]);
    expect((await switches.toggle("sentSync", true)).kind).toBe("skipped");
    let resolve!: (value: unknown) => void;
    service.updateRuntime.mockImplementationOnce(() => new Promise((done) => { resolve = done; }));
    const saving = switches.toggle("outbound", true);
    expect((await switches.toggle("inbound", false)).kind).toBe("skipped");
    resolve({ ...runtime, version: 4, outboundEnabled: true });
    expect((await saving).kind).toBe("saved");
    expect(service.updateRuntime).toHaveBeenCalledTimes(1);
    expect(service.updateRuntime.mock.calls[0]![0]).toEqual({ version: 3, outboundEnabled: true });
    expect(switches.runtime.value).toMatchObject({ version: 4, outboundEnabled: true, inboundEnabled: true });
  });

  it("409 重新读取最新状态；其他失败保留上次已知状态；不可用或缺失时不提交", async () => {
    const reload = vi.fn(async () => switches.sync({ ...runtime, version: 5, inboundEnabled: false }));
    const switches = useRuntimeSwitches(reload, { whatsapp: service.updateRuntime });
    switches.sync(runtime);
    service.updateRuntime.mockRejectedValueOnce(conflict());
    expect((await switches.toggle("inbound", false)).kind).toBe("conflict");
    expect(reload).toHaveBeenCalledTimes(1);
    expect(switches.runtime.value?.version).toBe(5);

    service.updateRuntime.mockRejectedValueOnce(new ApiError("forbidden", { code: "AUTH_FORBIDDEN", status: 403 }));
    expect((await switches.toggle("inbound", true)).kind).toBe("failed");
    expect(switches.runtime.value).toMatchObject({ version: 5, inboundEnabled: false });

    switches.sync({ ...runtime, outboundAvailable: false });
    expect((await switches.toggle("outbound", true)).kind).toBe("skipped");
    switches.sync(undefined);
    expect((await switches.toggle("inbound", true)).kind).toBe("skipped");
    expect(service.updateRuntime).toHaveBeenCalledTimes(2);
  });
});

describe("发送前占位内容提醒", () => {
  it("文本包含 { 或 } 时命中提醒，普通文本不触发", () => {
    expect(hasUnreplacedPlaceholder("Your quotation includes {inclusions}.")).toBe(true);
    expect(hasUnreplacedPlaceholder("left brace { only")).toBe(true);
    expect(hasUnreplacedPlaceholder("right brace } only")).toBe(true);
    expect(hasUnreplacedPlaceholder("Your quotation includes hotel and guide.")).toBe(false);
    expect(hasUnreplacedPlaceholder("")).toBe(false);
  });

  it("中英文提醒文案正确渲染字面量花括号，不被 vue-i18n 当作插值吞掉", () => {
    const i18n = createI18n({ legacy: false, locale: "zh-cn", messages: { "zh-cn": zhCn, en } });
    expect(i18n.global.t("whatsapp.placeholderSendConfirm")).toBe("消息内容包含 { 或 }，可能还有未修改的占位内容，确定仍要发送吗？");
    i18n.global.locale.value = "en";
    expect(i18n.global.t("whatsapp.placeholderSendConfirm")).toBe("This message contains { or }, which may be an unedited placeholder. Send anyway?");
  });
});
