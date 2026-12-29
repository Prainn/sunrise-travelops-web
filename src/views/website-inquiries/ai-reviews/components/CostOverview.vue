<template>
  <FilterBar :model="filters" @reset="handleReset">
    <el-form-item :label="$t('websiteAiReview.costOverview.fromDate')" prop="from">
      <el-date-picker
        v-model="filters.from"
        type="date"
        value-format="YYYY-MM-DD"
        clearable
        :placeholder="$t('common.startDate')"
        @change="handleDateChange"
      />
    </el-form-item>

    <el-form-item :label="$t('websiteAiReview.costOverview.toDate')" prop="to">
      <el-date-picker
        v-model="filters.to"
        type="date"
        value-format="YYYY-MM-DD"
        clearable
        :placeholder="$t('common.endDate')"
        @change="handleDateChange"
      />
    </el-form-item>

    <el-form-item :label="$t('websiteAiReview.costOverview.provider')" prop="provider">
      <el-select v-model="filters.provider" autocomplete="new-password" @change="handleProviderChange">
        <el-option value="" :label="$t('common.all')" />
        <el-option value="deepseek" :label="$t('websiteAiReview.costOverview.deepseek')" />
        <el-option value="bailian" :label="$t('websiteAiReview.costOverview.bailian')" />
      </el-select>
    </el-form-item>

    <el-form-item :label="$t('websiteAiReview.costOverview.key')" prop="keyId" class="filter-bar__wide">
      <el-select v-model="filters.keyId" autocomplete="new-password" @change="fetchOverview">
        <el-option value="" :label="$t('common.all')" />
        <el-option value="current" :label="$t('websiteAiReview.costOverview.current')" />
        <el-option value="history" :label="$t('websiteAiReview.costOverview.history')" />
        <el-option value="unassigned" :label="$t('websiteAiReview.costOverview.unassigned')" />
        <el-option
          v-for="item in visibleKeys"
          :key="item.id"
          :value="item.id"
          :label="keyLabel(item)"
        />
      </el-select>
    </el-form-item>

    <template #actions>
      <TableToolbar :refreshing="loading" @refresh="fetchOverview" />
    </template>
  </FilterBar>

  <SectionCard fill>
    <div
      v-if="summary && (summary.missingUsage > 0 || summary.missingCost > 0)"
      class="mb-2 flex flex-wrap items-center gap-2 text-xs shrink-0"
    >
      <el-tag v-if="summary.missingUsage > 0" size="small" type="warning">
        {{ $t("websiteAssistant.usage.missingUsageCount", { count: summary.missingUsage }) }}
      </el-tag>
      <el-tag v-if="summary.missingCost > 0" size="small" type="warning">
        {{ $t("websiteAssistant.usage.missingCostCount", { count: summary.missingCost }) }}
      </el-tag>
    </div>

    <div class="mb-2 text-xs text-muted">
      {{ $t("websiteAssistant.usage.cacheBasis") }}
      <div v-if="filters.keyId">
        {{ $t("websiteAiReview.costOverview.keyBasis") }}
        <span v-if="inferredFrom">{{ $t("websiteAiReview.costOverview.inferred", { time: inferredFrom }) }}</span>
      </div>
    </div>
    <DataTable
      fill
      row-key="feature"
      :data="tableRows"
      :loading="loading"
      :error="error"
      :row-class-name="rowClassName"
      @sort-change="handleCostSort"
      @retry="fetchOverview"
    >
      <el-table-column :label="$t('websiteAiReview.costOverview.featureColumn')" min-width="180">
        <template #default="{ row }">
          <span :class="row.feature === 'total' ? 'font-600 text-strong' : 'text-strong'">
            {{ featureLabel(row.feature) }}
          </span>
        </template>
      </el-table-column>

      <el-table-column
        :label="$t('websiteAiReview.costOverview.inputTokensColumn')"
        min-width="150"
        align="right"
      >
        <template #default="{ row }">
          <span class="tabular-nums" :class="{ 'font-600 text-strong': row.feature === 'total' }">
            {{ formatCountOrMissing(row.inputTokens) }}
          </span>
        </template>
      </el-table-column>

      <el-table-column
        :label="$t('websiteAiReview.costOverview.outputTokensColumn')"
        min-width="150"
        align="right"
      >
        <template #default="{ row }">
          <span class="tabular-nums" :class="{ 'font-600 text-strong': row.feature === 'total' }">
            {{ formatCountOrMissing(row.outputTokens) }}
          </span>
        </template>
      </el-table-column>

      <el-table-column
        :label="$t('websiteAiReview.costOverview.totalTokensColumn')"
        min-width="150"
        align="right"
      >
        <template #default="{ row }">
          <span class="tabular-nums" :class="{ 'font-600 text-strong': row.feature === 'total' }">
            {{ formatCountOrMissing(row.totalTokens) }}
          </span>
        </template>
      </el-table-column>

      <UsageBreakdownColumns :has-unallocated="summary?.unallocatedCost != null" />
      <el-table-column
        :label="$t('websiteAiReview.management.costColumn')"
        prop="estimatedCost"
        sortable="custom"
        :sort-orders="['descending', 'ascending', null]"
        min-width="180"
        align="right"
      >
        <template #header="{ column }">
          <button
            type="button"
            class="min-h-6 cursor-pointer border-0 bg-transparent p-0 text-inherit font-600"
            :aria-label="$t('websiteAiReview.costOverview.sortCost', {
              order: $t(`websiteAiReview.costOverview.${costOrder ?? 'defaultOrder'}`),
            })"
          >
            {{ column.label }}
          </button>
        </template>
        <template #default="{ row }">
          <el-tooltip
            v-if="formatCnyCost(row.estimatedCost).exact"
            :content="formatCnyCost(row.estimatedCost).exact!"
            placement="top"
          >
            <span class="tabular-nums" :class="{ 'font-600 text-strong': row.feature === 'total' }">
              {{ formatCnyCost(row.estimatedCost).display }}
            </span>
          </el-tooltip>
          <span
            v-else
            class="tabular-nums"
            :class="{ 'font-600 text-strong': row.feature === 'total' }"
          >
            -
          </span>
          <span
            v-if="row.hasMissing"
            class="ml-1 text-[11px] text-[var(--el-color-warning)]"
          >
            *
          </span>
        </template>
      </el-table-column>
    </DataTable>
  </SectionCard>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useRefreshOnActivated } from "@/composables";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import { formatShanghaiDateTime } from "@/utils/format";
