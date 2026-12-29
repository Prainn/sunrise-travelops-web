<template>
  <div class="assistant-usage-records overflow-y-auto flex flex-col gap-[var(--page-gap)] flex-1 min-h-0">
    <!-- 视图切换与下钻返回栏 -->
    <div class="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
      <div
        role="tablist"
        :aria-label="$t('websiteAssistant.usage.recordsTabTitle')"
        class="assistant-view-tabs"
      >
        <button
          v-for="v in USAGE_VIEWS"
          :key="v"
          type="button"
          role="tab"
          :aria-selected="activeView === v"
          class="assistant-view-tab"
          :class="{ 'is-active': activeView === v }"
          @click="handleSelectTopView(v)"
        >
          {{ $t(`websiteAssistant.usage.views.${v}`) }}
        </button>
      </div>

      <div v-if="drillStack.length" class="flex items-center gap-2 text-xs">
        <el-button @click="goBackDrill">
          {{ $t("websiteAssistant.usage.backToParent") }}
        </el-button>
        <span class="text-muted">
          {{ drillStack.map(s => s.label).join(" / ") }}
        </span>
      </div>
    </div>

    <!-- 北京时间与筛选栏 -->
    <FilterBar :model="filters" @reset="handleReset">
      <el-form-item :label="$t('websiteAiReview.costOverview.fromDate')" prop="from">
        <el-date-picker
          v-model="filters.from"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          :placeholder="$t('common.startDate')"
          @change="handleFilterChange"
        />
      </el-form-item>

      <el-form-item :label="$t('websiteAiReview.costOverview.toDate')" prop="to">
        <el-date-picker
          v-model="filters.to"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          :placeholder="$t('common.endDate')"
          @change="handleFilterChange"
        />
      </el-form-item>

      <el-form-item :label="$t('websiteAssistant.usage.model')" prop="model">
        <el-input
          v-model.trim="filters.model"
          clearable
          :maxlength="80"
          :placeholder="$t('websiteAssistant.usage.model')"
          @update:model-value="textSearch.schedule"
          @keydown.enter="runOnEnter($event, handleFilterChange)"
          @clear="handleFilterChange"
        />
      </el-form-item>

      <el-form-item :label="$t('websiteAssistant.usage.outcome')" prop="outcome">
        <el-select
          v-model="filters.outcome"
          clearable
          value-on-clear=""
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          @change="handleFilterChange"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option value="success" :label="$t('websiteAssistant.usage.outcomes.success')" />
          <el-option value="failure" :label="$t('websiteAssistant.usage.outcomes.failure')" />
          <el-option value="timeout" :label="$t('websiteAssistant.usage.outcomes.timeout')" />
          <el-option value="unknown" :label="$t('websiteAssistant.usage.outcomes.unknown')" />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('websiteAssistant.usage.sessionId')" prop="sessionId">
        <el-input
          v-model.trim="filters.sessionId"
          clearable
          :maxlength="64"
          :placeholder="$t('websiteAssistant.usage.uuidPlaceholder')"
          @update:model-value="textSearch.schedule"
          @keydown.enter="runOnEnter($event, handleFilterChange)"
          @clear="handleFilterChange"
        />
      </el-form-item>

      <el-form-item :label="$t('websiteAssistant.usage.sort')" prop="sort">
        <el-select v-model="filters.sort" autocomplete="new-password" @change="handleFilterChange">
          <el-option
            v-for="s in availableSorts"
            :key="s"
            :value="s"
            :label="$t(`websiteAssistant.usage.sorts.${s}`)"
          />
        </el-select>
      </el-form-item>

      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="fetchUsage" />
      </template>
    </FilterBar>

    <!-- 汇总与数据表共用同一面板 -->
    <SectionCard fill class="usage-panel">
      <!-- 缺失告警（仅存在缺失用量或费率时展示） -->
      <div
        v-if="summary && (summary.missingUsage > 0 || summary.missingCost > 0)"
        class="mb-2.5 flex flex-wrap items-center gap-2 text-xs shrink-0"
      >
        <el-tag v-if="summary.missingUsage > 0" size="small" type="warning">
          {{ $t("websiteAssistant.usage.missingUsageCount", { count: summary.missingUsage }) }}
        </el-tag>
        <el-tag v-if="summary.missingCost > 0" size="small" type="warning">
          {{ $t("websiteAssistant.usage.missingCostCount", { count: summary.missingCost }) }}
        </el-tag>
      </div>

      <!-- 独立汇总指标区 -->
      <div v-if="summary" class="mb-3 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-2 shrink-0">
        <div class="usage-metric-card">
          <span class="text-[11px] text-muted">{{ $t("websiteAiReview.costOverview.totalTokensColumn") }}</span>
          <strong class="text-sm text-strong tabular-nums">{{ formatCountOrMissing(summary.tokens) }}</strong>
          <span class="text-[11px] text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.inOutShort", { input: formatCountOrMissing(summary.input), output: formatCountOrMissing(summary.output) }) }}
          </span>
        </div>

        <div class="usage-metric-card">
          <span class="text-[11px] text-muted">{{ $t("websiteAiReview.management.costColumn") }}</span>
          <el-tooltip v-if="summaryCost.exact" :content="summaryCost.exact" placement="top">
            <strong class="text-sm text-strong tabular-nums">{{ summaryCost.display }}</strong>
          </el-tooltip>
          <strong v-else class="text-sm text-strong tabular-nums">{{ summaryCost.display }}</strong>
          <span class="text-[11px] text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.cacheHitShort", { count: formatCountOrMissing(summary.cacheHit) }) }}
          </span>
        </div>

        <div class="usage-metric-card">
          <span class="text-[11px] text-muted">{{ $t("websiteAssistant.usage.sessionAvgCost") }}</span>
          <strong class="text-sm text-strong tabular-nums">{{ formatCnyCost(summary.sessionCost).display }}</strong>
          <span class="text-[11px] text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.activeSessionsShort", { count: formatCountOrMissing(summary.activeSessions) }) }}
          </span>
        </div>

        <div class="usage-metric-card">
          <span class="text-[11px] text-muted">{{ $t("websiteAssistant.usage.turnAvgCost") }}</span>
          <strong class="text-sm text-strong tabular-nums">{{ formatCnyCost(summary.turnCost).display }}</strong>
          <span class="text-[11px] text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.roundsShort", { count: formatCountOrMissing(summary.rounds) }) }}
          </span>
        </div>

        <div class="usage-metric-card">
          <span class="text-[11px] text-muted">{{ $t("websiteAssistant.usage.successRate") }}</span>
          <strong class="text-sm text-strong tabular-nums">{{ formatSuccessRate(summary.successRate) }}</strong>
          <span class="text-[11px] text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.failTimeoutShort", { failures: formatCountOrMissing(summary.failures), timeouts: formatCountOrMissing(summary.timeouts) }) }}
          </span>
        </div>

        <div class="usage-metric-card">
          <span class="text-[11px] text-muted">{{ $t("websiteAssistant.usage.retriesAndLatency") }}</span>
          <strong class="text-sm text-strong tabular-nums">
            {{ formatDurationMs(summary.meanMs) }} / P95 {{ formatDurationMs(summary.p95Ms) }}
          </strong>
          <span class="text-[11px] text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.retriesShort", { count: formatCountOrMissing(summary.retries), cost: formatCnyCost(summary.retryCost).display }) }}
          </span>
        </div>
      </div>

      <!-- 质量与建单效果区（quality 视图） -->
      <div v-if="activeView === 'quality' && response?.effects" class="mb-3 grid grid-cols-1 md:grid-cols-3 gap-2.5 shrink-0">
        <div class="usage-metric-card">
          <span class="text-xs font-600 text-strong">{{ $t("websiteAssistant.usage.turnResponseTime") }}</span>
          <div class="text-xs text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.meanMs") }}: {{ formatDurationMs(response.effects.meanTurnMs) }}
            | P95: {{ formatDurationMs(response.effects.p95TurnMs) }}
          </div>
          <div class="text-xs text-muted tabular-nums">
            {{ $t("websiteAssistant.usage.citationsCount") }}: {{ formatCountOrMissing(response.effects.citations) }}
          </div>
        </div>

        <div class="usage-metric-card">
          <span class="text-xs font-600 text-strong">{{ $t("websiteAssistant.usage.retrievalStats") }}</span>
          <div v-if="response.effects.retrieval" class="flex flex-wrap gap-1.5 text-[11px]">
            <el-tag
              v-for="(val, key) in response.effects.retrieval"
              :key="key"
              size="small"
              type="info"
            >
              {{ formatUsageLabel("retrieval", key) }} {{ formatCountOrMissing(val) }}
            </el-tag>
          </div>
          <span v-else class="text-xs text-muted">-</span>
        </div>

        <div class="usage-metric-card">
          <span class="text-xs font-600 text-strong">{{ $t("websiteAssistant.usage.formStats") }}</span>
          <div v-if="response.effects.forms" class="text-xs text-strong tabular-nums">
            {{
              $t("websiteAssistant.usage.formStatsLine", {
                started: response.effects.forms.started,
                questioned: response.effects.forms.questioned,
                created: response.effects.forms.created,
                cancelled: response.effects.forms.cancelled,
              })
            }}
          </div>
          <span v-else class="text-xs text-muted">-</span>
        </div>
      </div>

      <div v-if="summary" class="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
        <span>{{ $t("websiteAssistant.usage.hitRate") }} {{ formatHitRate(summary.cacheHitRate) }}</span>
        <span>{{ $t("websiteAssistant.usage.inOutShort", {
          input: formatCnyCost(summary.inputCost).display,
          output: formatCnyCost(summary.outputCost).display,
        }) }}</span>
        <span v-if="summary.unallocatedCost != null">
          {{ $t("websiteAssistant.usage.unallocatedCost") }} {{ formatCnyCost(summary.unallocatedCost).display }}
        </span>
        <span class="text-muted">{{ $t("websiteAssistant.usage.cacheBasis") }}</span>
      </div>
      <DataTable
        fill
        row-key="key"
        :data="rows"
        :loading="loading"
        :error="error"
        @retry="fetchUsage"
      >
        <!-- calls 视图列 -->
        <template v-if="activeView === 'calls'">
          <el-table-column :label="$t('websiteAssistant.usage.startedAt')" width="160">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatDateTime(row.started_at) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAssistant.usage.step')" min-width="150">
            <template #default="{ row }">
              {{ formatUsageLabel("steps", row.step) }}
            </template>
          </el-table-column>
          <el-table-column prop="model" :label="$t('websiteAssistant.usage.model')" min-width="150" />
          <el-table-column :label="$t('websiteAssistant.usage.outcome')" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.outcome === 'success' || row.outcome === 'completed' ? 'success' : row.outcome === 'unknown' ? 'info' : 'danger'">
                {{ formatUsageLabel("outcomes", row.outcome) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAssistant.usage.retryCount')" width="80" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.retry) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAssistant.usage.elapsed')" width="100" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatDurationMs(row.elapsed_ms) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAiReview.costOverview.inputTokensColumn')" width="110" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.input) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAssistant.usage.cacheHit')" width="100" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.hits) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAiReview.costOverview.outputTokensColumn')" width="110" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.output) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('websiteAiReview.costOverview.totalTokensColumn')" width="110" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.tokens) }}</span>
            </template>
          </el-table-column>
          <UsageBreakdownColumns calls :has-unallocated="summary?.unallocatedCost != null" />
          <el-table-column :label="$t('websiteAiReview.management.costColumn')" width="130" align="right">
            <template #default="{ row }">
              <el-tooltip v-if="formatCnyCost(row.cost).exact" :content="formatCnyCost(row.cost).exact!" placement="top">
                <span class="tabular-nums">{{ formatCnyCost(row.cost).display }}</span>
              </el-tooltip>
              <span v-else class="tabular-nums">-</span>
            </template>
          </el-table-column>
        </template>

        <!-- 其余 8 个聚合视图通用列 + 逐层下钻入口 -->
        <template v-else>
          <el-table-column :label="dimensionColumnLabel" min-width="200">
            <template #default="{ row }">
              <el-button
                v-if="canDrillRow(row.key)"
                link
                type="primary"
                class="text-left!"
                @click="drillIntoRow(row.key)"
              >
                {{ formatDimensionLabel(row.key, row.name) }}
              </el-button>
              <span v-else class="text-strong">{{ formatDimensionLabel(row.key, row.name) }}</span>
              <div v-if="activeView === 'sessions'" class="mt-0.5 flex flex-wrap gap-1 text-[11px] text-muted">
                <span v-if="row.archived">{{ $t("websiteAssistant.archivedBadge") }}</span>
                <span v-if="row.readOnly">{{ $t("websiteAssistant.readOnlyBadge") }}</span>
                <span v-if="row.deleted">{{ $t("websiteAssistant.usage.deletedBadge") }}</span>
                <span v-if="row.lifetimeCost !== undefined">
                  {{ $t("websiteAssistant.usage.lifetimeCostShort", { cost: formatCnyCost(row.lifetimeCost).display }) }}
                </span>
              </div>
              <div v-else-if="activeView === 'turns'" class="text-[11px] text-muted tabular-nums">
                #{{ row.seq ?? "-" }} / {{ formatDateTime(row.startedAt) }}
              </div>
            </template>
          </el-table-column>

          <el-table-column
            v-if="activeView === 'people'"
            :label="$t('websiteAssistant.usage.activeDays')"
            width="95"
            align="right"
          >
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.activeDays) }}</span>
            </template>
          </el-table-column>

          <el-table-column
            v-if="activeView === 'people'"
            :label="$t('websiteAssistant.usage.activeSessions')"
            width="100"
            align="right"
          >
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.activeSessions) }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAssistant.usage.rounds')" width="90" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.rounds) }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAssistant.usage.callsCount')" width="90" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.calls) }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAiReview.costOverview.inputTokensColumn')" width="120" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.input) }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAiReview.costOverview.outputTokensColumn')" width="120" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.output) }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAiReview.costOverview.totalTokensColumn')" width="125" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCountOrMissing(row.tokens) }}</span>
            </template>
          </el-table-column>

          <UsageBreakdownColumns :has-unallocated="summary?.unallocatedCost != null" />
          <el-table-column :label="$t('websiteAiReview.management.costColumn')" width="140" align="right">
            <template #default="{ row }">
              <el-tooltip v-if="formatCnyCost(row.cost).exact" :content="formatCnyCost(row.cost).exact!" placement="top">
                <span class="tabular-nums">{{ formatCnyCost(row.cost).display }}</span>
              </el-tooltip>
              <span v-else class="tabular-nums">-</span>
              <span v-if="row.missingCost > 0 || row.missingUsage > 0" class="ml-1 text-[11px] text-[var(--el-color-warning)]">
                *
              </span>
            </template>
          </el-table-column>

          <el-table-column
            v-if="activeView === 'people'"
            :label="$t('websiteAssistant.usage.sessionAvgCost')"
            width="120"
            align="right"
          >
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCnyCost(row.sessionCost).display }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAssistant.usage.turnAvgCost')" width="115" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatCnyCost(row.turnCost).display }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteAssistant.usage.successRate')" width="100" align="right">
            <template #default="{ row }">
              <span class="tabular-nums">{{ formatSuccessRate(row.successRate) }}</span>
            </template>
          </el-table-column>
        </template>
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
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useRefreshOnActivated } from "@/composables";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import type {
  AssistantUsageQuery,
  AssistantUsageResponse,
  AssistantUsageSort,
  AssistantUsageView,
} from "@/types/website-assistant";
import { formatDateTime, runOnEnter } from "@/utils";
import {
  formatCnyCost,
  formatCountOrMissing,
  formatDurationMs,
  formatHitRate,
  formatSuccessRate,
} from "@/views/website-assistant/assistant-helpers";

