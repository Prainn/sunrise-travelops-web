<template>
  <el-autocomplete
    :model-value="label(modelValue ?? '')"
    class="!w-full"
    autocomplete="new-password"
    clearable
    :placeholder="placeholder ?? $t('websiteConfig.catalog.presetPlaceholder')"
    :maxlength="maxlength"
    :disabled="disabled"
    :debounce="0"
    :fetch-suggestions="suggest"
    @focus="rememberValue"
    @update:model-value="emit('update:modelValue', String($event))"
  >
    <template #default="{ item }">
      <span class="block whitespace-normal break-words py-1 leading-5">{{ $t(item.key) }}</span>
    </template>
  </el-autocomplete>
</template>

<script setup lang="ts">
import { filterCatalogOptions, useCatalogPreset, type CatalogPreset } from "../catalog-presets";

const props = withDefaults(defineProps<{
  preset: CatalogPreset;
  modelValue?: string;
  placeholder?: string;
  maxlength?: number;
  disabled?: boolean;
  showAllOnFocus?: boolean;
}>(), { maxlength: 2000, disabled: undefined });
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const { options, label } = useCatalogPreset(() => props.preset);

let valueAtFocus = "";
function rememberValue() {
  valueAtFocus = label(props.modelValue ?? "");
}

function suggest(query: string) {
  if (props.showAllOnFocus && query === valueAtFocus) return options.value;
  if (options.value.some((option) => label(option.value) === query)) return options.value;
  return filterCatalogOptions(options.value, query);
}
</script>
