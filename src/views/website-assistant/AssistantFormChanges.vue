<template>
  <details
    v-if="changes.length"
    :open="changes.some(row => row.attention)"
    class="text-sm text-strong"
  >
    <summary class="cursor-pointer font-600">
      {{ $t("websiteAssistant.form.changedValues", { count: changes.length }, changes.length) }}
    </summary>
    <div class="mt-2 flex flex-col gap-2">
      <div
        v-for="(row, i) in changes"
        :key="i"
        class="flex flex-wrap items-center justify-between gap-1 rounded px-2 py-1.5"
        :class="row.attention ? 'bg-[var(--el-color-warning-light-9)]' : 'bg-[var(--surface-muted)]'"
      >
        <div class="flex-1 basis-56 min-w-0 break-words">
          <div class="font-600">
            {{ label(row) }}
          </div>
          <div class="mt-0.5 whitespace-pre-wrap">
            <span class="text-muted">{{ display(row, row.before) }}</span>
            <span aria-hidden="true"> → </span>
            <span class="sr-only">{{ $t("websiteAssistant.form.changedTo") }}</span>
            <strong>{{ display(row, row.after) }}</strong>
          </div>
        </div>
        <el-button
          v-if="canEdit && status(row) === 'available'"
          link
          type="primary"
          :disabled="busy"
          :aria-label="$t('websiteAssistant.form.restoreNamed', { field: label(row) })"
          @click="emit('restore', row)"
        >
          {{ $t("websiteAssistant.form.restoreValue") }}
        </el-button>
        <span v-else-if="canEdit" class="text-sm text-muted" role="status">
          {{ $t(status(row) === "restored" ? "websiteAssistant.form.valueRestored" : "websiteAssistant.form.alreadyEdited") }}
        </span>
      </div>
    </div>
  </details>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { AssistantFormFields } from "@/types/website-assistant";
import { formChanges, type FormChange } from "./assistant-changes";

const props = defineProps<{
  before?: AssistantFormFields;
  fields: AssistantFormFields;
  canEdit: boolean;
  busy: boolean;
  status: (change: FormChange) => "available" | "restored" | "edited";
}>();
const emit = defineEmits<{ restore: [change: FormChange] }>();
const { t } = useI18n();
const changes = computed(() => formChanges(props.before, props.fields));

function label(row: FormChange) {
  const label = t("websiteAssistant.records.labels." + row.field);
  const parts = [row.day ? "D" + row.day : "", row.index === undefined ? label : label + " " + (row.index + 1)];
  if (row.item?.name) parts.push(row.item.name);
  if (row.property) parts.push(t("websiteAssistant.form.properties." + row.property));
  return parts.filter(Boolean).join(" / ");
}

function display(row: FormChange, value: unknown): string {
  if (value == null || value === "" || (Array.isArray(value) && !value.length)) return t("websiteAssistant.form.blank");
  if (Array.isArray(value)) {
    return value.map(item => typeof item === "string" ? item : item.name || t("websiteAssistant.form.unnamed"))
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
