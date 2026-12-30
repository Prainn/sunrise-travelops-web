<template>
  <div class="flex flex-col gap-2 rounded-[var(--custom-radius)] border border-solid border-[var(--el-color-success-light-5)] bg-[var(--el-color-success-light-9)] p-3">
    <div role="status" class="text-sm font-600 text-strong">
      {{ $t(result.status === 'quoted' ? "websiteAssistant.form.quotedResult" : "websiteAssistant.form.createdSuccess", { inquiryCode: result.code, itineraryCode: result.itineraryCode }) }}
    </div>
    <div v-if="result.duration" class="flex flex-wrap gap-x-3 gap-y-1 text-sm text-strong">
      <span v-if="result.serviceDates?.length" class="break-words">
        {{ $t("websiteWorkspace.serviceDatesWithCount", {
          dates: serviceDateRanges(result.serviceDates).join($t("websiteInquiry.listSeparator")),
          count: result.serviceDates.length,
        }) }}
      </span>
      <template v-else>
        <span v-if="result.startDate">{{ result.startDate }}</span>
        <span>{{ $t("websiteInquiry.dayCount", { days: result.duration }, result.duration) }}</span>
      </template>
      <span v-if="result.hotelNights">{{ $t("websiteAssistant.form.hotelNights", { count: result.hotelNights }, result.hotelNights) }}</span>
    </div>
    <div class="flex flex-wrap gap-2">
      <el-button
        size="default"
        type="primary"
        @click="openInNewTab({
          name: 'InquiryItineraries',
          params: { inquiryId: result.inquiryId },
          query: { module: 'website', itineraryId: result.itineraryId },
        }, { reuse: true })"
      >
        {{ $t(result.status === 'quoted' ? "websiteAssistant.form.viewItinerary" : "websiteAssistant.form.openDraftItinerary") }}
      </el-button>
      <el-button
        size="default"
        @click="openInNewTab({
          name: 'WebsiteInquiryList', query: { inquiryId: result.inquiryId },
        }, { reuse: true })"
      >
        {{ $t("websiteAssistant.form.openBoundInquiry") }}
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useOpenInNewTab } from "@/composables";
import { serviceDateRanges } from "@/utils/service-dates";
import type { AssistantFormResult } from "@/types/website-assistant";

defineProps<{ result: AssistantFormResult }>();
const openInNewTab = useOpenInNewTab();
</script>
