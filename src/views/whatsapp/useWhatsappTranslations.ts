import { computed, reactive, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import { websiteErrorMessage } from "@/services/website.service";
import { whatsappService } from "@/services/whatsapp.service";
import { useUserStore } from "@/stores/user";
import type { WhatsappMessage } from "@/types/whatsapp";
import { canTranslateMessage, messageDisplayText } from "./message-utils";

export interface WhatsappMessageTranslationState {
  sourceText: string;
  status: "loading" | "ready" | "error";
  target?: "zh" | "en";
  translation?: string;
  expanded: boolean;
  errorMessage?: string;
  retryable?: boolean;
}

/**
 * 管理当前登录身份的 WhatsApp 单条消息译文展示与版本失效。
 * 按消息 ID 和当前展示正文区分版本，原文编辑后清除旧译文，切换身份时全部清空；失败不缓存。
 */
export function useWhatsappTranslations() {
  const { t } = useI18n();
  const user = useUserStore();
  const entries = reactive(new Map<string, WhatsappMessageTranslationState>());
  const messageSeq = new Map<string, number>();

  const identityKey = computed(() => JSON.stringify([
    user.userInfo.userId ?? "",
    user.userInfo.identityId ?? "",
    user.userInfo.scope ?? "",
    user.userInfo.sessionId ?? "",
    user.userInfo.sessionVersion ?? "",
  ]));

  function clearAll() {
    entries.clear();
    messageSeq.clear();
  }

  function getState(message: Pick<WhatsappMessage, "id" | "text" | "presentation">): WhatsappMessageTranslationState | undefined {
    const entry = entries.get(message.id);
    if (!entry) return undefined;
    if (entry.sourceText !== messageDisplayText(message)) return undefined;
    return entry;
  }

  /** 消息列表更新后，如某条消息展示正文已变化（如编辑），立即清除其旧译文并作废在途请求。 */
  function syncMessages(messages: readonly Pick<WhatsappMessage, "id" | "text" | "presentation">[]) {
    for (const message of messages) {
      const entry = entries.get(message.id);
      if (!entry) continue;
      if (entry.sourceText !== messageDisplayText(message)) {
        entries.delete(message.id);
        messageSeq.set(message.id, (messageSeq.get(message.id) ?? 0) + 1);
      }
    }
  }

  function translateErrorFeedback(cause: unknown): { message: string; retryable: boolean } {
    if (cause instanceof ApiError) {
      if (cause.status === 409) {
        return { message: websiteErrorMessage(cause), retryable: false };
      }
      if (cause.status === 429) {
        return { message: t("whatsapp.translation.busy"), retryable: true };
      }
      if (cause.status === 502) {
        return { message: t("whatsapp.translation.failed"), retryable: true };
      }
    }
    return { message: websiteErrorMessage(cause), retryable: true };
  }

  async function requestTranslation(conversationId: string, message: WhatsappMessage) {
    if (!canTranslateMessage(message)) return;
    const sourceText = messageDisplayText(message);
    const existing = entries.get(message.id);
    if (existing?.status === "loading" && existing.sourceText === sourceText) return;

    const expectedIdentity = identityKey.value;
    const seq = (messageSeq.get(message.id) ?? 0) + 1;
    messageSeq.set(message.id, seq);
    entries.set(message.id, {
      sourceText,
      status: "loading",
      expanded: true,
    });

    try {
      const result = await whatsappService.translateMessage(conversationId, message.id);
      if (expectedIdentity !== identityKey.value || messageSeq.get(message.id) !== seq) return;
      entries.set(message.id, {
        sourceText,
        status: "ready",
        target: result.target,
        translation: result.translation,
        expanded: true,
      });
    } catch (cause) {
      if (expectedIdentity !== identityKey.value || messageSeq.get(message.id) !== seq) return;
      const feedback = translateErrorFeedback(cause);
      entries.set(message.id, {
        sourceText,
        status: "error",
        expanded: true,
        errorMessage: feedback.message,
        retryable: feedback.retryable,
      });
    }
  }

  function toggleOrTranslate(conversationId: string, message: WhatsappMessage) {
    if (!canTranslateMessage(message)) return;
    const current = getState(message);
    if (current?.status === "loading") return;
    if (current?.status === "ready") {
      current.expanded = !current.expanded;
      return;
    }
    void requestTranslation(conversationId, message);
  }

  function retryTranslation(conversationId: string, message: WhatsappMessage) {
    void requestTranslation(conversationId, message);
  }

  function dismissError(messageId: string) {
    if (entries.get(messageId)?.status === "error") entries.delete(messageId);
  }

  watch(identityKey, (next, previous) => {
    if (next !== previous) clearAll();
  });

  return {
    getState,
    syncMessages,
    toggleOrTranslate,
    retryTranslation,
    dismissError,
    clearAll,
  };
}

export type WhatsappTranslationsController = ReturnType<typeof useWhatsappTranslations>;
