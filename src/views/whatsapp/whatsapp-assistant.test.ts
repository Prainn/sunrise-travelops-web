/* eslint vue/one-component-per-file: off, vue/require-default-prop: off -- Component tests use lightweight Element Plus stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRenderer,
  defineComponent,
  effectScope,
  h,
  nextTick,
  reactive,
  type ComponentPublicInstance,
} from "vue";
import { ApiError } from "@/api/request";
import zhCn from "@/lang/package/zh-cn.json";
import type { WhatsappConversationDetail, WhatsappMessage, WhatsappSuggestionResult } from "@/types/whatsapp";

const mocks = vi.hoisted(() => ({
  assistant: vi.fn(),
  updateAssistant: vi.fn(),
  suggestReply: vi.fn(),
  translateMessage: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}));

const userState = vi.hoisted(() => ({
  userInfo: {
    userId: "user-1",
    identityId: "id-1",
    scope: "website",
    sessionId: "sess-1",
    sessionVersion: 1,
    roles: ["WEBSITE_OPERATOR"],
    perms: ["whatsapp:conversation:list", "whatsapp:message:send"],
  },
}));

vi.mock("@/services/whatsapp.service", () => ({
  whatsappService: {
    assistant: mocks.assistant,
    updateAssistant: mocks.updateAssistant,
    suggestReply: mocks.suggestReply,
    translateMessage: mocks.translateMessage,
  },
}));

vi.mock("@/services/website.service", () => ({
  websiteErrorMessage: (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)),
}));

vi.mock("element-plus", () => ({
  ElMessage: {
    warning: mocks.warning,
    error: mocks.error,
    success: mocks.success,
  },
  ElMessageBox: { confirm: vi.fn() },
}));

vi.mock("@element-plus/icons-vue", () => ({
  ArrowDown: defineComponent({ render: () => null }),
  Close: defineComponent({ render: () => null }),
}));

vi.mock("@vueuse/core", () => ({
  useResizeObserver: () => ({ stop: () => {} }),
}));

vi.mock("@/stores/user", async () => {
  const { reactive: makeReactive } = await import("vue");
  const store = makeReactive(userState);
  return { useUserStore: () => store };
});

function resolveZh(key: string, params?: Record<string, unknown>): string {
  let cursor: unknown = zhCn;
  for (const part of key.split(".")) {
    cursor = cursor && typeof cursor === "object" ? (cursor as Record<string, unknown>)[part] : undefined;
  }
  if (typeof cursor !== "string") return key;
  return cursor.replace(/\{(\w+)\}/g, (_, k) => String(params?.[k] ?? ""));
}

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: resolveZh, locale: { value: "zh-cn" } }),
}));

vi.mock("@/lang/utils", () => ({
  translate: resolveZh,
  translateIfExists: () => undefined,
}));

vi.mock("@/components/SectionCard/index.vue", () => ({
  default: defineComponent({
    inheritAttrs: false,
    render(this: ComponentPublicInstance) {
      return h("div", { "data-section": "true" }, [this.$slots.header?.(), this.$slots.default?.()]);
    },
  }),
}));
vi.mock("@/components/FeedbackState/index.vue", () => ({
  default: defineComponent({ render: () => h("div") }),
}));
vi.mock("@/components/OssMediaPreview/index.vue", () => ({
  default: defineComponent({ render: () => h("div") }),
}));
vi.mock("./components/QuickReplyDialog.vue", () => ({
  default: defineComponent({ props: { modelValue: Boolean }, render: () => null }),
}));
vi.mock("./components/DocumentPreviewDialog.vue", () => ({
  default: defineComponent({ props: { modelValue: Boolean }, render: () => null }),
}));
vi.mock("./components/ImageDraftStrip.vue", () => ({
  default: defineComponent({ render: () => null }),
}));
vi.mock("./components/DocumentCard.vue", () => ({
  default: defineComponent({ render: () => h("div") }),
}));
vi.mock("./components/ReplyPreview.vue", () => ({
  default: defineComponent({ render: () => h("div") }),
}));
vi.mock("./components/MessageText.vue", () => ({
  default: defineComponent({
    props: { text: { type: String, default: "" } },
    render(this: { text: string }) {
      return h("div", { "data-message-text": "true" }, this.text);
    },
  }),
}));

import { useUserStore } from "@/stores/user";
import { canTranslateMessage } from "./message-utils";
import { SUGGESTION_DEBOUNCE_MS, useWhatsappAssistant, type SuggestionEligibilitySnapshot } from "./useWhatsappAssistant";
import { useWhatsappTranslations } from "./useWhatsappTranslations";
import MessageComposer from "./components/MessageComposer.vue";
import ConversationThread from "./components/ConversationThread.vue";

type HostNode = {
  type: string;
  props: Record<string, unknown>;
  children: HostNode[];
  parent?: HostNode;
  text?: string;
  childNodes: HostNode[];
  nodeType: number;
  tagName: string;
  scrollTop: number;
  clientWidth: number;
  style: Record<string, string>;
  replaceChildren: (...nodes: unknown[]) => void;
  appendChild: (child: HostNode) => HostNode;
  focus: () => void;
  contains: (node: unknown) => boolean;
};

function createHostNode(type: string): HostNode {
  const node: HostNode = {
    type,
    props: {},
    children: [],
    get childNodes() {
      return node.children;
    },
    nodeType: type === "text" ? 3 : 1,
    tagName: type.toUpperCase(),
    scrollTop: 0,
    clientWidth: 320,
    style: {},
    replaceChildren(...items: unknown[]) {
      node.children = [];
      for (const item of items) {
        if (item && typeof item === "object" && "children" in item) {
          const host = item as HostNode;
          if (host.type === "fragment") {
            node.children.push(...host.children);
          } else {
            node.children.push(host);
          }
        }
      }
    },
    appendChild(child: HostNode) {
      node.children.push(child);
      return child;
    },
    focus: vi.fn(),
    contains: () => true,
  };
  return node;
}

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

function findAll(target: HostNode, predicate: (node: HostNode) => boolean): HostNode[] {
  return [
    ...(predicate(target) ? [target] : []),
    ...target.children.flatMap((child) => findAll(child, predicate)),
  ];
}

function registerStubs(app: ReturnType<typeof renderer.createApp>) {
  app.config.globalProperties.$t = resolveZh as typeof app.config.globalProperties.$t;
  app.component("ElPopover", {
    render(this: ComponentPublicInstance) {
      return h("div", [this.$slots.reference?.(), this.$slots.default?.()]);
    },
  });
  app.component("ElTooltip", {
    props: { content: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { content: string }) {
      return h("tooltip", { content: this.content }, this.$slots.default?.());
    },
  });
  app.component("ElSwitch", {
    props: { modelValue: Boolean, disabled: Boolean, loading: Boolean },
    emits: ["update:modelValue"],
    render(this: ComponentPublicInstance & { modelValue: boolean; disabled: boolean; loading: boolean }) {
      return h("switch", {
        modelValue: this.modelValue,
        disabled: this.disabled,
        loading: this.loading,
        onToggle: (next: boolean) => {
          if (!this.disabled) this.$emit("update:modelValue", next);
        },
      });
    },
  });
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
  app.component("ElTag", {
    render(this: ComponentPublicInstance) {
      return h("tag", this.$slots.default?.());
    },
  });
  app.component("ElAlert", {
    props: { title: { type: String, default: "" } },
    render(this: ComponentPublicInstance & { title: string }) {
      return h("alert", { title: this.title }, [this.title, ...(this.$slots.default?.() ?? [])]);
    },
  });
  app.component("ElIcon", {
    render(this: ComponentPublicInstance) {
      return h("icon", this.$slots.default?.());
    },
  });
}

function makeMessage(patch: Partial<WhatsappMessage> = {}): WhatsappMessage {
  return {
    id: "msg-1",
    seq: "10",
    accountId: "acc-1",
    conversationId: "conv-1",
    providerId: "wamid-1",
    taskId: null,
    clientRequestId: null,
    retryOf: null,
    direction: "inbound",
    source: "customer",
    kind: "text",
    text: "Could you pick us up at the airport?",
    attachment: null,
    presentation: {
      text: "Could you pick us up at the airport?",
      editedAt: null,
      hidden: false,
      interaction: null,
      targetMessageId: null,
      emoji: null,
      reactions: [],
    },
    status: "received",
    actorId: null,
    actorIdentityId: null,
    actorName: null,
    occurredAt: "2026-12-17T02:00:00.000Z",
    createdAt: "2026-12-17T02:00:00.000Z",
    updatedAt: "2026-12-17T02:00:00.000Z",
    errorCode: null,
    ...patch,
  };
}

function makeDetail(patch: Partial<WhatsappConversationDetail> = {}): WhatsappConversationDetail {
  return {
    id: "conv-1",
    accountId: "acc-1",
    contactId: "contact-1",
    ownerId: "user-1",
    ownerName: "计调甲",
    inquiryId: null,
    state: "open",
    version: 1,
    assignmentLockedAt: null,
    previousId: null,
    createdAt: "2026-12-17T01:00:00.000Z",
    archivedAt: null,
    updatedAt: "2026-12-17T02:00:00.000Z",
    name: "Alice",
    title: "Alice",
    phone: "+14155551234",
    bsuid: "bsuid-1",
    lastInboundAt: "2026-12-17T02:00:00.000Z",
    unreadCount: 0,
    tours: [],
    currentConversationId: "conv-1",
    ledger: null,
    hasFormedTours: false,
    replyWindowExpiresAt: new Date(Date.now() + 3600_000).toISOString(),
    sendBlockedReason: null,
    capabilities: {
      canReply: true,
      canAssign: false,
      assignmentBlockedReason: "permission",
      canCreateInquiry: false,
      canCreateLedger: false,
      canStartConsultation: false,
      canUpdateCustomer: true,
      canConfirmFailed: false,
      canSendDocuments: false,
    },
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
  const store = useUserStore();
  store.userInfo = {
    userId: "user-1",
    identityId: "id-1",
    scope: "website",
    sessionId: "sess-1",
    sessionVersion: 1,
    roles: ["WEBSITE_OPERATOR"],
    perms: ["whatsapp:conversation:list", "whatsapp:message:send"],
  };
});

afterEach(() => {
  activeUnmount?.();
  activeUnmount = null;
  vi.useRealTimers();
});

describe("useWhatsappAssistant (reply prediction state machine)", () => {
  it("loads/saves preference, blocks toggle without send perm, preserves preference when globally unavailable, and resets on identity switch", async () => {
    mocks.assistant
      .mockResolvedValueOnce({ enabled: true, suggestionAvailable: false, translationAvailable: false })
      .mockResolvedValueOnce({ enabled: false, suggestionAvailable: true, translationAvailable: true });
    mocks.updateAssistant.mockResolvedValueOnce({ enabled: true, suggestionAvailable: true, translationAvailable: true });

    const scope = effectScope();
    const assistant = scope.run(() => useWhatsappAssistant())!;

    await assistant.loadSettings();
    // Preserves personal enabled=true even when global suggestionAvailable=false.
    expect(assistant.settings.value).toEqual({
      enabled: true,
      suggestionAvailable: false,
      translationAvailable: false,
    });

    // Without whatsapp:message:send permission, toggle is rejected without calling PUT.
    const store = useUserStore();
    store.userInfo.perms = ["whatsapp:conversation:list"];
    expect(await assistant.setEnabled(false)).toBe(false);
    expect(mocks.updateAssistant).not.toHaveBeenCalled();

    // Switch identity -> clears state and reloads for new identity.
    store.userInfo = {
      ...store.userInfo,
      identityId: "id-2",
      perms: ["whatsapp:conversation:list", "whatsapp:message:send"],
    };
    await flush();
    expect(mocks.assistant).toHaveBeenCalledTimes(2);
    expect(assistant.settings.value.enabled).toBe(false);

    // Toggle on uses server return as source of truth.
    expect(await assistant.setEnabled(true)).toBe(true);
    expect(mocks.updateAssistant).toHaveBeenCalledWith(true);
    expect(assistant.settings.value.enabled).toBe(true);
    scope.stop();
  });

  it("shares one timer, reuses the empty preview until context changes and pauses only after Tab until refocus", async () => {
    vi.useFakeTimers();
    mocks.assistant.mockResolvedValueOnce({ enabled: true, suggestionAvailable: true, translationAvailable: true });
    const scope = effectScope();
    const assistant = scope.run(() => useWhatsappAssistant())!;
    await assistant.loadSettings();
    const preview = { mode: "append", suggestion: "How can I help?", zh: "有什么可以帮您？" };
    mocks.suggestReply.mockResolvedValue(preview);
    const state: SuggestionEligibilitySnapshot = {
      conversationId: "conv-1", context: "m1", draft: "", trigger: "focus",
      canReply: true, isFocused: true, isCaretAtEnd: true, isComposing: false,
    };
    function check(trigger: "focus" | "input", draft: string) {
      Object.assign(state, { trigger, draft });
      assistant.scheduleSuggestion(() => state);
    }
    check("focus", "");
    await vi.advanceTimersByTimeAsync(799);
    assistant.clearSuggestion();
    await vi.advanceTimersByTimeAsync(1);
    expect(mocks.suggestReply).not.toHaveBeenCalled();
    check("focus", "");
    await vi.advanceTimersByTimeAsync(600);
    check("input", "H");
    await vi.advanceTimersByTimeAsync(799);
    expect(mocks.suggestReply).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(mocks.suggestReply).toHaveBeenCalledWith("conv-1", "H", expect.any(AbortSignal));
    assistant.clearSuggestion();
    check("input", "");
    await vi.advanceTimersByTimeAsync(800);
    expect(mocks.suggestReply).toHaveBeenCalledWith("conv-1", "", expect.any(AbortSignal));
    expect(assistant.suggestion.value).toEqual(preview);
    assistant.markDraftAccepted("conv-1");
    for (const draft of ["How can", "", "new text", ""]) {
      check("input", draft);
      await vi.advanceTimersByTimeAsync(1000);
      expect(assistant.suggestion.value).toBeNull();
    }
    assistant.clearSuggestion();
    check("focus", "");
    await vi.advanceTimersByTimeAsync(799);
    expect(assistant.suggestion.value).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(assistant.suggestion.value).toEqual(preview);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(2);
    state.context = "m2";
    check("focus", "");
    await vi.advanceTimersByTimeAsync(800);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(3);
    scope.stop();
  });

  it("debounces 800ms, preserves trailing space, gates IME/caret/focus/length, deduplicates, discards late responses, and does not auto-retry", async () => {
    vi.useFakeTimers();
    mocks.assistant.mockResolvedValueOnce({ enabled: true, suggestionAvailable: true, translationAvailable: true });

    const scope = effectScope();
    const assistant = scope.run(() => useWhatsappAssistant())!;
    await assistant.loadSettings();

    let snapshot: SuggestionEligibilitySnapshot = {
      conversationId: "conv-1",
      context: "m1",
      trigger: "input",
      draft: "Could you please share ",
      canReply: true,
      isFocused: true,
      isCaretAtEnd: true,
      isComposing: false,
    };

    // IME composing -> skipped
    snapshot.isComposing = true;
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 50);
    expect(mocks.suggestReply).not.toHaveBeenCalled();

    // Caret not at end / unfocused / over 4096 / blank -> skipped
    snapshot.isComposing = false;
    snapshot.isCaretAtEnd = false;
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 50);
    expect(mocks.suggestReply).not.toHaveBeenCalled();

    snapshot.isCaretAtEnd = true;
    snapshot.draft = " ".repeat(5);
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 50);
    expect(mocks.suggestReply).not.toHaveBeenCalled();

    snapshot.draft = "a".repeat(4097);
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 50);
    expect(mocks.suggestReply).not.toHaveBeenCalled();

    // Valid draft with trailing space -> fires after 800ms
    let resolveFirst!: (value: WhatsappSuggestionResult) => void;
    mocks.suggestReply.mockImplementationOnce(
      () => new Promise<WhatsappSuggestionResult>((resolve) => { resolveFirst = resolve; }),
    );
    snapshot.draft = "Could you please share ";
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(750);
    expect(mocks.suggestReply).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(1);
    expect(mocks.suggestReply).toHaveBeenCalledWith("conv-1", "Could you please share ", expect.any(AbortSignal));

    // Input changes while first request is still in-flight -> late response discarded, single in-flight enforced
    const firstSignal = mocks.suggestReply.mock.calls[0]![2] as AbortSignal;
    snapshot = { ...snapshot, draft: "Could you please share your " };
    mocks.suggestReply.mockResolvedValueOnce({
      mode: "append",
      suggestion: "flight number and arrival time?",
      zh: "您的航班号和抵达时间？",
    });
    assistant.scheduleSuggestion(() => snapshot);
    expect(firstSignal.aborted).toBe(true);

    // Late response from first request arrives -> ignored!
    resolveFirst({ mode: "append", suggestion: "stale suggestion", zh: "过期译文" });
    await Promise.resolve();
    expect(assistant.suggestion.value).toBeNull();

    // Second request settles cleanly after debounce
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 20);
    expect(assistant.suggestion.value).toEqual({
      mode: "append",
      suggestion: "flight number and arrival time?",
      zh: "您的航班号和抵达时间？",
    });

    // Dedup: re-triggering exact same draft does not send another request
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 20);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(2);

    // Only refocusing ends the pause, even if sending clears the preview cache.
    assistant.markDraftAccepted("conv-1");
    expect(assistant.suggestion.value).toBeNull();
    assistant.clearConversationDedup("conv-1");
    snapshot = { ...snapshot, draft: "Could you please share your flight number and arrival time?" };
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 20);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(2);

    // Failure does not throw or auto-retry
    mocks.suggestReply.mockRejectedValueOnce(new ApiError("暂时无法生成建议", { code: "INTERNAL_SERVER_ERROR", status: 502 }));
    snapshot = { ...snapshot, trigger: "focus", draft: "请告诉我您的航班号" };
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(SUGGESTION_DEBOUNCE_MS + 20);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(3);
    assistant.scheduleSuggestion(() => snapshot);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(mocks.suggestReply).toHaveBeenCalledTimes(3);
    expect(assistant.suggestion.value).toBeNull();

    scope.stop();
  });
});

describe("MessageComposer suggestion UI, Tab accept modes & Esc", () => {
  beforeEach(() => {
    vi.stubGlobal("document", {
      activeElement: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      createDocumentFragment: () => createHostNode("fragment"),
      createTextNode: (text: string) => ({ ...createHostNode("text"), text }),
      createElement: (tag: string) => createHostNode(tag),
      createRange: () => ({
        selectNodeContents: vi.fn(),
        collapse: vi.fn(),
        cloneRange: vi.fn(),
        setStart: vi.fn(),
        setEnd: vi.fn(),
        cloneContents: () => createHostNode("fragment"),
      }),
      queryCommandState: () => false,
    });
    vi.stubGlobal("window", {
      getSelection: () => ({
        rangeCount: 1,
        isCollapsed: true,
        anchorNode: null,
        focusNode: null,
        focusOffset: 0,
        removeAllRanges: vi.fn(),
        addRange: vi.fn(),
        getRangeAt: () => ({ cloneRange: vi.fn() }),
      }),
    });
  });

  afterEach(() => {
    activeUnmount?.();
    activeUnmount = null;
    vi.unstubAllGlobals();
  });

  it("checks focus on an empty editor and keeps the placeholder out of the preview", async () => {
    const check = vi.fn();
    const state = reactive<{ suggestion: WhatsappSuggestionResult | null }>({ suggestion: null });
    const app = renderer.createApp({
      render: () => h(MessageComposer, {
        modelValue: "", disabled: false, suggestion: state.suggestion, onSuggestionCheck: check,
      }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    const editor = findAll(root, (n) => n.props.role === "textbox")[0]!;
    expect(editor.props["data-empty"]).toBe(true);
    (editor.props.onFocus as () => void)();
    expect(check).toHaveBeenCalledWith("focus");
    state.suggestion = { mode: "append", suggestion: "Hello!", zh: "您好！" };
    await flush();
    expect(editor.props["data-empty"]).toBe(false);
    expect(check).toHaveBeenCalledTimes(1);
  });

  it("renders append ghost + bare zh (no label), handles Tab append without zh, Esc dismiss, and default Tab when empty", async () => {
    const state = reactive<{
      draft: string;
      suggestion: WhatsappSuggestionResult | null;
      accepted: string[];
      cleared: number;
    }>({
      draft: "Could you please share ",
      suggestion: {
        mode: "append",
        suggestion: "your flight number and arrival time?",
        zh: "您的航班号和抵达时间？",
      },
      accepted: [],
      cleared: 0,
    });

    const app = renderer.createApp({
      render: () =>
        h(MessageComposer, {
          modelValue: state.draft,
          disabled: false,
          assistantEnabled: true,
          assistantAvailable: true,
          assistantLoaded: true,
          canToggleAssistant: true,
          suggestion: state.suggestion,
          "onUpdate:modelValue": (next: string) => { state.draft = next; },
          "onSuggestionAccept": (next: string) => { state.accepted.push(next); state.suggestion = null; },
          "onSuggestionClear": () => { state.cleared += 1; state.suggestion = null; },
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();

    // Ghost text rendered separately from editor, zh shown WITHOUT any "中文参考" label.
    const ghost = findAll(root, (n) => n.props["data-testid"] === "whatsapp-suggestion-ghost")[0]!;
    expect(textOf(ghost)).toContain("your flight number and arrival time?");
    const zhNode = findAll(root, (n) => n.props["data-testid"] === "whatsapp-suggestion-zh")[0]!;
    expect(textOf(zhNode)).toBe("您的航班号和抵达时间？");
    expect(textOf(root)).not.toContain("中文参考");

    // Tab appends ONLY suggestion (never zh)
    const editor = findAll(root, (n) => n.props.role === "textbox")[0]!;
    const tabEvent = {
      key: "Tab",
      isComposing: false,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: vi.fn(),
    };
    (editor.props.onKeydown as (e: unknown) => void)(tabEvent);
    await flush();
    expect(tabEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(state.draft).toBe("Could you please share your flight number and arrival time?");
    expect(state.draft).not.toContain("您的航班号");
    expect(state.accepted).toEqual(["Could you please share your flight number and arrival time?"]);

    // Tab with NO active suggestion preserves default browser Tab behavior
    const defaultTabEvent = {
      key: "Tab",
      isComposing: false,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: vi.fn(),
    };
    (editor.props.onKeydown as (e: unknown) => void)(defaultTabEvent);
    expect(defaultTabEvent.preventDefault).not.toHaveBeenCalled();

    // Replace mode keeps Chinese draft intact until Tab, and Esc keeps draft while clearing preview
    state.draft = "请告诉我您的航班号和抵达时间";
    await flush();
    state.suggestion = {
      mode: "replace",
      suggestion: "Could you please share your flight number and arrival time?",
      zh: "",
    };
    await flush();
    // Empty zh does not occupy a row
    expect(findAll(root, (n) => n.props["data-testid"] === "whatsapp-suggestion-zh")).toHaveLength(0);
    const replaceBox = findAll(root, (n) => n.props["data-testid"] === "whatsapp-suggestion-replace")[0]!;
    expect(textOf(replaceBox)).toBe("Could you please share your flight number and arrival time?");
    expect(state.draft).toBe("请告诉我您的航班号和抵达时间");

    // Esc clears preview and keeps original Chinese draft
    const escEvent = {
      key: "Escape",
      isComposing: false,
      preventDefault: vi.fn(),
      stopPropagation: vi.fn(),
    };
    (editor.props.onKeydown as (e: unknown) => void)(escEvent);
    await flush();
    expect(escEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(state.draft).toBe("请告诉我您的航班号和抵达时间");
    expect(state.suggestion).toBeNull();

    // Re-show replace suggestion -> Tab replaces entire draft with English only
    state.suggestion = {
      mode: "replace",
      suggestion: "Could you please share your flight number and arrival time?",
      zh: "请告诉我您的航班号和抵达时间。",
    };
    await flush();
    const replaceTab = {
      key: "Tab",
      isComposing: false,
      shiftKey: false,
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      preventDefault: vi.fn(),
    };
    (editor.props.onKeydown as (e: unknown) => void)(replaceTab);
    await flush();
    expect(replaceTab.preventDefault).toHaveBeenCalledTimes(1);
    expect(state.draft).toBe("Could you please share your flight number and arrival time?");

    // IME composing hides placeholder immediately even while modelValue is empty, and restores it if cancelled empty
    state.draft = "";
    await flush();
    expect(editor.props["data-empty"]).toBe(true);
    (editor.props.onCompositionstart as () => void)();
    await flush();
    expect(editor.props["data-empty"]).toBe(false);
    (editor.props.onCompositionend as () => void)();
    await flush();
    expect(editor.props["data-empty"]).toBe(true);
  });
});

describe("WhatsApp single-message translation", () => {
  it("filters eligible text messages and excludes attachments, reactions, edits, system notices, and revoked messages", () => {
    expect(canTranslateMessage(makeMessage({ direction: "inbound", kind: "text", text: "Hello" }))).toBe(true);
    expect(canTranslateMessage(makeMessage({ direction: "outbound", kind: "text", text: "你好" }))).toBe(true);
    expect(canTranslateMessage(makeMessage({ kind: "image", text: "" }))).toBe(false);
    expect(canTranslateMessage(makeMessage({ kind: "document", text: "caption" }))).toBe(false);
    expect(canTranslateMessage(makeMessage({ kind: "system", text: "系统通知" }))).toBe(false);
    expect(canTranslateMessage(makeMessage({ kind: "revoked", text: "此消息已撤回" }))).toBe(false);
    expect(canTranslateMessage(makeMessage({ kind: "text", text: "   ", presentation: { text: "   ", editedAt: null, hidden: false, interaction: null, targetMessageId: null, emoji: null, reactions: [] } }))).toBe(false);
    expect(canTranslateMessage(makeMessage({ kind: "text", attachment: { type: "edit" } }))).toBe(false);
    expect(canTranslateMessage(makeMessage({ kind: "text", presentation: { text: "👍", editedAt: null, hidden: false, interaction: "reaction", targetMessageId: "m0", emoji: "👍", reactions: [] } }))).toBe(false);
  });

  it("translates on click in read-only thread, prevents double click, reuses cache on collapse/expand, invalidates on edit, clears on identity switch, and handles 409/429/502 without caching failures", async () => {
    let resolveFirst!: (val: { target: "zh" | "en"; translation: string; cached: boolean }) => void;
    mocks.translateMessage.mockImplementationOnce(
      () => new Promise((resolve) => { resolveFirst = resolve; }),
    );

    const scope = effectScope();
    const translations = scope.run(() => useWhatsappTranslations())!;

    const msg1 = makeMessage({ id: "m-1", text: "Hello!", presentation: { text: "Hello!", editedAt: null, hidden: false, interaction: null, targetMessageId: null, emoji: null, reactions: [] } });
    const msg2 = makeMessage({ id: "m-2", direction: "outbound", source: "system", text: "好的", presentation: { text: "好的", editedAt: null, hidden: false, interaction: null, targetMessageId: null, emoji: null, reactions: [] } });
    const imgMsg = makeMessage({ id: "m-img", kind: "image", text: "", presentation: { text: "", editedAt: null, hidden: false, interaction: null, targetMessageId: null, emoji: null, reactions: [] } });

    const messages = reactive([msg1, msg2, imgMsg]);
    const readonlyDetail = makeDetail({
      state: "archived",
      capabilities: { ...makeDetail().capabilities, canReply: false },
    });

    const app = renderer.createApp({
      render: () =>
        h(ConversationThread, {
          detail: readonlyDetail,
          messages,
          pending: [],
          hasOlder: false,
          olderLoading: false,
          loadOlder: async () => false,
          retryingIds: new Set<string>(),
          confirmingIds: new Set<string>(),
          translations,
        }),
    });
    registerStubs(app);
    const root = createHostNode("root");
    app.mount(root);
    activeUnmount = () => app.unmount();
    await flush();

    // Only the 2 real text messages have translate buttons (even in read-only conversation).
    const translateButtons = findAll(root, (n) => n.props["data-testid"] === "whatsapp-translate-button");
    expect(translateButtons).toHaveLength(2);

    // Click twice while loading -> only 1 API call (anti-double-click)
    (translateButtons[0]!.props.onClick as () => void)();
    (translateButtons[0]!.props.onClick as () => void)();
    await flush();
    expect(mocks.translateMessage).toHaveBeenCalledTimes(1);
    expect(mocks.translateMessage).toHaveBeenCalledWith("conv-1", "m-1");

    resolveFirst({ target: "zh", translation: "你好！", cached: false });
    await flush();
    expect(textOf(root)).toContain("你好！");

    expect(translateButtons[0]!.props["aria-expanded"]).toBe(true);
    expect(textOf(root)).not.toContain("收起译文");

    // The same icon toggles the cached text without leaving a divider or link in the bubble.
    (translateButtons[0]!.props.onClick as () => void)();
    await flush();
    expect(translateButtons[0]!.props["aria-expanded"]).toBe(false);
    expect(findAll(root, (n) => n.props["data-testid"] === "whatsapp-message-translation")).toHaveLength(0);
    expect(textOf(root)).not.toContain("查看译文");
    expect(textOf(root)).not.toContain("你好！");
    (translateButtons[0]!.props.onClick as () => void)();
    await flush();
    expect(textOf(root)).toContain("你好！");
    expect(mocks.translateMessage).toHaveBeenCalledTimes(1);

    // Message edited -> old translation invalidated!
    messages[0] = makeMessage({
      id: "m-1",
      text: "Hello!",
      presentation: { text: "Hello, airport pickup please!", editedAt: "2026-12-17T02:05:00.000Z", hidden: false, interaction: null, targetMessageId: null, emoji: null, reactions: [] },
    });
    await flush();
    expect(textOf(root)).not.toContain("你好！");

    // 409 error shows backend reason, does not cache failure
    mocks.translateMessage.mockRejectedValueOnce(new ApiError("会话翻译未启用", { code: "CONFLICT", status: 409 }));
    translations.toggleOrTranslate("conv-1", messages[0]!);
    await flush();
    expect(textOf(root)).toContain("会话翻译未启用");

    // 429 error exposes retryable state and manual retry succeeds
    mocks.translateMessage
      .mockRejectedValueOnce(new ApiError("Too many requests", { code: "TOO_MANY_REQUESTS", status: 429 }))
      .mockResolvedValueOnce({ target: "en", translation: "Sure", cached: false });
    translations.toggleOrTranslate("conv-1", msg2);
    await flush();
    expect(translations.getState(msg2)?.retryable).toBe(true);
    expect(textOf(root)).toContain("翻译繁忙，请稍后重试");
    translations.retryTranslation("conv-1", msg2);
    await flush();
    expect(textOf(root)).toContain("Sure");

    // 502 error is also retryable and not cached
    mocks.translateMessage.mockRejectedValueOnce(new ApiError("Bad gateway", { code: "INTERNAL_SERVER_ERROR", status: 502 }));
    translations.toggleOrTranslate("conv-1", messages[0]!);
    await flush();
    expect(translations.getState(messages[0]!)?.retryable).toBe(true);
    expect(textOf(root)).toContain("暂时无法翻译，请重试");

    // Identity switch clears all cached translations
    const store = useUserStore();
    store.userInfo = { ...store.userInfo, identityId: "id-9" };
    await flush();
    expect(translations.getState(msg2)).toBeUndefined();
    scope.stop();
  });
});
