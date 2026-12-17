<template>
  <SectionCard
    v-loading="loading"
    padding="none"
    class="ai-review-settings overflow-hidden"
  >
    <div
      class="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-6 pt-4"
    >
      <el-tag
        v-if="settings"
        size="small"
        :type="settings.enabled ? 'success' : 'info'"
      >
        {{
          settings.enabled
            ? $t("websiteAiReview.management.enabledOn")
            : $t("websiteAiReview.management.enabledOff")
        }}
      </el-tag>
      <template v-if="settings">
        <el-tag
          v-for="feature in ASSISTANT_FEATURES"
          :key="feature.field"
          size="small"
          :type="settings[feature.field] ? 'success' : 'info'"
        >
          {{ $t(feature.label) }} {{ $t(settings[feature.field] ? "common.enabled" : "common.disabled") }}
        </el-tag>
      </template>
      <span class="text-xs leading-5 text-muted">
        {{
          canManage
            ? $t("websiteAiReview.management.effectiveScopeHint")
            : $t("websiteAiReview.management.readonlyHint")
        }}
      </span>
    </div>

    <div v-if="loadError" class="p-6">
      <el-alert
        :title="loadError"
        type="error"
        :closable="false"
      />
    </div>

    <template v-else-if="settings">
      <div v-if="validationError" class="px-6 pt-4">
        <el-alert
          :title="validationError"
          type="error"
          :closable="false"
        />
      </div>

      <el-form
        v-if="canManage"
        ref="formRef"
        :model="draft"
        :rules="formRules"
        label-position="top"
        class="ai-review-settings__form"
        @submit.prevent
      >
        <div class="ai-review-settings__layout">
          <div class="ai-review-settings__config">
            <el-form-item
              :label="$t('websiteAiReview.management.enabled')"
              prop="enabled"
              class="ai-review-settings__switch-item"
            >
              <el-switch
                v-model="draft.enabled"
                :disabled="saving"
                :aria-label="$t('websiteAiReview.management.enabled')"
              />
            </el-form-item>

            <el-form-item
              v-for="feature in ASSISTANT_FEATURES"
              :key="feature.field"
              :label="$t(feature.label)"
              :prop="feature.field"
              class="ai-review-settings__switch-item"
            >
              <el-switch v-model="draft[feature.field]" :disabled="saving" :aria-label="$t(feature.label)" />
            </el-form-item>

            <el-form-item
              :label="$t('websiteAiReview.meta.model')"
              prop="model"
              class="mb-0!"
            >
              <el-select
                v-model="draft.model"
                autocomplete="new-password"
                :disabled="saving"
                class="w-full"
              >
                <el-option
                  v-for="modelOption in settings.models"
                  :key="modelOption"
                  :value="modelOption"
                  :label="$t(`websiteAiReview.management.modelVersions.${modelOption}`)"
                />
              </el-select>
            </el-form-item>

            <el-form-item
              :label="$t('websiteAiReview.management.apiKey')"
              prop="apiKey"
              class="mb-0!"
            >
              <div class="w-full flex flex-col gap-2.5">
                <div class="flex flex-wrap items-center gap-1.5 text-xs leading-5 text-muted">
                  <span>
                    {{ $t("websiteAiReview.management.savedKey") }}{{ $t("common.colon") }}
                    <strong class="font-mono font-500 text-strong">
                      {{ settings.hasKey && settings.maskedKey ? settings.maskedKey : $t("websiteAiReview.management.keyUnconfigured") }}
                    </strong>
                  </span>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <el-input
                    :model-value="draft.apiKey"
                    type="password"
                    show-password
                    clearable
                    autocomplete="new-password"
                    :disabled="saving || checking"
                    :placeholder="
                      settings.hasKey
                        ? $t('websiteAiReview.management.apiKeyPlaceholder')
                        : $t('websiteAiReview.management.apiKeyPlaceholderRequired')
                    "
                    class="min-w-0 flex-[1_1_220px]"
                    @update:model-value="handleApiKeyInput"
                  />
                  <el-button
                    :loading="checking"
                    :disabled="saving"
                    class="shrink-0"
                    @click="handleCheckKey"
                  >
                    {{
                      checking
                        ? $t("websiteAiReview.management.checking")
                        : $t("websiteAiReview.management.checkConnectivity")
                    }}
                  </el-button>
                </div>
                <div
                  class="flex flex-col gap-1.5 rounded-[var(--custom-radius)] border border-solid px-3.5 py-3 text-xs leading-5"
                  :class="checkStatusCardClass"
                  aria-live="polite"
                >
                  <span v-if="checking" class="font-500 text-strong">
                    {{ $t("websiteAiReview.management.checking") }}
                  </span>
                  <span v-else-if="checkError" class="text-[var(--el-color-danger)]">
                    {{ checkError }}
                  </span>
                  <template v-else-if="checkPresentation.state === 'pending'">
                    <span class="text-muted">
                      {{ $t("websiteAiReview.management.checkNotRun") }}
                    </span>
                  </template>
                  <template v-else>
                    <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <el-tag
                        size="small"
                        :type="checkPresentation.state === 'stale' ? 'warning' : checkPresentation.result?.ok ? 'success' : 'danger'"
                      >
                        {{
                          checkPresentation.state === "stale"
                            ? $t("websiteAiReview.management.checkPreviousResult")
                            : checkPresentation.result?.ok
                              ? $t("websiteAiReview.management.checkPassed")
                              : $t("websiteAiReview.management.checkFailed")
                        }}
                      </el-tag>
                      <span v-if="checkPresentation.result" class="text-muted tabular-nums">
                        {{
                          $t("websiteAiReview.management.checkMeta", {
                            model: checkPresentation.result.model,
                            time: formatDateTime(checkPresentation.result.at),
                          })
                        }}
                      </span>
                    </div>
                    <span v-if="checkPresentation.result" class="text-[13px] font-500 text-strong">
                      {{ checkPresentation.result.message }}
                    </span>
                    <span
                      v-if="checkPresentation.state === 'tested' && checkPresentation.usedUnsavedKey"
                      class="text-[var(--el-color-warning)]"
                    >
                      {{ $t("websiteAiReview.management.checkTestedUnsaved") }}
                    </span>
                    <span
                      v-else-if="checkPresentation.state === 'tested'"
                      class="text-[var(--el-color-success)]"
                    >
                      {{ $t("websiteAiReview.management.checkTestedSaved") }}
                    </span>
                    <span
                      v-else-if="checkPresentation.state === 'stale'"
                      class="text-[var(--el-color-warning)] font-500"
                    >
                      {{ $t("websiteAiReview.management.checkPendingCombination") }}
                    </span>
                  </template>
                </div>
              </div>
            </el-form-item>
          </div>

          <div class="ai-review-settings__prompt">
            <el-form-item
              :label="$t('websiteAiReview.management.prompt')"
              prop="prompt"
              class="ai-review-settings__prompt-item mb-0!"
            >
              <div class="w-full flex flex-col gap-2">
                <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs leading-5 text-muted tabular-nums">
                  <span>
                    {{
                      $t("websiteAiReview.management.promptMeta", {
                        version: settings.promptVersion,
                        author: settings.promptAuthor || "—",
                        time: formatDateTime(settings.promptPublishedAt),
                      })
                    }}
                  </span>
                  <span class="font-500">
                    {{
                      $t("websiteAiReview.management.promptCharCount", {
                        count: draft.prompt.trim().length,
                      })
                    }}
                  </span>
                </div>
                <el-input
                  v-model="draft.prompt"
                  type="textarea"
                  :rows="18"
                  :maxlength="32000"
                  :disabled="saving"
                />
              </div>
            </el-form-item>
          </div>
        </div>

        <div
          class="flex items-center justify-end gap-2 border-0 border-t border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-6 py-3"
        >
          <el-button
            type="primary"
            :loading="saving"
            :disabled="checking"
            @click="handleSave"
          >
            {{ $t("websiteAiReview.management.save") }}
          </el-button>
        </div>
      </el-form>

      <div v-else class="ai-review-settings__readonly">
        <div class="ai-review-settings__layout">
          <div class="ai-review-settings__config text-sm">
            <div class="flex flex-col gap-2.5 rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-4 py-3">
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="text-xs text-muted">{{ $t("websiteAiReview.management.savedKey") }}{{ $t("common.colon") }}</span>
                <span class="font-mono text-strong">
                  {{ settings.hasKey && settings.maskedKey ? settings.maskedKey : $t("websiteAiReview.management.keyUnconfigured") }}
                </span>
              </div>
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="text-xs text-muted">{{ $t("websiteAiReview.meta.model") }}{{ $t("common.colon") }}</span>
                <span class="text-strong">{{ $t(`websiteAiReview.management.modelVersions.${settings.model}`) }}</span>
              </div>
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <span class="text-xs text-muted">{{ $t("websiteAiReview.meta.promptVersion") }}{{ $t("common.colon") }}</span>
                <span class="text-strong tabular-nums">v{{ settings.promptVersion }}</span>
              </div>
              <div class="border-0 border-t border-solid border-[var(--divider-color)] pt-2 text-xs leading-5 text-muted tabular-nums">
                {{
                  $t("websiteAiReview.management.promptMeta", {
                    version: settings.promptVersion,
                    author: settings.promptAuthor || "—",
                    time: formatDateTime(settings.promptPublishedAt),
                  })
                }}
              </div>
            </div>

            <div
              class="flex flex-col gap-1.5 rounded-[var(--custom-radius)] border border-solid px-3.5 py-3 text-xs leading-5"
              :class="readonlyCheckCardClass"
            >
              <template v-if="settings.lastCheck">
                <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <el-tag
                    size="small"
                    :type="!settings.lastCheck.matchesSaved ? 'warning' : settings.lastCheck.ok ? 'success' : 'danger'"
                  >
                    {{
                      !settings.lastCheck.matchesSaved
                        ? $t("websiteAiReview.management.checkPreviousResult")
                        : settings.lastCheck.ok
                          ? $t("websiteAiReview.management.checkPassed")
                          : $t("websiteAiReview.management.checkFailed")
                    }}
                  </el-tag>
                  <span class="text-muted tabular-nums">
                    {{
                      $t("websiteAiReview.management.checkMeta", {
                        model: settings.lastCheck.model,
                        time: formatDateTime(settings.lastCheck.at),
                      })
                    }}
                  </span>
                </div>
                <span class="text-[13px] font-500 text-strong">{{ settings.lastCheck.message }}</span>
                <span
                  v-if="!settings.lastCheck.matchesSaved"
                  class="text-[var(--el-color-warning)] font-500"
                >
                  {{ $t("websiteAiReview.management.checkPendingCombination") }}
                </span>
              </template>
              <span v-else class="text-muted">
                {{ $t("websiteAiReview.management.checkNotRun") }}
              </span>
            </div>
          </div>

          <div class="ai-review-settings__prompt">
            <details class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--content-bg)] px-4 py-3" open>
              <summary class="cursor-pointer text-[13px] font-500 text-strong">
                {{ $t("websiteAiReview.management.prompt") }}
              </summary>
              <pre class="m-0 mt-2.5 max-h-[480px] min-h-[320px] overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-[13px] leading-6 font-mono text-strong">{{ settings.prompt }}</pre>
            </details>
          </div>
        </div>
      </div>
    </template>
  </SectionCard>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import SectionCard from "@/components/SectionCard/index.vue";