import type { AssistantUsageResponse, AssistantUsageRow, BillingKeyOption, BillingProvider } from "@/types/website-assistant";
import {
  formatCnyCost,
  formatCountOrMissing,
} from "@/views/website-assistant/assistant-helpers";

import UsageBreakdownColumns from "./UsageBreakdownColumns.vue";

defineOptions({ name: "CostOverview" });

const CORE_FEATURES = [
  "review",
  "language",
  "suggestion",
  "translation",
  "tripCard",
  "assistant",
] as const;

interface OverviewTableRow extends Partial<AssistantUsageRow> {
  feature: string;
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
  estimatedCost: string | null;
  hasMissing: boolean;
}

const { t } = useI18n();

const filters = reactive({
  provider: "" as BillingProvider | "",
  keyId: "",
  from: "" as string | null,
  to: "" as string | null,
});

const response = ref<AssistantUsageResponse | null>(null);
type CostOrder = "ascending" | "descending" | null;
const costOrder = ref<CostOrder>(null);
const loading = ref(false);
const error = ref("");
let loadSeq = 0;

const summary = computed(() => response.value?.summary ?? null);

const visibleKeys = computed(() =>
  (response.value?.billingKeys ?? []).filter((key) => !filters.provider || key.provider === filters.provider),
);
const inferredFrom = computed(() => {
  const match = visibleKeys.value.find((key) => key.inferredFrom);
  return match?.inferredFrom ? formatShanghaiDateTime(match.inferredFrom) : "";
});

function keyLabel(key: BillingKeyOption) {
  const provider = t(`websiteAiReview.costOverview.${key.provider}`);
  const status = key.current ? "active" : key.activatedAt ? "past" : "probe";
  const date = formatShanghaiDateTime(key.activatedAt ?? key.registeredAt);
  const time = key.activatedAt ? date : t("websiteAiReview.costOverview.registered", { date });
  const sameSuffix = visibleKeys.value.some((other) => other.id !== key.id &&
    other.provider === key.provider && other.suffix === key.suffix);
  const suffix = sameSuffix ? `${key.suffix} (${key.id.slice(0, 6)})` : key.suffix;
  return `${t(`websiteAiReview.costOverview.${status}`)} / ${provider} ••••${suffix} / ${time}`;
}

