<template>
  <div class="relative flex flex-col gap-[6px]">
    <div
      v-if="activeSuggestion?.mode === 'replace'"
      class="whatsapp-composer__replace-popover"
      data-testid="whatsapp-suggestion-preview"
    >
      <div
        class="whatsapp-composer__suggestion-replace"
        data-testid="whatsapp-suggestion-replace"
      >
        {{ activeSuggestion.suggestion }}
      </div>
      <div class="flex flex-wrap items-baseline justify-between gap-x-[12px] gap-y-[4px]">
        <p
          v-if="activeSuggestion.zh"
          class="whatsapp-composer__suggestion-zh"
          data-testid="whatsapp-suggestion-zh"
        >
          {{ activeSuggestion.zh }}
        </p>
        <div class="ml-auto flex shrink-0 items-center gap-[8px] text-[11px] leading-[16px] text-faint select-none">
          <span class="whatsapp-composer__hint-pill">{{ $t("whatsapp.assistant.tabHint") }}</span>
          <span>{{ $t("whatsapp.assistant.escHint") }}</span>
        </div>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-[4px]" role="toolbar" :aria-label="$t('whatsapp.formatting.label')">
      <el-popover
        v-model:visible="emojiOpen"
        trigger="click"
        placement="top-start"
        :width="288"
      >
        <template #reference>
          <button
            type="button"
            class="whatsapp-composer__tool"
            :disabled="disabled"
            :aria-label="$t('whatsapp.emoji')"
            :title="$t('whatsapp.emoji')"
            @mousedown.prevent="rememberSelection"
          >
            <span class="text-[18px] leading-none" aria-hidden="true">😀</span>
          </button>
        </template>
        <div class="grid grid-cols-8 gap-[5px]" :aria-label="$t('whatsapp.emoji')">
          <button
            v-for="emoji in COMMON_EMOJIS"
            :key="emoji"
            type="button"
            class="grid place-items-center p-0 w-[30px] h-[30px] border-0 rounded-[4px] bg-transparent text-[22px] leading-none cursor-pointer hover:bg-[var(--el-fill-color)]"
            :aria-label="emoji"
            @mousedown.prevent
            @click="insertEmoji(emoji)"
          >
            {{ emoji }}
          </button>
        </div>
      </el-popover>
      <button
        v-for="format in ['bold', 'italic'] as const"
        :key="format"
        type="button"
        class="whatsapp-composer__tool"
        :class="{ 'is-active': formats[format] }"
        :disabled="disabled"
        :aria-pressed="formats[format]"
        :aria-label="$t(`whatsapp.formatting.${format}`)"
        :title="$t(`whatsapp.formatting.${format}`)"
        @mousedown.prevent
        @click="toggleFormat(format)"
      >
        <span :class="format === 'bold' ? 'font-bold' : 'italic font-serif'">{{ format === 'bold' ? 'B' : 'I' }}</span>
      </button>
      <button
        type="button"
        class="whatsapp-composer__tool"
        :disabled="disabled"
        :aria-label="$t('whatsapp.quickReply')"
        :title="$t('whatsapp.quickReply')"
        @mousedown.prevent="rememberSelection"
        @click="quickReplyOpen = true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linejoin="round"
          aria-hidden="true"
        ><path d="M20 4H4v13h4v4l5-4h7V4Z" /><path d="M7 8h10M7 12h7" /></svg>
      </button>
      <button
        type="button"
        class="whatsapp-composer__tool"
        :disabled="!canAttachImage || imageFull"
        :aria-label="$t('whatsapp.imageDraft.add')"
        :title="$t('whatsapp.imageDraft.add')"
        @click="pickImage"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linejoin="round"
          aria-hidden="true"
        ><rect
          x="3"
          y="5"
          width="18"
          height="14"
          rx="2"
        /><circle cx="9" cy="10" r="1.6" /><path d="m4 18 5-5 4 4 3-3 4 4" /></svg>
      </button>
      <button
        type="button"
        class="whatsapp-composer__tool"
        :disabled="!canAttachDocument || documentBusy"
        :aria-label="$t('whatsapp.documentDraft.add')"
        :aria-busy="documentBusy"
        :title="$t('whatsapp.documentDraft.addHint')"
        @click="pickDocument"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linejoin="round"
          aria-hidden="true"
        ><path d="M14 3H6v18h12V7l-4-4Z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></svg>
      </button>
      <button
        v-if="canUseVehicles"
        type="button"
        class="whatsapp-composer__tool"
        :disabled="disabled"
        :aria-label="$t('resource.vehicleModel')"
        :title="$t('resource.vehicleModel')"
        @click="emit('open-vehicle')"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M5 10 6.6 5.6A1 1 0 0 1 7.5 5h9a1 1 0 0 1 .9.6L19 10m-14 0h14l2 2v5H3v-5l2-2Z" />
          <path d="M5 17v2m14-2v2M6 13.5h2m8 0h2" />
        </svg>
      </button>
      <input
        ref="fileInput"
        type="file"
        class="hidden"
        :accept="IMAGE_ACCEPT"
        multiple
        @change="handleFileChange"
      />
      <input
        ref="documentInput"
        type="file"
        class="hidden"
        :accept="DOCUMENT_ACCEPT"
        @change="handleDocumentChange"
      />
      <div class="ml-auto flex flex-wrap items-center gap-[6px] pl-[4px]">
        <el-tooltip
          v-if="assistantTooltip"
          :content="assistantTooltip"
          placement="top"
        >
          <span class="inline-flex items-center gap-[6px]">
            <span class="text-[12px] text-muted select-none">{{ $t("whatsapp.assistant.label") }}</span>
            <el-switch
              size="small"
              :model-value="assistantEnabled"
              :loading="assistantSaving"
              :disabled="!canToggleAssistant || assistantSaving"
              :aria-label="$t('whatsapp.assistant.label')"
              @update:model-value="emit('toggle-assistant', Boolean($event))"
            />
          </span>
        </el-tooltip>
        <span v-else class="inline-flex items-center gap-[6px]">
          <span class="text-[12px] text-muted select-none">{{ $t("whatsapp.assistant.label") }}</span>
          <el-switch
            size="small"
            :model-value="assistantEnabled"
            :loading="assistantSaving"
            :disabled="!canToggleAssistant || assistantSaving"
            :aria-label="$t('whatsapp.assistant.label')"
            @update:model-value="emit('toggle-assistant', Boolean($event))"
          />
        </span>
      </div>
    </div>
    <p
      v-if="showUnavailableHint"
      class="m-0 text-[12px] leading-[18px] text-muted"
      data-testid="whatsapp-assistant-unavailable"
    >
      {{ $t("whatsapp.assistant.unavailable") }}
    </p>
    <div class="whatsapp-composer__box" :class="{ 'is-disabled': disabled }">
      <div v-if="$slots.attachments" class="px-[10px] pt-[10px]">
        <slot name="attachments" />
      </div>
      <div class="whatsapp-composer__editor-wrap relative">
        <div
          v-if="activeSuggestion?.mode === 'append'"
          ref="ghostRef"
          class="whatsapp-composer__ghost"
          aria-hidden="true"
          data-testid="whatsapp-suggestion-ghost"
        >
          <span class="block whitespace-pre-wrap break-words"><span ref="ghostPrefixRef" class="whatsapp-composer__ghost-prefix" /><span class="whatsapp-composer__ghost-text">{{ activeSuggestion.suggestion }}</span></span>
        </div>
        <div
          ref="editor"
          class="whatsapp-composer__editor"
          role="textbox"
          :contenteditable="!disabled"
          aria-multiline="true"
          :aria-disabled="disabled"
          :aria-label="$t('whatsapp.composerPlaceholder')"
          :data-placeholder="$t('whatsapp.composerPlaceholder')"
          :data-empty="!modelValue && !composing && !activeSuggestion"
          @focus="handleFocus"
          @input="handleInput"
          @scroll.passive="syncGhostScroll"
          @compositionstart="handleCompositionStart"
          @compositionend="handleCompositionEnd"
          @mouseup="handleSelectionUpdate"
          @keyup="handleSelectionUpdate"
          @blur="handleBlur"
          @keydown="handleKeydown"
          @paste.prevent="handlePaste"
          @drop.prevent
        />
      </div>
      <div
        class="whatsapp-composer__footer"
        :data-testid="activeSuggestion?.mode === 'append' ? 'whatsapp-suggestion-preview' : undefined"
      >
        <p
          v-if="activeSuggestion?.mode === 'append' && activeSuggestion.zh"
          class="whatsapp-composer__suggestion-zh"
          data-testid="whatsapp-suggestion-zh"
        >
          {{ activeSuggestion.zh }}
        </p>
        <div class="ml-auto flex shrink-0 items-center gap-[8px] select-none">
          <template v-if="activeSuggestion?.mode === 'append'">
            <span class="whatsapp-composer__hint-pill">{{ $t("whatsapp.assistant.tabHint") }}</span>
            <span class="text-[11px] leading-[16px] text-faint">{{ $t("whatsapp.assistant.escHint") }}</span>
          </template>
          <span
            class="text-[12px] leading-[18px] tabular-nums pointer-events-none"
            :class="modelValue.length > maxLength ? 'text-[var(--el-color-danger)]' : 'text-faint'"
          >{{ modelValue.length }} / {{ maxLength }}</span>
        </div>
      </div>
    </div>
    <p v-if="unseparated" class="m-0 text-[12px] leading-[18px] text-[var(--el-color-warning)]" role="status">
      {{ $t("whatsapp.formatting.needsSeparator") }}
    </p>
    <QuickReplyDialog v-model="quickReplyOpen" @insert="insertText" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import type { WhatsappSuggestionResult } from "@/types/whatsapp";
