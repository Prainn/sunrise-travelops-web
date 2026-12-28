<template>
  <el-button
    v-if="canUse"
    text
    type="primary"
    native-type="button"
    class="px-2!"
    :aria-label="buttonLabel"
    :title="$t('languageTools.title')"
    @click="open"
  >
    {{ buttonLabel }}
  </el-button>
  <AppDialog
    v-model="visible"
    append-to-body
    destroy-on-close
    :size="isEmail ? 'xl' : 'lg'"
    :title="$t('languageTools.title')"
  >
    <div v-loading="loading" class="min-h-20">
      <el-alert
        v-if="loadError"
        class="w-fit! max-w-full [overflow-wrap:anywhere]"
        :title="loadError"
        type="error"
        :closable="false"
      />
      <el-alert
        v-else-if="!loading && !available && !result && !numberReview && !running"
        :title="$t(fromReply ? 'languageTools.emailDisabled' : 'languageTools.disabled')"
        type="info"
        :closable="false"
      />
      <template v-else>
        <el-tabs v-if="!fromReply" v-model="mode">
          <el-tab-pane
            name="translate"
            :disabled="running || !tools.translationEnabled"
            :label="$t('languageTools.translate')"
          />
          <el-tab-pane name="polish" :disabled="running || !tools.polishEnabled" :label="$t('languageTools.polish')" />
          <el-tab-pane name="email" :disabled="running || !tools.polishEnabled" :label="$t('languageTools.email')" />
        </el-tabs>
        <div class="min-h-8 flex items-center">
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
          <p v-else class="m-0 text-sm leading-8 text-muted">
            {{ $t(isEmail ? "languageTools.emailHint" : "languageTools.polishHint") }}
          </p>
        </div>
        <div
          class="mt-3 grid grid-cols-1 gap-4"
          :class="isEmail ? 'lg:grid-cols-[minmax(280px,1fr)_minmax(0,2.3fr)]' : 'md:grid-cols-2'"
        >
          <div class="min-w-0">
            <div class="mb-2 font-medium">
              {{ $t("languageTools.input") }}
            </div>
            <el-input
              v-model="input"
              type="textarea"
              :rows="isEmail ? 8 : 10"
              :class="{ 'email-source': isEmail }"
              :readonly="running"
              :maxlength="MAX_AI_INPUT_CHARS"
              :count-graphemes="countInputChars"
              :aria-invalid="tooLong"
              :aria-describedby="tooLong ? errorId : undefined"
              show-word-limit
              :aria-label="$t('languageTools.input')"
              :placeholder="$t(isEmail ? 'languageTools.emailPlaceholder' : 'languageTools.placeholder')"
            />
          </div>
          <div class="min-w-0">
            <div class="mb-2 font-medium">
              {{ $t(numberReview ? "languageTools.reviewTitle" : isEmail ? "languageTools.preview" : "common.result") }}
              <span v-if="resolvedDirection" class="ml-2 text-sm text-muted">{{ $t(`languageTools.${resolvedDirection}`) }}</span>
            </div>
            <div
              v-if="numberReview && !copyText"
              role="region"
              tabindex="0"
              :aria-label="$t('languageTools.reviewTitle')"
              :aria-describedby="errorId"
              class="max-h-[42dvh] overflow-auto overscroll-contain whitespace-pre-wrap [overflow-wrap:anywhere] border border-solid border-[var(--el-border-color)] rounded-[var(--control-radius)] p-3 text-sm leading-relaxed"
              @copy.prevent
            >
              {{ numberReview.preview }}
            </div>
            <div
              v-else-if="isEmail"
              class="flex flex-col min-h-[340px] lg:h-[clamp(340px,52dvh,640px)] lg:overflow-auto lg:overscroll-contain bg-white text-[#111111] rounded-[var(--control-radius)] border border-solid border-[var(--el-border-color)] p-4"
              tabindex="0"
              role="region"
              :aria-label="$t('languageTools.preview')"
              @keydown.meta.a.exact.prevent.stop="selectEmailBody"
              @keydown.ctrl.a.exact.prevent.stop="selectEmailBody"
              @copy="handlePreviewCopy"
            >
              <div
                class="whitespace-pre-wrap [overflow-wrap:anywhere] shrink-0 mb-[20px] text-sm leading-relaxed"
                :class="{ 'text-[#606266] flex-1': !copyText }"
                aria-live="polite"
              >
                <div
                  v-if="copyText"
                  ref="emailPreview"
                  class="email-preview"
                  lang="en"
                >
                  <template v-for="(block, index) in emailBlocks" :key="index">
                    <p v-if="block.tag === 'p'">
                      <br v-if="!block.line.bold && !block.line.text">
                      <template v-else>
                        <strong v-if="block.line.bold">{{ block.line.bold }}</strong>{{ block.line.text }}
                      </template>
                    </p>
                    <component :is="block.tag" v-else>
                      <li v-for="(line, item) in block.lines" :key="item">
                        <strong v-if="line.bold">{{ line.bold }}</strong>{{ line.text }}
                      </li>
                    </component>
                  </template>
                </div>
                <template v-else-if="running">
                  {{ $t("languageTools.running") }}
                </template>
              </div>
              <div
                v-if="tools.signature"
                class="shrink-0"
                :aria-label="$t('mail.signature')"
                role="group"
              >
                <MailSignature :card="tools.signature" />
              </div>
              <el-alert
                v-else
                type="warning"
                :closable="false"
                :title="$t('mail.noEnglishName')"
              />
            </div>
            <el-input
              v-else
              :model-value="copyText"
              type="textarea"
              :rows="10"
              readonly
              :aria-label="$t('common.result')"
              :placeholder="running ? $t('languageTools.running') : ''"
            />
          </div>
        </div>
        <el-alert
          v-if="numberReview || tooLong || error"
          :id="errorId"
          class="mt-3! [overflow-wrap:anywhere]"
          :class="{ 'w-fit! max-w-full': !numberReview }"
          :type="numberReview?.kind === 'format' ? 'warning' : 'error'"
          :closable="false"
        >
          <span class="block text-xs leading-relaxed text-strong">
            <template v-if="numberReview?.kind === 'unverified'">
              {{ $t("languageTools.unverifiedHint") }}
            </template>
            <template v-else-if="numberReview">
              {{ $t(numberReview.kind === "format" ? "languageTools.formatHint" : "languageTools.reviewHint") }}
              <span v-if="numberReview.missing" class="block">
                {{ $t("languageTools.unmatchedSource", { values: numberReview.missing }) }}
                {{ numberReview.missingMore ? $t("languageTools.moreDifferences", { count: numberReview.missingMore }) : "" }}
              </span>
              <span v-if="numberReview.extra" class="block">
                {{ $t("languageTools.unmatchedResult", { values: numberReview.extra }) }}
                {{ numberReview.extraMore ? $t("languageTools.moreDifferences", { count: numberReview.extraMore }) : "" }}
              </span>
            </template>
            <template v-else>
              {{ tooLong ? $t("languageTools.tooLong", { limit: MAX_AI_INPUT_CHARS }) : error }}
            </template>
          </span>
        </el-alert>
        <el-checkbox
          v-if="numberReview?.kind === 'format'"
          v-model="isFormatConfirmed"
          class="mt-2 h-auto! min-h-7 whitespace-normal!"
          :aria-describedby="errorId"
          @change="setCopyStatus()"
        >
          {{ $t("languageTools.confirmFormat") }}
        </el-checkbox>
      </template>
    </div>
    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2">
        <span class="mr-auto text-sm text-strong" role="status">{{ copyStatus ? $t(copyStatus) : "" }}</span>
        <el-button native-type="button" :disabled="running || !input" @click="input = ''">
          {{ $t("languageTools.clear") }}
        </el-button>
        <el-button
          native-type="button"
          class="ml-0!"
          :disabled="!copyText"
          @click="copyResult"
        >
          {{ $t(isEmail ? "languageTools.copyBody" : "languageTools.copy") }}
        </el-button>
        <el-button
          v-if="canUse"
          native-type="button"
          type="primary"
          class="ml-0!"
          :loading="running"
          :disabled="loading || tooLong || !enabled || !input.trim()"
          @click="generate"
        >
          {{ $t(running ? "languageTools.running" : result || numberReview ? "languageTools.again" : `languageTools.${mode}`) }}
        </el-button>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useTimeoutFn } from "@vueuse/core";
