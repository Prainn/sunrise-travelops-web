<template>
  <PageShell class="website-ai-reviews-page">
    <el-tabs v-model="activeTab" class="min-h-0 flex-1">
      <el-tab-pane name="settings" :label="$t('websiteAiReview.management.settingsTitle')" class="h-full overflow-auto">
        <WebsiteAiReviewSettingsPanel ref="settingsPanel" />
      </el-tab-pane>
      <el-tab-pane
        name="records"
        :label="$t('websiteAiReview.management.recordsTitle')"
        class="h-full min-h-0 flex flex-col gap-[var(--page-gap)] overflow-auto"
      >
        <FilterBar :model="filters" @reset="handleReset">
          <el-form-item :label="$t('websiteInquiry.systemCode')" prop="keyword" class="filter-bar__wide">
            <el-input
              v-model.trim="filters.keyword"
              clearable
              maxlength="100"
              :placeholder="$t('websiteAiReview.management.keywordPlaceholder')"
              @keydown.enter="runOnEnter($event, handleSearch)"
              @clear="handleSearch"
            />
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

          <el-form-item :label="$t('inquiry.owner')" prop="ownerId">
            <el-select
              v-model="filters.ownerId"
              autocomplete="new-password"
              clearable
              filterable
              :placeholder="$t('websiteAiReview.management.allOwners')"
            >
              <el-option
                v-for="owner in owners"
                :key="owner.id"
                :value="owner.id"
                :label="owner.name"
              />
            </el-select>
          </el-form-item>

          <el-form-item :label="$t('websiteAiReview.meta.status')" prop="status">
            <el-select
              v-model="filters.status"
              autocomplete="new-password"
              clearable
              :placeholder="$t('websiteAiReview.management.allStatuses')"
            >
              <el-option
                v-for="statusOption in REVIEW_STATUSES"
                :key="statusOption"
                :value="statusOption"
                :label="$t(`websiteAiReview.statuses.${statusOption}`)"
              />
            </el-select>
          </el-form-item>

          <template #actions>
            <el-button type="primary" @click="handleSearch">
              {{ $t("common.search") }}
            </el-button>
          </template>
        </FilterBar>

        <SectionCard fill>
          <TableToolbar
            :refreshing="loading"
            @refresh="handleReviewUpdated"
          >
            <el-tag
              v-if="itineraryFilter"
              type="info"
              closable
              @close="clearItineraryFilter"
            >
              {{ $t("websiteAiReview.management.filteringItinerary", { title: itineraryFilter.title }) }}
            </el-tag>
          </TableToolbar>

          <DataTable
            fill
            row-key="id"
            :data="records"
            :loading="loading"
            :error="error"
            :filtered="hasActiveFilters"
            row-class-name="cursor-pointer"
            @row-click="handleRowClick"
            @retry="fetchRecords"
          >
            <el-table-column :label="$t('websiteAiReview.meta.inquiry')" min-width="200">
              <template #default="{ row }">
                <div class="flex flex-col">
                  <span class="font-500 text-strong">{{ row.inquiryCode || $t("websiteAiReview.standalone.materials") }}</span>
                  <span class="text-xs text-muted">{{ row.title }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column :label="$t('websiteAiReview.meta.version')" width="130">
              <template #default="{ row }">
                {{ row.itineraryId ? $t("websiteAiReview.history.roundLabel", { version: row.version, inquiryVersion: row.inquiryVersion }) : "—" }}
              </template>
            </el-table-column>

            <el-table-column prop="ownerName" :label="$t('websiteAiReview.meta.owner')" width="110" />

            <el-table-column prop="actorName" :label="$t('websiteAiReview.meta.actor')" width="110" />

            <el-table-column :label="$t('websiteAiReview.meta.time')" width="155">
              <template #default="{ row }">
                {{ formatDateTime(row.createdAt) }}
              </template>
            </el-table-column>

            <el-table-column prop="model" :label="$t('websiteAiReview.meta.model')" width="145" />

            <el-table-column :label="$t('websiteAiReview.meta.status')" width="95">
              <template #default="{ row }">
                <el-tag size="small" :type="statusTagType(row.status)">
                  {{ $t(`websiteAiReview.statuses.${row.status}`) }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column :label="$t('websiteAiReview.management.countsColumn')" width="145">
              <template #default="{ row }">
                <div class="flex items-center gap-1">
                  <el-tag size="small" type="danger" effect="plain">
                    {{ formatFindingCount(row.counts?.severe) }}
                  </el-tag>
                  <el-tag size="small" type="warning" effect="plain">
                    {{ formatFindingCount(row.counts?.medium) }}
                  </el-tag>
                  <el-tag size="small" type="info" effect="plain">
                    {{ formatFindingCount(row.counts?.minor) }}
                  </el-tag>
                </div>
              </template>
            </el-table-column>

            <el-table-column :label="$t('websiteAiReview.management.tokensColumn')" width="120">
              <template #default="{ row }">
                {{ formatUsageNumber(row.usage?.total) }}
              </template>
            </el-table-column>

            <el-table-column :label="$t('websiteAiReview.management.costColumn')" width="145">
              <template #default="{ row }">
                {{ formatUsageCost(row.usage) }}
              </template>
            </el-table-column>

            <el-table-column
              :label="$t('common.actions')"
              width="190"
              fixed="right"
              :show-overflow-tooltip="false"
            >
              <template #default="{ row }">
                <RowActions>
                  <el-button
                    link
                    type="primary"
                    @click.stop="openRecord(row as WebsiteAiReviewItem)"
                  >
                    {{ $t("websiteAiReview.management.viewDetail") }}
                  </el-button>
                  <el-button
                    v-if="row.itineraryId"
                    link
                    type="primary"
                    @click.stop="filterByItinerary(row as WebsiteAiReviewItem)"
                  >
                    {{ $t("websiteAiReview.management.viewItineraryRounds") }}
                  </el-button>
                </RowActions>
              </template>
            </el-table-column>
          </DataTable>

          <div class="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
            <div class="min-w-0 text-xs" aria-live="polite">
              <div v-if="summary" class="flex flex-wrap items-baseline gap-x-5 gap-y-1">
                <span>{{ $t("websiteAiReview.management.allRecords", { count: summary.recordCount }) }}</span>
                <span>{{ $t("websiteAiReview.management.cumulativeTokens") }}
                  <strong>{{ formatUsageNumber(summary.totalTokens) }}</strong>
                </span>
                <span>{{ $t("websiteAiReview.management.cumulativeCost") }}
                  <strong>{{ formatUsageCost(summary) }}</strong>
                </span>
              </div>
              <template v-else-if="summaryError">
                {{ $t("websiteAiReview.management.summaryError") }} {{ summaryError }}
                <el-button link type="primary" @click="fetchSummary">
                  {{ $t("common.retry") }}
                </el-button>
              </template>
              <span v-else class="text-muted">{{ $t("websiteAiReview.management.loadingSummary") }}</span>
            </div>
            <Pagination
              v-if="total > 0"
              class="ml-auto max-w-full"
              :page="page"
              :limit="pageSize"
              :total="total"
              @update:page="handlePageChange"
              @update:limit="handlePageSizeChange"
            />
          </div>
        </SectionCard>
      </el-tab-pane>
      <el-tab-pane
        name="language"
        :label="$t('languageTools.records')"
        class="h-full min-h-0 flex flex-col gap-[var(--page-gap)] overflow-auto"
      >
        <LanguageRecords v-if="activeTab === 'language'" />
      </el-tab-pane>
    </el-tabs>

    <WebsiteAiReviewDialog
      v-model="dialogVisible"
      mode="management"
      :itinerary-id="selectedRecord?.itineraryId ?? undefined"
      :review-id="selectedRecord?.id"
      @review-updated="handleReviewUpdated"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, useTemplateRef } from "vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useRefreshOnActivated } from "@/composables";
import {
  websiteErrorMessage,
  websiteService,
  type WebsiteOwnerOption,
} from "@/services/website.service";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import type {
  WebsiteAiReviewItem,
  WebsiteAiReviewQueryParams,
  WebsiteAiReviewStatus,
  WebsiteAiReviewUsageSummary,
} from "@/types/website-ai-review";
import { formatDateTime, runOnEnter } from "@/utils";
import {
  dateRangeToIsoBounds,
  formatFindingCount,
  formatUsageCost,
  formatUsageNumber,
} from "./ai-review-helpers";
import LanguageRecords from "./components/LanguageRecords.vue";
import WebsiteAiReviewDialog from "./components/WebsiteAiReviewDialog.vue";
import WebsiteAiReviewSettingsPanel from "./components/WebsiteAiReviewSettingsPanel.vue";

defineOptions({ name: "WebsiteAiReviews" });

const activeTab = ref("settings");
const REVIEW_STATUSES: readonly WebsiteAiReviewStatus[] = ["running", "completed", "failed"];

const settingsPanel = useTemplateRef<InstanceType<typeof WebsiteAiReviewSettingsPanel>>("settingsPanel");

const filters = reactive({
  keyword: "",
  dates: [] as string[] | null,
  ownerId: "",
  status: "" as "" | WebsiteAiReviewStatus,
});
const itineraryFilter = ref<{ id: string; title: string } | null>(null);
const owners = ref<WebsiteOwnerOption[]>([]);

const summary = ref<WebsiteAiReviewUsageSummary | null>(null);
const summaryError = ref("");
let summarySeq = 0;

const records = ref<WebsiteAiReviewItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const error = ref("");

const dialogVisible = ref(false);
const selectedRecord = ref<WebsiteAiReviewItem | null>(null);

const appliedQuery = ref<Omit<WebsiteAiReviewQueryParams, "page" | "pageSize">>({});
let listSeq = 0;

const hasActiveFilters = computed(() =>
  Boolean(
    appliedQuery.value.keyword ||
    appliedQuery.value.ownerId ||
    appliedQuery.value.status ||
    appliedQuery.value.from ||
    appliedQuery.value.to ||
    appliedQuery.value.itineraryId,
  ),
);

function buildAppliedQuery(): Omit<WebsiteAiReviewQueryParams, "page" | "pageSize"> {
  const { from, to } = dateRangeToIsoBounds(filters.dates);
  return {
    keyword: filters.keyword || undefined,
    ownerId: filters.ownerId || undefined,
    status: filters.status || undefined,
    itineraryId: itineraryFilter.value?.id || undefined,
    from,
    to,
  };
}

function statusTagType(status: WebsiteAiReviewStatus) {
  if (status === "completed") return "success";
  if (status === "failed") return "danger";
  return "warning";
}

async function fetchOwners() {
  try {
    owners.value = await websiteService.owners("website");
  } catch {
    owners.value = [];
  }
}

async function fetchSummary() {
  const seq = ++summarySeq;
  summaryError.value = "";
  try {
    const result = await websiteAiReviewService.usageSummary();
    if (seq === summarySeq) summary.value = result;
  } catch (cause) {
    if (seq !== summarySeq) return;
    summary.value = null;
    summaryError.value = websiteErrorMessage(cause);
  }
}

async function fetchRecords() {
  const seq = ++listSeq;
  loading.value = true;
  error.value = "";
  try {
    const result = await websiteAiReviewService.list({
      ...appliedQuery.value,
      page: page.value,
      pageSize: pageSize.value,
    });
    if (seq !== listSeq) return;
    records.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (seq !== listSeq) return;
    error.value = websiteErrorMessage(cause);
    records.value = [];
    total.value = 0;
  } finally {
    if (seq === listSeq) loading.value = false;
  }
}

function handleSearch() {
  appliedQuery.value = buildAppliedQuery();
  page.value = 1;
  void fetchRecords();
}

function handleReset() {
  filters.keyword = "";
  filters.dates = [];
  filters.ownerId = "";
  filters.status = "";
  itineraryFilter.value = null;
  appliedQuery.value = {};
  page.value = 1;
  void fetchRecords();
}

function filterByItinerary(row: WebsiteAiReviewItem) {
  if (!row.itineraryId) return;
  itineraryFilter.value = { id: row.itineraryId, title: `${row.inquiryCode} ${row.title}` };
  appliedQuery.value = buildAppliedQuery();
  page.value = 1;
  void fetchRecords();
}

function clearItineraryFilter() {
  itineraryFilter.value = null;
  appliedQuery.value = buildAppliedQuery();
  page.value = 1;
  void fetchRecords();
}

function handlePageChange(next: number) {
  page.value = next;
  void fetchRecords();
}

function handlePageSizeChange(next: number) {
  pageSize.value = next;
  page.value = 1;
  void fetchRecords();
}

function openRecord(row: WebsiteAiReviewItem) {
  selectedRecord.value = row;
  dialogVisible.value = true;
}

function handleRowClick(row: WebsiteAiReviewItem) {
  openRecord(row);
}

function handleReviewUpdated() {
  void fetchSummary();
  void fetchRecords();
}

function handleRefresh() {
  handleReviewUpdated();
  void settingsPanel.value?.reload({ preserveDirty: true });
}

onMounted(() => {
  void fetchOwners();
  handleReviewUpdated();
});

useRefreshOnActivated(handleRefresh);
</script>