import { COMMON_EMOJIS } from "../emoji";
import { composerContent, composerFragment, isSelectionAtEnd } from "../composer-dom";
import { IMAGE_ACCEPT, namedClipboardImage } from "@/utils/image-file";
import { isCjk, isWord } from "../message-format";
import { DOCUMENT_ACCEPT } from "../document-draft";
import QuickReplyDialog from "./QuickReplyDialog.vue";

const props = withDefaults(defineProps<{
  modelValue: string;
  disabled: boolean;
  /** 可选图或粘贴图片生成草稿；发送仍由父组件点击“发送”触发。 */
  canAttachImage?: boolean;
  /** 草稿图片已达上限，不再打开选择框。 */
  imageFull?: boolean;
  /** 可选一个 PDF 文档生成草稿；由会话 canSendDocuments 决定。 */
  canAttachDocument?: boolean;
  canUseVehicles?: boolean;
  /** 文档上传中，暂不允许再次选择。 */
  documentBusy?: boolean;
  /** 当前登录身份的会话建议个人偏好。 */
  assistantEnabled?: boolean;
  /** 全局会话建议是否可用。 */
  assistantAvailable?: boolean;
  /** 会话建议状态是否已加载。 */
  assistantLoaded?: boolean;
  /** 个人开关保存中。 */
  assistantSaving?: boolean;
  /** 当前身份是否具备发送权限以修改会话建议开关。 */
  canToggleAssistant?: boolean;
  /** 当前草稿对应的回复预测预览，与编辑内容分离。 */
  suggestion?: WhatsappSuggestionResult | null;
}>(), {
  canAttachImage: false,
  imageFull: false,
  canAttachDocument: false,
  canUseVehicles: false,
  documentBusy: false,
  assistantEnabled: false,
  assistantAvailable: false,
  assistantLoaded: false,
  assistantSaving: false,
  canToggleAssistant: false,
  suggestion: null,
});
const emit = defineEmits<{
  "update:modelValue": [text: string];
  send: [];
  images: [files: File[]];
  document: [file: File];
  "open-vehicle": [];
  "toggle-assistant": [enabled: boolean];
  "suggestion-check": [trigger: "focus" | "input"];
  "suggestion-clear": [];
  "suggestion-accept": [nextText: string];
}>();
const maxLength = 4096;
const { t } = useI18n();
const editor = ref<HTMLElement>();
const ghostRef = ref<HTMLElement>();
const ghostPrefixRef = ref<HTMLElement>();
const fileInput = ref<HTMLInputElement>();
const documentInput = ref<HTMLInputElement>();
const formats = reactive({ bold: false, italic: false });
const emojiOpen = ref(false);
const quickReplyOpen = ref(false);
const composing = ref(false);
const isFocused = ref(false);
/** 格式与相邻文字之间缺少空格或标点，WhatsApp 不会显示该格式。 */
const unseparated = ref(false);
let savedRange: Range | undefined;
let lastValue = props.modelValue;