import { hasPerm } from "@/utils/auth";
import { formatDateTime } from "@/utils";
import { isValidApiKeyInput } from "../ai-review-helpers";
import { useWebsiteAiReviewSettings } from "../useWebsiteAiReviewSettings";

const { t } = useI18n();
const ASSISTANT_FEATURES = [
  { field: "translationEnabled", label: "languageTools.translate" },
  { field: "polishEnabled", label: "languageTools.polish" },
  { field: "suggestionEnabled", label: "websiteAiReview.management.suggestionEnabled" },
  { field: "messageTranslationEnabled", label: "websiteAiReview.management.messageTranslationEnabled" },
] as const;

const formRef = ref<FormInstance>();
const {
  settings,
  loading,
  loadError,
  saving,
  checking,
  validationError,
  checkError,
  draft,
  isKeyRequired,
  checkPresentation,
  updateApiKeyInput,
  fetchSettings,
  saveSettings,
  checkConnectivity,
} = useWebsiteAiReviewSettings();

const canManage = computed(
  () => Boolean(settings.value?.canManage) && hasPerm("website:ai-review:manage"),
);

const checkStatusCardClass = computed(() => {
  if (checking.value || checkPresentation.value.state === "pending") {
    return "border-[var(--divider-color)] bg-[var(--surface-muted)]";
  }
  if (checkError.value) {
    return "border-[var(--el-color-danger-light-7)] bg-[var(--el-color-danger-light-9)]";
  }
  if (checkPresentation.value.state === "stale") {
    return "border-[var(--el-color-warning-light-7)] bg-[var(--el-color-warning-light-9)]";
  }
  if (checkPresentation.value.result?.ok) {
    return "border-[var(--el-color-success-light-7)] bg-[var(--el-color-success-light-9)]";
  }
  return "border-[var(--el-color-danger-light-7)] bg-[var(--el-color-danger-light-9)]";
});

