<template>
  <el-input-tag
    v-if="!preset"
    :model-value="modelValue"
    :disabled="disabled"
    :placeholder="placeholder ?? $t('websiteConfig.catalog.tagsPlaceholder')"
    class="w-full"
    @update:model-value="handleChange"
  />
  <el-select
    v-else
    :model-value="modelValue"
    autocomplete="new-password"
    multiple
    fit-input-width
    filterable
    :filter-method="setQuery"
    :allow-create="allowCreate"
    default-first-option
    :reserve-keyword="false"
    :disabled="disabled"
    :placeholder="placeholder ?? $t('websiteConfig.catalog.presetTagsPlaceholder')"
    class="w-full"
    @update:model-value="handleChange"
  >
    <el-option
      v-for="option in filtered"
      :key="option.value"
      :value="option.value"
      :label="label(option.value)"
      class="!h-auto !whitespace-normal !leading-5 !py-2 break-words"
    />
  </el-select>
</template>

<script setup lang="ts">
import { useCatalogPreset, type CatalogPreset } from "../catalog-presets";

const props = withDefaults(defineProps<{
  modelValue?: string[];
  preset?: CatalogPreset;
  placeholder?: string;
  disabled?: boolean;
}>(), { disabled: undefined, modelValue: () => [] });

const emit = defineEmits<{
  "update:modelValue": [value: string[]];
}>();

const { filtered, setQuery, allowCreate, label } = useCatalogPreset(() => props.preset, () => props.modelValue);

function handleChange(values: string[] = []) {
  const cleaned = values.map((item) => item.trim()).filter(Boolean);
  emit("update:modelValue", [...new Set(cleaned)]);
}
</script>
