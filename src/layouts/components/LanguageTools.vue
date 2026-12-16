<template>
  <el-button
    v-if="canUse"
    text
    type="primary"
    native-type="button"
    class="px-2!"
    :aria-label="$t('languageTools.title')"
    :title="$t('languageTools.title')"
    @click="open"
  >
    {{ $t("languageTools.button") }}
  </el-button>
  <AppDialog
    v-model="visible"
    append-to-body
    destroy-on-close
    size="lg"
    :title="$t('languageTools.title')"
  >
    <div v-loading="loading" class="min-h-20">
      <el-alert
        v-if="loadError"
        :title="loadError"
        type="error"
        :closable="false"
      />
      <el-alert
        v-else-if="!loading && !available && !result && !running"
        :title="$t('languageTools.disabled')"
        type="info"
        :closable="false"
      />
      <template v-else>
        <el-tabs v-model="mode">
          <el-tab-pane
            name="translate"
            :disabled="running || !tools.translationEnabled"
            :label="$t('languageTools.translate')"
          />
          <el-tab-pane name="polish" :disabled="running || !tools.polishEnabled" :label="$t('languageTools.polish')" />
        </el-tabs>
        <el-radio-group
          v-if="mode === 'translate'"
          v-model="direction"
          :disabled="running"
          :aria-label="$t('languageTools.direction')"
        >
          <el-radio v-for="option in DIRECTIONS" :key="option" :value="option">
            {{ $t(`languageTools.${option}`) }}
          </el-radio>
        </el-radio-group>
        <p v-else class="text-sm leading-8 text-muted">
          {{ $t("languageTools.polishHint") }}
        </p>
        <div class="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div class="min-w-0">
            <div class="mb-2 font-medium">
              {{ $t("languageTools.input") }}
            </div>
            <el-input
              v-model="input"
              type="textarea"
              :rows="10"
              :readonly="running"
              :maxlength="16000"
              show-word-limit
              :aria-label="$t('languageTools.input')"
              :placeholder="$t('languageTools.placeholder')"
            />
          </div>
          <div class="min-w-0">
            <div class="mb-2 font-medium">
              {{ $t("languageTools.result") }}
              <span v-if="resolvedDirection" class="ml-2 text-sm text-muted">{{ $t(`languageTools.${resolvedDirection}`) }}</span>
            </div>
            <el-input
              :model-value="result"
              type="textarea"
              :rows="10"
              readonly
              :aria-label="$t('languageTools.result')"
              :placeholder="running ? $t('languageTools.running') : ''"
            />
          </div>
        </div>
        <p class="mt-2 text-xs text-muted">
          {{ $t("languageTools.notice") }}
        </p>
        <el-alert
          v-if="error"
          class="mt-2"
          :title="error"
          type="error"
          :closable="false"
        />
      </template>
    </div>
    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2">
        <span class="mr-auto text-sm" role="status">{{ copyStatus ? $t(copyStatus) : "" }}</span>
        <el-button native-type="button" :disabled="running || !input" @click="input = ''">
          {{ $t("languageTools.clear") }}
        </el-button>
        <el-button
          native-type="button"
          class="ml-0!"
          :disabled="!result"
          @click="copyResult"
        >
          {{ $t("languageTools.copy") }}
        </el-button>
        <el-button
          v-if="canUse"
          native-type="button"
          type="primary"
          class="ml-0!"
          :loading="running"
          :disabled="loading || !enabled || !input.trim()"
          @click="generate"
        >
          {{ $t(running ? "languageTools.running" : result ? "languageTools.again" : `languageTools.${mode}`) }}
        </el-button>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import { languageToolsService } from "@/services/language-tools.service";
import { websiteErrorMessage } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type { LanguageDirection, LanguageMode } from "@/types/language-tools";
import { hasPerm } from "@/utils/auth";

const DIRECTIONS = ["auto", "zh-en", "en-zh"] as const;
const { t } = useI18n();
const user = useUserStore();
const visible = ref(false);
const loading = ref(false);
const tools = ref({ translationEnabled: false, polishEnabled: false });
const mode = ref<LanguageMode>("translate");
const direction = ref<LanguageDirection>("auto");
const input = ref("");
const result = ref("");
const resolvedDirection = ref("");
const running = ref(false);
const copyStatus = ref("");
const error = ref("");
const loadError = ref("");
let session = 0;
let loadSeq = 0;
let requestId = "";

const canUse = computed(() => hasPerm("website:ai-review:submit"));
const available = computed(() => tools.value.translationEnabled || tools.value.polishEnabled);
const enabled = computed(() => mode.value === "translate" ? tools.value.translationEnabled : tools.value.polishEnabled);

watch([input, mode, direction], resetResult, { flush: "sync" });
watch([() => user.userInfo.identityId, canUse], resetSession, { flush: "sync" });
onBeforeUnmount(resetSession);

function resetResult() {
  requestId = "";
  error.value = "";
  result.value = "";
  copyStatus.value = "";
  resolvedDirection.value = "";
}

function resetSession() {
  session++;
  loadSeq++;
  visible.value = false;
  running.value = false;
  input.value = "";
  mode.value = "translate";
  direction.value = "auto";
  tools.value = { translationEnabled: false, polishEnabled: false };
  resetResult();
}

async function open() {
  visible.value = true;
  copyStatus.value = "";
  const seq = ++loadSeq;
  loading.value = true;
  loadError.value = "";
  try {
    const flags = await languageToolsService.availability();
    if (seq !== loadSeq) return;
    tools.value = flags;
    if (!running.value && !enabled.value && !result.value && available.value) {
      mode.value = flags.translationEnabled ? "translate" : "polish";
    }
  } catch (cause) {
    if (seq === loadSeq) {
      tools.value = { translationEnabled: false, polishEnabled: false };
      loadError.value = websiteErrorMessage(cause);
    }
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

async function generate() {
  if (!canUse.value || loading.value || running.value || !input.value.trim() || !enabled.value) return;
  const current = session;
  running.value = true;
  result.value = "";
  resolvedDirection.value = "";
  error.value = "";
  copyStatus.value = "";
  try {
    // 网络中断时复用同一请求号，避免重试产生额外费用。
    requestId ||= crypto.randomUUID();
    const { id } = await languageToolsService.submit({
      requestId,
      mode: mode.value,
      direction: mode.value === "translate" ? direction.value : "auto",
      input: input.value,
    });
    const deadline = Date.now() + 185000;
    while (current === session) {
      const task = await languageToolsService.result(id);
      if (current !== session) return;
      if (task.status !== "running") {
        requestId = "";
        if (task.status === "completed" && task.result) {
          result.value = task.result;
          resolvedDirection.value = task.sourceLanguage === "zh" ? "zh-en" : mode.value === "polish" ? "en-en" : "en-zh";
        } else {
          error.value = task.failure || t("common.loadFailed");
        }
        return;
      }
      if (Date.now() >= deadline) {
        error.value = t("languageTools.timeout");
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  } catch (cause) {
    if (current === session) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === session) running.value = false;
  }
}

async function copyResult() {
  const text = result.value;
  const current = session;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    if (current === session && result.value === text) copyStatus.value = "languageTools.copied";
  } catch {
    if (current === session && result.value === text) copyStatus.value = "languageTools.copyFailed";
  }
}
</script>
