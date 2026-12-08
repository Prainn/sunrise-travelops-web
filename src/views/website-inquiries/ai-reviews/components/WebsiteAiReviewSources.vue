<template>
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap items-center gap-2">
      <strong class="text-strong">{{ $t("websiteAiReview.report.sources") }}{{ $t("common.colon") }}</strong>
      <button
        v-for="source in sources"
        :key="source"
        type="button"
        class="cursor-pointer border-0 bg-transparent p-0 text-primary underline"
        :aria-controls="panelId"
        :aria-expanded="selected === source"
        @click="selected = selected === source ? null : source"
      >
        {{ sourceLabel(source, detail, i18n) }}
      </button>
    </div>
    <div :id="panelId" :hidden="!selected" class="rounded border border-solid border-[var(--divider-color)] p-3">
      <template v-if="selected && preview">
        <strong>{{ sourceLabel(selected, detail, i18n) }}</strong>
        <p class="m-0 mt-1 whitespace-pre-wrap break-words">
          {{ preview.content || $t("websiteAiReview.sourceRef.missing") }}
        </p>
        <el-button
          v-if="preview.material && canOpen(preview.material)"
          type="primary"
          link
          @click="emit('open', preview.material)"
        >
          {{ $t("websiteAiReview.materials.openSource") }}
        </el-button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { useI18n } from "vue-i18n";
import type { WebsiteAiReviewDetail, WebsiteAiReviewMaterial } from "@/types/website-ai-review";
import { sourceLabel, sourcePreview } from "../review-source";

const props = defineProps<{
  sources: string[];
  detail: WebsiteAiReviewDetail;
  canOpen: (item: WebsiteAiReviewMaterial) => boolean;
}>();
const emit = defineEmits<{ open: [item: WebsiteAiReviewMaterial] }>();
const i18n = useI18n();
const panelId = useId();
const selected = ref<string | null>(null);
const preview = computed(() => selected.value ? sourcePreview(selected.value, props.detail, i18n) : null);
</script>