import UsageBreakdownColumns from "./UsageBreakdownColumns.vue";

defineOptions({ name: "AssistantUsageRecords" });

const USAGE_VIEWS: readonly AssistantUsageView[] = [
  "people",
  "sessions",
  "turns",
  "calls",
  "quality",
  "day",
  "month",
  "models",
];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface UsageFilters {
  from: string | null;
  to: string | null;
  userId: string;
  sessionId: string;
  turnId: string;
  model: string;
  outcome: string;
  sort: AssistantUsageSort;
}

interface DrillFrame {
  view: AssistantUsageView;
  filters: UsageFilters;
  page: number;
  pageSize: number;
  label: string;
}

const { t, te } = useI18n();

const activeView = ref<AssistantUsageView>("people");
const drillStack = ref<DrillFrame[]>([]);

const filters = reactive<UsageFilters>({
  from: "",
  to: "",
  userId: "",
  sessionId: "",
  turnId: "",
  model: "",
  outcome: "",
  sort: "cost",
});

const response = ref<AssistantUsageResponse | null>(null);
const loadedView = ref<AssistantUsageView | null>(null);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const error = ref("");
let loadSeq = 0;

const rows = computed(() =>
  loadedView.value === activeView.value ? (response.value?.list ?? []) : [],
);
const total = computed(() =>
  loadedView.value === activeView.value ? (response.value?.total ?? 0) : 0,
);
const summary = computed(() => response.value?.summary ?? null);
const summaryCost = computed(() => formatCnyCost(summary.value?.cost));

