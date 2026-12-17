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

    <template #actions>
      <TableToolbar :refreshing="loading" @refresh="fetchOverview" />
    </template>
  </FilterBar>

  <SectionCard fill>
    <p class="m-0 text-xs leading-5 text-muted">
      {{ $t("websiteAiReview.costOverview.dateHint") }}
    </p>
    <DataTable
      fill
      row-key="feature"
      :data="tableRows"
      :loading="loading"
      :error="error"
      :row-class-name="rowClassName"
      @retry="fetchOverview"
    >
      <el-table-column :label="$t('websiteAiReview.costOverview.featureColumn')" min-width="180">
        <template #default="{ row }">
          <span :class="row.feature === 'total' ? 'font-600 text-strong' : 'text-strong'">
            {{ $t(`websiteAiReview.costOverview.features.${row.feature}`) }}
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
            {{ formatTokenCount(row.inputTokens) }}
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
            {{ formatTokenCount(row.outputTokens) }}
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
            {{ formatTokenCount(row.totalTokens) }}
          </span>
        </template>
      </el-table-column>

      <el-table-column
        :label="$t('websiteAiReview.costOverview.estimatedCostColumn')"
        min-width="180"
        align="right"
      >
        <template #default="{ row }">
          <span class="tabular-nums" :class="{ 'font-600 text-strong': row.feature === 'total' }">
            {{ formatEstimatedCost(row.estimatedCost) }}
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
import { websiteErrorMessage } from "@/services/website.service";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import type { WebsiteAiCostOverview, WebsiteAiCostOverviewRow } from "@/types/website-ai-review";

const { t } = useI18n();

const filters = reactive({
  from: "" as string | null,
  to: "" as string | null,
});

const overview = ref<WebsiteAiCostOverview | null>(null);
const loading = ref(false);
const error = ref("");
let loadSeq = 0;

const tableRows = computed<WebsiteAiCostOverviewRow[]>(() => {
  const current = overview.value;
  if (!current) return [];
  return [...current.list, current.total];
});

function formatTokenCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-US");
}

function formatEstimatedCost(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const code = overview.value?.currency === "CNY" || !overview.value?.currency ? "RMB" : overview.value.currency;
  return `${code} ${value}`;
}

function rowClassName({ row }: { row: WebsiteAiCostOverviewRow }): string {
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
    const query = from || to ? { ...(from ? { from } : {}), ...(to ? { to } : {}) } : undefined;
    const result = await websiteAiReviewService.costOverview(query);
    if (seq !== loadSeq) return;
    overview.value = result;
  } catch (cause) {
    if (seq !== loadSeq) return;
    error.value = websiteErrorMessage(cause);
    overview.value = null;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function handleDateChange() {
  void fetchOverview();
}

function handleReset() {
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