import AppDialog from "@/components/AppDialog/index.vue";
import MailSignature from "@/views/mail-inbox/MailSignature.vue";
import { languageToolsService } from "@/services/language-tools.service";
import { websiteErrorMessage } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type { LanguageDirection, LanguageMode, LanguageTaskResult, LanguageTools as ToolSettings } from "@/types/language-tools";
import { countInputChars, MAX_AI_INPUT_CHARS } from "@/utils/ai-input";
import { recordClientOperation } from "@/utils/client-operation-log";
import { hasPerm } from "@/utils/auth";
import { copyEmailBody, formatEmailBody } from "./email-body";

const props = defineProps<{ emailBody?: string }>();
const DIRECTIONS = ["auto", "zh-en", "en-zh"] as const;
const { t } = useI18n();
const user = useUserStore();
const visible = ref(false);
const loading = ref(false);
const tools = ref<ToolSettings>({ translationEnabled: false, polishEnabled: false, signature: null });
const mode = ref<LanguageMode>("translate");
const direction = ref<LanguageDirection>("auto");
const input = ref("");
const result = ref("");
const numberReview = ref<LanguageTaskResult["numberReview"]>(null);
const isFormatConfirmed = ref(false);
const resolvedDirection = ref("");
const tooLong = computed(() => countInputChars(input.value) > MAX_AI_INPUT_CHARS);
const running = ref(false);
const copyStatus = ref("");
const copyTimer = useTimeoutFn(() => { copyStatus.value = ""; }, 2000, { immediate: false });
const errorId = useId();
const error = ref("");
const loadError = ref("");
let lastDraft: string | undefined;
let session = 0;
let loadSeq = 0;
let requestId = "";
let resultId: string | undefined;

