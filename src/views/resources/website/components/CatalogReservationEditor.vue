<template>
  <div class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-blank)]">
    <div v-if="compact" class="flex items-center justify-between px-3 py-2">
      <button
        type="button"
        class="flex w-full flex-wrap items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-strong cursor-pointer hover:text-primary"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <el-icon class="shrink-0" :class="{ 'rotate-90': expanded }" aria-hidden="true">
          <ArrowRight />
        </el-icon>
        <span>{{ $t("websiteConfig.catalog.reservation.title") }}</span>
        <el-tag v-if="current.required !== undefined" size="small" :type="current.required ? 'warning' : 'info'">
          {{ current.required ? $t("common.yes") : $t("common.no") }}
        </el-tag>
      </button>
    </div>
    <div v-if="!compact || expanded" :class="compact ? 'border-t border-[var(--el-border-color-lighter)] px-3 pt-3 pb-1' : 'p-3'">
      <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
        <el-form-item :label="$t('websiteConfig.catalog.reservation.required')">
          <CatalogTriStateSelect
            :model-value="current.required"
            :disabled="disabled"
            @update:model-value="patch({ required: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.cutoff')">
          <el-time-picker
            :model-value="current.cutoff ?? ''"
            class="!w-full"
            format="HH:mm"
            value-format="HH:mm"
            clearable
            :disabled="disabled"
            placeholder="HH:mm"
            @update:model-value="patch({ cutoff: $event || undefined })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.earliestDays')">
          <StrictInputNumber
            :model-value="current.earliestDays ?? null"
            :min="0"
            :max="3650"
            :precision="0"
            :disabled="disabled"
            @update:model-value="patch({ earliestDays: $event ?? undefined })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.latestDays')">
          <StrictInputNumber
            :model-value="current.latestDays ?? null"
            :min="0"
            :max="3650"
            :precision="0"
            :disabled="disabled"
            @update:model-value="patch({ latestDays: $event ?? undefined })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.channels')">
          <CatalogTagsInput
            :model-value="current.channels"
            preset="channels"
            :disabled="disabled"
            @update:model-value="patch({ channels: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.documents')">
          <CatalogTagsInput
            :model-value="current.documents"
            preset="documents"
            :disabled="disabled"
            @update:model-value="patch({ documents: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.realName')">
          <CatalogTriStateSelect
            :model-value="current.realName"
            :disabled="disabled"
            @update:model-value="patch({ realName: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.originalDocument')">
          <CatalogTriStateSelect
            :model-value="current.originalDocument"
            :disabled="disabled"
            @update:model-value="patch({ originalDocument: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.passport')">
          <CatalogTriStateSelect
            :model-value="current.passport"
            :disabled="disabled"
            @update:model-value="patch({ passport: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.onsite')">
          <CatalogTriStateSelect
            :model-value="current.onsite"
            :disabled="disabled"
            @update:model-value="patch({ onsite: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.refund')" class="col-span-full">
          <el-input
            :model-value="current.refund ?? ''"
            type="textarea"
            :rows="2"
            :disabled="disabled"
            maxlength="2000"
            @update:model-value="patch({ refund: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.reservation.instructions')" class="col-span-full">
          <el-input
            :model-value="current.instructions ?? ''"
            type="textarea"
            :rows="2"
            :disabled="disabled"
            maxlength="2000"
            @update:model-value="patch({ instructions: $event })"
          />
        </el-form-item>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowRight } from "@element-plus/icons-vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import type { CatalogReservation } from "@/types/website";
import CatalogTagsInput from "./CatalogTagsInput.vue";
import CatalogTriStateSelect from "./CatalogTriStateSelect.vue";

const props = withDefaults(defineProps<{
  modelValue?: CatalogReservation;
  compact?: boolean;
  disabled?: boolean;
}>(), { compact: true, disabled: undefined });

const emit = defineEmits<{
  "update:modelValue": [value: CatalogReservation];
}>();

const expanded = ref(!props.compact || Boolean(props.modelValue && Object.keys(props.modelValue).length));
const current = computed<CatalogReservation>(() => props.modelValue ?? {});

function patch(partial: Partial<CatalogReservation>) {
  emit("update:modelValue", { ...current.value, ...partial });
}
</script>