const availableSorts = computed<readonly AssistantUsageSort[]>(() =>
  activeView.value === "calls"
    ? ["time", "cost", "input"]
    : ["cost", "turnCost", "input", "retryCost", "time"],
);

const dimensionColumnLabel = computed(() =>
  t(`websiteAssistant.usage.dimensions.${activeView.value}`),
);

const textSearch = useDebouncedSearch({
  search: handleFilterChange,
  onInput: () => {
    loadSeq++;
    loading.value = false;
    page.value = 1;
  },
});

function formatUsageLabel(group: "steps" | "retrieval" | "outcomes", code?: string): string {
  if (!code) return "-";
  const key = `websiteAssistant.usage.${group}.${code}`;
  return te(key) ? t(key) : t("websiteAssistant.usage.outcomes.unknown");
}

function formatDimensionLabel(key: string, name?: string): string {
  if (activeView.value === "quality") return formatUsageLabel("steps", key);
  if (activeView.value === "people") {
    if (key === "system") return t("websiteAssistant.usage.systemActor");
    if (key === "unknown") return t("websiteAssistant.usage.unknownActor");
    return name || key;
  }
  return key;
}

function canDrillRow(key: string): boolean {
  if (activeView.value === "sessions") return UUID_REGEX.test(key);
  if (activeView.value === "turns") return UUID_REGEX.test(key);
  if (activeView.value === "models") return Boolean(key && key !== "unknown");
  if (activeView.value === "day") return /^\d{4}-\d{2}-\d{2}$/.test(key);
  return false;
}

