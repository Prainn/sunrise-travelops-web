<template>
  <div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,155px),1fr))] min-w-0 gap-x-3 gap-y-1 text-sm leading-5 [overflow-wrap:anywhere]">
    <div v-for="(value, index) in sides" :key="index" class="min-w-0">
      <div class="text-xs text-muted">
        {{ index === 0 ? beforeLabel || $t("websiteAssistant.records.before") : afterLabel || $t("websiteAssistant.records.after") }}
        <span v-if="long"> / {{ $t("websiteAssistant.form.characters", { count: value.length }, value.length) }}</span>
      </div>
      <div v-if="!value" class="text-muted">
        {{ $t("websiteAssistant.form.blank") }}
      </div>
      <div v-else class="whitespace-pre-wrap" :class="{ 'font-600': index === 1 }">
        <span>{{ excerpt(index).head }}</span><mark
          v-if="excerpt(index).change"
          class="rounded-sm text-strong"
          :class="index === 0 ? 'bg-[var(--el-color-warning-light-8)]' : 'bg-[var(--el-color-primary-light-8)]'"
        >{{ excerpt(index).change }}</mark><span>{{ excerpt(index).tail }}</span>
      </div>
    </div>
  </div>
  <el-button
    v-if="long"
    type="primary"
    link
    :aria-expanded="expanded"
    @click="expanded = !expanded"
  >
    {{ $t(expanded ? "websiteAssistant.form.collapseText" : "websiteAssistant.form.fullText") }}
  </el-button>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { textDifference } from "./assistant-changes";

const props = defineProps<{
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
}>();

const expanded = ref(false);
const sides = computed(() => [props.before, props.after]);
const long = computed(() => sides.value.some(value => value.length > 140));
const parts = computed(() => textDifference(props.before, props.after, long.value && !expanded.value));
function excerpt(index: number) {
  return parts.value[index]!;
}
</script>
