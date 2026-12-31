import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { isApiError } from "@/api/request";
import { websiteErrorMessage } from "@/services/website.service";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import type {
  WebsiteAiReviewModel,
  WebsiteAiReviewSettings,
  WebsiteAiReviewSettingsPayload,
} from "@/types/website-ai-review";
import {
  evaluateCheckPresentation,
  isValidApiKeyInput,
  type LocalCheckSnapshot,
} from "./ai-review-helpers";

export type SettingsActionResult =
  | { kind: "saved"; settings: WebsiteAiReviewSettings }
  | { kind: "conflict"; message: string }
  | { kind: "validation"; message: string }
  | { kind: "failed"; message: string }
  | { kind: "skipped" };

export type CheckKeyActionResult =
  | { kind: "checked"; ok: boolean; message: string }
  | { kind: "validation"; message: string }
  | { kind: "failed"; message: string }
  | { kind: "skipped" };

const MAX_PROMPT_LENGTH = 32_000;

/**
 * 独立站 AI 审查配置状态：管理启停、模型、Prompt、版本冲突刷新与连通性组合追踪。
 */
export function useWebsiteAiReviewSettings() {
  const { t } = useI18n();

  const settings = ref<WebsiteAiReviewSettings | null>(null);
  const loading = ref(false);
  const loadError = ref("");
  const saving = ref(false);
  const checking = ref(false);
  const validationError = ref("");
  const checkError = ref("");

  const draft = reactive<{
    enabled: boolean;
    translationEnabled: boolean;
    polishEnabled: boolean;
    suggestionEnabled: boolean;
    messageTranslationEnabled: boolean;
    model: WebsiteAiReviewModel;
    apiKey: string;
    prompt: string;
  }>({
    enabled: false,
    translationEnabled: false,
    polishEnabled: false,
    suggestionEnabled: false,
    messageTranslationEnabled: false,
    model: "deepseek-flash",
    apiKey: "",
    prompt: "",
  });

  // 仅保存非明文的输入修订号，避免在状态快照中复制或滞留完整 API Key。
  const keyEditRevision = ref(0);
  const localCheck = ref<LocalCheckSnapshot | null>(null);
  let loadSeq = 0;

  const currentKeyStateId = computed(() =>
    draft.apiKey.trim() ? `unsaved:${keyEditRevision.value}` : "saved",
  );

  const isDirty = computed(() => {
    const current = settings.value;
    if (!current) return false;
    return (
      draft.enabled !== current.enabled ||
      draft.translationEnabled !== current.translationEnabled ||
      draft.polishEnabled !== current.polishEnabled ||
      draft.suggestionEnabled !== current.suggestionEnabled ||
      draft.messageTranslationEnabled !== current.messageTranslationEnabled ||
      draft.model !== current.model ||
      draft.apiKey.length > 0 ||
      draft.prompt !== current.prompt
    );
  });

  const isKeyRequired = computed(() =>
    !settings.value?.hasKey &&
    (draft.enabled || draft.translationEnabled || draft.polishEnabled ||
      draft.suggestionEnabled || draft.messageTranslationEnabled),
  );

  const checkPresentation = computed(() =>
    evaluateCheckPresentation(
      settings.value,
      draft.model,
      currentKeyStateId.value,
      localCheck.value,
    ),
  );

  const connectionEdited = computed(() => Boolean(draft.apiKey.trim()) ||
    Boolean(settings.value && draft.model !== settings.value.model));
  const connectionState = computed(() => {
    const { state, result } = checkPresentation.value;
    if (state !== "tested") return state;
    if (!connectionEdited.value && !result?.matchesSaved) return "stale";
    if (!result?.ok) return "failed";
    return connectionEdited.value ? "unsaved" : "active";
  });

  watch(
    draft,
    () => {
      validationError.value = "";
    },
  );

  watch(
    () => draft.model,
    () => {
      checkError.value = "";
    },
  );

  function syncDraftFromServer(record: WebsiteAiReviewSettings) {
    draft.enabled = record.enabled;
    draft.translationEnabled = record.translationEnabled;
    draft.polishEnabled = record.polishEnabled;
    draft.suggestionEnabled = record.suggestionEnabled;
    draft.messageTranslationEnabled = record.messageTranslationEnabled;
    draft.model = record.model;
    draft.apiKey = "";
    draft.prompt = record.prompt;
    keyEditRevision.value += 1;
    localCheck.value = null;
    validationError.value = "";
    checkError.value = "";
  }

  function updateApiKeyInput(value: string) {
    draft.apiKey = value;
    keyEditRevision.value += 1;
    validationError.value = "";
    checkError.value = "";
  }

  async function fetchSettings(options?: { preserveDirty?: boolean }): Promise<boolean> {
    if (options?.preserveDirty && (saving.value || checking.value || isDirty.value)) {
      return false;
    }
    const seq = ++loadSeq;
    loading.value = true;
    loadError.value = "";
    try {
      const result = await websiteAiReviewService.settings();
      if (seq !== loadSeq) return false;
      if (options?.preserveDirty && (saving.value || checking.value || isDirty.value)) {
        return false;
      }
      settings.value = result;
      syncDraftFromServer(result);
      return true;
    } catch (cause) {
      if (seq !== loadSeq) return false;
      loadError.value = websiteErrorMessage(cause);
      return false;
    } finally {
      if (seq === loadSeq) loading.value = false;
    }
  }

  function validateForSave(): string | null {
    const current = settings.value;
    if (!current) return t("websiteAiReview.reasons.unavailable");

    const trimmedKey = draft.apiKey.trim();
    if (isKeyRequired.value && !trimmedKey) {
      return t("websiteAiReview.management.validation.keyRequiredToEnable");
    }
    if (trimmedKey && !isValidApiKeyInput(trimmedKey)) {
      return t("websiteAiReview.management.validation.keyInvalid");
    }

    const trimmedPrompt = draft.prompt.trim();
    if (!trimmedPrompt) {
      return t("websiteAiReview.management.validation.promptRequired");
    }
    if (trimmedPrompt.length > MAX_PROMPT_LENGTH) {
      return t("websiteAiReview.management.validation.promptTooLong");
    }

    return null;
  }

  async function saveSettings(): Promise<SettingsActionResult> {
    const current = settings.value;
    if (!current || !current.canManage || saving.value || checking.value) return { kind: "skipped" };

    const error = validateForSave();
    if (error) {
      validationError.value = error;
      return { kind: "validation", message: error };
    }

    validationError.value = "";
    saving.value = true;
    const trimmedKey = draft.apiKey.trim();
    const payload: WebsiteAiReviewSettingsPayload = {
      version: current.version,
      enabled: draft.enabled,
      translationEnabled: draft.translationEnabled,
      polishEnabled: draft.polishEnabled,
      suggestionEnabled: draft.suggestionEnabled,
      messageTranslationEnabled: draft.messageTranslationEnabled,
      model: draft.model,
      prompt: draft.prompt.trim(),
      ...(trimmedKey ? { apiKey: trimmedKey } : {}),
    };

    try {
      const updated = await websiteAiReviewService.saveSettings(payload);
      settings.value = updated;
      syncDraftFromServer(updated);
      return { kind: "saved", settings: updated };
    } catch (cause) {
      if (isApiError(cause) && (cause.status === 409 || cause.code === "CONFLICT")) {
        await fetchSettings();
        return {
          kind: "conflict",
          message: t("websiteAiReview.management.conflictReloaded"),
        };
      }
      const message = websiteErrorMessage(cause);
      if (isApiError(cause) && cause.status === 400) {
        validationError.value = message;
        return { kind: "validation", message };
      }
      return { kind: "failed", message };
    } finally {
      saving.value = false;
    }
  }

  async function checkConnectivity(): Promise<CheckKeyActionResult> {
    const current = settings.value;
    if (!current || !current.canManage || checking.value || saving.value) return { kind: "skipped" };

    const trimmedKey = draft.apiKey.trim();
    if (!trimmedKey && !current.hasKey) {
      const message = t("websiteAiReview.management.validation.keyRequiredToCheck");
      checkError.value = message;
      return { kind: "validation", message };
    }
    if (trimmedKey && !isValidApiKeyInput(trimmedKey)) {
      const message = t("websiteAiReview.management.validation.keyInvalid");
      checkError.value = message;
      return { kind: "validation", message };
    }

    checkError.value = "";
    checking.value = true;
    const testedModel = draft.model;
    const testedKeyStateId = currentKeyStateId.value;
    const testedVersion = current.version;
    const usedUnsavedKey = Boolean(trimmedKey);

    try {
      const result = await websiteAiReviewService.checkKey({
        model: testedModel,
        ...(trimmedKey ? { apiKey: trimmedKey } : {}),
      });
      if (result) {
        localCheck.value = {
          result,
          model: testedModel,
          usedUnsavedKey,
          keyStateId: testedKeyStateId,
          settingsVersion: testedVersion,
        };
        if (settings.value && settings.value.version === testedVersion) {
          settings.value = { ...settings.value, lastCheck: result };
        }
        return { kind: "checked", ok: result.ok, message: result.message };
      }
      const fallback = t("websiteAiReview.management.checkFailed");
      checkError.value = fallback;
      return { kind: "failed", message: fallback };
    } catch (cause) {
      const message = websiteErrorMessage(cause);
      checkError.value = message;
      return { kind: "failed", message };
    } finally {
      checking.value = false;
    }
  }

  return {
    settings,
    loading,
    loadError,
    saving,
    checking,
    validationError,
    checkError,
    draft,
    isDirty,
    isKeyRequired,
    currentKeyStateId,
    checkPresentation,
    connectionEdited,
    connectionState,
    updateApiKeyInput,
    fetchSettings,
    saveSettings,
    checkConnectivity,
  };
}
