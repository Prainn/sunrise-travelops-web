<template>
  <PageShell class="website-ai-reviews-page">
    <el-tabs v-model="activeTab" class="min-h-0 flex-1">
      <el-tab-pane name="settings" :label="$t('websiteAiReview.management.settingsTitle')" class="h-full overflow-auto">
        <WebsiteAiReviewSettingsPanel ref="settingsPanel" />
        <AssistantSettingsCard ref="assistantSettingsCard" />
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
              @update:model-value="recordSearch.schedule"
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
              @change="handleSearch"
            />
          </el-form-item>

          <el-form-item :label="$t('websiteAiReview.meta.actor')" prop="actor">
            <el-input
              v-model.trim="filters.actor"
              clearable
              maxlength="100"
              :placeholder="$t('languageTools.actor')"
              @update:model-value="recordSearch.schedule"
              @keydown.enter="runOnEnter($event, handleSearch)"
              @clear="handleSearch"
            />
          </el-form-item>

          <el-form-item :label="$t('common.status')" prop="status">
            <el-select
              v-model="filters.status"
              autocomplete="new-password"
              clearable
              value-on-clear=""
              :placeholder="$t('websiteAiReview.management.allStatuses')"
              @change="handleSearch"
            >
              <el-option value="" :label="$t('websiteAiReview.management.allStatuses')" />
              <el-option
                v-for="statusOption in REVIEW_STATUSES"
                :key="statusOption"
                :value="statusOption"
                :label="$t(`websiteAiReview.statuses.${statusOption}`)"
              />
            </el-select>
          </el-form-item>
          <template #actions>
            <TableToolbar :refreshing="loading" @refresh="handleReviewUpdated" />
          </template>
        </FilterBar>

        <SectionCard fill>
          <el-tag
            v-if="itineraryFilter"
            class="max-w-full self-start [&>span]:truncate"
            type="info"
            closable
            @close="clearItineraryFilter"
          >
            {{ $t("websiteAiReview.management.filteringItinerary", { title: itineraryFilter.title }) }}
          </el-tag>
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
            <el-table-column :label="$t('websiteInquiry.systemCode')" min-width="200">
              <template #default="{ row }">
                <div class="flex flex-col">
                  <span class="font-500 text-strong">{{ row.inquiryCode || $t("websiteAiReview.standalone.materials") }}</span>
                  <span class="text-xs text-muted">{{ row.title }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column :label="$t('websiteAiReview.meta.version')" width="130">
              <template #default="{ row }">
                {{ row.itineraryId ? $t("websiteAiReview.history.roundLabel", { version: row.version, inquiryVersion: row.inquiryVersion }) : "-" }}
              </template>
            </el-table-column>

            <el-table-column prop="ownerName" :label="$t('websiteAiReview.meta.owner')" width="140" />

            <el-table-column prop="actorName" :label="$t('websiteAiReview.meta.actor')" width="140" />

            <el-table-column :label="$t('common.createdAt')" width="155">
              <template #default="{ row }">
                {{ formatDateTime(row.createdAt) }}
              </template>
            </el-table-column>

            <el-table-column prop="model" :label="$t('websiteAiReview.meta.model')" width="145" />

            <el-table-column :label="$t('common.status')" width="95">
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
                    {{ $t("common.details") }}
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

          <Pagination
            v-if="total > 0"
            :page="page"
            :limit="pageSize"
            :total="total"
            @update:page="handlePageChange"
            @update:limit="handlePageSizeChange"
          />
        </SectionCard>
      </el-tab-pane>
      <el-tab-pane
        name="language"
        :label="$t('languageTools.records')"
        class="h-full min-h-0 flex flex-col gap-[var(--page-gap)] overflow-auto"
      >
        <LanguageRecords v-if="activeTab === 'language'" />
      </el-tab-pane>
      <el-tab-pane
        name="assistant"
        :label="$t('websiteAssistant.usage.recordsTabTitle')"
        class="h-full min-h-0 flex flex-col gap-[var(--page-gap)] overflow-auto"
      >
        <AssistantUsageRecords v-if="activeTab === 'assistant'" />
      </el-tab-pane>
      <el-tab-pane
        name="cost"
        :label="$t('websiteAiReview.costOverview.title')"
        class="h-full min-h-0 flex flex-col gap-[var(--page-gap)] overflow-auto"
      >
        <CostOverview v-if="activeTab === 'cost'" />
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
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { useRefreshOnActivated } from "@/composables";
import { websiteErrorMessage } from "@/services/website.service";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import type {
  WebsiteAiReviewItem,
  WebsiteAiReviewQueryParams,
  WebsiteAiReviewStatus,
} from "@/types/website-ai-review";
import { formatDateTime, runOnEnter } from "@/utils";
import {
  dateRangeToIsoBounds,
  formatFindingCount,
  formatUsageCost,
  formatUsageNumber,
  statusTagType,
} from "./ai-review-helpers";
import AssistantSettingsCard from "./components/AssistantSettingsCard.vue";
import AssistantUsageRecords from "./components/AssistantUsageRecords.vue";
import CostOverview from "./components/CostOverview.vue";
import LanguageRecords from "./components/LanguageRecords.vue";
import WebsiteAiReviewDialog from "./components/WebsiteAiReviewDialog.vue";
import WebsiteAiReviewSettingsPanel from "./components/WebsiteAiReviewSettingsPanel.vue";

defineOptions({ name: "SystemAiReviews" });

const activeTab = ref("settings");
const REVIEW_STATUSES: readonly WebsiteAiReviewStatus[] = ["running", "completed", "failed"];

const settingsPanel = useTemplateRef<InstanceType<typeof WebsiteAiReviewSettingsPanel>>("settingsPanel");
const assistantSettingsCard = useTemplateRef<InstanceType<typeof AssistantSettingsCard>>("assistantSettingsCard");

const filters = reactive({
  keyword: "",
  dates: [] as string[] | null,
  actor: "",
  status: "" as "" | WebsiteAiReviewStatus,
});
const itineraryFilter = ref<{ id: string; title: string } | null>(null);

const records = ref<WebsiteAiReviewItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const error = ref("");

const dialogVisible = ref(false);
const selectedRecord = ref<WebsiteAiReviewItem | null>(null);

const recordQuery = computed(buildRecordQuery);
let listSeq = 0;
const recordSearch = useDebouncedSearch({
  search: handleSearch,
  active: () => activeTab.value === "records",
  onInput: () => {
    listSeq++;
    page.value = 1;
  },
});

const hasActiveFilters = computed(() =>
  Boolean(
    recordQuery.value.keyword ||
    recordQuery.value.actor ||
    recordQuery.value.status ||
    recordQuery.value.from ||
    recordQuery.value.to ||
    recordQuery.value.itineraryId,
  ),
);

function buildRecordQuery(): Omit<WebsiteAiReviewQueryParams, "page" | "pageSize"> {
  const { from, to } = dateRangeToIsoBounds(filters.dates);
  return {
    keyword: filters.keyword || undefined,
    actor: filters.actor || undefined,
    status: filters.status || undefined,
    itineraryId: itineraryFilter.value?.id || undefined,
    from,
    to,
  };
}

async function fetchRecords() {
  recordSearch.cancel();
  const seq = ++listSeq;
  loading.value = true;
  error.value = "";
  try {
    const result = await websiteAiReviewService.list({
      ...recordQuery.value,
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
  page.value = 1;
  void fetchRecords();
}

function handleReset() {
  filters.keyword = "";
  filters.dates = [];
  filters.actor = "";
  filters.status = "";
  itineraryFilter.value = null;
  handleSearch();
}

function filterByItinerary(row: WebsiteAiReviewItem) {
  if (!row.itineraryId) return;
  itineraryFilter.value = { id: row.itineraryId, title: `${row.inquiryCode} ${row.title}` };
  handleSearch();
}

function clearItineraryFilter() {
  itineraryFilter.value = null;
  handleSearch();
}

function handlePageChange(next: number) {
  page.value = next;
  void fetchRecords();
}

function handlePageSizeChange(next: number) {
  pageSize.value = next;
  handleSearch();
}

function openRecord(row: WebsiteAiReviewItem) {
  selectedRecord.value = row;
  dialogVisible.value = true;
}

function handleRowClick(row: WebsiteAiReviewItem) {
  openRecord(row);
}

function handleReviewUpdated() {
  void fetchRecords();
}

function handleRefresh() {
  handleReviewUpdated();
  void settingsPanel.value?.reload({ preserveDirty: true });
  void assistantSettingsCard.value?.reload({ preserveDirty: true });
}

onMounted(() => {
  handleReviewUpdated();
});

useRefreshOnActivated(handleRefresh);
</script>