function snapshotFilters(): UsageFilters {
  return {
    from: filters.from,
    to: filters.to,
    userId: filters.userId,
    sessionId: filters.sessionId,
    turnId: filters.turnId,
    model: filters.model,
    outcome: filters.outcome,
    sort: filters.sort,
  };
}

function drillIntoRow(key: string) {
  if (!canDrillRow(key)) return;
  drillStack.value.push({
    view: activeView.value,
    filters: snapshotFilters(),
    page: page.value,
    pageSize: pageSize.value,
    label: formatDimensionLabel(key),
  });

  if (activeView.value === "sessions") {
    filters.sessionId = key;
    activeView.value = "turns";
  } else if (activeView.value === "turns") {
    filters.turnId = key;
    activeView.value = "calls";
    filters.sort = "time";
  } else if (activeView.value === "models") {
    filters.model = key;
    activeView.value = "calls";
    filters.sort = "time";
  } else if (activeView.value === "day") {
    filters.from = key;
    filters.to = key;
    activeView.value = "people";
  }

  loadedView.value = null;
  page.value = 1;
  void fetchUsage();
}

function goBackDrill() {
  const frame = drillStack.value.pop();
  if (!frame) return;
  loadedView.value = null;
  activeView.value = frame.view;
  Object.assign(filters, frame.filters);
  page.value = frame.page;
  pageSize.value = frame.pageSize;
  void fetchUsage();
}