const canUse = computed(() => hasPerm("website:ai-review:submit"));
const fromReply = computed(() => props.emailBody !== undefined);
const buttonLabel = computed(() => t(fromReply.value ? "languageTools.email" : "languageTools.button"));
const isEmail = computed(() => mode.value === "email");
const copyText = computed(() => {
  const review = numberReview.value;
  const text = review?.kind === "format" && isFormatConfirmed.value ? review.preview : result.value;
  if (!isEmail.value) return text;
  const name = tools.value.signature?.name;
  // The reply editor already appends the current sender's signature.
  return name && text.endsWith("\n" + name) ? text.slice(0, -name.length).trimEnd() : text;
});
const emailPreview = ref<HTMLDivElement>();
const emailBlocks = computed(() => formatEmailBody(copyText.value));
const available = computed(() => tools.value.polishEnabled || (!fromReply.value && tools.value.translationEnabled));
const enabled = computed(() => mode.value === "translate" ? tools.value.translationEnabled : tools.value.polishEnabled);

watch([input, mode, direction], resetResult, { flush: "sync" });
watch(visible, () => { isFormatConfirmed.value = false; }, { flush: "sync" });
watch([() => user.userInfo.identityId, canUse], resetSession, { flush: "sync" });
onBeforeUnmount(resetSession);

function resetResult() {
  requestId = "";
  error.value = "";
  result.value = "";
  resultId = undefined;
  numberReview.value = null;
  isFormatConfirmed.value = false;
  setCopyStatus();
  resolvedDirection.value = "";
}

function resetSession() {
  lastDraft = undefined;
  session++;
  loadSeq++;
  visible.value = false;
  running.value = false;
  input.value = "";
  mode.value = "translate";
  direction.value = "auto";
  tools.value = { translationEnabled: false, polishEnabled: false, signature: null };
  resetResult();
}

