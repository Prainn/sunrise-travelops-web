<template>
  <div ref="host" class="mail-reply-content mail-formatted-body break-words" />
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import Quill, { Delta } from "quill";
import "quill/dist/quill.core.css";
import { inboxPattern } from "@/components/InboxSearchText/matches";
import { syncNumberWeight } from "./mail-list";
import "./mail-list.css";
import type { MailReplyContent } from "@/types/mail";

const props = defineProps<{ content: MailReplyContent; keyword?: string }>();
const emit = defineEmits<{ ready: [formattedTop: number] }>();
const host = ref<HTMLDivElement>();

onMounted(() => {
  const viewer = new Quill(host.value!, {
    readOnly: true,
    modules: { toolbar: false },
  });
  watch([() => props.content, () => props.keyword], ([content, keyword]) => {
    const original = new Delta(content);
    const pattern = inboxPattern(keyword);
    const highlights = new Delta();
    let firstIndex: number | undefined;
    if (pattern) {
      // Apply formatting to the read-only copy, including matches spanning multiple runs.
      const styles = getComputedStyle(viewer.root);
      const color = styles.getPropertyValue("--inbox-match-text").trim();
      const background = styles.getPropertyValue("--inbox-match-bg").trim();
      let offset = 0;
      for (const match of content.map(op => op.insert).join("").matchAll(pattern)) {
        firstIndex ??= match.index;
        highlights.retain(match.index - offset).retain(match[0].length, { color, background, bold: true });
        offset = match.index + match[0].length;
      }
    }
    viewer.setContents(highlights.ops.length ? original.compose(highlights) : original, "silent");
    syncNumberWeight(viewer.root);
    if (firstIndex !== undefined) {
      const bounds = viewer.getBounds(firstIndex, 1);
      if (bounds) emit("ready", viewer.container.getBoundingClientRect().top + bounds.top);
    }
  }, { immediate: true });
});
</script>

<style scoped>
.mail-formatted-body.ql-container {
  height: auto;
  font: inherit;
}

.mail-formatted-body :deep(.ql-editor) {
  padding: 0;
  line-height: inherit;
}
</style>