function toOverviewRow(feature: string, row?: AssistantUsageRow): OverviewTableRow {
  if (!row) {
    return {
      feature,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      estimatedCost: "0",
      hasMissing: false,
    };
  }
  return {
    ...row,
    feature,
    inputTokens: row.input,
    outputTokens: row.output,
    totalTokens: row.tokens,
    estimatedCost: row.cost,
    hasMissing: (row.missingCost ?? 0) > 0 || (row.missingUsage ?? 0) > 0,
  };
}

const tableRows = computed<OverviewTableRow[]>(() => {
  const current = response.value;
  if (!current) return [];
  const byKey = new Map<string, AssistantUsageRow>(
    current.list.map((item) => [item.key, item]),
  );
  const rows: OverviewTableRow[] = CORE_FEATURES.map((feature) =>
    toOverviewRow(feature, byKey.get(feature)),
  );
  const coreSet = new Set<string>(CORE_FEATURES);
  for (const item of current.list) {
    if (!coreSet.has(item.key)) {
      rows.push(toOverviewRow(item.key, item));
    }
  }
  if (costOrder.value) {
    const direction = costOrder.value === "ascending" ? 1 : -1;
    rows.sort((a, b) => {
      if (a.estimatedCost === null) return b.estimatedCost === null ? 0 : 1;
      if (b.estimatedCost === null) return -1;
      return direction * (Number(a.estimatedCost) - Number(b.estimatedCost));
    });
  }
  const sum = current.summary;
  const noRecords = (sum.records ?? sum.calls ?? 0) === 0;
  rows.push({
    ...sum,
    feature: "total",
    inputTokens: noRecords ? 0 : sum.input,
    outputTokens: noRecords ? 0 : sum.output,
    totalTokens: noRecords ? 0 : sum.tokens,
    estimatedCost: noRecords ? "0" : sum.cost,
    hasMissing: (sum.missingCost ?? 0) > 0 || (sum.missingUsage ?? 0) > 0,
  });
  return rows;
});

function handleCostSort({ order }: { order: CostOrder }) {
  costOrder.value = order;
}

function featureLabel(code: string): string {
  const map: Record<string, string> = {
    review: t("websiteAiReview.costOverview.features.review"),
    language: t("websiteAiReview.costOverview.features.language"),
    suggestion: t("websiteAiReview.costOverview.features.suggestion"),
    translation: t("websiteAiReview.costOverview.features.translation"),
    tripCard: t("websiteAiReview.costOverview.features.tripCard"),
    assistant: t("websiteAssistant.usage.features.assistant"),
    knowledge: t("websiteAssistant.usage.features.knowledge"),
    check: t("websiteAssistant.usage.features.check"),
    total: t("websiteAiReview.costOverview.features.total"),
  };
  return map[code] ?? code;
}

function rowClassName({ row }: { row: OverviewTableRow }): string {
  return row.feature === "total" ? "cost-overview__total-row" : "";
}

async function fetchOverview() {
  const from = filters.from?.trim() || undefined;
  const to = filters.to?.trim() || undefined;
  if (from && to && from > to) {
    ElMessage.warning(t("websiteAiReview.costOverview.invalidDateRange"));
    return;
  }
  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  try {
    const result = await websiteAssistantService.usage({
      view: "features",
      page: 1,
      pageSize: 50,
      sort: "cost",
      ...(filters.provider ? { provider: filters.provider } : {}),
      ...(filters.keyId ? { keyId: filters.keyId } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    });
    if (seq !== loadSeq) return;
    response.value = result;
  } catch (cause) {
    if (seq !== loadSeq) return;
    error.value = websiteErrorMessage(cause);
    response.value = null;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function handleDateChange() {
  void fetchOverview();
}

function handleProviderChange() {
  filters.keyId = "";
  void fetchOverview();
}

function handleReset() {
  filters.provider = "";
  filters.keyId = "";
  filters.from = "";
  filters.to = "";
  void fetchOverview();
}

onMounted(() => {
  void fetchOverview();
});

useRefreshOnActivated(() => {
  void fetchOverview();
});
</script>

<style scoped lang="scss">
:deep(.cost-overview__total-row > td) {
  background: var(--surface-muted) !important;
}
</style>