async function open() {
  if (props.emailBody !== undefined && !running.value) {
    mode.value = "email";
    if (props.emailBody !== lastDraft) {
      lastDraft = props.emailBody;
      input.value = props.emailBody;
    }
  }
  visible.value = true;
  setCopyStatus();
  const seq = ++loadSeq;
  loading.value = true;
  loadError.value = "";
  try {
    const flags = await languageToolsService.availability();
    if (seq !== loadSeq) return;
    tools.value = flags;
    if (!running.value && !enabled.value && !result.value && !numberReview.value && available.value) {
      mode.value = flags.translationEnabled ? "translate" : "polish";
    }
  } catch (cause) {
    if (seq === loadSeq) {
      tools.value = { translationEnabled: false, polishEnabled: false, signature: null };
      loadError.value = websiteErrorMessage(cause);
    }
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

async function generate() {
  if (!canUse.value || loading.value || running.value || !input.value.trim() || !enabled.value) return;
  if (tooLong.value) return;
  const current = session;
  running.value = true;
  result.value = "";
  resultId = undefined;
  numberReview.value = null;
  isFormatConfirmed.value = false;
  resolvedDirection.value = "";
  error.value = "";
  setCopyStatus();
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
          resultId = id;
          result.value = task.result;
          resolvedDirection.value = task.sourceLanguage === "zh" ? "zh-en" : mode.value === "translate" ? "en-zh" : "en-en";
        } else if (task.status === "failed" && task.numberReview) {
          resultId = id;
          numberReview.value = task.numberReview;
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

function setCopyStatus(status = "") {
  copyTimer.stop();
  copyStatus.value = status;
  if (status === "languageTools.copied" || status === "languageTools.copiedPlain") copyTimer.start();
}

function selectEmailBody() {
  if (emailPreview.value) window.getSelection()?.selectAllChildren(emailPreview.value);
}

function handlePreviewCopy(event: ClipboardEvent) {
  const body = emailPreview.value;
  const selection = window.getSelection();
  if (!body || !event.clipboardData || selection?.rangeCount !== 1) return;
  // 全选时沿用「复制正文」的格式，避免浏览器带入页面样式和额外空行。局部选区仍由浏览器复制。
  const range = selection.getRangeAt(0);
  if (range.startContainer !== body || range.startOffset !== 0 ||
      range.endContainer !== body || range.endOffset !== body.childNodes.length) return;
  event.clipboardData.setData("text/plain", copyText.value);
  event.clipboardData.setData("text/html", body.innerHTML);
  event.preventDefault();
  recordClientOperation({ action: "copy", value: "language-result", recordId: resultId, result: "unknown" });
  setCopyStatus("languageTools.copied");
}

async function copyResult() {
  const text = copyText.value;
  const recordId = resultId;
  const current = session;
  if (!text) return;
  try {
    setCopyStatus();
    let status = "languageTools.copied";
    if (isEmail.value) status = await copyEmailBody(text, emailPreview.value?.innerHTML ?? "");
    else await navigator.clipboard.writeText(text);
    if (current === session) recordClientOperation({ action: "copy", value: "language-result", recordId, result: "success" });
    if (current === session && copyText.value === text) setCopyStatus(status);
  } catch {
    if (current === session) recordClientOperation({ action: "copy", value: "language-result", recordId, result: "failure" });
    if (current === session && copyText.value === text) setCopyStatus("languageTools.copyFailed");
  }
}
</script>

<style scoped lang="scss">
.email-preview {
  p, ul, ol { margin: 0; }
  ul, ol { padding-left: 2em; }
  ul { list-style: disc; }
  ol { list-style: decimal; }
}

@media (min-width: 1024px) {
  .email-source :deep(.el-textarea__inner) {
    height: clamp(340px, 52dvh, 640px);
    resize: none;
  }
}
</style>
