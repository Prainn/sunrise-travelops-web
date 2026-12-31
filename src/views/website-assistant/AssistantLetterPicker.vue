<template>
  <AppDialog
    :model-value="true"
    :title="$t('websiteAssistant.form.pickLetter')"
    size="lg"
    append-to-body
    modal-class="use-app-theme"
    @update:model-value="emit('close')"
    @opened="selectPreset"
  >
    <div class="flex flex-col gap-3 text-sm text-strong leading-5 [overflow-wrap:anywhere]">
      <div v-if="sources.length > 1">
        <label :for="sourceId" class="mb-1 block font-600">{{ $t("websiteAssistant.form.myMessages") }}</label>
        <el-select
          :id="sourceId"
          v-model="messageId"
          popper-class="use-app-theme"
          autocomplete="new-password"
          @change="selection = ''"
        >
          <el-option
            v-for="source in sources"
            :key="source.id"
            :value="source.id"
            :label="messageLabel(source)"
          />
        </el-select>
      </div>
      <div>
        <div class="mb-1 flex flex-wrap items-center justify-between gap-1">
          <label :for="inputId" class="font-600">{{ $t("websiteAssistant.form.selectInMessage") }}</label>
          <el-button link type="primary" @click="selectRange(0, active.text.length)">
            {{ $t("websiteAssistant.form.wholeMessage") }}
          </el-button>
        </div>
        <el-input
          :id="inputId"
          :key="active.id"
          ref="input"
          :model-value="active.text"
          type="textarea"
          :rows="7"
          readonly
          @select="readSelection"
          @click="readSelection"
          @keyup="readSelection"
          @selectionchange="readSelection"
        />
        <div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span role="status">{{ $t("websiteAssistant.form.selectedChars", { count: selection.length, total: active.text.length }) }}</span>
          <el-button
            v-if="location"
            type="primary"
            link
            @click="selectRange(location.start, location.end)"
          >
            {{ $t("websiteAssistant.form.locateOriginal") }}
          </el-button>
          <el-button
            v-if="range && range.start > 0"
            link
            type="primary"
            @click="selectRange(0, range.end)"
          >
            {{ $t("websiteAssistant.form.toStart") }}
          </el-button>
          <el-button
            v-if="range && range.end < active.text.length"
            link
            type="primary"
            @click="selectRange(range.start, active.text.length)"
          >
            {{ $t("websiteAssistant.form.toEnd") }}
          </el-button>
          <span v-if="location && location.end < active.text.length">
            {{ $t("websiteAssistant.form.moreAfter", { count: active.text.length - location.end }) }}
          </span>
        </div>
      </div>
      <div v-if="active.excerpts.length" class="flex flex-wrap gap-2 items-center">
        <span>{{ $t("websiteAssistant.form.letterParts") }}</span>
        <el-button
          v-for="(part, i) in active.excerpts"
          :key="i"
          plain
          size="default"
          @click="selectRange(part.start, part.end)"
        >
          {{ $t("websiteAssistant.form.letterRange", { index: i + 1, count: part.end - part.start }) }}
        </el-button>
      </div>
      <div v-if="selection || current" class="rounded-[var(--custom-radius)] bg-[var(--surface-muted)] px-3 py-2">
        <AssistantValueDiff
          v-if="current && selection && current !== selection"
          :before="current"
          :after="selection"
          :before-label="$t('websiteAssistant.form.currentLetter')"
          :after-label="$t('websiteAssistant.form.selectedLetter')"
        />
        <template v-else>
          <strong>{{ $t(selection && !current ? "websiteAssistant.form.selectedLetter" : "websiteAssistant.form.currentLetter") }}</strong>
          <details v-if="(selection || current).length > 180" class="mt-1">
            <summary class="cursor-pointer text-[var(--el-color-primary)]">
              {{ letterPreview(selection || current, 120) }}
            </summary>
            <div class="mt-1 max-h-48 overflow-auto whitespace-pre-wrap" tabindex="0">
              {{ selection || current }}
            </div>
          </details>
          <div v-else class="mt-1 whitespace-pre-wrap">
            {{ selection || current }}
          </div>
        </template>
        <div v-if="repeated" role="status" class="mt-1 text-xs text-muted">
          {{ $t("websiteAssistant.form.alreadyIncluded") }}
        </div>
      </div>
      <p v-if="error" class="m-0 text-[var(--el-color-danger)]" role="alert">
        {{ error }}
      </p>
    </div>
    <template #footer>
      <el-button size="default" @click="emit('close')">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        v-if="current"
        size="default"
        :disabled="!selection || busy"
        @click="choose(true)"
      >
        {{ $t(repeated ? "websiteAssistant.form.repeatLetter" : "websiteAssistant.form.appendLetter") }}
      </el-button>
      <el-button
        size="default"
        type="primary"
        :disabled="!selection || current === selection || busy"
        @click="choose(false)"
      >
        {{ $t(current ? "websiteAssistant.form.replaceLetter" : "websiteAssistant.form.useLetter") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import AssistantValueDiff from "./AssistantValueDiff.vue";
import { LETTER_LIMIT, letterPreview, locateLetter, sourceOffset, textareaOffset, type LetterSource } from "./assistant-letter";

const props = defineProps<{
  sources: LetterSource[];
  current: string;
  busy: boolean;
  preset: { id: number; text?: string };
}>();
const emit = defineEmits<{ close: []; choose: [letter: string] }>();
const { t } = useI18n();
const sourceId = useId();
const inputId = useId();
const input = ref<{ textarea: HTMLTextAreaElement }>();
const messageId = ref(props.preset.id);
const selection = ref("");
const error = ref("");
const active = computed(() => props.sources.find(s => s.id === messageId.value)!);
const location = computed(() => locateLetter(active.value.text, props.current));

const range = computed(() => selection.value ? locateLetter(active.value.text, selection.value) : location.value);
const repeated = computed(() => props.current && selection.value &&
  (props.current.includes(selection.value) || selection.value.includes(props.current)));

watch([messageId, selection], () => { error.value = ""; });

function messageLabel(source: LetterSource) {
  return t("websiteAssistant.form.messageNumber", { index: source.id }) + " / " + letterPreview(source.text, 44);
}

function readSelection(event: Event) {
  const el = input.value?.textarea;
  if (!el || event.target !== el) return;
  const { text } = active.value;
  selection.value = text.slice(sourceOffset(text, el.selectionStart), sourceOffset(text, el.selectionEnd)).trim();
}

function selectRange(start: number, end: number) {
  const el = input.value?.textarea;
  if (!el) return;
  const { text } = active.value;
  el.focus({ preventScroll: true });
  el.setSelectionRange(textareaOffset(text, start), textareaOffset(text, end));
  selection.value = text.slice(start, end).trim();
}

function selectPreset() {
  const { preset } = props;
  if (preset.id !== messageId.value || !preset.text || selection.value) return;
  const pos = locateLetter(active.value.text, preset.text);
  if (pos) selectRange(pos.start, pos.end);
  else if (active.value.text.includes(preset.text)) selection.value = preset.text;
}

function choose(append: boolean) {
  if (!selection.value || props.busy) return;
  const letter = append ? props.current + "\n\n" + selection.value : selection.value;
  if (letter.length > LETTER_LIMIT) {
    error.value = t("websiteAssistant.form.originalTooLong");
    return;
  }
  emit("choose", letter);
}
</script>
