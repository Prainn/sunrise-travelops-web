<template>
  <details
    v-if="changes.length"
    class="text-sm text-strong"
    :open="changes.some(row => row.attention)"
  >
    <summary class="cursor-pointer font-600">
      {{ $t("websiteAssistant.form.changedValues", { count: changes.length }, changes.length) }}
      <span v-if="cleared" class="ml-1 text-[var(--el-color-warning-dark-2)]">
        {{ $t("websiteAssistant.form.clearedCount", { count: cleared }, cleared) }}
      </span>
    </summary>
    <div
      v-if="filters.length > 2"
      class="mt-2 flex flex-wrap gap-1"
      role="group"
      :aria-label="$t('websiteAssistant.form.filterChanges')"
    >
      <el-button
        v-for="filter in filters"
        :key="filter.kind"
        size="default"
        :type="selected === filter.kind ? 'primary' : 'default'"
        :aria-pressed="selected === filter.kind"
        @click="selected = filter.kind"
      >
        {{ $t("websiteAssistant.form.changeTypes." + filter.kind) }} {{ filter.count }}
      </el-button>
    </div>
    <div
      :key="selected"
      class="mt-2 flex flex-col gap-2 max-h-80 overflow-auto"
      tabindex="0"
      role="region"
      :aria-label="$t('websiteAssistant.form.filterChanges')"
    >
      <div
        v-for="({ row, review }, i) in visible"
        :key="i"
        class="rounded px-2.5 py-2 [overflow-wrap:anywhere]"
        :class="row.attention ? 'bg-[var(--el-color-warning-light-9)]' : 'bg-[var(--surface-muted)]'"
      >
        <div class="mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span class="font-600">{{ label(row) }}</span>
          <span v-if="row.kind === 'added'" class="text-xs text-[var(--el-color-primary)]">
            {{ $t("websiteAssistant.form.changeTypes.added") }}
          </span>
          <template v-else-if="review">
            <span v-if="review.state === 'edited' || review.state === 'unavailable'" class="text-xs text-muted" role="status">
              {{ $t(review.state === "unavailable" ? "websiteAssistant.form.rowMoved" : "websiteAssistant.form.alreadyEdited") }}
            </span>
            <div v-else-if="review.state === 'restored'" class="flex flex-wrap items-center gap-2">
              <span class="text-xs text-muted" role="status">{{ $t("websiteAssistant.form.valueRestored") }}</span>
              <el-button
                link
                type="primary"
                :disabled="busy"
                :aria-label="$t('websiteAssistant.form.undoNamed', { field: label(row) })"
                @click="emit('restore', row, true)"
              >
                {{ $t("websiteAssistant.form.undoRestore") }}
              </el-button>
            </div>
            <el-button
              v-else
              link
              type="primary"
              :disabled="busy"
              :aria-label="$t('websiteAssistant.form.restoreNamed', { field: label(row) })"
              @click="emit('restore', row, false)"
            >
              {{ $t("websiteAssistant.form.restoreValue") }}
            </el-button>
          </template>
        </div>
        <div v-if="row.kind === 'added' && row.index !== undefined" class="whitespace-pre-wrap">
          {{ display(row, row.after) }}
        </div>
        <AssistantValueDiff
          v-else-if="review && (review.state === 'restored' || review.state === 'edited')"
          :before="display(row, row.after)"
          :after="display(row, review.value)"
          :before-label="$t('websiteAssistant.records.after')"
          :after-label="$t('websiteAssistant.form.nextValue')"
        />
        <AssistantValueDiff v-else :before="display(row, row.before)" :after="display(row, row.after)" />
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { AssistantFormFields } from "@/types/website-assistant";
import AssistantValueDiff from "./AssistantValueDiff.vue";
import { formChanges, type changeStatus, type FormChange } from "./assistant-changes";

const props = defineProps<{
  before?: AssistantFormFields;
  fields: AssistantFormFields;
  canEdit: boolean;
  busy: boolean;
  manualDays?: AssistantFormFields["days"];
  status?: (change: FormChange) => ReturnType<typeof changeStatus>;
}>();
const emit = defineEmits<{ restore: [change: FormChange, undo: boolean] }>();
const { t } = useI18n();
const selected = ref<FormChange["kind"] | "all">("all");
const changes = computed(() => formChanges(props.before, props.fields, props.manualDays));
const cleared = computed(() => changes.value.filter(row => row.kind === "cleared").length);
const filters = computed(() => (["all", "cleared", "changed", "added"] as const).map(kind => ({
  kind,
  count: kind === "all" ? changes.value.length : changes.value.filter(row => row.kind === kind).length,
})).filter(item => item.count));
const visible = computed(() => changes.value
  .filter(row => selected.value === "all" || row.kind === selected.value)
  .map(row => ({ row, review: props.canEdit && row.kind !== "added" ? props.status?.(row) : undefined })));

function label(row: FormChange) {
  const label = t("websiteAssistant.records.labels." + row.field);
  const parts = [row.day ? "D" + row.day : "", row.index === undefined ? label : label + " " + (row.index + 1)];
  if (row.item?.name && row.property !== "name") parts.push(row.item.name);
  if (row.property) parts.push(t("websiteAssistant.form.properties." + row.property));
  return parts.filter(Boolean).join(" / ");
}

function detailLabel(item: Record<string, unknown>) {
  const parts = [item.name || t("websiteAssistant.form.unnamed")];
  if (item.mode) {
    parts.push(t("websiteInquiry.transportModes." + item.mode));
    parts.push((item.from || t("websiteAssistant.form.blank")) + " → " + (item.to || t("websiteAssistant.form.blank")));
    if (item.pickup) parts.push(t("websiteAssistant.form.pickup"));
    if (item.dropoff) parts.push(t("websiteAssistant.form.dropoff"));
  }
  if (item.slot) parts.push(t("itinerary.meals." + item.slot));
  if (item.tier) parts.push(t("websiteItineraryUi.hotelTier" + item.tier));
  if (item.room) parts.push(item.room);
  if (item.breakfast !== undefined) parts.push(t(item.breakfast ? "websiteAssistant.form.breakfastYes" : "websiteAssistant.form.breakfastNo"));
  if (item.show !== undefined) parts.push(t("websiteAssistant.form.properties.show") + " " + t(item.show ? "common.yes" : "common.no"));
  if (item.description) parts.push(item.description);
  if (item.fee) parts.push(t("websiteInquiry.feeStates." + item.fee));
  return parts.join(" / ");
}

function display(row: FormChange, value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value.map(item => typeof item === "string" ? item : detailLabel(item))
      .join(t("websiteInquiry.listSeparator"));
  }
  if (typeof value === "boolean") return t(value ? "common.yes" : "common.no");
  if (row.property === "mode") return t("websiteInquiry.transportModes." + value);
  if (row.property === "fee") return t("websiteInquiry.feeStates." + value);
  if (row.property === "slot") return t("itinerary.meals." + value);
  if (row.property === "tier") return t("websiteItineraryUi.hotelTier" + value);
  return String(value);
}
</script>
