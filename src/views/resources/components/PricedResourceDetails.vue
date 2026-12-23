<template>
  <div class="resource-info">
    <div class="flex items-start gap-3">
      <el-icon class="shrink-0 rounded-lg bg-[var(--el-color-primary-light-9)] p-2" :size="34" color="var(--el-color-primary)">
        <ForkSpoon v-if="'city' in record" />
        <Location v-else />
      </el-icon>
      <div class="min-w-0">
        <strong class="text-strong">{{ record.name }}</strong>
        <p v-if="record.englishName" class="m-0 mt-1 text-xs text-muted">
          {{ record.englishName }}
        </p>
        <p class="m-0 mt-1 text-xs text-muted">
          {{ record.code }}
        </p>
      </div>
      <el-tag class="ml-auto shrink-0" :type="record.status === 'enabled' ? 'success' : 'info'">
        {{ $t(`common.${record.status}`) }}
      </el-tag>
    </div>
    <dl>
      <dt>{{ $t("common.cityRegion") }}</dt><dd>{{ "city" in record ? record.city : record.area }}</dd>
      <template v-if="'city' in record">
        <dt>{{ $t("resource.cuisine") }}</dt><dd>{{ record.cuisine || "-" }}</dd>
        <dt>{{ $t("common.address") }}</dt><dd>{{ record.address || "-" }}</dd>
        <dt>{{ $t("common.contact") }}</dt><dd>{{ record.contact || "-" }}</dd>
        <dt>{{ $t("resource.phone") }}</dt><dd>{{ record.phone || "-" }}</dd>
      </template>
      <template v-else>
        <dt>{{ $t("attraction.category") }}</dt>
        <dd>{{ record.category ? $t(attractionCategoryLabelKeys[record.category]) : "-" }}</dd>
        <dt>{{ $t("common.address") }}</dt><dd>{{ record.address || "-" }}</dd>
        <dt>{{ $t("attraction.restroomLocation") }}</dt><dd>{{ record.restroomLocation || "-" }}</dd>
      </template>
    </dl>
    <div class="surface-muted flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
      <div class="flex flex-col gap-2">
        <span class="text-xs text-muted">{{ $t("common.price") }} ({{ getResourceUnitName(record.unit, locale) }})</span>
        <strong v-if="record.price == null" class="text-[var(--el-color-warning-dark-2)]">{{ $t("resource.pricePending") }}</strong>
        <strong v-else class="text-[18px] tabular-nums">{{ formatMoney(record.price) }}</strong>
      </div>
      <div class="flex flex-col items-end gap-2">
        <span class="text-xs text-muted">{{ $t("resource.isStandardPrice") }}</span>
        <el-tag :type="record.isStandardPrice ? 'success' : 'info'">
          {{ $t(record.isStandardPrice ? "common.yes" : "common.no") }}
        </el-tag>
      </div>
    </div>
    <dl v-if="'dinerCount' in record && record.unit === 'table'">
      <dt>{{ $t("restaurant.dinerCount") }}</dt><dd>{{ record.dinerCount ?? "-" }}</dd>
    </dl>
    <h3>{{ $t("resource.description") }}</h3>
    <p class="m-0 whitespace-pre-wrap">
      {{ record.description || "-" }}
    </p>
    <template v-if="record.englishDescription">
      <h3>{{ $t("resource.englishDescription") }}</h3>
      <p class="m-0 whitespace-pre-wrap">
        {{ record.englishDescription }}
      </p>
    </template>
    <h3>{{ $t("common.remark") }}</h3>
    <p class="m-0 whitespace-pre-wrap">
      {{ record.remark || "-" }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { ForkSpoon, Location } from "@element-plus/icons-vue";
import { useI18n } from "vue-i18n";
import type { AttractionRecord, RestaurantRecord } from "@/types/resource";
import { formatMoney } from "@/utils";
import { getResourceUnitName } from "@/utils/resource-unit";
import { attractionCategoryLabelKeys } from "../attraction/options";

defineProps<{ record: RestaurantRecord | AttractionRecord }>();
const { locale } = useI18n();
</script>

<style scoped lang="scss">
.resource-info {
  @apply 'text-[14px] leading-5';
  overflow-wrap: anywhere;

  dl {
    @apply 'grid gap-3 my-5';
    grid-template-columns: minmax(64px, 30%) 1fr;
  }

  dt { @apply 'text-muted text-[13px]'; }
  dd { @apply 'm-0 whitespace-pre-wrap'; }
  h3 { @apply 'mt-5 mb-2 text-[15px] text-strong'; }
}
</style>
