<template>
  <div class="hotel-details">
    <div class="flex items-center gap-3">
      <el-icon class="shrink-0 rounded-lg bg-[var(--el-color-primary-light-9)] p-2" :size="34" color="var(--el-color-primary)">
        <OfficeBuilding />
      </el-icon>
      <div class="min-w-0">
        <strong>{{ hotel.name }}</strong>
        <p class="m-0 mt-1 text-xs text-muted">
          {{ hotel.code }}
        </p>
      </div>
      <el-tag class="ml-auto" :type="hotel.status === 'enabled' ? 'success' : 'info'">
        {{ $t(`common.${hotel.status}`) }}
      </el-tag>
    </div>
    <dl>
      <dt>{{ $t("common.cityRegion") }}</dt><dd>{{ hotel.city }}</dd>
      <dt>{{ $t("resource.starRating") }}</dt><dd>{{ $t(`hotel.ratings.${hotel.rating}`) }}</dd>
      <dt>{{ $t("resource.phone") }}</dt><dd>{{ hotel.phone || "-" }}</dd>
      <dt>{{ $t("common.address") }}</dt><dd>{{ hotel.address || "-" }}</dd>
    </dl>
    <h3>{{ $t("hotel.pricing") }}<small>{{ getResourceUnitName(hotel.unit, locale) }}</small></h3>
    <div class="surface-muted grid grid-cols-2 gap-2 rounded-lg p-4">
      <div v-for="key in prices" :key="key" class="flex flex-col gap-2">
        <span class="text-xs text-muted">{{ $t(`hotel.${key}`) }}</span>
        <strong class="text-[18px]" :class="{ 'text-[var(--el-color-primary)]': key === 'groupPrice' }">
          {{ formatMoney(hotel[key]) }}
        </strong>
      </div>
    </div>
    <dl>
      <dt>{{ $t("hotel.minimumGroupSize") }}</dt><dd>{{ hotel.minimumGroupSize ?? "-" }}</dd>
    </dl>
    <h3>{{ $t("hotel.amenities") }}</h3>
    <dl>
      <dt>{{ $t("hotel.breakfast") }}</dt><dd>{{ hotel.breakfast || "-" }}</dd>
      <dt>{{ $t("hotel.facilities") }}</dt><dd>{{ hotel.facilities || "-" }}</dd>
      <dt>{{ $t("hotel.nearby") }}</dt><dd>{{ hotel.nearby || "-" }}</dd>
    </dl>
  </div>
</template>

<script setup lang="ts">
import { OfficeBuilding } from "@element-plus/icons-vue";
import { useI18n } from "vue-i18n";
import type { HotelRecord } from "@/types/resource";
import { formatMoney } from "@/utils";
import { getResourceUnitName } from "@/utils/resource-unit";

defineProps<{ hotel: HotelRecord }>();
const { locale } = useI18n();
const prices = ["individualPrice", "groupPrice"] as const;
</script>

<style lang="scss" scoped>
.hotel-details {
  @apply 'text-[14px] leading-5';
  overflow-wrap: anywhere;

  dl {
    @apply 'grid gap-3 my-5';
    grid-template-columns: minmax(64px, 30%) 1fr;
  }

  dt, small { @apply 'text-muted text-[13px] font-normal'; }
  dd { @apply 'm-0 whitespace-pre-wrap'; }

  h3 {
    @apply 'flex gap-2 items-center justify-between pt-5 mb-4 text-[15px]';
    border-top: 1px solid var(--divider-color);
  }
}
</style>
