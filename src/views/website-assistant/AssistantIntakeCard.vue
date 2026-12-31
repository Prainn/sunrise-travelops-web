<template>
  <section
    v-if="payload"
    class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--content-bg)] p-4 text-sm text-strong break-words"
    :aria-label="$t('websiteAssistant.form.title')"
  >
    <header class="flex flex-wrap gap-2 items-center justify-between">
      <div class="flex flex-wrap gap-x-3 items-baseline">
        <strong class="text-base">{{ payload.fields.customerName || $t("websiteAssistant.form.unnamed") }}</strong>
        <span>{{ payload.fields.country }}</span>
        <span v-if="payload.fields.pax">{{ $t("websiteAssistant.intake.pax", { count: payload.fields.pax }) }}</span>
      </div>
      <el-button
        text
        type="primary"
        :disabled="busy"
        @click="emit('edit')"
      >
        {{ $t(readOnly ? "websiteAssistant.intake.view" : "websiteAssistant.intake.edit") }}
      </el-button>
    </header>
    <dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 leading-5">
      <template v-for="row in rows" :key="row[0]">
        <dt class="text-muted">
          {{ row[0] }}
        </dt>
        <dd class="m-0 whitespace-pre-wrap">
          {{ row[1] }}
        </dd>
      </template>
    </dl>
    <details v-if="days.length" class="mt-3" :open="days.length <= 10 && !!payload.preview.coveredDays.length">
      <summary class="cursor-pointer text-muted">
        {{ $t("websiteAssistant.intake.days", { known: payload.preview.coveredDays.length, total: days.length }) }}
      </summary>
      <div class="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px] leading-5">
        <template v-for="day in days" :key="day.number">
          <span class="text-muted">D{{ day.number }} {{ day.date }}</span>
          <span>
            {{ day.route || $t("websiteAssistant.intake.unknown") }}
            <span v-if="day.overnight" class="inline-block ml-1 text-muted">{{ $t("websiteAssistant.intake.stay", { city: day.overnight }) }}</span>
          </span>
        </template>
      </div>
    </details>
    <details v-if="payload.fields.originalMessage" class="mt-3">
      <summary class="cursor-pointer text-muted">
        {{ $t("inquiry.originalMessage") }}
      </summary>
      <p class="whitespace-pre-wrap mt-2 mb-0 leading-6">
        {{ payload.fields.originalMessage }}
      </p>
    </details>
    <div v-if="payload.preview.changes.length" class="mt-2 text-warning text-xs leading-5">
      <div v-for="(change, i) in payload.preview.changes" :key="i">
        {{ change }}
      </div>
    </div>
    <div v-if="!readOnly" role="status" class="mt-3 pt-3 border-t border-t-solid border-[var(--divider-color)] whitespace-pre-line">
      {{ task.state === "ready" ? $t("websiteAssistant.intake.ready") : payload.preview.questions?.join("\n") || payload.preview.issues.join("\n") }}
    </div>
    <div v-if="!readOnly && task.state === 'ready'" class="flex flex-wrap items-center gap-2 justify-between mt-2">
      <span class="text-muted text-xs">{{ $t("websiteAssistant.intake.willCreate", { count: days.length }) }}</span>
      <el-button type="primary" :disabled="busy" @click="emit('confirm')">
        {{ $t("websiteAssistant.intake.confirm") }}
      </el-button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { AssistantFormTask } from "@/types/website-assistant";
import { serviceDateRanges, serviceDayDate } from "@/utils/service-dates";
import { inquirySourceChannelLabel } from "@/views/inquiries/options";
import { cityRoute } from "./assistant-form";

const props = defineProps<{ task: AssistantFormTask; readOnly: boolean; busy: boolean }>();
const emit = defineEmits<{ edit: []; confirm: [] }>();
const { t } = useI18n();
const payload = computed(() => props.task.payload);
const days = computed(() => {
  if (!payload.value) return [];
  const { fields, preview } = payload.value;
  const byNumber = new Map(fields.days?.map(day => [day.number, day]));
  return preview.plan.days.map((_, i) => {
    const number = i + 1;
    const day = byNumber.get(number);
    return {
      number,
      date: serviceDayDate({ startDate: preview.inquiry.startDate ?? null, serviceDates: preview.inquiry.serviceDates }, number),
      route: day && cityRoute(day, t("websiteAssistant.intake.unknown")),
      overnight: day?.overnight,
    };
  });
});
const rows = computed(() => {
  if (!payload.value) return [];
  const { fields, preview } = payload.value;
  const dates = preview.inquiry.serviceDates;
  return [
    [t("websiteInquiry.contactInfo"), fields.contactInfo],
    [t("websiteInquiry.contactChannel"), inquirySourceChannelLabel(fields.contactChannel || "", t)],
    [t("websiteInquiry.acquisitionSource"), fields.acquisitionSource],
    [t("websiteInquiry.receivedAt"), preview.inquiry.receivedAt],
    [t("websiteAssistant.form.plannedDays"), days.value.length ? t("websiteInquiry.dayCount", { days: days.value.length }, days.value.length) : ""],
    [t(dates?.length ? "websiteAssistant.form.serviceDates" : "common.startDate"), dates?.length ? serviceDateRanges(dates).join(t("websiteInquiry.listSeparator")) : fields.startDate],
    [t("websiteInquiry.destinations"), fields.destinations?.join(t("websiteInquiry.listSeparator"))],
    [t("websiteAssistant.form.requirements"), fields.requirements],
    [t("inquiry.owner"), preview.owner],
  ].filter((row): row is [string, string] => !!row[1]);
});
</script>
