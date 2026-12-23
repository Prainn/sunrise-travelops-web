<template>
  <div class="mail-compose w-full min-w-0 rounded-[var(--control-radius)] overflow-hidden">
    <div
      ref="toolbar"
      class="flex flex-wrap items-center gap-1"
      role="group"
      :aria-label="$t('mail.format.toolbar')"
    >
      <button
        v-for="format in INLINE_FORMATS"
        :key="format"
        :class="'ql-' + format"
        type="button"
        :title="$t('mail.format.' + format)"
        :aria-label="$t('mail.format.' + format)"
        :disabled="disabled"
      />
      <div v-for="format in COLOR_FORMATS" :key="format" class="inline-flex items-center gap-1 px-1 text-xs">
        <span>{{ $t('mail.format.' + format) }}</span>
        <el-color-picker
          :model-value="colors[format]"
          :aria-label="$t('mail.format.' + format)"
          :disabled="disabled"
          :predefine="PALETTE"
          size="small"
          @change="applyColor(format, $event)"
        />
      </div>
      <button
        v-for="list in LIST_FORMATS"
        :key="list"
        class="ql-list"
        type="button"
        :value="list"
        :aria-label="$t('mail.format.' + list)"
        :title="$t('mail.format.' + list)"
        :disabled="disabled"
      />
    </div>
    <div class="flex flex-col h-[clamp(360px,40dvh,400px)] min-h-[154px] resize-y overflow-auto bg-white text-[#111111]" @click.self="editor.focus()">
      <div ref="host" class="mail-reply-content shrink-0" />
      <div class="shrink-0 px-3 pb-3 pt-[20px]" :aria-label="$t('mail.signature')" role="group">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from "vue";
import Quill, { Delta } from "quill";
import "quill/dist/quill.snow.css";
import { useI18n } from "vue-i18n";
import { syncNumberWeight } from "./mail-list";
import "./mail-list.css";
import type { MailReplyContent } from "@/types/mail";

const props = defineProps<{ body: string; content: MailReplyContent | null; disabled: boolean }>();
const emit = defineEmits<{ change: [body: string, content: MailReplyContent | null] }>();
const INLINE_FORMATS = ["bold", "italic", "underline", "strike"] as const;
const COLOR_FORMATS = ["color", "background"] as const;
const LIST_FORMATS = ["bullet", "ordered"] as const;
const PALETTE = ["#111111", "#666666", "#cc3333", "#bc6700", "#ffeb3b", "#20814a", "#2563eb", "#7839ab"];
const { t } = useI18n();
const host = ref<HTMLDivElement>();
const toolbar = ref<HTMLDivElement>();
const colors = reactive<{ color: string | null; background: string | null }>({ color: null, background: null });
let editor: Quill;

watch(() => props.disabled, disabled => editor?.enable(!disabled));
watch(() => t("mail.body"), label => editor?.root.setAttribute("aria-label", label));

onMounted(() => {
  editor = new Quill(host.value!, {
    theme: "snow",
    formats: [...INLINE_FORMATS, ...COLOR_FORMATS, "list"],
    modules: {
      toolbar: toolbar.value,
      uploader: { mimetypes: [] },
      keyboard: { bindings: { "list autofill": { prefix: /^\s*?(\d+\.|-|\*)$/ } } },
    },
    readOnly: props.disabled,
  });
  editor.root.setAttribute("role", "textbox");
  editor.root.setAttribute("aria-multiline", "true");
  editor.root.setAttribute("aria-label", t("mail.body"));
  editor.setContents(new Delta(props.content ?? [{ insert: props.body + "\n" }]), "silent");
  syncNumberWeight(editor.root);
  editor.history.clear();
  // Pasted HTML can contain named colors, transparent backgrounds or checklist items.
  const colorParser = document.createElement("canvas").getContext("2d");
  editor.clipboard.addMatcher("[style], font, [data-list], [class]", (_node, delta) => {
    for (const { attributes } of delta.ops) {
      if (!attributes) continue;
      for (const key of COLOR_FORMATS) {
        const value = attributes[key];
        if (typeof value !== "string" || /^#[0-9a-f]{6}$/i.test(value)) continue;
        if (colorParser) {
          colorParser.fillStyle = "transparent";
          colorParser.fillStyle = value;
        }
        const hex = colorParser?.fillStyle;
        if (typeof hex === "string" && /^#[0-9a-f]{6}$/i.test(hex)) attributes[key] = hex;
        else delete attributes[key];
      }
      if (attributes.list === "checked" || attributes.list === "unchecked") attributes.list = "bullet";
    }
    return delta;
  });
  editor.on("text-change", () => {
    syncNumberWeight(editor.root);
    const runs = editor.getContents().ops;
    const formatted = runs.some(run => run.attributes);
    emit("change", editor.getText().slice(0, -1), formatted ? runs as MailReplyContent : null);
  });
  editor.on("editor-change", () => {
    const range = editor.getSelection();
    if (!range) return;
    const style = editor.getFormat(range);
    for (const format of COLOR_FORMATS) {
      colors[format] = typeof style[format] === "string" ? style[format] : null;
    }
  });
});

function applyColor(format: typeof COLOR_FORMATS[number], value: string | null) {
  editor.focus();
  editor.format(format, value || false, "user");
}
</script>

<style scoped lang="scss">
.mail-compose {
  border: 1px solid var(--el-border-color);

  &:focus-within {
    border-color: var(--el-color-primary);
  }

  :deep(.ql-toolbar) {
    padding: 4px 8px;
    border: 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    background: var(--surface-muted);
  }

  :deep(.ql-toolbar > button) {
    width: 30px;
    height: 30px;
    border-radius: 4px;
  }

  :deep(.ql-toolbar > .ql-active) {
    background: var(--el-color-primary-light-9);
  }

  :deep(.ql-container) {
    height: auto;
    border: 0;
    font: 14px/1.5 Arial, sans-serif;
  }

  :deep(.ql-editor) {
    height: auto;
    padding: 12px 12px 0;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  :deep(.ql-container:has(.ql-blank)) {
    flex-grow: 1;
  }

  :deep(.ql-editor.ql-blank) {
    height: 100%;
    min-height: 11em;
  }
}
</style>
