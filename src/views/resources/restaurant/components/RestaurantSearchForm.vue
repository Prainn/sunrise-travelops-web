<template>
  <FilterBar @reset="emit('reset')">
    <el-form-item label-width="auto" :label="$t('common.keywords')" class="filter-bar__wide">
      <el-input
        v-model.trim="keywords"
        :placeholder="$t('restaurant.searchPlaceholder')"
        clearable
      />
    </el-form-item>
    <el-form-item label-width="auto" :label="$t('common.cityRegion')">
      <el-select
        v-model="city"
        autocomplete="new-password"
        clearable
        value-on-clear=""
        filterable
        :placeholder="$t('common.all')"
      >
        <el-option value="" :label="$t('common.all')" />
        <el-option
          v-for="option in cityOptions"
          :key="option"
          :label="option"
          :value="option"
        />
      </el-select>
    </el-form-item>
    <el-form-item label-width="auto" :label="$t('restaurant.priceUnit')">
      <el-select
        v-model="priceUnit"
        autocomplete="new-password"
        clearable
        value-on-clear=""
        :placeholder="$t('common.all')"
      >
        <el-option value="" :label="$t('common.all')" />
        <el-option
          v-for="option in unitOptions"
          :key="option.value"
          :label="option.label"
          :value="option.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label-width="auto" :label="$t('resource.isStandardPrice')">
      <el-select v-model="standardPriceSelection" autocomplete="new-password" :placeholder="$t('common.all')">
        <el-option :label="$t('common.all')" value="all" />
        <el-option :label="$t('common.yes')" value="yes" />
        <el-option :label="$t('common.no')" value="no" />
      </el-select>
    </el-form-item>
    <template #actions>
      <slot />
    </template>
  </FilterBar>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import FilterBar from "@/components/FilterBar/index.vue";
import type { RestaurantPriceUnit } from "@/types/resource";
import { getResourceUnitOptions } from "@/utils/resource-unit";

const props = defineProps<{
  keywords: string;
  city: string;
  priceUnit: RestaurantPriceUnit | "";
  // 字符串排在布尔值前，避免 Vue 把表示「全部」的空字符串转为 true。
  isStandardPrice: "" | boolean;
  cityOptions: string[];
}>();
const emit = defineEmits<{
  "update:keywords": [value: string];
  "update:city": [value: string];
  "update:priceUnit": [value: RestaurantPriceUnit | ""];
  "update:isStandardPrice": [value: boolean | ""];
  reset: [];
}>();
const { locale } = useI18n();
const unitOptions = computed(() => getResourceUnitOptions("restaurant", locale.value));

const keywords = computed({
  get: () => props.keywords,
  set: (value) => emit("update:keywords", value),
});
const city = computed({
  get: () => props.city,
  set: (value) => emit("update:city", value),
});
const priceUnit = computed({
  get: () => props.priceUnit,
  set: (value) => emit("update:priceUnit", value),
});
const isStandardPrice = computed({
  get: () => props.isStandardPrice,
  set: (value) => emit("update:isStandardPrice", value),
});
const standardPriceSelection = computed({
  get: () => isStandardPrice.value === "" ? "all" : isStandardPrice.value ? "yes" : "no",
  set: (value: string) => { isStandardPrice.value = value === "all" ? "" : value === "yes"; },
});
</script>
