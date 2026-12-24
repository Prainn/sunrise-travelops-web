<template>
  <template v-for="(part, index) in parts" :key="index">
    <mark
      v-if="index % 2"
      class="rounded-[2px] bg-[var(--inbox-match-bg)] text-[var(--inbox-match-text)] font-600"
    >{{ part }}</mark>
    <template v-else>
      {{ part }}
    </template>
  </template>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { inboxPattern } from "./matches";

const props = defineProps<{ text: string; keyword?: string; preview?: boolean }>();
const parts = computed(() => {
  const pattern = inboxPattern(props.keyword);
  if (!pattern) return [props.text];
  const segments = props.text.split(pattern);
  // Keep the first match visible in a clipped title or subject.
  if (props.preview && segments.length > 1) {
    const prefix = Array.from(segments[0]!);
    if (prefix.length > 8) segments[0] = "…" + prefix.slice(-8).join("");
  }
  return segments;
});
</script>
