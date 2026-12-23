<template>
  <el-select
    class="w-full"
    :model-value="selectValue"
    autocomplete="new-password"
    clearable
    :disabled="disabled"
    :placeholder="$t('websiteConfig.catalog.unknown')"
    @update:model-value="handleChange"
  >
    <el-option value="true" :label="$t('common.yes')" />
    <el-option value="false" :label="$t('common.no')" />
  </el-select>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{
  modelValue?: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean | undefined];
}>();

const selectValue = computed(() => (
  props.modelValue === true ? "true" : props.modelValue === false ? "false" : ""
));

function handleChange(value: string | undefined) {
  if (value === "true") emit("update:modelValue", true);
  else if (value === "false") emit("update:modelValue", false);
  else emit("update:modelValue", undefined);
}
</script>
