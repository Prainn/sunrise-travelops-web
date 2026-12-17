import { computed, onScopeDispose, readonly, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import { websiteErrorMessage } from "@/services/website.service";
import { whatsappService } from "@/services/whatsapp.service";
import { useUserStore } from "@/stores/user";
import type { WhatsappAssistantSettings, WhatsappSuggestionResult } from "@/types/whatsapp";

export const SUGGESTION_DEBOUNCE_MS = 800;
export const MAX_SUGGESTION_DRAFT_LENGTH = 4096;
const MAX_DEDUP_KEYS = 200;

export interface SuggestionEligibilitySnapshot {
  conversationId: string;
  context: string;
  trigger: "focus" | "input";
  draft: string;
  canReply: boolean;
  isFocused: boolean;
  isCaretAtEnd: boolean;
  isComposing: boolean;
}

const DEFAULT_ASSISTANT: WhatsappAssistantSettings = {
  enabled: false,
  suggestionAvailable: false,
  translationAvailable: false,
};

/**
 * 管理当前登录身份的 WhatsApp 会话建议偏好、全局可用状态及防抖单飞预测请求。
 * 切换身份时清空全部旧状态与去重记录并重新读取服务端偏好。
 */
export function useWhatsappAssistant() {
  const { t } = useI18n();
  const user = useUserStore();

  const settings = ref<WhatsappAssistantSettings>({ ...DEFAULT_ASSISTANT });
  const loaded = ref(false);
  const saving = ref(false);
  const suggestion = ref<WhatsappSuggestionResult | null>(null);

  const canSend = computed(() => user.userInfo.perms.includes("whatsapp:message:send"));
  const identityKey = computed(() => JSON.stringify([
    user.userInfo.userId ?? "",
    user.userInfo.identityId ?? "",
    user.userInfo.scope ?? "",
    user.userInfo.sessionId ?? "",
    user.userInfo.sessionVersion ?? "",
  ]));

  let loadSeq = 0;
  let saveSeq = 0;
  let requestSeq = 0;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let activeController: AbortController | null = null;
  let acceptedConversation = "";
  // 只在当前工作台内复用预览，切换身份或发送消息时清除。
  const previews = new Map<string, {
    conversationId: string;
    preview: WhatsappSuggestionResult | null;
    retryAfter?: number;
  }>();

  function previewKey(snapshot: SuggestionEligibilitySnapshot) {
    return JSON.stringify([snapshot.conversationId, snapshot.context, snapshot.draft]);
  }

  function rememberPreview(key: string, conversationId: string, preview: WhatsappSuggestionResult | null, retryAfter?: number) {
    previews.set(key, { conversationId, preview, retryAfter });
    if (previews.size > MAX_DEDUP_KEYS) {
      const oldest = previews.keys().next().value;
      if (oldest !== undefined) previews.delete(oldest);
    }
  }

  function clearSuggestion() {
    if (debounceTimer !== undefined) {
      clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
    requestSeq += 1;
    suggestion.value = null;
  }

  function clearConversationDedup(conversationId: string) {
    for (const [key, cached] of previews) {
      if (cached.conversationId === conversationId) previews.delete(key);
    }
  }

  function markDraftAccepted(conversationId: string) {
    clearSuggestion();
    acceptedConversation = conversationId;
  }

  async function loadSettings() {
    const seq = ++loadSeq;
    const expectedIdentity = identityKey.value;
    try {
      const result = await whatsappService.assistant();
      if (seq !== loadSeq || expectedIdentity !== identityKey.value) return;
      settings.value = {
        enabled: Boolean(result.enabled),
        suggestionAvailable: Boolean(result.suggestionAvailable),
        translationAvailable: Boolean(result.translationAvailable),
      };
      loaded.value = true;
    } catch {
      if (seq !== loadSeq || expectedIdentity !== identityKey.value) return;
      settings.value = { ...DEFAULT_ASSISTANT };
      loaded.value = false;
    }
  }

  async function setEnabled(nextEnabled: boolean): Promise<boolean> {
    if (!canSend.value) {
      ElMessage.warning(t("whatsapp.assistant.noSendPermission"));
      return false;
    }
    if (saving.value) return false;
    const seq = ++saveSeq;
    const expectedIdentity = identityKey.value;
    saving.value = true;
    if (!nextEnabled) clearSuggestion();
    try {
      const updated = await whatsappService.updateAssistant(nextEnabled);
      if (seq !== saveSeq || expectedIdentity !== identityKey.value) return false;
      settings.value = {
        enabled: Boolean(updated.enabled),
        suggestionAvailable: Boolean(updated.suggestionAvailable),
        translationAvailable: Boolean(updated.translationAvailable),
      };
      loaded.value = true;
      if (!updated.enabled || !updated.suggestionAvailable) clearSuggestion();
      return true;
    } catch (cause) {
      if (seq === saveSeq && expectedIdentity === identityKey.value) {
        ElMessage.error(websiteErrorMessage(cause));
      }
      return false;
    } finally {
      if (seq === saveSeq && expectedIdentity === identityKey.value) {
        saving.value = false;
      }
    }
  }

  function isEligible(snapshot: SuggestionEligibilitySnapshot): boolean {
    return (
      settings.value.enabled &&
      settings.value.suggestionAvailable &&
      snapshot.canReply &&
      snapshot.isFocused &&
      snapshot.isCaretAtEnd &&
      !snapshot.isComposing &&
      Boolean(snapshot.conversationId) &&
      (!snapshot.draft || snapshot.draft.trim().length > 0) &&
      snapshot.draft.length <= MAX_SUGGESTION_DRAFT_LENGTH
    );
  }

  function scheduleSuggestion(getSnapshot: () => SuggestionEligibilitySnapshot) {
    clearSuggestion();
    const initial = getSnapshot();
    if (initial.trigger === "focus") acceptedConversation = "";
    if (acceptedConversation === initial.conversationId) return;
    // 点击聚焦时选区可能尚未就位，等计时结束再检查光标和权限。
    if (initial.trigger === "input" && !isEligible(initial)) return;

    const expectedIdentity = identityKey.value;
    const key = previewKey(initial);
    const seq = requestSeq;
    const stillCurrent = () => {
      if (seq !== requestSeq || expectedIdentity !== identityKey.value) return false;
      const latest = getSnapshot();
      return isEligible(latest) && previewKey(latest) === key;
    };

    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      if (!stillCurrent()) return;
      const cached = previews.get(key);
      if (cached && (!cached.retryAfter || cached.retryAfter > Date.now())) {
        suggestion.value = cached.preview;
        return;
      }
      void runSuggestion(initial, key, stillCurrent);
    }, SUGGESTION_DEBOUNCE_MS);
  }

  async function runSuggestion(
    { conversationId, draft }: SuggestionEligibilitySnapshot,
    key: string,
    stillCurrent: () => boolean,
  ) {
    const controller = new AbortController();
    activeController = controller;
    try {
      const result = await whatsappService.suggestReply(conversationId, draft, controller.signal);
      if (activeController !== controller || !stillCurrent()) return;
      const preview = (result.mode === "append" || result.mode === "replace") && result.suggestion
        ? result
        : null;
      rememberPreview(key, conversationId, preview);
      suggestion.value = preview;
    } catch {
      // 失败时不启动重试定时器，短时间内重复的相同事件也不再请求。
      if (!controller.signal.aborted && stillCurrent()) {
        rememberPreview(key, conversationId, null, Date.now() + 60_000);
      }
    } finally {
      if (activeController === controller) activeController = null;
    }
  }

  function resetForIdentityChange() {
    clearSuggestion();
    acceptedConversation = "";
    previews.clear();
    loadSeq += 1;
    saveSeq += 1;
    saving.value = false;
    loaded.value = false;
    settings.value = { ...DEFAULT_ASSISTANT };
  }

  watch(identityKey, (next, previous) => {
    if (next === previous) return;
    resetForIdentityChange();
    if (user.userInfo.userId) void loadSettings();
  });

  onScopeDispose(() => {
    clearSuggestion();
  });

  return {
    settings: readonly(settings),
    loaded: readonly(loaded),
    saving: readonly(saving),
    canSend,
    suggestion: readonly(suggestion),
    identityKey,
    loadSettings,
    setEnabled,
    scheduleSuggestion,
    clearSuggestion,
    markDraftAccepted,
    clearConversationDedup,
  };
}
