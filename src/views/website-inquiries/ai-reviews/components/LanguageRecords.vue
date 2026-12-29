<template>
  <FilterBar :model="filters" @reset="reset">
    <el-form-item :label="$t('common.keywords')" prop="keyword" class="filter-bar__wide">
      <el-input
        v-model.trim="filters.keyword"
        clearable
        maxlength="100"
        :placeholder="$t('languageTools.search')"
        @update:model-value="recordSearch.schedule"
        @keydown.enter="runOnEnter($event, search)"
        @clear="search"
      />
    </el-form-item>
    <el-form-item :label="$t('common.dateRange')" prop="dates" class="filter-bar__wide">
      <el-date-picker
        v-model="filters.dates"
        type="daterange"
        value-format="YYYY-MM-DD"
        :start-placeholder="$t('common.startDate')"
        :end-placeholder="$t('common.endDate')"
        @change="search"
      />
    </el-form-item>
    <el-form-item :label="$t('websiteAiReview.meta.actor')" prop="actor">
      <el-input
        v-model.trim="filters.actor"
        clearable
        maxlength="100"
        :placeholder="$t('languageTools.actor')"
        @update:model-value="recordSearch.schedule"
        @keydown.enter="runOnEnter($event, search)"
        @clear="search"
      />
    </el-form-item>
    <el-form-item :label="$t('common.status')" prop="status">
      <el-select
        v-model="filters.status"
        autocomplete="new-password"
        clearable
        value-on-clear=""
        :placeholder="$t('websiteAiReview.management.allStatuses')"
        @change="search"
      >
        <el-option value="" :label="$t('websiteAiReview.management.allStatuses')" />
        <el-option
          v-for="statusOption in STATUSES"
          :key="statusOption"
          :value="statusOption"
          :label="$t(statusOption === 'running' ? 'languageTools.running' : `websiteAiReview.statuses.${statusOption}`)"
        />
      </el-select>
    </el-form-item>
    <el-form-item :label="$t('common.type')" prop="mode">
      <el-select
        v-model="filters.mode"
        autocomplete="new-password"
        clearable
        value-on-clear=""
        :placeholder="$t('common.all')"
        @change="search"
      >
        <el-option value="" :label="$t('common.all')" />
        <el-option
          v-for="option in MODES"
          :key="option"
          :label="$t(`languageTools.${option}`)"
          :value="option"
        />
      </el-select>
    </el-form-item>
    <template #actions>
      <TableToolbar :refreshing="loading" @refresh="fetchRecords" />
    </template>
  </FilterBar>

  <SectionCard fill>
    <DataTable
      fill
      row-key="id"
      :data="records"
      :loading="loading"
      :error="error"
      :filtered="filtered"
      row-class-name="cursor-pointer"
      @row-click="open"
      @retry="fetchRecords"
    >
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('common.type')" width="170">
        <template #default="{ row }">
          <div v-if="row.mode">
            {{ $t(`languageTools.${row.mode}`) }}
          </div>
          <span v-if="row.mode" class="text-xs text-muted">{{ $t(`languageTools.${direction(row)}`) }}</span>
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('languageTools.input')"
        prop="input"
        min-width="190"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <div class="truncate">
            {{ row.input }}
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.result')" min-width="190" :show-overflow-tooltip="false">
        <template #default="{ row }">
          <div class="truncate">
            {{ row.result || row.failure || "-" }}
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteAiReview.meta.actor')" width="140">
        <template #default="{ row }">
          {{ row.actorName || row.username }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.createdAt')" width="155">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column prop="model" :label="$t('websiteAiReview.meta.model')" width="145" />
      <el-table-column :label="$t('common.status')" width="95">
        <template #default="{ row }">
          <el-tag v-if="row.status" size="small" :type="row.status === 'completed' ? 'success' : row.status === 'failed' ? 'danger' : 'info'">
            {{ $t(row.status === "running" ? "languageTools.running" : `websiteAiReview.statuses.${row.status}`) }}
          </el-tag>
        </template>
      </el-table-column>
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('websiteAiReview.management.tokensColumn')" width="120">
        <template #default="{ row }">
          {{ formatUsageNumber(row.usage?.total) }}
        </template>
      </el-table-column>
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('websiteAiReview.management.costColumn')" width="145">
        <template #default="{ row }">
          {{ cost(row) }}
        </template>
      </el-table-column>
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('common.actions')" width="90" fixed="right">
        <template #default="{ row }">
          <RowActions>
            <el-button link type="primary" @click.stop="open(row)">
              {{ $t("common.details") }}
            </el-button>
          </RowActions>
        </template>
      </el-table-column>
    </DataTable>
    <Pagination
      v-if="total"
      :page="page"
      :limit="pageSize"
      :total="total"
      @update:page="changePage"
      @update:limit="changeSize"
    />
  </SectionCard>

  <AppDialog
    v-model="visible"
    append-to-body
    destroy-on-close
    size="lg"
    :title="$t('languageTools.records')"
  >
    <div v-if="selected" class="flex flex-col gap-3">
      <strong>{{ $t("languageTools.input") }}</strong>
      <p class="whitespace-pre-wrap break-words">
        {{ selected.input }}
      </p>
      <template v-if="selected.status === 'failed'">
        <strong>{{ $t("websiteAiReview.failure.reason") }}</strong>
        <p class="whitespace-pre-wrap break-words text-danger">
          <span v-if="selected.failureDetail">{{ $t(`languageTools.${selected.failureDetail.stage}Failed`) }}{{ $t("common.colon") }}</span>{{ selected.failure }}
        </p>
        <template v-if="selected.failureDetail?.content">
          <strong>{{ $t(selected.failureDetail.stage === "review" ? "languageTools.submittedDraft" : "languageTools.generationResponse") }}</strong>
          <p class="whitespace-pre-wrap break-words">
            {{ selected.failureDetail.content }}
          </p>
        </template>
        <details v-if="selected.failureDetail?.review">
          <summary class="cursor-pointer font-semibold">
            {{ $t("languageTools.reviewResponse") }}
          </summary>
          <p class="mt-2 whitespace-pre-wrap break-words">
            {{ selected.failureDetail.review }}
          </p>
        </details>
      </template>
      <template v-else>
        <strong>{{ $t("common.result") }}</strong>
        <p class="whitespace-pre-wrap break-words">
          {{ selected.result || $t("languageTools.running") }}
        </p>
      </template>
      <template v-if="selected.usage">
        <strong>{{ $t("websiteAiReview.management.tokensColumn") }}</strong>
        <p>
          {{ $t("languageTools.tokenBreakdown", {
            input: formatUsageNumber(selected.usage.input),
            output: formatUsageNumber(selected.usage.output),
            total: formatUsageNumber(selected.usage.total),
          }) }}
        </p>
      </template>
    </div>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { useRefreshOnActivated } from "@/composables";
import { languageToolsService } from "@/services/language-tools.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { LanguageMode, LanguageRecord, LanguageStatus } from "@/types/language-tools";
import { formatDateTime, runOnEnter } from "@/utils";
import { dateRangeToIsoBounds, formatUsageNumber } from "../ai-review-helpers";

const MODES = ["translate", "polish", "email"] as const;
const STATUSES: readonly LanguageStatus[] = ["running", "completed", "failed"];
const filters = reactive({
  keyword: "",
  dates: null as string[] | null,
  actor: "",
  status: "" as LanguageStatus | "",
  mode: "" as LanguageMode | "",
});
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const records = ref<LanguageRecord[]>([]);
const selected = ref<LanguageRecord>();
const visible = ref(false);
const loading = ref(false);
const error = ref("");
let seq = 0;
const recordSearch = useDebouncedSearch({
  search,
  onInput: () => {
    seq++;
    page.value = 1;
  },
});

const filtered = computed(() => !!(filters.keyword || filters.actor || filters.status || filters.mode || filters.dates?.length));

onMounted(fetchRecords);
useRefreshOnActivated(fetchRecords);

function direction(row: LanguageRecord) {
  if (!row.sourceLanguage) return row.direction;
  return row.sourceLanguage === "zh" ? "zh-en" : row.mode === "translate" ? "en-zh" : "en-en";
}

function cost(row: LanguageRecord) {
  return row.usage?.estimatedCost?.toLocaleString("en-US", { maximumFractionDigits: 9 }) ?? "-";
}

function open(row: LanguageRecord) {
  selected.value = row;
  visible.value = true;
}

function reset() {
  Object.assign(filters, { keyword: "", dates: null, actor: "", status: "", mode: "" });
  search();
}

function changeSize(size: number) {
  pageSize.value = size;
  search();
}

function search() {
  changePage(1);
}

function changePage(value: number) {
  page.value = value;
  void fetchRecords();
}

async function fetchRecords() {
  recordSearch.cancel();
  const current = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const result = await languageToolsService.list({
      page: page.value,
      pageSize: pageSize.value,
      keyword: filters.keyword || undefined,
      actor: filters.actor || undefined,
      status: filters.status || undefined,
      mode: filters.mode || undefined,
      ...dateRangeToIsoBounds(filters.dates),
    });
    if (current !== seq) return;
    records.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (current === seq) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === seq) loading.value = false;
  }
}
</script>
