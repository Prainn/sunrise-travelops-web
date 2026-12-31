<template>
  <div class="website-knowledge-panel flex flex-col gap-[var(--page-gap)] flex-1 min-h-0 overflow-hidden">
    <div class="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
      <div
        role="tablist"
        :aria-label="$t('websiteKnowledge.tabLabel')"
        class="knowledge-view-tabs"
      >
        <button
          v-for="tab in visibleSubViews"
          :key="tab.value"
          type="button"
          role="tab"
          :aria-selected="subView === tab.value"
          class="knowledge-view-tab"
          :class="{ 'is-active': subView === tab.value }"
          @click="selectSubView(tab.value)"
        >
          {{ $t(tab.labelKey) }}
        </button>
      </div>

      <div v-if="subView !== 'imports'" class="flex flex-wrap items-center gap-y-2">
        <el-button
          v-if="subView === 'mine' && canEdit"
          type="primary"
          plain
          :loading="batchAction === 'submit'"
          :disabled="!canRunPageAction || !pageSubmissions.length"
          @click="submitPage"
        >
          {{ $t("websiteKnowledge.actions.submitPage", { count: pageSubmissions.length }) }}
        </el-button>
        <el-button
          v-if="subView === 'review' && canReview"
          type="success"
          plain
          :loading="batchAction === 'approve'"
          :disabled="!canRunPageAction || !pageApprovals.length"
          @click="approvePage"
        >
          {{ $t("websiteKnowledge.actions.approvePage", { count: pageApprovals.length }) }}
        </el-button>
        <el-button
          v-if="subView === 'review' && canPublish"
          type="primary"
          plain
          :loading="batchAction === 'publish'"
          :disabled="isUpdating"
          @click="publishAllApproved"
        >
          {{ publishProgress
            ? $t("websiteKnowledge.messages.publishProgress", publishProgress)
            : $t("websiteKnowledge.actions.publishAll") }}
        </el-button>
        <el-button v-if="canEdit" type="primary" @click="openCreate">
          {{ $t("websiteKnowledge.actions.createDraft") }}
        </el-button>
      </div>
    </div>

    <WebsiteKnowledgeImports
      v-if="subView === 'imports' && canImportView"
      @resources-committed="emit('resources-updated')"
    />

    <template v-else>
      <FilterBar :model="filters" @reset="resetFilters">
        <el-form-item class="filter-bar__wide" :label="$t('common.keywords')">
          <el-input
            v-model.trim="filters.keyword"
            clearable
            :maxlength="100"
            :placeholder="$t('websiteKnowledge.searchPlaceholder')"
            @update:model-value="searchDebounced.schedule"
            @keydown.enter="runOnEnter($event, handleSearch)"
            @clear="handleSearch"
          />
        </el-form-item>

        <el-form-item v-if="subView !== 'live'" :label="$t('common.status')">
          <el-select
            v-model="filters.state"
            clearable
            value-on-clear=""
            autocomplete="new-password"
            :placeholder="$t('common.all')"
            @change="handleSearch"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="st in visibleStates"
              :key="st"
              :value="st"
              :label="$t(`websiteKnowledge.states.${st}`)"
            />
          </el-select>
        </el-form-item>

        <template #actions>
          <TableToolbar :refreshing="loading" @refresh="fetchEntries" />
        </template>
      </FilterBar>

      <SectionCard fill>
        <DataTable
          fill
          row-key="id"
          :data="entries"
          :loading="loading"
          :error="error"
          :filtered="hasActiveFilters"
          @retry="fetchEntries"
        >
          <el-table-column :label="$t('websiteKnowledge.fields.title')" min-width="220">
            <template #default="{ row }">
              <div class="flex flex-col gap-0.5">
                <span class="font-500 text-strong">{{ row.content.title }}</span>
                <span class="text-xs text-muted truncate">{{ row.content.category }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteKnowledge.fields.source')" min-width="150">
            <template #default="{ row }">
              <span class="text-xs text-strong">{{ row.content.source }}</span>
              <div v-if="row.sourceMissing" class="text-xs text-[var(--el-color-danger)]">
                {{ $t("websiteKnowledge.imports.missingSource") }}
              </div>
            </template>
          </el-table-column>

          <el-table-column :label="$t('common.status')" width="110">
            <template #default="{ row }">
              <el-tag size="small" :type="knowledgeStateTagType(row.state)">
                {{ $t(`websiteKnowledge.states.${row.state}`) }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteKnowledge.fields.checkedOn')" width="120">
            <template #default="{ row }">
              <span class="tabular-nums">{{ row.content.checkedOn || "-" }}</span>
            </template>
          </el-table-column>

          <el-table-column :label="$t('websiteKnowledge.fields.validPeriod')" width="190">
            <template #default="{ row }">
              <span class="text-xs tabular-nums">
                {{
                  row.content.validFrom || row.content.validTo
                    ? `${row.content.validFrom || "..."} ~ ${row.content.validTo || "..."}`
                    : "-"
                }}
              </span>
            </template>
          </el-table-column>

          <!-- @vue-generic {KnowledgeEntry} -->
          <el-table-column
            :label="$t('common.actions')"
            :width="actionColumnWidth"
            fixed="right"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <RowActions>
                <el-button link type="primary" @click="openDetail(row)">
                  {{ $t("common.details") }}
                </el-button>
                <el-button
                  v-if="canViewHistory(row)"
                  link
                  type="primary"
                  @click="openHistory(row)"
                >
                  {{ $t("websiteKnowledge.actions.history") }}
                </el-button>
                <el-button
                  v-if="canEditEntry(row)"
                  link
                  type="primary"
                  :disabled="isUpdating"
                  @click="openEdit(row)"
                >
                  {{ $t("common.edit") }}
                </el-button>
                <el-button
                  v-if="canSubmitEntry(row)"
                  link
                  type="primary"
                  :disabled="isUpdating"
                  @click="submitEntry(row)"
                >
                  {{ $t("websiteKnowledge.actions.submit") }}
                </el-button>
                <el-button
                  v-if="canApproveEntry(row)"
                  link
                  type="success"
                  :disabled="isUpdating"
                  @click="approveEntry(row)"
                >
                  {{ $t("websiteKnowledge.actions.approve") }}
                </el-button>
                <el-button
                  v-if="canReturnEntry(row)"
                  link
                  type="warning"
                  :disabled="isUpdating"
                  @click="returnEntry(row)"
                >
                  {{ $t("websiteKnowledge.actions.return") }}
                </el-button>
                <el-button
                  v-if="canPublishEntry(row)"
                  link
                  type="success"
                  :disabled="isUpdating"
                  @click="publishEntry(row)"
                >
                  {{ $t("websiteKnowledge.actions.publish") }}
                </el-button>
                <el-button
                  v-if="canRecheckEntry(row)"
                  link
                  type="warning"
                  :disabled="isUpdating"
                  @click="recheckEntry(row)"
                >
                  {{ $t("websiteKnowledge.actions.recheck") }}
                </el-button>
                <el-button
                  v-if="canDisableEntry(row)"
                  link
                  type="danger"
                  :disabled="isUpdating"
                  @click="disableEntry(row)"
                >
                  {{ $t("websiteKnowledge.actions.disable") }}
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
    </template>

    <!-- 详情弹窗 -->
    <AppDialog
      v-model="detailVisible"
      size="lg"
      :title="selectedEntry?.content.title || $t('common.details')"
      append-to-body
    >
      <div v-if="selectedEntry" class="flex flex-col gap-3 text-sm">
        <el-descriptions :column="2" size="small" border>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.category')">
            {{ selectedEntry.content.category }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.status')">
            {{ $t(`websiteKnowledge.states.${selectedEntry.state}`) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.source')">
            {{ selectedEntry.content.source }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.checkedOn')">
            {{ selectedEntry.content.checkedOn || "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.validPeriod')">
            {{
              selectedEntry.content.validFrom || selectedEntry.content.validTo
                ? `${selectedEntry.content.validFrom || "..."} ~ ${selectedEntry.content.validTo || "..."}`
                : "-"
            }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.months')">
            {{ selectedEntry.content.months?.length ? selectedEntry.content.months.join(", ") : "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.keywords')" :span="2">
            {{ selectedEntry.content.keywords?.length ? selectedEntry.content.keywords.join(", ") : "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteKnowledge.fields.conditions')" :span="2">
            <span class="whitespace-pre-wrap">{{ selectedEntry.content.conditions || "-" }}</span>
          </el-descriptions-item>
          <el-descriptions-item v-if="selectedEntry.reason" :label="$t('websiteKnowledge.fields.reason')" :span="2">
            <span class="text-[var(--el-color-warning-dark-2)]">{{ selectedEntry.reason }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <div class="rounded border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3 whitespace-pre-wrap break-words leading-6">
          {{ selectedEntry.content.body }}
        </div>
      </div>
    </AppDialog>

    <!-- 修订历史弹窗 -->
    <AppDialog
      v-model="historyVisible"
      size="lg"
      :title="$t('websiteKnowledge.actions.history')"
      append-to-body
    >
      <div v-loading="historyLoading" class="flex flex-col gap-2.5">
        <div v-if="!historyRecords.length && !historyLoading" class="py-6 text-center text-xs text-muted">
          {{ $t("common.noData") }}
        </div>
        <div
          v-for="item in historyRecords"
          :key="item.version"
          class="rounded border border-solid border-[var(--divider-color)] p-3 text-xs flex flex-col gap-1.5"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <el-tag size="small">
                v{{ item.version }}
              </el-tag>
              <span class="font-600 text-strong">{{ item.action }}</span>
            </div>
            <span class="text-muted tabular-nums">{{ formatDateTime(item.created_at) }}</span>
          </div>
          <div class="font-500 text-strong">
            {{ item.content.title }}
          </div>
          <div class="whitespace-pre-wrap break-words text-muted">
            {{ item.content.body }}
          </div>
        </div>
      </div>
    </AppDialog>

    <!-- 新增/编辑草稿弹窗 -->
    <WebsiteKnowledgeEditorDialog
      v-model="editorVisible"
      :title="editingEntry ? $t('websiteKnowledge.actions.editDraft') : $t('websiteKnowledge.actions.createDraft')"
      :initial="editingEntry?.content ?? null"
      :replace-source="editingEntry?.sourceMissing && canReview"
      :saving="saving"
      @submit="handleSaveDraft"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { knowledgeStateTagType } from "@/views/website-assistant/assistant-helpers";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type {
  KnowledgeArticle,
  KnowledgeEntry,
  KnowledgeEntryState,
  KnowledgeEntryView,
  KnowledgeHistoryRecord,
} from "@/types/website-assistant";
import { formatDateTime, runOnEnter } from "@/utils";
import { hasPerm } from "@/utils/auth";
import WebsiteKnowledgeEditorDialog from "./WebsiteKnowledgeEditorDialog.vue";
import WebsiteKnowledgeImports from "./WebsiteKnowledgeImports.vue";

defineOptions({ name: "WebsiteKnowledgePanel" });

const props = defineProps<{
  highlightEntryId?: string;
  sourceVersion?: number;
  view?: KnowledgeEntryView | "imports";
}>();

const emit = defineEmits<{
  (event: "resources-updated"): void;
  (event: "update:view", value: KnowledgeEntryView | "imports"): void;
}>();

const KNOWLEDGE_STATES: readonly KnowledgeEntryState[] = [
  "draft",
  "submitted",
  "approved",
  "returned",
  "published",
  "disabled",
  "review",
];

const { t } = useI18n();
const userStore = useUserStore();

const canEdit = computed(() => hasPerm("website:knowledge:edit"));
const canReview = computed(() => hasPerm("website:knowledge:review"));
const canPublish = computed(() => hasPerm("website:knowledge:publish"));
const canDisable = computed(() => hasPerm("website:knowledge:disable"));
const canImport = computed(() => hasPerm("website:knowledge:import"));
const canDownload = computed(() => hasPerm("website:knowledge:download"));

const canReviewView = computed(() => canReview.value || canPublish.value || canDisable.value);
const canImportView = computed(() => canImport.value || canReview.value || canDownload.value);

const visibleSubViews = computed<readonly { value: KnowledgeEntryView | "imports"; labelKey: string }[]>(() => {
  const list: { value: KnowledgeEntryView | "imports"; labelKey: string }[] = [
    { value: "live", labelKey: "websiteKnowledge.views.live" },
  ];
  if (canEdit.value) list.push({ value: "mine", labelKey: "websiteKnowledge.views.mine" });
  if (canReviewView.value) list.push({ value: "review", labelKey: "websiteKnowledge.views.review" });
  if (canImportView.value) list.push({ value: "imports", labelKey: "websiteKnowledge.views.imports" });
  return list;
});

function resolveAllowedSubView(raw?: KnowledgeEntryView | "imports"): KnowledgeEntryView | "imports" {
  if (raw && visibleSubViews.value.some((tab) => tab.value === raw)) return raw;
  return "live";
}

const subView = ref<KnowledgeEntryView | "imports">(resolveAllowedSubView(props.view));

function selectSubView(next: KnowledgeEntryView | "imports") {
  const resolved = resolveAllowedSubView(next);
  if (subView.value !== resolved) {
    subView.value = resolved;
  }
  if (props.view !== undefined && props.view !== resolved) {
    emit("update:view", resolved);
  }
}

const visibleStates = computed(() => subView.value === "review"
  ? KNOWLEDGE_STATES.filter((state) => state !== "draft")
  : KNOWLEDGE_STATES,
);

const filters = reactive({
  keyword: "",
  state: "" as KnowledgeEntryState | "",
});

const entries = ref<KnowledgeEntry[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const error = ref("");
const saving = ref(false);
type BatchAction = "submit" | "approve" | "publish";
const isUpdatingOne = ref(false);
const batchAction = ref<BatchAction | null>(null);
const isUpdating = computed(() => isUpdatingOne.value || batchAction.value !== null);
const loadedKeyword = ref("");
const publishProgress = ref<{ done: number; total: number } | null>(null);
let isUnmounted = false;

const detailVisible = ref(false);
const selectedEntry = ref<KnowledgeEntry | null>(null);
const historyVisible = ref(false);
const historyLoading = ref(false);
const historyRecords = ref<KnowledgeHistoryRecord[]>([]);
const editorVisible = ref(false);
const editingEntry = ref<KnowledgeEntry | null>(null);

let loadSeq = 0;

const hasActiveFilters = computed(() => Boolean(filters.keyword || filters.state));
const pageSubmissions = computed(() => entries.value.filter(canSubmitEntry));
const pageApprovals = computed(() => entries.value.filter(canApproveEntry));
const canRunPageAction = computed(() =>
  !isUpdating.value && !loading.value && !error.value && loadedKeyword.value === filters.keyword,
);

const actionColumnWidth = computed(() => {
  if (subView.value === "review") return 410;
  if (subView.value === "mine") return 280;
  return 160;
});

const searchDebounced = useDebouncedSearch({
  onInput: () => { error.value = ""; },
  search: handleSearch,
  active: () => subView.value !== "imports",
});

function isOwner(row: KnowledgeEntry): boolean {
  return Boolean(row.owner_id && row.owner_id === userStore.userInfo.userId);
}

function canViewHistory(row: KnowledgeEntry): boolean {
  if (subView.value === "mine") return canEdit.value;
  return canReview.value || (isOwner(row) && canEdit.value);
}

function canEditEntry(row: KnowledgeEntry): boolean {
  if (subView.value === "live") return false;
  if (!canEdit.value) return false;
  return isOwner(row) || canReview.value;
}

function canSubmitEntry(row: KnowledgeEntry): boolean {
  return subView.value === "mine" && canEdit.value && isOwner(row) && !row.sourceMissing
    && ["draft", "returned", "review"].includes(row.state);
}

function canApproveEntry(row: KnowledgeEntry): boolean {
  if (row.sourceMissing) return false;
  return subView.value === "review" && canReview.value && row.state === "submitted";
}

function canReturnEntry(row: KnowledgeEntry): boolean {
  return subView.value === "review" && canReview.value && ["submitted", "approved"].includes(row.state);
}

function canPublishEntry(row: KnowledgeEntry): boolean {
  if (row.sourceMissing) return false;
  return subView.value === "review" && canPublish.value && row.state === "approved";
}

function canRecheckEntry(row: KnowledgeEntry): boolean {
  return subView.value === "review" && canReview.value && ["published", "disabled", "review"].includes(row.state);
}

function canDisableEntry(row: KnowledgeEntry): boolean {
  return (
    subView.value === "review" &&
    canDisable.value &&
    ["published", "approved", "submitted", "draft", "returned", "review"].includes(row.state)
  );
}

async function fetchEntries(): Promise<void> {
  if (subView.value === "imports") return;
  searchDebounced.cancel();
  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  try {
    const keyword = filters.keyword;
    const res = await websiteAssistantService.entries({
      view: subView.value,
      keyword: keyword || undefined,
      state: subView.value === "live" ? undefined : (filters.state || undefined),
      page: page.value,
      pageSize: pageSize.value,
    });
    if (seq !== loadSeq) return;
    const lastPage = Math.max(1, Math.ceil(res.total / pageSize.value));
    if (page.value > lastPage) {
      page.value = lastPage;
      return fetchEntries();
    }
    loadedKeyword.value = keyword;
    entries.value = res.list;
    total.value = res.total;
  } catch (cause) {
    if (seq !== loadSeq) return;
    error.value = websiteErrorMessage(cause);
    entries.value = [];
    total.value = 0;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function handleSearch() {
  page.value = 1;
  void fetchEntries();
}

function resetFilters() {
  filters.keyword = "";
  filters.state = "";
  handleSearch();
}

function handlePageChange(next: number) {
  page.value = next;
  void fetchEntries();
}

function handlePageSizeChange(next: number) {
  pageSize.value = next;
  handleSearch();
}

function openDetail(row: KnowledgeEntry) {
  selectedEntry.value = row;
  detailVisible.value = true;
}

async function openHistory(row: KnowledgeEntry) {
  historyVisible.value = true;
  historyLoading.value = true;
  historyRecords.value = [];
  try {
    historyRecords.value = await websiteAssistantService.entryHistory(row.id);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    historyLoading.value = false;
  }
}

function openCreate() {
  if (!canEdit.value) return;
  editingEntry.value = null;
  editorVisible.value = true;
}

function openEdit(row: KnowledgeEntry) {
  if (!canEditEntry(row)) return;
  editingEntry.value = row;
  editorVisible.value = true;
}

async function handleSaveDraft(article: KnowledgeArticle) {
  if (saving.value) return;
  saving.value = true;
  try {
    if (editingEntry.value) {
      await websiteAssistantService.updateEntry(editingEntry.value.id, editingEntry.value.version, article);
    } else {
      await websiteAssistantService.createEntry(article);
    }
    editorVisible.value = false;
    ElMessage.success(t("common.saveSuccess"));
    if (subView.value === "live" && canEdit.value) {
      selectSubView("mine");
    } else {
      await fetchEntries();
    }
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    saving.value = false;
  }
}

async function submitEntry(row: KnowledgeEntry) {
  if (isUpdating.value || !canSubmitEntry(row)) return;
  isUpdatingOne.value = true;
  try {
    await websiteAssistantService.submitEntry(row.id, row.version);
    ElMessage.success(t("websiteKnowledge.messages.submitted"));
    await fetchEntries();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    isUpdatingOne.value = false;
  }
}

async function approveEntry(row: KnowledgeEntry) {
  if (isUpdating.value || !canApproveEntry(row)) return;
  isUpdatingOne.value = true;
  try {
    await websiteAssistantService.approveEntry(row.id, row.version);
    ElMessage.success(t("websiteKnowledge.messages.approved"));
    await fetchEntries();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    isUpdatingOne.value = false;
  }
}

async function returnEntry(row: KnowledgeEntry) {
  try {
    const result = await ElMessageBox.prompt(
      t("websiteKnowledge.messages.returnReasonPrompt"),
      t("websiteKnowledge.actions.return"),
      {
        inputValidator: (val) => (val?.trim() ? true : t("websiteKnowledge.messages.returnReasonRequired")),
      },
    );
    await websiteAssistantService.returnEntry(row.id, row.version, result.value.trim());
    ElMessage.success(t("websiteKnowledge.messages.returned"));
    await fetchEntries();
  } catch (cause) {
    if (cause === "cancel" || cause === "close") return;
    ElMessage.error(websiteErrorMessage(cause));
  }
}

async function publishEntry(row: KnowledgeEntry) {
  if (isUpdating.value || !canPublishEntry(row)) return;
  isUpdatingOne.value = true;
  try {
    const res = await websiteAssistantService.publishEntry(row.id, row.version);
    if (res.indexed === false) {
      ElMessage.warning(t("websiteKnowledge.messages.publishedIndexPending"));
    } else {
      ElMessage.success(t("websiteKnowledge.messages.published"));
    }
    await fetchEntries();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    isUpdatingOne.value = false;
  }
}

function submitPage() {
  return confirmPageAction("submit", pageSubmissions.value);
}

function approvePage() {
  return confirmPageAction("approve", pageApprovals.value);
}

async function confirmPageAction(action: "submit" | "approve", rows: KnowledgeEntry[]) {
  if (!canRunPageAction.value || !rows.length) return;
  // 列表会按更新时间重排，只处理确认前这一页的编号和版本。
  const targets = new Map(rows.map(({ id, version }) => [id, version]));
  const seq = loadSeq;
  batchAction.value = action;
  try {
    const label = t(`websiteKnowledge.actions.${action}`);
    await ElMessageBox.confirm(
      t(`websiteKnowledge.messages.${action}PageConfirm`, { count: targets.size }),
      label,
      { type: "warning", confirmButtonText: label },
    );
    if (isUnmounted || seq !== loadSeq) return;
    await runEntryBatch(action, targets);
    if (!isUnmounted) await fetchEntries();
  } catch (cause) {
    if (cause !== "cancel" && cause !== "close") ElMessage.error(websiteErrorMessage(cause));
  } finally {
    batchAction.value = null;
  }
}

async function runEntryBatch(action: BatchAction, targets: Map<string, number>) {
  const items = Array.from(targets, ([id, version]) => ({ id, version }));
  const permission = { submit: canEdit, approve: canReview, publish: canPublish }[action];
  let completed = 0;
  let pending = 0;
  let firstError = "";
  if (action === "publish") publishProgress.value = { done: 0, total: targets.size };
  // 单页最多 100 条。只有跨页发布才需要分批。
  const limit = 100;
  for (let start = 0; start < items.length; start += limit) {
    if (isUnmounted || !permission.value) break;
    const batch = items.slice(start, start + limit);
    try {
      const result = await websiteAssistantService.batchEntries(action, batch);
      completed += result.completed;
      pending += result.pending;
      firstError ||= result.failed[0]?.message ?? "";
      if (publishProgress.value) publishProgress.value.done += batch.length;
    } catch (cause) {
      firstError = websiteErrorMessage(cause);
      break;
    }
  }
  if (isUnmounted) return;
  const summary = action === "publish"
    ? t("websiteKnowledge.messages.publishResult", { published: completed, total: targets.size })
    : t(`websiteKnowledge.messages.${action}PageResult`, { completed, total: targets.size });
  const messages = [summary];
  if (pending) messages.push(t("websiteKnowledge.messages.publishIndexPending", { count: pending }));
  if (firstError) messages.push(firstError);
  if (pending || completed !== targets.size) ElMessage.warning(messages.join(" "));
  else ElMessage.success(summary);
}

async function collectApprovedEntries() {
  // 发布会改变分页顺序。先固定全部修订的编号和版本，避免漏发或发布确认后才审核的内容。
  const targets = new Map<string, number>();
  let total: number | undefined;
  const skipped = new Set<string>();
  for (let page = 1; ; page++) {
    if (isUnmounted || !canPublish.value || subView.value !== "review") return;
    const result = await websiteAssistantService.entries({ view: "review", state: "approved", page, pageSize: 100 });
    total ??= result.total;
    if (result.total !== total || (!result.list.length && total > 0)) {
      throw new Error(t("websiteKnowledge.messages.publishListChanged"));
    }
    for (const row of result.list) {
      if (row.state !== "approved" || targets.has(row.id) || skipped.has(row.id)) {
        throw new Error(t("websiteKnowledge.messages.publishListChanged"));
      }
      if (row.sourceMissing) skipped.add(row.id);
      else targets.set(row.id, row.version);
    }
    if (targets.size + skipped.size === total) return { targets, skipped: skipped.size };
  }
}

async function publishAllApproved() {
  if (!canPublish.value || subView.value !== "review" || isUpdating.value) return;
  batchAction.value = "publish";
  try {
    const batch = await collectApprovedEntries();
    if (!batch || isUnmounted || !canPublish.value || subView.value !== "review") return;
    const { targets, skipped } = batch;
    const skippedText = skipped ? t("websiteKnowledge.messages.publishSkipped", { count: skipped }) : "";
    if (!targets.size) {
      ElMessage.warning(skippedText || t("websiteKnowledge.messages.noApproved"));
      return;
    }
    await ElMessageBox.confirm(
      t("websiteKnowledge.messages.publishAllConfirm", { count: targets.size }) + (skippedText ? " " + skippedText : ""),
      t("websiteKnowledge.actions.publishAll"),
      { confirmButtonText: t("websiteKnowledge.actions.publish"), type: "warning" },
    );
    await runEntryBatch("publish", targets);
    if (isUnmounted) return;
    page.value = 1;
    await fetchEntries();
  } catch (cause) {
    if (cause !== "cancel" && cause !== "close") ElMessage.error(websiteErrorMessage(cause));
  } finally {
    publishProgress.value = null;
    batchAction.value = null;
  }
}

async function recheckEntry(row: KnowledgeEntry) {
  try {
    await websiteAssistantService.recheckEntry(row.id, row.version);
    ElMessage.success(t("websiteKnowledge.messages.rechecked"));
    await fetchEntries();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

async function disableEntry(row: KnowledgeEntry) {
  try {
    await ElMessageBox.confirm(
      t("websiteKnowledge.messages.disableConfirm", { title: row.content.title }),
      t("common.tip"),
      { type: "warning", confirmButtonType: "danger" },
    );
  } catch {
    return;
  }
  try {
    await websiteAssistantService.disableEntry(row.id, row.version);
    ElMessage.success(t("websiteKnowledge.messages.disabled"));
    await fetchEntries();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

watch(
  [() => props.view, visibleSubViews],
  ([nextView]) => {
    const resolved = resolveAllowedSubView(nextView ?? subView.value);
    if (subView.value !== resolved) {
      subView.value = resolved;
    }
    if (props.view !== undefined && props.view !== resolved) {
      emit("update:view", resolved);
    }
  },
  { immediate: true },
);

watch(
  [() => props.highlightEntryId, () => props.sourceVersion, subView],
  async ([entryId, version, view], _, onCleanup) => {
    if (!entryId || view !== "live") return;
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    try {
      const { list } = await websiteAssistantService.entries({ view, entryId, page: 1, pageSize: 1 });
      if (cancelled || detailVisible.value) return;
      const entry = list[0];
      if (entry?.id !== entryId || (version !== undefined && entry.version !== version)) {
        ElMessage.warning(t("websiteAssistant.citationUnavailable"));
        return;
      }
      openDetail(entry);
    } catch (cause) {
      if (!cancelled) ElMessage.error(websiteErrorMessage(cause));
    }
  },
  { immediate: true },
);

watch(subView, () => {
  page.value = 1;
  filters.state = "";
  if (subView.value !== "imports") {
    void fetchEntries();
  }
});

onMounted(() => {
  void fetchEntries();
});

onBeforeUnmount(() => {
  isUnmounted = true;
});
</script>

<style scoped lang="scss">
.knowledge-view-tabs {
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

.knowledge-view-tab {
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
</style>
