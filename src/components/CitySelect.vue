<template>
  <el-select
    autocomplete="new-password"
    :placeholder="showAll ? $t('common.all') : undefined"
    :model-value="modelValue"
    filterable
    clearable
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-option v-if="showAll" value="" :label="$t('common.all')" />
    <el-option
      v-for="city in cityOptions"
      :key="city"
      :label="city"
      :value="city"
      :disabled="city === disabledCity"
    />
  </el-select>
</template>
<script setup lang="ts">
import { useCityOptions } from "@/composables/useCityOptions";
defineProps<{
  showAll?: boolean;
  modelValue: string;
  disabledCity?: string;
}>();
const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const cityOptions = useCityOptions();
</script>
