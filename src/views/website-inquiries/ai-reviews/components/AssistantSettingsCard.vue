<template>
  <SectionCard
    v-loading="loading"
    :title="$t('websiteAssistant.settings.title')"
    class="mt-4"
  >
    <el-alert
      v-if="loadError"
      :title="loadError"
      type="error"
      :closable="false"
    />

    <template v-else-if="settings">
      <el-alert
        v-if="validationError"
        :title="validationError"
        type="error"
        :closable="false"
        class="mb-3"
      />

      <!-- 仅总部 mango (website:ai-review:manage) 可修改与检查连接 -->
      <el-form
        v-if="canManage"
        ref="formRef"
        :model="draft"
        :rules="rules"
        label-position="top"
        class="flex flex-col gap-4"
        @submit.prevent
      >
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span class="text-sm font-500 text-strong">{{ $t("websiteAssistant.settings.assistantSwitch") }}</span>
            <el-switch v-model="draft.assistant" :disabled="saving" />
          </div>
          <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span class="text-sm font-500 text-strong">{{ $t("websiteAssistant.settings.importsSwitch") }}</span>
            <el-switch v-model="draft.imports" :disabled="saving" />
          </div>
          <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span class="text-sm font-500 text-strong">{{ $t("websiteAssistant.settings.vectorsSwitch") }}</span>
            <el-switch v-model="draft.vectors" :disabled="saving" />
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <el-form-item :label="$t('websiteAssistant.settings.region')" prop="region" class="mb-0!">
            <el-select
              v-model="draft.region"
              autocomplete="new-password"
              :disabled="saving"
              class="w-full"
            >
              <el-option value="cn-beijing" label="cn-beijing" />
              <el-option value="ap-southeast-1" label="ap-southeast-1" />
              <el-option value="cn-hongkong" label="cn-hongkong" />
            </el-select>
          </el-form-item>

          <el-form-item :label="$t('websiteAssistant.settings.workspace')" prop="workspace" class="mb-0!">
            <el-input
              v-model.trim="draft.workspace"
              :disabled="saving"
              autocomplete="off"
              :placeholder="$t('websiteAssistant.settings.workspacePlaceholder')"
            />
          </el-form-item>

          <el-form-item :label="$t('websiteAssistant.settings.embeddingModel')" prop="model" class="mb-0!">
            <el-select
              v-model="draft.model"
              autocomplete="new-password"
              :disabled="saving"
              class="w-full"
            >
              <el-option value="qwen3.7-text-embedding" label="qwen3.7-text-embedding" />
              <el-option value="text-embedding-v4" label="text-embedding-v4" />
            </el-select>
          </el-form-item>

          <el-form-item :label="$t('websiteAssistant.settings.dimensions')" prop="dimensions" class="mb-0!">
            <el-select
              v-model="draft.dimensions"
              autocomplete="new-password"
              :disabled="saving"
              class="w-full"
            >
              <el-option :value="1024" label="1024" />
              <el-option :value="512" label="512" />
              <el-option :value="256" label="256" />
            </el-select>
          </el-form-item>
        </div>

        <el-form-item :label="$t('websiteAssistant.settings.bailianKey')" prop="key" class="mb-0!">
          <div class="w-full flex flex-col gap-2">
            <div class="text-xs text-muted">
              {{ $t("websiteAiReview.management.savedKey") }}{{ $t("common.colon") }}
              <strong class="font-mono text-strong">
                {{ settings.maskedKey || $t("websiteAiReview.management.keyUnconfigured") }}
              </strong>
              <span class="ml-3">
                {{ $t("websiteAssistant.settings.sharedChatModel", { model: settings.chatModel }) }}
              </span>
            </div>
            <el-input
              v-model="draft.key"
              type="password"
              show-password
              clearable
              autocomplete="new-password"
              :disabled="saving"
              :placeholder="$t('websiteAssistant.settings.bailianKeyPlaceholder')"
            />
          </div>
        </el-form-item>

        <!-- 三项连接检查 -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div
            v-for="svc in SERVICES"
            :key="svc"
            class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3 flex flex-col gap-2 text-xs"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-600 text-strong">{{ $t(`websiteAssistant.settings.services.${svc}`) }}</span>
              <el-button
                size="small"
                :loading="checkingService === svc"
                :disabled="saving || Boolean(checkingService && checkingService !== svc)"
                @click="handleCheckService(svc)"
              >
                {{ $t("websiteAiReview.management.checkConnectivity") }}
              </el-button>
            </div>
            <template v-if="settings.checks?.[svc]">
              <div class="flex items-center gap-2">
                <el-tag size="small" :type="settings.checks[svc]!.ok ? 'success' : 'danger'">
                  {{
                    settings.checks[svc]!.ok
                      ? $t("websiteAiReview.management.checkPassed")
                      : $t("websiteAiReview.management.checkFailed")
                  }}
                </el-tag>
                <span class="text-muted tabular-nums">
                  {{ settings.checks[svc]!.model }} / {{ formatDateTime(settings.checks[svc]!.at) }}
                </span>
              </div>
              <div class="text-strong">
                {{ settings.checks[svc]!.message }}
              </div>
            </template>
            <span v-else class="text-muted">
              {{ $t("websiteAiReview.management.checkNotRun") }}
            </span>
          </div>
        </div>

        <div class="flex justify-end border-0 border-t border-solid border-[var(--divider-color)] pt-3">
          <el-button
            type="primary"
            :loading="saving"
            :disabled="Boolean(checkingService)"
            @click="handleSave"
          >
            {{ $t("websiteAssistant.settings.saveButton") }}
          </el-button>
        </div>
      </el-form>

      <!-- 独立站负责人只读视图 -->
      <div v-else class="flex flex-col gap-3 text-sm">
        <el-descriptions :column="2" size="small" border>
          <el-descriptions-item :label="$t('websiteAssistant.settings.assistantSwitch')">
            {{ $t(settings.assistant ? "common.enabled" : "common.disabled") }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.settings.importsSwitch')">
            {{ $t(settings.imports ? "common.enabled" : "common.disabled") }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.settings.vectorsSwitch')">
            {{ $t(settings.vectors ? "common.enabled" : "common.disabled") }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.settings.region')">
            {{ settings.region }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.settings.workspace')">
            {{ settings.workspace || "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.settings.embeddingModel')">
            {{ settings.model }} ({{ settings.dimensions }})
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.settings.bailianKey')">
            <span class="font-mono">{{ settings.maskedKey || $t("websiteAiReview.management.keyUnconfigured") }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAiReview.management.sharedModel')">
            {{ settings.chatModel }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div
            v-for="svc in SERVICES"
            :key="svc"
            class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3 flex flex-col gap-1.5 text-xs"
          >
            <span class="font-600 text-strong">{{ $t(`websiteAssistant.settings.services.${svc}`) }}</span>
            <template v-if="settings.checks?.[svc]">
              <div class="flex items-center gap-2">
                <el-tag size="small" :type="settings.checks[svc]!.ok ? 'success' : 'danger'">
                  {{
                    settings.checks[svc]!.ok
                      ? $t("websiteAiReview.management.checkPassed")
                      : $t("websiteAiReview.management.checkFailed")
                  }}
                </el-tag>
                <span class="text-muted tabular-nums">
                  {{ settings.checks[svc]!.model }} / {{ formatDateTime(settings.checks[svc]!.at) }}
                </span>
              </div>
              <div class="text-strong">
                {{ settings.checks[svc]!.message }}
              </div>
            </template>
            <span v-else class="text-muted">{{ $t("websiteAiReview.management.checkNotRun") }}</span>
          </div>
        </div>
      </div>
    </template>
  </SectionCard>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { isApiError } from "@/api/request";
import SectionCard from "@/components/SectionCard/index.vue";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import type {
  AssistantDimensions,
  AssistantEmbeddingModel,
  AssistantRegion,
  AssistantServiceKey,
  AssistantSettings,
} from "@/types/website-assistant";
import { formatDateTime } from "@/utils";
import { hasPerm } from "@/utils/auth";
import {
  isValidBailianKey,
  isValidBailianWorkspace,
} from "@/views/website-assistant/assistant-helpers";

defineOptions({ name: "AssistantSettingsCard" });

const SERVICES: readonly AssistantServiceKey[] = ["assistant", "imports", "vectors"];

const { t } = useI18n();
const formRef = ref<FormInstance>();

const canManage = computed(() => hasPerm("website:ai-review:manage"));

const settings = ref<AssistantSettings | null>(null);
const loading = ref(false);
const loadError = ref("");
const saving = ref(false);
const checkingService = ref<AssistantServiceKey | null>(null);
const validationError = ref("");

const draft = reactive<{
  assistant: boolean;
  imports: boolean;
  vectors: boolean;
  workspace: string;
  region: AssistantRegion;
  model: AssistantEmbeddingModel;
  dimensions: AssistantDimensions;
  key: string;
}>({
  assistant: false,
  imports: false,
  vectors: false,
  workspace: "",
  region: "cn-beijing",
  model: "qwen3.7-text-embedding",
  dimensions: 1024,
  key: "",
});

let loadSeq = 0;

function syncFromServer(record: AssistantSettings) {
  draft.assistant = record.assistant;
  draft.imports = record.imports;
  draft.vectors = record.vectors;
  draft.workspace = record.workspace ?? "";
  draft.region = record.region;
  draft.model = record.model;
  draft.dimensions = record.dimensions;
  // 绝不把掩码回填到输入框
  draft.key = "";
  validationError.value = "";
}

const isDirty = computed(() => {
  const s = settings.value;
  if (!s) return false;
  return (
    draft.assistant !== s.assistant ||
    draft.imports !== s.imports ||
    draft.vectors !== s.vectors ||
    draft.workspace !== (s.workspace ?? "") ||
    draft.region !== s.region ||
    draft.model !== s.model ||
    draft.dimensions !== s.dimensions ||
    draft.key.length > 0
  );
});

const rules = computed<FormRules>(() => ({
  workspace: [
    {
      validator: (_rule, value: string, callback) => {
        const trimmed = String(value ?? "").trim();
        if (draft.vectors && !trimmed) {
          callback(new Error(t("websiteAssistant.settings.validation.workspaceRequired")));
          return;
        }
        if (trimmed && !isValidBailianWorkspace(trimmed)) {
          callback(new Error(t("websiteAssistant.settings.validation.workspaceInvalid")));
          return;
        }
        callback();
      },
      trigger: ["blur", "change"],
    },
  ],
  key: [
    {
      validator: (_rule, value: string, callback) => {
        const trimmed = String(value ?? "").trim();
        if (draft.vectors && !trimmed && !settings.value?.maskedKey) {
          callback(new Error(t("websiteAssistant.settings.validation.keyRequired")));
          return;
        }
        if (trimmed && !isValidBailianKey(trimmed)) {
          callback(new Error(t("websiteAssistant.settings.validation.keyInvalid")));
          return;
        }
        callback();
      },
      trigger: ["blur", "change"],
    },
  ],
}));

async function fetchSettings(options?: { preserveDirty?: boolean }) {
  if (options?.preserveDirty && (saving.value || checkingService.value || isDirty.value)) {
    return;
  }
  const seq = ++loadSeq;
  loading.value = true;
  loadError.value = "";
  try {
    const res = await websiteAssistantService.settings();
    if (seq !== loadSeq) return;
    if (options?.preserveDirty && (saving.value || checkingService.value || isDirty.value)) return;
    settings.value = res;
    syncFromServer(res);
  } catch (cause) {
    if (seq !== loadSeq) return;
    loadError.value = websiteErrorMessage(cause);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

async function handleSave() {
  const current = settings.value;
  if (!current || !canManage.value || saving.value) return;
  const ok = await formRef.value?.validate().catch(() => false);
  if (ok === false) return;

  const trimmedKey = draft.key.trim();
  if (trimmedKey && !isValidBailianKey(trimmedKey)) {
    validationError.value = t("websiteAssistant.settings.validation.keyInvalid");
    return;
  }

  saving.value = true;
  validationError.value = "";
  try {
    const updated = await websiteAssistantService.saveSettings({
      version: current.version,
      assistant: draft.assistant,
      imports: draft.imports,
      vectors: draft.vectors,
      workspace: draft.workspace.trim(),
      region: draft.region,
      model: draft.model,
      dimensions: draft.dimensions,
      ...(trimmedKey ? { key: trimmedKey } : {}),
    });
    settings.value = updated;
    syncFromServer(updated);
    formRef.value?.clearValidate();
    ElMessage.success(t("websiteAiReview.management.saved"));
  } catch (cause) {
    if (isApiError(cause) && (cause.status === 409 || cause.code === "CONFLICT")) {
      await fetchSettings();
      ElMessage.warning(t("websiteAiReview.management.conflictReloaded"));
    } else {
      const message = websiteErrorMessage(cause);
      validationError.value = message;
      ElMessage.error(message);
    }
  } finally {
    saving.value = false;
  }
}

async function handleCheckService(service: AssistantServiceKey) {
  if (!canManage.value || checkingService.value || saving.value) return;
  checkingService.value = service;
  try {
    const result = await websiteAssistantService.checkService(service);
    if (settings.value) {
      settings.value = {
        ...settings.value,
        checks: { ...settings.value.checks, [service]: result },
      };
    }
    if (result.ok) ElMessage.success(result.message);
    else ElMessage.error(result.message);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    checkingService.value = null;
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
