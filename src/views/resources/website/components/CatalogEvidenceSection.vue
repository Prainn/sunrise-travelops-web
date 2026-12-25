<template>
  <div v-if="compact" class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-blank)]">
    <div class="flex items-center justify-between px-3 py-2">
      <button
        type="button"
        class="flex w-full flex-wrap items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-strong cursor-pointer hover:text-primary"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        <el-icon class="shrink-0" :class="{ 'rotate-90': expanded }" aria-hidden="true">
          <ArrowRight />
        </el-icon>
        <span>{{ $t("websiteConfig.catalog.evidence.toggle") }}</span>
        <el-tag v-if="current.pending" type="warning" size="small">
          {{ $t("websiteConfig.catalog.evidence.pendingTag") }}
        </el-tag>
        <el-tag v-if="current.checkedOn" type="info" size="small">
          {{ current.checkedOn }}
        </el-tag>
      </button>
    </div>
    <div v-if="expanded" class="border-t border-[var(--el-border-color-lighter)] px-3 pt-3 pb-1">
      <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
        <el-form-item :label="$t('websiteConfig.catalog.evidence.source')">
          <CatalogPresetInput
            :model-value="current.source"
            preset="sources"
            :disabled="disabled"
            @update:model-value="patch({ source: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.sourceUrl')">
          <el-input
            :model-value="current.sourceUrl ?? ''"
            :disabled="disabled"
            maxlength="2000"
            placeholder="https://..."
            @update:model-value="patch({ sourceUrl: $event })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.checkedOn')">
          <el-date-picker
            :model-value="current.checkedOn ?? ''"
            type="date"
            value-format="YYYY-MM-DD"
            :disabled="disabled"
            :disabled-date="isFutureDate"
            :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
            class="!w-full"
            @update:model-value="updateCheckedOn"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.verificationStatus')">
          <el-checkbox v-model="isVerified" :disabled="disabled">
            {{ $t("websiteConfig.catalog.evidence.verifiedTag") }}
          </el-checkbox>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.validFrom')">
          <el-date-picker
            :model-value="current.validFrom ?? ''"
            type="date"
            value-format="YYYY-MM-DD"
            :disabled="disabled"
            :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
            class="!w-full"
            @update:model-value="patch({ validFrom: $event || undefined })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.validTo')">
          <el-date-picker
            :model-value="current.validTo ?? ''"
            type="date"
            value-format="YYYY-MM-DD"
            :disabled="disabled"
            :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
            class="!w-full"
            @update:model-value="patch({ validTo: $event || undefined })"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.notes')" class="col-span-full">
          <el-input
            :model-value="current.notes ?? ''"
            type="textarea"
            :rows="2"
            :disabled="disabled"
            maxlength="2000"
            @update:model-value="patch({ notes: $event })"
          />
        </el-form-item>
      </div>
    </div>
  </div>
  <FormSection v-else :title="$t('websiteConfig.catalog.evidence.title')">
    <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
      <el-form-item :label="$t('websiteConfig.catalog.evidence.source')">
        <CatalogPresetInput
          :model-value="current.source"
          preset="sources"
          :disabled="disabled"
          @update:model-value="patch({ source: $event })"
        />
      </el-form-item>
      <el-form-item :label="$t('websiteConfig.catalog.evidence.sourceUrl')">
        <el-input
          :model-value="current.sourceUrl ?? ''"
          :disabled="disabled"
          maxlength="2000"
          placeholder="https://..."
          @update:model-value="patch({ sourceUrl: $event })"
        />
      </el-form-item>
      <el-form-item :label="$t('websiteConfig.catalog.evidence.checkedOn')">
        <el-date-picker
          :model-value="current.checkedOn ?? ''"
          type="date"
          value-format="YYYY-MM-DD"
          :disabled="disabled"
          :disabled-date="isFutureDate"
          :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
          class="!w-full"
          @update:model-value="updateCheckedOn"
        />
      </el-form-item>
      <el-form-item :label="$t('websiteConfig.catalog.evidence.verificationStatus')">
        <el-checkbox v-model="isVerified" :disabled="disabled">
          {{ $t("websiteConfig.catalog.evidence.verifiedTag") }}
        </el-checkbox>
      </el-form-item>
      <el-form-item :label="$t('websiteConfig.catalog.evidence.validFrom')">
        <el-date-picker
          :model-value="current.validFrom ?? ''"
          type="date"
          value-format="YYYY-MM-DD"
          :disabled="disabled"
          :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
          class="!w-full"
          @update:model-value="patch({ validFrom: $event || undefined })"
        />
      </el-form-item>
      <el-form-item :label="$t('websiteConfig.catalog.evidence.validTo')">
        <el-date-picker
          :model-value="current.validTo ?? ''"
          type="date"
          value-format="YYYY-MM-DD"
          :disabled="disabled"
          :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
          class="!w-full"
          @update:model-value="patch({ validTo: $event || undefined })"
        />
      </el-form-item>
      <el-form-item :label="$t('websiteConfig.catalog.evidence.notes')" class="col-span-full">
        <el-input
          :model-value="current.notes ?? ''"
          type="textarea"
          :rows="2"
          :disabled="disabled"
          maxlength="2000"
          @update:model-value="patch({ notes: $event })"
        />
      </el-form-item>
    </div>
  </FormSection>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { ArrowRight } from "@element-plus/icons-vue";
import FormSection from "@/components/FormSection/index.vue";
import type { CatalogEvidence } from "@/types/website";
import { beijingToday } from "../catalog-utils";
import CatalogPresetInput from "./CatalogPresetInput.vue";

const props = withDefaults(defineProps<{
  modelValue?: CatalogEvidence;
  compact?: boolean;
  defaultExpanded?: boolean;
  disabled?: boolean;
}>(), { compact: false, defaultExpanded: false, disabled: undefined });

const emit = defineEmits<{
  "update:modelValue": [value: CatalogEvidence];
}>();

const expanded = ref(props.defaultExpanded || Boolean(
  props.modelValue?.source
  || props.modelValue?.checkedOn
  || props.modelValue?.validFrom
  || props.modelValue?.validTo
  || props.modelValue?.pending
  || props.modelValue?.notes,
));

const current = computed<CatalogEvidence>(() => props.modelValue ?? {});
const isVerified = computed({
  get: () => Boolean(current.value.checkedOn && !current.value.pending),
  set: (verified: boolean) => {
    patch(verified
      ? { pending: false, checkedOn: current.value.checkedOn || beijingToday() }
      : { pending: true });
  },
});

function patch(partial: Partial<CatalogEvidence>) {
  emit("update:modelValue", { ...current.value, ...partial });
}

function updateCheckedOn(value: string | null) {
  patch({ checkedOn: value || undefined, pending: !value || !isVerified.value });
}

function isFutureDate(date: Date) {
  const local = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return local > beijingToday();
}
</script>