const activeSuggestion = computed(() => {
  const item = props.suggestion;
  if (!item || item.mode === "none" || !item.suggestion) return null;
  return item;
});
const showUnavailableHint = computed(() =>
  props.canToggleAssistant && props.assistantLoaded && !props.assistantAvailable && props.assistantEnabled,
);
const assistantTooltip = computed(() => {
  if (!props.canToggleAssistant) return t("whatsapp.assistant.noSendPermission");
  if (props.assistantLoaded && !props.assistantAvailable) return t("whatsapp.assistant.unavailable");
  return "";
});

function isCaretAtEnd() {
  // 空编辑器获得焦点时，浏览器可能还未建立选区。
  if (!lastValue) return true;
  return Boolean(editor.value && isSelectionAtEnd(editor.value, window.getSelection()));
}
function getComposerState() {
  const el = editor.value;
  const focused = Boolean(el && (isFocused.value || document.activeElement === el));
  return {
    draft: lastValue,
    isFocused: focused,
    isCaretAtEnd: focused && isCaretAtEnd(),
    isComposing: composing.value,
  };
}
function syncGhostContent() {
  if (!ghostPrefixRef.value || activeSuggestion.value?.mode !== "append") return;
  ghostPrefixRef.value.replaceChildren(composerFragment(props.modelValue));
  syncGhostScroll();
}
function syncGhostScroll() {
  if (!ghostRef.value || !editor.value) return;
  ghostRef.value.scrollTop = editor.value.scrollTop;
  if (editor.value.clientWidth > 0) {
    ghostRef.value.style.width = `${editor.value.clientWidth}px`;
  }
}
function rememberSelection() {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !editor.value?.contains(selection.anchorNode)) return;
  savedRange = selection.getRangeAt(0).cloneRange();
  formats.bold = document.queryCommandState("bold");
  formats.italic = document.queryCommandState("italic");
  if (isFocused.value && !isCaretAtEnd()) {
    emit("suggestion-clear");
  }
}
function handleFocus() {
  isFocused.value = true;
  rememberSelection();
  emit("suggestion-check", "focus");
}
function handleBlur() {
  isFocused.value = false;
  rememberSelection();
  emit("suggestion-clear");
}
function handleCompositionStart() {
  composing.value = true;
  emit("suggestion-clear");
}
function handleCompositionEnd() {
  composing.value = false;
  handleInput();
}
function handleSelectionUpdate() {
  rememberSelection();
  if (isFocused.value && !isCaretAtEnd()) emit("suggestion-clear");
}
function placeCaretAtEnd() {
  const el = editor.value;
  if (!el) return;
  const selection = window.getSelection();
  if (!selection) return;
  el.focus();
  isFocused.value = true;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
  savedRange = range.cloneRange();
}
function focus() {
  const el = editor.value;
  if (!el) return;
  const selection = window.getSelection();
  if (!selection) return;
  // 光标仍在编辑器内时不重设选区，否则浏览器会丢掉已开启但尚未输入的粗体/斜体。
  if (document.activeElement === el && selection.rangeCount && el.contains(selection.anchorNode)) return;
  el.focus();
  const range = savedRange && el.contains(savedRange.commonAncestorContainer) ? savedRange : document.createRange();
  if (range !== savedRange) { range.selectNodeContents(el); range.collapse(false); }
  selection.removeAllRanges(); selection.addRange(range);
}
/** 连续汉字不是单词，按选中范围保留。 */
const isSnapWord = (char: string) => isWord(char) && !isCjk(char);
/** WhatsApp 只能整词加格式，选中部分拉丁单词时先扩展到单词边界，使编辑器显示与发送一致。 */
function snapSelectionToWords() {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  const { startContainer, endContainer } = range;
  let { startOffset, endOffset } = range;
  const startText = startContainer.nodeType === 3 ? startContainer.nodeValue ?? "" : "";
  if (isSnapWord(startText[startOffset] ?? "")) while (startOffset > 0 && isSnapWord(startText[startOffset - 1]!)) startOffset--;
  const endText = endContainer.nodeType === 3 ? endContainer.nodeValue ?? "" : "";
  if (isSnapWord(endText[endOffset - 1] ?? "")) while (endOffset < endText.length && isSnapWord(endText[endOffset]!)) endOffset++;
  if (startOffset === range.startOffset && endOffset === range.endOffset) return;
  range.setStart(startContainer, startOffset); range.setEnd(endContainer, endOffset);
  selection.removeAllRanges(); selection.addRange(range);
}
function toggleFormat(format: "bold" | "italic") {
  if (props.disabled) return;
  focus(); snapSelectionToWords(); document.execCommand(format); rememberSelection(); handleInput();
}
function handleInput() {
  if (composing.value || !editor.value) return;
  const { text, unseparated: gap } = composerContent(editor.value);
  if (text.length > 4096) {
    editor.value.replaceChildren(composerFragment(lastValue)); savedRange = undefined; focus();
    emit("suggestion-clear");
    ElMessage.warning(t("whatsapp.formatting.tooLong", { max: 4096 })); return;
  }
  lastValue = text; unseparated.value = gap; emit("update:modelValue", text); rememberSelection();
  emit("suggestion-check", "input");
}
function insertText(text: string) {
  if (props.disabled) return;
  focus();
  const safe = document.createElement("div"); safe.append(composerFragment(text));
  document.execCommand("insertHTML", false, safe.innerHTML); handleInput();
}
function insertEmoji(emoji: string) { insertText(emoji); emojiOpen.value = false; }
/** 剪贴板含图片时按顺序追加到图片草稿，不改动文字；普通文本保持原行为。 */
function handlePaste(event: ClipboardEvent) {
  if (props.disabled) return;
  const images = [...event.clipboardData?.files ?? []].filter((file) => file.type.startsWith("image/"));
  if (images.length && props.canAttachImage) { emit("images", images.map(namedClipboardImage)); return; }
  document.execCommand("insertText", false, event.clipboardData?.getData("text/plain") ?? ""); handleInput();
}
function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...input.files ?? []];
  // 清空以便再次选择同一文件。
  input.value = "";
  if (files.length && props.canAttachImage) emit("images", files);
}
function acceptActiveSuggestion() {
  const item = activeSuggestion.value;
  if (!item || !editor.value || props.disabled) return false;
  const nextText = item.mode === "append" ? `${props.modelValue}${item.suggestion}` : item.suggestion;
  if (nextText.length > maxLength) {
    emit("suggestion-clear");
    ElMessage.warning(t("whatsapp.formatting.tooLong", { max: maxLength }));
    return true;
  }
  editor.value.replaceChildren(composerFragment(nextText));
  lastValue = nextText;
  unseparated.value = composerContent(editor.value).unseparated;
  placeCaretAtEnd();
  emit("suggestion-accept", nextText);
  emit("update:modelValue", nextText);
  return true;
}
function handleKeydown(event: KeyboardEvent) {
  if (event.isComposing || composing.value) return;
  if (event.key === "Tab" && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (activeSuggestion.value) {
      event.preventDefault();
      acceptActiveSuggestion();
    }
    return;
  }
  if (event.key === "Escape") {
    if (activeSuggestion.value) {
      event.preventDefault();
      event.stopPropagation();
      emit("suggestion-clear");
    }
    return;
  }
  if (event.ctrlKey || event.metaKey) {
    if (event.key === "Enter") { event.preventDefault(); emit("suggestion-clear"); emit("send"); }
    else if (["b", "i"].includes(event.key.toLowerCase())) { event.preventDefault(); toggleFormat(event.key.toLowerCase() === "b" ? "bold" : "italic"); }
  }
}
watch(() => props.modelValue, (text) => {
  if (text === lastValue || !editor.value) return;
  editor.value.replaceChildren(composerFragment(text)); lastValue = text; savedRange = undefined;
  // 外部正文按 WhatsApp 规则解析，只会生成可识别的格式。
  unseparated.value = false;
  emit("suggestion-clear");
  if (!text) { formats.bold = false; formats.italic = false; }
});
watch(() => props.disabled, (disabled) => {
  if (disabled) emit("suggestion-clear");
});
watch(
  [activeSuggestion, () => props.modelValue],
  () => { syncGhostContent(); },
  { flush: "post" },
);
onMounted(() => {
  editor.value?.replaceChildren(composerFragment(props.modelValue));
  document.addEventListener("selectionchange", rememberSelection);
});
onBeforeUnmount(() => document.removeEventListener("selectionchange", rememberSelection));
function pickImage() {
  if (props.canAttachImage && !props.imageFull) fileInput.value?.click();
}
function pickDocument() {
  if (props.canAttachDocument && !props.documentBusy) documentInput.value?.click();
}
function handleDocumentChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (file && props.canAttachDocument) emit("document", file);
}
defineExpose({ focus, pickImage, getComposerState });
</script>