const readonlyCheckCardClass = computed(() => {
  const lastCheck = settings.value?.lastCheck;
  if (!lastCheck) {
    return "border-[var(--divider-color)] bg-[var(--surface-muted)]";
  }
  if (!lastCheck.matchesSaved) {
    return "border-[var(--el-color-warning-light-7)] bg-[var(--el-color-warning-light-9)]";
  }
  if (lastCheck.ok) {
    return "border-[var(--el-color-success-light-7)] bg-[var(--el-color-success-light-9)]";
  }
  return "border-[var(--el-color-danger-light-7)] bg-[var(--el-color-danger-light-9)]";
});

const formRules = computed<FormRules>(() => ({
  apiKey: [
    {
      required: isKeyRequired.value,
      validator: (_rule, value: string, callback) => {
        const trimmed = String(value ?? "").trim();
        if (isKeyRequired.value && !trimmed) {
          callback(new Error(t("websiteAiReview.management.validation.keyRequiredToEnable")));
          return;
        }
        if (trimmed && !isValidApiKeyInput(trimmed)) {
          callback(new Error(t("websiteAiReview.management.validation.keyInvalid")));
          return;
        }
        callback();
      },
      trigger: ["blur", "change"],
    },
  ],
  prompt: [
    {
      required: true,
      validator: (_rule, value: string, callback) => {
        const trimmed = String(value ?? "").trim();
        if (!trimmed) {
          callback(new Error(t("websiteAiReview.management.validation.promptRequired")));
          return;
        }
        if (trimmed.length > 32_000) {
          callback(new Error(t("websiteAiReview.management.validation.promptTooLong")));
          return;
        }
        callback();
      },
      trigger: ["blur", "change"],
    },
  ],
}));