function handleSelectTopView(view: AssistantUsageView) {
  if (!USAGE_VIEWS.includes(view) || view === activeView.value) return;
  drillStack.value = [];
  loadedView.value = null;
  activeView.value = view;
  if (view === "calls" && !availableSorts.value.includes(filters.sort)) {
    filters.sort = "time";
  }
  page.value = 1;
  void fetchUsage();
}

async function fetchUsage() {
  textSearch.cancel();
  const from = filters.from?.trim() || undefined;
  const to = filters.to?.trim() || undefined;
  if (from && to && from > to) {
    ElMessage.warning(t("websiteAiReview.costOverview.invalidDateRange"));
    return;
  }
  if (filters.sessionId && !UUID_REGEX.test(filters.sessionId)) {
    ElMessage.warning(t("websiteAssistant.usage.invalidSessionUuid"));
    return;
  }

  const query: AssistantUsageQuery = {
    view: activeView.value,
    feature: "assistant",
    page: page.value,
    pageSize: pageSize.value,
    sort: filters.sort,
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.sessionId ? { sessionId: filters.sessionId } : {}),
    ...(filters.turnId ? { turnId: filters.turnId } : {}),
    ...(filters.model ? { model: filters.model } : {}),
    ...(filters.outcome ? { outcome: filters.outcome } : {}),
  };

  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  try {
    const res = await websiteAssistantService.usage(query);
    if (seq !== loadSeq) return;
    response.value = res;
    loadedView.value = query.view ?? activeView.value;
  } catch (cause) {
    if (seq !== loadSeq) return;
    error.value = websiteErrorMessage(cause);
    response.value = null;
    loadedView.value = null;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function handleFilterChange() {
  page.value = 1;
  void fetchUsage();
}

function handleReset() {
  drillStack.value = [];
  filters.from = "";
  filters.to = "";
  filters.userId = "";
  filters.sessionId = "";
  filters.turnId = "";
  filters.model = "";
  filters.outcome = "";
  filters.sort = activeView.value === "calls" ? "time" : "cost";
  page.value = 1;
  void fetchUsage();
}

function handlePageChange(next: number) {
  page.value = next;
  void fetchUsage();
}

function handlePageSizeChange(next: number) {
  pageSize.value = next;
  page.value = 1;
  void fetchUsage();
}

onMounted(() => {
  void fetchUsage();
});

useRefreshOnActivated(() => {
  void fetchUsage();
});
</script>

<style scoped lang="scss">
.usage-panel.section-card--fill {
  flex-shrink: 0;
  min-height: min-content;

  :deep(.data-table--fill) {
    min-height: 14rem;
  }
}

.assistant-view-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  max-width: 100%;
  padding: 4px;
  background: var(--content-bg);
  border: 1px solid var(--divider-color);
  border-radius: 10px;
}

.assistant-view-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 16px;
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  color: var(--el-text-color-regular);
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
  transition:
    color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    color: var(--el-text-color-primary);
    background: var(--surface-hover);
  }

  &.is-active {
    font-weight: 600;
    color: #fff;
    background: var(--el-color-primary);
    box-shadow: 0 1px 3px color-mix(in srgb, var(--el-color-primary) 28%, transparent);
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }
}

.usage-metric-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: var(--surface-muted);
  border: 1px solid var(--divider-color);
  border-radius: var(--custom-radius);
}
</style>
