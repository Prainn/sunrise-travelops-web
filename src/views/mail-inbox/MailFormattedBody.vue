<template>
  <div ref="host" class="mail-reply-content mail-formatted-body break-words" />
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from "vue";
import Quill, { Delta } from "quill";
import "quill/dist/quill.core.css";
import { syncNumberWeight } from "./mail-list";
import "./mail-list.css";
import type { MailReplyContent } from "@/types/mail";

const props = defineProps<{ content: MailReplyContent }>();
const host = ref<HTMLDivElement>();

onMounted(() => {
  const viewer = new Quill(host.value!, {
    readOnly: true,
    modules: { toolbar: false },
  });
  watch(() => props.content, content => {
    viewer.setContents(new Delta(content), "silent");
    syncNumberWeight(viewer.root);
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