<style scoped lang="scss">
.whatsapp-composer__tool {
  @apply grid place-items-center box-border w-[36px] h-[30px] p-0 rounded-[5px] border-solid border-[1px] border-[var(--el-border-color)] bg-[var(--el-bg-color)] text-[14px] text-[var(--el-text-color-regular)] cursor-pointer;
  &:hover, &.is-active { border-color: var(--el-color-primary); color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
  &:disabled { opacity: .4; cursor: not-allowed; }
  &:focus-visible { outline: 2px solid var(--el-color-primary); }
}
// 图片草稿与文字共用一个输入框，边框和聚焦状态由外层承载。
.whatsapp-composer__box {
  @apply relative box-border rounded-[8px] border-solid border-[1px] border-[var(--el-border-color)] bg-[var(--el-bg-color)];
  &:focus-within { border-color: var(--el-color-primary); }
  &.is-disabled { background: var(--el-disabled-bg-color); }
}
.whatsapp-composer__editor-wrap {
  @apply relative;
}
.whatsapp-composer__editor,
.whatsapp-composer__ghost {
  @apply box-border min-h-[56px] max-h-[156px] px-[10px] pt-[7px] pb-[4px] text-[14px] leading-[22px];
}
.whatsapp-composer__ghost {
  @apply absolute inset-0 overflow-hidden pointer-events-none select-none;
}
.whatsapp-composer__ghost-prefix {
  visibility: hidden;
}
.whatsapp-composer__ghost-text {
  color: var(--el-text-color-placeholder);
}
.whatsapp-composer__editor {
  @apply relative overflow-y-auto bg-transparent whitespace-pre-wrap break-words;
  &:focus { outline: none; }
  &[aria-disabled="true"] { color: var(--el-disabled-text-color); }
  &[data-empty="true"]::before { content: attr(data-placeholder); position: absolute; pointer-events: none; color: var(--el-text-color-placeholder); font-weight: normal; font-style: normal; }
}
// 固定底部状态行：py-[4px] + 最大项高 20px = 28px，无建议、带 Tab 提示或单行译文时高度恒定为 28px。
.whatsapp-composer__footer {
  @apply box-border flex flex-wrap items-center justify-between gap-x-[10px] gap-y-[2px] min-h-[28px] px-[10px] py-[4px];
}
// replace 模式以浮层停靠在编辑区上方，不改变输入框高度与消息区滚动位置。
.whatsapp-composer__replace-popover {
  @apply absolute left-0 right-0 flex flex-col gap-[4px] max-h-[168px] overflow-y-auto px-[12px] py-[8px] rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] bg-[var(--content-bg)];
  bottom: calc(100% + 6px);
  z-index: var(--el-index-normal);
  box-shadow: var(--card-shadow-hover);
}
.whatsapp-composer__suggestion-replace {
  @apply whitespace-pre-wrap break-words text-[13.5px] leading-[20px] text-strong;
}
.whatsapp-composer__suggestion-zh {
  @apply m-0 min-w-0 flex-1 whitespace-pre-wrap break-words text-[12px] leading-[18px] text-[var(--el-text-color-secondary)];
}
.whatsapp-composer__hint-pill {
  @apply box-border inline-flex items-center h-[20px] px-[6px] rounded-[4px] border border-solid border-[var(--el-border-color-lighter)] bg-[var(--surface-muted)] text-[11px] leading-none text-muted;
}
</style>
