<template>
  <div v-if="option" class="quote-overview" :class="{ 'is-horizontal': horizontal }">
    <div class="quote-overview__filters">
      <el-select
        :model-value="option.id"
        :aria-label="$t('itinerary.quoteSettings')"
        autocomplete="new-password"
        @update:model-value="optionId = $event"
      >
        <el-option
          v-for="item in quote.options"
          :key="item.id"
          :label="optionLabel(item)"
          :value="item.id"
        />
      </el-select>
      <el-select
        :model-value="tier?.pax"
        :aria-label="$t('itinerary.paxTiers')"
        autocomplete="new-password"
        @update:model-value="pax = $event"
      >
        <el-option
          v-for="price in option.paxPrices"
          :key="price.pax"
          :label="$t('itinerary.quotePax', { count: price.pax })"
          :value="price.pax"
        />
      </el-select>
    </div>
    <p v-if="pending" class="text-muted" role="status">
      {{ $t("itinerary.quoteCalculating") }}
    </p>
    <p v-else-if="failed" class="text-[var(--el-color-danger)]">
      {{ $t("itinerary.quoteCalculationFailed") }}
    </p>
    <p v-else-if="calculation?.pricingComplete === false" class="text-[var(--el-color-warning)]">
      {{ $t("itinerary.pricingIncomplete", { count: calculation.missingPrices?.length ?? 0 }) }}
    </p>
    <template v-else-if="result && row">
      <div class="quote-overview__totals">
        <div>
          <span>{{ $t("itinerary.pricePerPerson") }}</span>
          <strong class="text-[var(--el-color-primary)]">{{ money(tier?.adultUnitPrice ?? row.adultUnitPrice) }}</strong>
        </div>
        <div>
          <span>{{ $t("itinerary.tourCostPerPerson") }}</span>
          <strong class="text-strong">{{ money(row.baseCostPerPerson) }}</strong>
        </div>
      </div>
      <dl class="quote-overview__costs">
        <div><dt>{{ $t("itinerary.hotelPerPerson") }}</dt><dd>{{ money(result.hotelUnitCost) }}</dd></div>
        <div><dt>{{ $t("itinerary.vehiclePerPerson") }}</dt><dd>{{ money(row.vehicleUnitCost) }}</dd></div>
        <div><dt>{{ $t("itinerary.mealCost") }}</dt><dd>{{ money(row.mealCost ?? calculation?.mealCost) }}</dd></div>
        <div><dt>{{ $t("itinerary.attractionCost") }}</dt><dd>{{ money(row.attractionCost ?? calculation?.attractionCost) }}</dd></div>
        <div><dt>{{ $t("itinerary.guideServicePerPerson") }}</dt><dd>{{ money(row.guideServiceUnitCost) }}</dd></div>
      </dl>
    </template>
    <p v-else class="text-muted">
      {{ $t("itinerary.noQuoteOptions") }}
    </p>
    <small class="block mt-4 text-xs text-muted leading-5">{{ $t("itinerary.internalHint") }}</small>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { ItineraryQuoteCalculation, ItineraryQuoteOption, ItineraryQuoteSettings } from "@/types/itinerary";
import { formatMoney } from "@/utils";

const props = defineProps<{
  quote: ItineraryQuoteSettings;
  calculation: ItineraryQuoteCalculation | null;
  horizontal?: boolean;
  pending?: boolean;
  failed?: boolean;
}>();
const optionId = defineModel<string>("optionId");
const pax = defineModel<number>("pax");
const { t } = useI18n();

// 仅选择已加载的方案及人数档位。没有对应结果时不借用其他方案的值。
const option = computed(() => props.quote.options.find(item => item.id === optionId.value) ?? props.quote.options[0]);
const tier = computed(() => option.value?.paxPrices.find(item => item.pax === pax.value) ?? option.value?.paxPrices[0]);
const result = computed(() => props.calculation?.options.find(item => item.optionId === option.value?.id));
const row = computed(() => result.value?.paxPrices.find(item => item.pax === tier.value?.pax));

function optionLabel(item: ItineraryQuoteOption) {
  const hotel = item.hotelTier === null ? t("itinerary.noAccommodation") : t(`itinerary.hotelTiers.${item.hotelTier}`);
  return `${hotel} / ${t(`itinerary.vehicleServiceLevels.${item.vehicleTier}`)}`;
}

function money(value?: number | null) {
  return value == null ? "-" : `¥${formatMoney(value)}`;
}
</script>

<style scoped lang="scss">
.quote-overview {
  @apply 'text-[13px] text-muted';
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;

  &__filters {
    @apply 'grid items-center gap-2';
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  }

  &__totals {
    @apply 'mt-4 grid gap-4 rounded-xl p-4';
    background: var(--el-color-primary-light-9);

    strong { @apply 'mt-1 block text-[21px]'; }
  }

  &__costs {
    @apply 'grid gap-3 m-0 mt-5';

    > div { @apply 'flex justify-between gap-2'; }
    dd { @apply 'm-0 font-medium text-strong'; }
  }

  &.is-horizontal {
    .quote-overview__filters { max-width: 440px; }
    .quote-overview__totals { grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr)); }
    .quote-overview__costs {
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 155px), 1fr));

      > div { @apply 'flex-col'; }
    }
  }
}
</style>
