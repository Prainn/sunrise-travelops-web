<template>
  <SectionCard v-loading="loading">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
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
      <span class="text-xs text-muted">
        {{
          canManage
            ? $t("websiteAiReview.management.effectiveScopeHint")
            : $t("websiteAiReview.management.readonlyHint")
        }}
      </span>
    </div>

    <el-alert
      v-if="loadError"
      :title="loadError"
      type="error"
      :closable="false"
      class="mb-3!"
    />

    <template v-else-if="settings">
      <el-alert
        v-if="validationError"
        :title="validationError"
        type="error"
        :closable="false"
        class="mb-3!"
      />

      <el-form
        v-if="canManage"
        ref="formRef"
        :model="draft"
        :rules="formRules"
        label-width="140px"
        @submit.prevent
      >
        <div class="grid grid-cols-2 gap-x-6 max-[960px]:grid-cols-1">
          <el-form-item :label="$t('websiteAiReview.management.enabled')" prop="enabled">
            <el-switch
              v-model="draft.enabled"
              :disabled="saving"
              :aria-label="$t('websiteAiReview.management.enabled')"
            />
          </el-form-item>

          <el-form-item
            :label="$t('websiteAiReview.management.model')"
            prop="model"
            class="w-full max-w-[380px] justify-self-end"
          >
            <el-select
              v-model="draft.model"
              autocomplete="new-password"
              :disabled="saving"
              class="w-full max-w-[240px]"
            >
              <el-option
                v-for="modelOption in settings.models"
                :key="modelOption"
                :value="modelOption"
                :label="modelOption"
              />
            </el-select>
          </el-form-item>

          <el-form-item
            :label="$t('websiteAiReview.management.apiKey')"
            prop="apiKey"
            class="col-span-full"
          >
            <div class="w-full max-w-[640px] flex flex-col gap-2">
              <div class="min-h-[var(--el-component-size,32px)] flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>
                  {{ $t("websiteAiReview.management.savedKey") }}{{ $t("common.colon") }}
                  <strong class="text-strong">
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
                  class="min-w-0 flex-[1_1_240px]"
                  @update:model-value="handleApiKeyInput"
                />
                <el-button
                  :loading="checking"
                  :disabled="saving"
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
                class="rounded-[var(--control-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3 py-2 text-xs flex flex-col gap-1"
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
                  <div class="flex flex-wrap items-center gap-2">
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
                    <span v-if="checkPresentation.result" class="text-muted">
                      {{
                        $t("websiteAiReview.management.checkMeta", {
                          model: checkPresentation.result.model,
                          time: formatDateTime(checkPresentation.result.at),
                        })
                      }}
                    </span>
                  </div>
                  <span v-if="checkPresentation.result" class="text-strong">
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

          <el-form-item
            :label="$t('websiteAiReview.management.prompt')"
            prop="prompt"
            class="col-span-full"
          >
            <div class="w-full flex flex-col gap-1">
              <div class="min-h-[var(--el-component-size,32px)] flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                  {{
                    $t("websiteAiReview.management.promptMeta", {
                      version: settings.promptVersion,
                      author: settings.promptAuthor || "—",
                      time: formatDateTime(settings.promptPublishedAt),
                    })
                  }}
                </span>
                <span>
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
                :rows="8"
                :maxlength="32000"
                :disabled="saving"
              />
            </div>
          </el-form-item>
        </div>

        <div class="flex justify-end gap-2">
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

      <div v-else class="flex flex-col gap-3 text-sm">
        <div class="grid grid-cols-3 gap-x-4 gap-y-2 max-[960px]:grid-cols-2 max-[600px]:grid-cols-1">
          <div>
            <span class="text-muted">{{ $t("websiteAiReview.management.savedKey") }}{{ $t("common.colon") }}</span>
            <span>
              {{ settings.hasKey && settings.maskedKey ? settings.maskedKey : $t("websiteAiReview.management.keyUnconfigured") }}
            </span>
          </div>
          <div>
            <span class="text-muted">{{ $t("websiteAiReview.management.model") }}{{ $t("common.colon") }}</span>
            <span>{{ settings.model }}</span>
          </div>
          <div>
            <span class="text-muted">{{ $t("websiteAiReview.meta.promptVersion") }}{{ $t("common.colon") }}</span>
            <span>v{{ settings.promptVersion }}</span>
          </div>
          <div class="col-span-full text-xs text-muted">
            {{
              $t("websiteAiReview.management.promptMeta", {
                version: settings.promptVersion,
                author: settings.promptAuthor || "—",
                time: formatDateTime(settings.promptPublishedAt),
              })
            }}
          </div>
        </div>

        <div class="rounded-[var(--control-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3 py-2 text-xs flex flex-col gap-1">
          <template v-if="settings.lastCheck">
            <div class="flex flex-wrap items-center gap-2">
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
              <span class="text-muted">
                {{
                  $t("websiteAiReview.management.checkMeta", {
                    model: settings.lastCheck.model,
                    time: formatDateTime(settings.lastCheck.at),
                  })
                }}
              </span>
            </div>
            <span class="text-strong">{{ settings.lastCheck.message }}</span>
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

        <details class="rounded-[var(--control-radius)] border border-solid border-[var(--divider-color)] p-3" open>
          <summary class="cursor-pointer font-500 text-strong">
            {{ $t("websiteAiReview.management.prompt") }}
          </summary>
          <pre class="m-0 mt-2 max-h-[300px] overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-xs font-mono">{{ settings.prompt }}</pre>
        </details>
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
  checkPresentation,
  updateApiKeyInput,
  fetchSettings,
  saveSettings,
  checkConnectivity,
} = useWebsiteAiReviewSettings();

const canManage = computed(
  () => Boolean(settings.value?.canManage) && hasPerm("website:ai-review:manage"),
);

const formRules = computed<FormRules>(() => ({
  apiKey: [
    {
      required: draft.enabled && !settings.value?.hasKey,
      validator: (_rule, value: string, callback) => {
        const trimmed = String(value ?? "").trim();
        if (draft.enabled && !trimmed && !settings.value?.hasKey) {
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
