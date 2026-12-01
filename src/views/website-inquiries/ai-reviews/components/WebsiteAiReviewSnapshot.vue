<template>
  <div class="ai-review-snapshot">
    <template v-if="activeOutput">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <el-radio-group v-model="language" size="small">
          <el-radio-button value="en" :disabled="!plan?.english">
            {{ $t("websiteAiReview.snapshot.english") }}
          </el-radio-button>
          <el-radio-button value="zh" :disabled="!plan?.chinese">
            {{ $t("websiteAiReview.snapshot.chinese") }}
          </el-radio-button>
        </el-radio-group>
        <span class="text-sm font-500 text-strong">{{ activeOutput.title }}</span>
      </div>

      <div v-if="activeOutput.quotation.length" class="mb-4">
        <h4 class="m-0 mb-2 text-sm font-600 text-strong">
          {{ $t("websiteAiReview.snapshot.quotation") }}
        </h4>
        <table class="ai-review-snapshot__table">
          <thead>
            <tr>
              <th scope="col" class="w-[22%]">
                {{ $t("websiteAiReview.snapshot.hotelTier") }}
              </th>
              <th scope="col" class="w-[34%]">
                {{ $t("websiteAiReview.snapshot.vehicle") }}
              </th>
              <th scope="col" class="w-[22%]">
                {{ $t("websiteAiReview.snapshot.price") }}
              </th>
              <th scope="col" class="w-[22%]">
                {{ $t("websiteAiReview.snapshot.totalPrice") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in activeOutput.quotation"
              :key="`${row.hotelCategory ?? row.hotelTier ?? ''}-${row.vehicle}-${index}`"
            >
              <td>{{ row.hotelCategory || row.hotelTier || "—" }}</td>
              <td>{{ row.vehicle || "—" }}</td>
              <td>{{ row.unitPrice ? `RMB ${row.unitPrice}` : row.price || "—" }}</td>
              <td>{{ row.totalPrice ? `RMB ${row.totalPrice}` : "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="activeOutput.itinerary.length" class="mb-4">
        <h4 class="m-0 mb-2 text-sm font-600 text-strong">
          {{ $t("websiteAiReview.snapshot.itineraryDays") }}
        </h4>
        <table class="ai-review-snapshot__table">
          <thead>
            <tr>
              <th scope="col" class="w-[8%]">
                {{ $t("websiteAiReview.snapshot.day") }}
              </th>
              <th scope="col" class="w-[12%]">
                {{ $t("websiteAiReview.snapshot.route") }}
              </th>
              <th scope="col" class="w-[12%]">
                {{ $t("websiteAiReview.snapshot.transport") }}
              </th>
              <th scope="col" class="w-[46%]">
                {{ $t("websiteAiReview.snapshot.sightseeing") }}
              </th>
              <th scope="col" class="w-[12%]">
                {{ $t("websiteAiReview.snapshot.hotel") }}
              </th>
              <th scope="col" class="w-[10%]">
                {{ $t("websiteAiReview.snapshot.meal") }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(day, index) in activeOutput.itinerary" :key="`${day.day}-${index}`">
              <td>{{ day.day || `D${index + 1}` }}</td>
              <td>{{ day.depart || "—" }}</td>
              <td>{{ day.transportation || "—" }}</td>
              <td class="whitespace-pre-wrap">
                {{ day.sightseeing || "—" }}
              </td>
              <td>{{ day.hotel || "—" }}</td>
              <td>{{ day.meal || "—" }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="activeOutput.hotelOptions.length" class="mb-4">
        <h4 class="m-0 mb-2 text-sm font-600 text-strong">
          {{ $t("websiteAiReview.snapshot.hotels") }}
        </h4>
        <ul class="m-0 pl-4 text-sm space-y-1">
          <li v-for="(hotel, index) in activeOutput.hotelOptions" :key="`${hotel.tier}-${hotel.hotel}-${index}`">
            {{ [hotel.tierLabel || hotel.tier, hotel.city, hotel.hotel, hotel.roomType, hotel.subtotal].filter(Boolean).join(" / ") }}
          </li>
        </ul>
      </div>

      <div v-if="activeOutput.inclusions.length" class="mb-3">
        <h4 class="m-0 mb-1 text-sm font-600 text-strong">
          {{ $t("websiteAiReview.snapshot.inclusions") }}
        </h4>
        <ul class="m-0 pl-4 text-sm space-y-1">
          <li v-for="(item, index) in activeOutput.inclusions" :key="index">
            {{ item }}
          </li>
        </ul>
      </div>

      <div v-if="activeOutput.exclusions.length" class="mb-3">
        <h4 class="m-0 mb-1 text-sm font-600 text-strong">
          {{ $t("websiteAiReview.snapshot.exclusions") }}
        </h4>
        <ul class="m-0 pl-4 text-sm space-y-1">
          <li v-for="(item, index) in activeOutput.exclusions" :key="index">
            {{ item }}
          </li>
        </ul>
      </div>

      <div v-if="activeOutput.notes.length">
        <h4 class="m-0 mb-1 text-sm font-600 text-strong">
          {{ $t("websiteAiReview.snapshot.notes") }}
        </h4>
        <ol class="m-0 pl-4 text-sm space-y-1">
          <li v-for="(note, index) in activeOutput.notes" :key="index">
            {{ note }}
          </li>
        </ol>
      </div>
    </template>
    <p v-else class="m-0 text-sm text-muted">
      {{ $t("websiteAiReview.snapshot.unavailable") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { WebsiteAiReviewPlan } from "@/types/website-ai-review";

const props = defineProps<{
  plan: WebsiteAiReviewPlan | null;
}>();

const language = ref<"en" | "zh">("en");

watch(
  () => props.plan,
  (next) => {
    if (next?.english) language.value = "en";
    else if (next?.chinese) language.value = "zh";
  },
  { immediate: true },
);

const activeOutput = computed(() => {
  if (!props.plan) return undefined;
  return language.value === "en"
    ? props.plan.english ?? props.plan.chinese
    : props.plan.chinese ?? props.plan.english;
});
</script>

<style scoped lang="scss">
.ai-review-snapshot__table {
  width: 100%;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 13px;
  border-top: 1px solid var(--divider-color);
  border-left: 1px solid var(--divider-color);

  th,
  td {
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
    overflow-wrap: anywhere;
    border-right: 1px solid var(--divider-color);
    border-bottom: 1px solid var(--divider-color);
  }

  th {
    font-weight: 600;
    background: var(--surface-muted);
  }
}
</style>
