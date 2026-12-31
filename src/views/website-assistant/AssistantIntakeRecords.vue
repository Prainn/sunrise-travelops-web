<template>
  <AppDialog
    :model-value="true"
    :title="$t('websiteAssistant.records.title')"
    size="xl"
    append-to-body
    modal-class="use-app-theme"
    @update:model-value="emit('close')"
  >
    <div class="flex flex-col gap-4 text-sm leading-6">
      <div class="flex flex-wrap items-center gap-2">
        <el-select
          v-model="selected"
          class="max-w-full w-76"
          :aria-label="$t('websiteAssistant.records.round')"
          autocomplete="new-password"
          popper-class="use-app-theme"
        >
          <el-option
            v-for="item in records"
            :key="keyOf(item)"
            :value="keyOf(item)"
            :label="label(item)"
          />
        </el-select>
        <div class="flex">
          <el-button size="default" :disabled="index + 1 >= records.length" @click="shift(1)">
            {{ $t("websiteAssistant.records.previous") }}
          </el-button>
          <el-button size="default" :disabled="index <= 0" @click="shift(-1)">
            {{ $t("websiteAssistant.records.next") }}
          </el-button>
        </div>
        <span v-if="active" class="ml-auto flex flex-wrap gap-x-3 text-xs text-muted">
          <span>{{ detail?.model }}</span>
          <time :datetime="active.recordedAt">{{ formatDateTime(active.recordedAt) }}</time>
        </span>
      </div>
      <div v-if="error" role="alert" class="flex flex-wrap items-center gap-2">
        {{ error }}
        <el-button size="default" @click="reload++">
          {{ $t("common.retry") }}
        </el-button>
      </div>
      <div v-else-if="!detail" role="status">
        {{ $t("common.loading") }}
      </div>

      <section v-else-if="active" :key="selected" class="flex flex-col gap-3 min-w-0 [overflow-wrap:anywhere]">
        <div class="grid gap-4 md:grid-cols-2">
          <div class="min-w-0">
            <strong class="text-strong">{{ $t("websiteAssistant.records." + (active.kind === "extract" ? "selection" : active.kind === "manual" ? "manual" : "user")) }}</strong>
            <div v-if="active.kind === 'extract'" class="max-h-40 overflow-auto">
              <div v-for="(part, i) in detail.original" :key="i" class="mb-2 whitespace-pre-wrap">
                <span class="text-muted mr-2">{{ i + 1 }}. {{ $t("websiteAssistant.records." + part.role) }}</span>{{ part.text }}
              </div>
            </div>
            <pre v-else-if="active.kind === 'manual' && detail.manual" class="m-0 whitespace-pre-wrap max-h-40 overflow-auto text-xs">{{ pretty(detail.manual) }}</pre>
            <div v-else class="whitespace-pre-wrap max-h-40 overflow-auto">
              {{ detail.question }}
            </div>
          </div>
          <div class="min-w-0">
            <strong class="text-strong">{{ $t("websiteAssistant.records.reply") }}</strong>
            <div class="whitespace-pre-wrap max-h-40 overflow-auto">
              <div v-for="(question, i) in detail.preview?.questions" :key="i">
                {{ question }}
              </div>
              <div :class="{ 'text-muted': detail.preview?.questions?.length }">
                {{ detail.answer }}
              </div>
              <div v-if="detail.saved" class="font-600 text-[var(--el-color-success)]">
                {{ $t("websiteAssistant.records.savedCodes", { inquiry: detail.saved.inquiry.code, plan: detail.saved.plan.code }) }}
              </div>
            </div>
          </div>
        </div>

        <details v-if="active.kind !== 'extract' && detail.original.length">
          <summary class="cursor-pointer text-[var(--el-color-primary)]">
            {{ $t("websiteAssistant.records.selection") }}
          </summary>
          <p v-for="(part, i) in detail.original" :key="i" class="whitespace-pre-wrap my-2">
            <strong>{{ i + 1 }}. {{ $t("websiteAssistant.records." + part.role) }}</strong> {{ part.text }}
          </p>
        </details>
        <div v-if="detail.stage !== 'done' || problems.length" role="status" class="rounded-[var(--custom-radius)] bg-[var(--el-color-warning-light-9)] px-3 py-2">
          <div v-if="detail.stage !== 'done'">
            {{ $t("websiteAssistant.records.stage." + detail.stage) }} {{ detail.problem }}
          </div>
          <template v-if="problems.length">
            <strong>{{ $t("websiteAssistant.records.invalid") }}</strong>
            <div v-for="(item, i) in problems" :key="i" class="flex flex-wrap gap-x-3">
              <code>{{ item.path }}</code>
              <AssistantRecordValue :value="item.value" />
              <span class="text-muted">{{ item.code }}</span>
            </div>
          </template>
        </div>
        <details v-if="detail.preview?.issues.length || detail.preview?.changes.length">
          <summary class="cursor-pointer text-[var(--el-color-primary)]">
            {{ $t("websiteAssistant.records.notices") }}
          </summary>
          <div v-for="(line, i) in [...(detail.preview?.issues ?? []), ...(detail.preview?.changes ?? [])]" :key="i">
            {{ line }}
          </div>
        </details>
        <div class="flex flex-wrap gap-3 items-center pt-1">
          <el-radio-group v-model="view" :aria-label="$t('websiteAssistant.records.sections')">
            <el-radio-button v-if="detail.fields" value="fields">
              {{ $t("websiteAssistant.records.comparison") }}
            </el-radio-button>
            <el-radio-button v-if="active.kind !== 'manual'" value="raw">
              {{ $t("websiteAssistant.records.raw") }}
            </el-radio-button>
            <el-radio-button value="steps">
              {{ $t("websiteAssistant.records.steps") }}
            </el-radio-button>
          </el-radio-group>
          <template v-if="view === 'fields'">
            <el-input
              v-model="keyword"
              class="ml-auto max-w-60"
              :aria-label="$t('websiteAssistant.records.find')"
              :placeholder="$t('websiteAssistant.records.find')"
              clearable
            />
            <el-checkbox v-if="active.kind !== 'extract'" v-model="changesOnly">
              {{ $t("websiteAssistant.records.changesOnly") }}
            </el-checkbox>
          </template>
        </div>
        <template v-if="view === 'fields'">
          <AssistantFormChanges
            v-if="detail.before && detail.fields && (active.kind === 'manual' || active.kind === 'correct')"
            :before="detail.before"
            :fields="detail.fields"
            :can-edit="false"
            :busy="false"
            :manual-days="detail.manual?.days"
          />
          <p class="text-xs text-muted m-0">
            {{ $t("websiteAssistant.records.hint") }}
          </p>
          <div v-if="!rows.length" role="status">
            {{ $t("websiteAssistant.records.noMatch") }}
          </div>
          <div
            v-else
            class="max-h-[45dvh] overflow-auto"
            tabindex="0"
            role="region"
            :aria-label="$t('websiteAssistant.records.comparison')"
          >
            <table class="w-full table-fixed border-spacing-0 text-left text-sm leading-5">
              <thead>
                <tr>
                  <th
                    v-for="column in columns"
                    :key="column"
                    scope="col"
                    class="sticky top-0 bg-[var(--surface-muted)] px-2 py-2"
                    :class="{ 'w-1/5': column === 'field' }"
                  >
                    {{ $t("websiteAssistant.records." + column) }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.key" class="align-top">
                  <th scope="row" class="p-2 text-strong font-500 border-0 border-b border-solid border-[var(--divider-color)]">
                    {{ row.label }}
                  </th>
                  <td
                    v-for="col in values"
                    :key="col"
                    class="p-2 border-0 border-b border-solid border-[var(--divider-color)]"
                    :class="{ 'bg-[var(--el-color-primary-light-9)]': col === 'after' && row.changed && active.kind !== 'extract' }"
                  >
                    <AssistantRecordValue :value="row[col]" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
        <template v-else-if="view === 'raw'">
          <span v-if="detail.rawReply == null" class="text-muted">{{ $t("websiteAssistant.records.noReply") }}</span>
          <pre v-else class="m-0 bg-[var(--surface-muted)] p-3 rounded-[var(--custom-radius)] text-sm whitespace-pre-wrap">{{ detail.rawReply }}</pre>
        </template>
        <template v-else>
          <details v-for="part in parts" :key="part.name" class="border-0 border-b border-solid border-[var(--divider-color)] pb-2">
            <summary class="cursor-pointer font-500 text-strong">
              {{ $t("websiteAssistant.records.parts." + part.name) }}
            </summary>
            <pre class="m-0 mt-2 bg-[var(--surface-muted)] p-3 rounded-[var(--custom-radius)] text-sm whitespace-pre-wrap">{{ pretty(part.value) }}</pre>
          </details>
        </template>
      </section>
    </div>
    <template #footer>
      <span class="mr-auto text-muted text-xs">{{ $t("websiteAssistant.records.privacy") }}</span>
      <el-button size="default" @click="emit('close')">
        {{ $t("common.close") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { AssistantRecordDetail, AssistantRecordSummary } from "@/types/website-assistant";
import AppDialog from "@/components/AppDialog/index.vue";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import { formatDateTime } from "@/utils";
import AssistantFormChanges from "./AssistantFormChanges.vue";
import AssistantRecordValue from "./AssistantRecordValue.vue";
import { intakeRows, invalidValues, recordValue } from "./assistant-records";

const props = defineProps<{ sessionId: string; records: AssistantRecordSummary[] }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const selected = ref(keyOf(props.records[0]!));
const detail = shallowRef<AssistantRecordDetail>();
const error = ref("");
const reload = ref(0);
const keyword = ref("");
const changesOnly = ref(false);
const view = ref<"raw" | "fields" | "steps">("fields");

const index = computed(() => props.records.findIndex((item) => keyOf(item) === selected.value));
const active = computed(() => props.records[index.value]);
const problems = computed(() => detail.value ? invalidValues(detail.value) : []);
const values = computed(() => {
  const names: ("before" | "reply" | "after")[] = [];
  if (active.value?.kind !== "extract") names.push("before");
  if (active.value?.kind !== "manual") names.push("reply");
  names.push("after");
  return names;
});
const columns = computed(() => ["field", ...values.value.map((key) => key === "reply" ? "fromModel" : key)]);
const comparison = computed(() => detail.value ? intakeRows(detail.value).map((row) => {
  const day = row.day == null ? "" : t("websiteAssistant.records.day", { day: row.day }) + " ";
  const label = day + t("websiteAssistant.records.labels." + row.field);
  return { ...row, key: day + row.field, label };
}) : []);
const rows = computed(() => {
  const needle = keyword.value.trim().toLowerCase();
  return comparison.value.filter((row) =>
    (!changesOnly.value || row.changed) && (!needle || [row.label, row.key, ...values.value.map((k) => recordValue(row[k]))]
      .some((value) => value.toLowerCase().includes(needle))),
  );
});
const parts = computed(() => {
  const keys = ["request", "finishReason", "decoded", "mapped", "before", "manual", "merged", "expanded", "fields", "preview", "saved"] as const;
  return keys.map((name) => ({ name, value: detail.value?.[name] })).filter((part) => part.value != null);
});

watch([() => props.sessionId, selected, () => active.value?.saved, reload], async (_, __, onCleanup) => {
  let current = true;
  onCleanup(() => { current = false; });
  detail.value = undefined;
  error.value = "";
  const item = active.value;
  if (!item) {
    emit("close");
    return;
  }
  try {
    const response = await websiteAssistantService.intakeRecord(props.sessionId, item.turnId, item.attempt);
    if (!current) return;
    detail.value = response;
    if (!response.fields) view.value = item.kind === "manual" ? "steps" : "raw";
    else if (view.value === "raw" && item.kind === "manual") view.value = "fields";
    if (item.kind === "extract") changesOnly.value = false;
  } catch (cause) {
    if (current) error.value = websiteErrorMessage(cause);
  }
}, { immediate: true });

function keyOf(item: AssistantRecordSummary) {
  return item.turnId + "/" + item.attempt;
}

function label(item: AssistantRecordSummary) {
  return [
    t("websiteAssistant.records.seq", { number: item.seq }),
    t("websiteAssistant.records." + item.kind),
    item.version && t("websiteAssistant.records.version", { number: item.version }),
    item.attempt > 1 && t("websiteAssistant.records.attempt", { number: item.attempt }),
    item.saved && t("websiteAssistant.records.saved"),
  ].filter(Boolean).join("  ");
}

function shift(step: number) {
  const next = props.records[index.value + step];
  if (next) selected.value = keyOf(next);
}

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}
</script>
