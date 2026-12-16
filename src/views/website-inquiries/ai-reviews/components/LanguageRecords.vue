<template>
  <FilterBar :model="filters" @reset="reset">
    <el-form-item :label="$t('common.keywords')" prop="keyword" class="filter-bar__wide">
      <el-input
        v-model.trim="filters.keyword"
        clearable
        maxlength="100"
        :placeholder="$t('languageTools.search')"
        @keydown.enter="runOnEnter($event, search)"
        @clear="search"
      />
    </el-form-item>
    <el-form-item :label="$t('common.operator')" prop="actor">
      <el-input
        v-model.trim="filters.actor"
        clearable
        maxlength="100"
        :placeholder="$t('languageTools.actor')"
        @keydown.enter="runOnEnter($event, search)"
        @clear="search"
      />
    </el-form-item>
    <el-form-item :label="$t('languageTools.mode')" prop="mode">
      <el-select
        v-model="filters.mode"
        autocomplete="new-password"
        clearable
        :placeholder="$t('common.all')"
      >
        <el-option
          v-for="option in MODES"
          :key="option"
          :label="$t(`languageTools.${option}`)"
          :value="option"
        />
      </el-select>
    </el-form-item>
    <el-form-item :label="$t('common.dateRange')" prop="dates" class="filter-bar__wide">
      <el-date-picker
        v-model="filters.dates"
        type="daterange"
        value-format="YYYY-MM-DD"
        :start-placeholder="$t('common.startDate')"
        :end-placeholder="$t('common.endDate')"
      />
    </el-form-item>
    <template #actions>
      <TableToolbar :refreshing="loading" @refresh="fetchRecords" />
      <el-button type="primary" @click="search">
        {{ $t("common.search") }}
      </el-button>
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
      <el-table-column :label="$t('common.time')" width="170">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.operator')" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <strong>{{ row.actorName || row.username }}</strong>
        </template>
      </el-table-column>
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('languageTools.mode')" min-width="170">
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
        show-overflow-tooltip
      />
      <el-table-column :label="$t('languageTools.result')" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.result || row.failure || "—" }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.status')" min-width="112">
        <template #default="{ row }">
          <el-tag v-if="row.status" :type="row.status === 'completed' ? 'success' : row.status === 'failed' ? 'danger' : 'info'">
            {{ $t(row.status === "running" ? "languageTools.running" : `websiteAiReview.statuses.${row.status}`) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="$t('languageTools.model')" prop="model" min-width="164" />
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('languageTools.tokens')" min-width="200">
        <template #default="{ row }">
          {{ tokens(row) }}
        </template>
      </el-table-column>
      <!-- @vue-generic {LanguageRecord} -->
      <el-table-column :label="$t('languageTools.cost')" min-width="148" align="right">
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
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <span>{{ selected.actorName }} ({{ selected.username }})</span>
        <span>{{ formatDateTime(selected.createdAt) }}</span>
        <span>{{ $t(`languageTools.${selected.mode}`) }} {{ $t(`languageTools.${direction(selected)}`) }}</span>
        <span>{{ selected.model }}</span>
        <span>{{ $t("languageTools.tokens") }} {{ tokens(selected) }}</span>
        <span>{{ $t("languageTools.cost") }} {{ cost(selected) }}</span>
      </div>
      <strong>{{ $t("languageTools.input") }}</strong>
      <p class="whitespace-pre-wrap break-words">
        {{ selected.input }}
      </p>
      <strong>{{ $t("languageTools.result") }}</strong>
      <p class="whitespace-pre-wrap break-words">
        {{ selected.result || selected.failure || $t("languageTools.running") }}
      </p>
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
import { useRefreshOnActivated } from "@/composables";
import { languageToolsService } from "@/services/language-tools.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { LanguageMode, LanguageRecord } from "@/types/language-tools";
import { formatDateTime, runOnEnter } from "@/utils";
import { dateRangeToIsoBounds, formatUsageNumber } from "../ai-review-helpers";

const MODES = ["translate", "polish"] as const;
const filters = reactive({ keyword: "", actor: "", mode: "" as LanguageMode | "", dates: null as string[] | null });
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const records = ref<LanguageRecord[]>([]);
const selected = ref<LanguageRecord>();
const visible = ref(false);
const loading = ref(false);
const error = ref("");
let seq = 0;

const filtered = computed(() => !!(filters.keyword || filters.actor || filters.mode || filters.dates?.length));

onMounted(fetchRecords);
useRefreshOnActivated(fetchRecords);

function direction(row: LanguageRecord) {
  if (!row.sourceLanguage) return row.direction;
  return row.sourceLanguage === "zh" ? "zh-en" : row.mode === "polish" ? "en-en" : "en-zh";
}

function tokens(row: LanguageRecord) {
  const usage = row.usage;
  return usage ? [usage.input, usage.output, usage.total].map(formatUsageNumber).join(" / ") : "—";
}

function cost(row: LanguageRecord) {
  return row.usage?.estimatedCost?.toLocaleString("en-US", { maximumFractionDigits: 9 }) ?? "—";
}

function open(row: LanguageRecord) {
  selected.value = row;
  visible.value = true;
}

function reset() {
  Object.assign(filters, { keyword: "", actor: "", mode: "", dates: null });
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
  const current = ++seq;
  loading.value = true;
  error.value = "";
  try {
    const result = await languageToolsService.list({
      page: page.value,
      pageSize: pageSize.value,
      keyword: filters.keyword || undefined,
      actor: filters.actor || undefined,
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
