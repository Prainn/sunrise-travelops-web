<template>
  <span v-if="value === undefined" class="text-muted" :aria-label="$t('websiteAssistant.records.absent')">—</span>
  <details v-else-if="summary">
    <summary class="cursor-pointer text-[var(--el-color-primary)] whitespace-pre-wrap">
      {{ summary }}
    </summary>
    <pre class="mt-2 mb-0 font-mono text-xs whitespace-pre-wrap">{{ expanded }}</pre>
  </details>
  <span v-else class="whitespace-pre-wrap">{{ formatted }}</span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { recordValue } from "./assistant-records";

const props = defineProps<{ value: unknown }>();
const { t } = useI18n();

const formatted = computed(() => recordValue(props.value));
const expanded = computed(() => typeof props.value === "string" ? props.value : JSON.stringify(props.value, null, 2));
const summary = computed(() => {
  if (Array.isArray(props.value) && props.value.length && props.value.every((item: unknown) => item && typeof item === "object")) {
    const names = (props.value as Record<string, unknown>[]).map((item) => {
      const labels = [item.name, item.mode, item.fromCity ?? item.from, item.toCity ?? item.to].filter((v) => typeof v === "string" && v);
      if (item.pickup === true) labels.push(t("websiteAssistant.form.pickup"));
      if (item.dropoff === true) labels.push(t("websiteAssistant.form.dropoff"));
      return labels.join(" ");
    });
    if (names.every(Boolean)) return names.join("\n");
  }
  if (formatted.value.length > 120) return formatted.value.slice(0, 100) + "…";
  return "";
});
</script>
