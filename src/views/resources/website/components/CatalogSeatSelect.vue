<template>
  <el-select
    v-model="seat"
    class="w-full"
    autocomplete="new-password"
    clearable
    value-on-clear=""
    filterable
    :allow-create="allowCreate"
    :filter-method="setQuery"
    default-first-option
    :placeholder="placeholder ?? $t('websiteConfig.catalog.presetPlaceholder')"
  >
    <el-option
      v-for="option in filtered"
      :key="option.value"
      :value="option.value"
      :label="label(option.value)"
    />
  </el-select>
</template>

<script setup lang="ts">
import { useCatalogPreset } from "../catalog-presets";

defineProps<{ placeholder?: string }>();
const seat = defineModel<string>({ required: true });
const { filtered, allowCreate, setQuery, label } = useCatalogPreset(() => "seats", () => [seat.value]);
</script>
