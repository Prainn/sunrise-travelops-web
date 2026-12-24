<template>
  <div
    class="grid gap-2 w-full min-w-0"
    :class="allowedTypes.length > 1 ? 'grid-cols-[120px_minmax(0,1fr)] max-[650px]:grid-cols-1' : 'grid-cols-1'"
  >
    <el-select
      v-if="allowedTypes.length > 1"
      v-model="selectedType"
      autocomplete="new-password"
      :disabled="disabled"
      class="w-full"
    >
      <el-option
        v-for="item in allowedTypes"
        :key="item"
        :value="item"
        :label="$t(`websiteConfig.catalog.placeTypes.${item}`)"
      />
    </el-select>
    <WebsiteCatalogSelect
      class="w-full min-w-0"
      :model-value="modelValue"
      group="places"
      :version="version"
      :business-unit="businessUnit"
      :labels="labels"
      :city-id="cityId"
      :type="selectedType"
      :exclude-id="excludeId"
      :multiple="multiple"
      :clearable="clearable"
      :nullable="nullable"
      :disabled="disabled"
      :placeholder="placeholder"
      @update:model-value="emit('update:modelValue', $event)"
      @labels="emit('labels', $event)"
    />
  </div>
</template>

<script setup lang="ts" generic="T extends string | string[] | null | undefined">
import { ref, watch } from "vue";
import type { CatalogPlaceType, WebsiteBusinessUnit } from "@/types/website";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = withDefaults(defineProps<{
  modelValue: T;
  allowedTypes: readonly CatalogPlaceType[];
  version?: number;
  businessUnit: WebsiteBusinessUnit;
  labels: Record<string, string>;
  cityId?: string;
  excludeId?: string;
  multiple?: boolean;
  clearable?: boolean;
  nullable?: boolean;
  disabled?: boolean;
  placeholder?: string;
}>(), { clearable: true });

const emit = defineEmits<{
  "update:modelValue": [value: T];
  labels: [labels: Record<string, string>];
}>();

const selectedType = ref<CatalogPlaceType>(props.allowedTypes[0] ?? "area");

watch(
  () => props.allowedTypes,
  (types) => {
    if (types.length && !types.includes(selectedType.value)) {
      selectedType.value = types[0]!;
    }
  },
);
</script>