function handleApiKeyInput(value: string) {
  updateApiKeyInput(value);
}

async function handleCheckKey() {
  const result = await checkConnectivity();
  if (result.kind === "checked") {
    if (result.ok) ElMessage.success(result.message);
    else ElMessage.error(result.message);
  } else if (result.kind === "validation" || result.kind === "failed") {
    ElMessage.warning(result.message);
  }
}

async function handleSave() {
  if (formRef.value) {
    await formRef.value.validate().catch(() => false);
  }
  const result = await saveSettings();
  if (result.kind === "saved") {
    formRef.value?.clearValidate();
    ElMessage.success(t("websiteAiReview.management.saved"));
  } else if (result.kind === "conflict") {
    formRef.value?.clearValidate();
    ElMessage.warning(result.message);
  } else if (result.kind === "validation") {
    ElMessage.warning(result.message);
  } else if (result.kind === "failed") {
    ElMessage.error(result.message);
  }
}

function reload(options?: { preserveDirty?: boolean }) {
  return fetchSettings(options);
}

onMounted(() => {
  void fetchSettings();
});

defineExpose({ reload });
</script>

<style scoped lang="scss">
.ai-review-settings__form,
.ai-review-settings__readonly {
  container-type: inline-size;
}

.ai-review-settings__layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.ai-review-settings__config {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
  padding: 20px 24px 24px;
}

.ai-review-settings__prompt {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 20px 24px 24px;
  border-top: 1px solid var(--divider-color);
}

@container (min-width: 960px) {
  .ai-review-settings__layout {
    grid-template-columns: minmax(380px, 460px) minmax(0, 1fr);
  }

  .ai-review-settings__config {
    border-right: 1px solid var(--divider-color);
  }

  .ai-review-settings__prompt {
    border-top: 0;
  }
}

.ai-review-settings__form {
  :deep(.el-form-item .el-form-item__label) {
    margin-bottom: 6px;
    font-size: 13px;
    font-weight: 500;
    line-height: 20px;
    color: var(--el-text-color-primary);
  }
}

.ai-review-settings__form .ai-review-settings__switch-item.el-form-item {
  display: flex;
  flex-direction: row;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  margin-bottom: 0;
  background: var(--surface-muted);
  border: 1px solid var(--divider-color);
  border-radius: var(--custom-radius);

  :deep(.el-form-item__label) {
    height: auto;
    padding: 0;
    margin-bottom: 0;
    line-height: 22px;
  }

  :deep(.el-form-item__content) {
    flex: 0 0 auto;
    line-height: 1;
  }
}

.ai-review-settings__prompt-item {
  :deep(.el-textarea__inner) {
    min-height: 420px;
    padding: 12px 14px;
    font-size: 13.5px;
    line-height: 1.7;
    resize: vertical;
    border-radius: var(--custom-radius);
  }
}

:global(html.is-compact) .ai-review-settings__config,
:global(html.is-compact) .ai-review-settings__prompt {
  gap: 14px;
  padding: 14px 16px 18px;
}
</style>
