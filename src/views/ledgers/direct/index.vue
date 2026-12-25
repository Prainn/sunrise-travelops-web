<template>
  <PageShell>
    <template #actions>
      <el-button
        v-if="canCreate"
        type="primary"
        :icon="Plus"
        @click="openCreate"
      >
        {{ $t("common.create") }}
      </el-button>
    </template>
    <FilterBar @reset="resetQuery">
      <el-form-item :label="$t('ledger.direct.orderStatus')">
        <el-select
          v-model="orderStatus"
          autocomplete="new-password"
          :placeholder="$t('common.allStatuses')"
          clearable
          value-on-clear=""
        >
          <el-option value="" :label="$t('common.allStatuses')" />
          <el-option value="unconverted" :label="$t('ledger.direct.orderStatuses.unconverted')" />
          <el-option value="converted" :label="$t('ledger.direct.orderStatuses.converted')" />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('ledger.direct.workflowStatus')">
        <el-select
          v-model="workflowStatus"
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          clearable
          value-on-clear=""
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="status in WORKFLOW_STATUSES"
            :key="status"
            :value="status"
            :label="$t(`ledger.direct.workflowStatuses.${status}`)"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('ledger.direct.receivedDate')" class="filter-bar__wide">
        <el-date-picker
          v-model="dateRange"
          type="daterange"
          value-format="YYYY-MM-DD"
          :start-placeholder="$t('common.startDate')"
          :end-placeholder="$t('common.endDate')"
        />
      </el-form-item>
      <el-form-item :label="$t('tour.collectCoordinator')">
        <RemoteSelect
          v-model="creatorId"
          show-all
          :query-key="businessUnit"
          :load-options="(query) => loadFilterOptions('creator', query)"
          :placeholder="$t('common.all')"
        />
      </el-form-item>
      <el-form-item :label="$t('tour.operator')">
        <RemoteSelect
          v-model="operatorId"
          show-all
          :query-key="businessUnit"
          :load-options="(query) => loadFilterOptions('operator', query)"
          :placeholder="$t('common.all')"
        />
      </el-form-item>
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="keyword"
          :placeholder="$t('ledger.direct.searchPlaceholder')"
          maxlength="200"
          clearable
        />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="fetchList" />
      </template>
    </FilterBar>
    <SectionCard fill>
      <DataTable
        ref="tableRef"
        fill
        :loading="loading"
        :data="rows"
        :error="loadError"
        :filtered="hasActiveFilters"
        row-key="id"
        :row-class-name="ledgerRowClass"
        @retry="fetchList"
      >
        <el-table-column
          prop="orderNo"
          :label="$t('ledger.direct.orderNo')"
          min-width="140"
          fixed="left"
          :show-overflow-tooltip="false"
        />
        <el-table-column prop="receivedDate" :label="$t('ledger.direct.receivedDate')" width="110" />
        <el-table-column
          prop="source"
          :label="$t('common.source')"
          min-width="200"
          show-overflow-tooltip
        />
        <el-table-column prop="creatorName" :label="$t('tour.collectCoordinator')" min-width="200" />
        <el-table-column
          prop="receivingAccountName"
          :label="$t('ledger.direct.receivingAccount')"
          :min-width="businessUnit === 'linxi' ? 200 : 100"
        />
        <el-table-column prop="operatorName" :label="$t('tour.operator')" min-width="200" />
        <el-table-column
          prop="countryName"
          :label="$t('common.countryOrRegion')"
          min-width="120"
          :formatter="textOrDash"
        />
        <el-table-column :label="$t('ledger.direct.orderStatus')" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.orderStatus === 'converted' ? 'success' : 'info'">
              {{ $t(`ledger.direct.orderStatuses.${row.orderStatus}`) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('ledger.direct.workflowStatus')" min-width="110" align="center">
          <template #default="{ row }">
            <el-tag :type="row.workflowStatus === 'operated' ? 'success' : row.workflowStatus === 'pending_confirmation' ? 'warning' : 'info'">
              {{ $t(`ledger.direct.workflowStatuses.${row.workflowStatus}`) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-for="field in BOOLEAN_FIELDS"
          :key="field"
          :label="$t(`ledger.direct.${field}`)"
          :min-width="field === 'effectiveContact' ? 150 : 110"
          align="center"
        >
          <template #default="{ row }">
            {{ yesNo(row[field]) }}
          </template>
        </el-table-column>
        <el-table-column
          prop="itinerary"
          :label="$t('tour.itinerarySummary')"
          min-width="160"
          show-overflow-tooltip
          :formatter="textOrDash"
        />
        <el-table-column
          prop="dealDate"
          :label="$t('ledger.direct.dealDate')"
          width="110"
          :formatter="textOrDash"
        />
        <el-table-column
          prop="departureDate"
          :label="$t('ledger.direct.departureDate')"
          width="110"
          :formatter="textOrDash"
        />
        <el-table-column
          v-for="field in TRI_STATE_FIELDS"
          :key="field"
          :label="$t(`ledger.direct.${field}`)"
          :min-width="field === 'satisfied' ? 170 : 120"
          align="center"
        >
          <template #default="{ row }">
            {{ triStateText(row[field]) }}
          </template>
        </el-table-column>
        <el-table-column
          v-for="field in TEXT_FIELDS"
          :key="field"
          :prop="field"
          :label="$t(`ledger.direct.${field}`)"
          min-width="150"
          show-overflow-tooltip
          :formatter="textOrDash"
        />
        <el-table-column
          prop="updatedAt"
          :label="$t('common.updatedAt')"
          width="170"
          :formatter="(_row: unknown, _column: unknown, value: string) => formatDateTime(value)"
        />
        <el-table-column
          :label="$t('common.actions')"
          width="300"
          fixed="right"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <RowActions>
              <el-button
                link
                type="primary"
                :loading="openingId === row.id"
                :disabled="isPending(row.id)"
                @click="handleOpenClick(row as DirectLedgerItem)"
              >
                {{ $t(canEditRow(row as DirectLedgerItem) ? "common.edit" : "common.view") }}
              </el-button>
              <el-button
                v-if="tourModeOf(row as DirectLedgerItem)"
                link
                :loading="openingId === row.id"
                type="primary"
                :disabled="isPending(row.id) || openingId === row.id"
                @click="handleTourClick(row as DirectLedgerItem)"
              >
                {{ $t(`ledger.direct.tourActions.${tourModeOf(row as DirectLedgerItem)}`) }}
              </el-button>
              <el-button
                v-if="(row as DirectLedgerItem).tours.length"
                link
                type="primary"
                :disabled="isPending(row.id) || openingId === row.id"
                @click="handleLinkedToursClick(row as DirectLedgerItem)"
              >
                {{ $t("ledger.direct.viewLinkedTours") }}
              </el-button>
              <el-button
                v-if="canReviewRow(row as DirectLedgerItem)"
                link
                type="primary"
                :disabled="isPending(row.id) || openingId === row.id"
                @click="handleReview(row as DirectLedgerItem)"
              >
                {{ $t("ledger.direct.review") }}
              </el-button>
              <el-button
                v-if="canOperateRow(row as DirectLedgerItem)"
                link
                type="primary"
                :disabled="isPending(row.id) || openingId === row.id"
                @click="handleOperation(row as DirectLedgerItem)"
              >
                {{ $t("ledger.direct.markOperated") }}
              </el-button>
              <el-button
                v-if="canDeleteRow(row as DirectLedgerItem)"
                link
                type="danger"
                :disabled="isPending(row.id) || openingId === row.id"
                @click="handleDelete(row as DirectLedgerItem)"
              >
                {{ $t("common.delete") }}
              </el-button>
            </RowActions>
          </template>
        </el-table-column>
      </DataTable>
      <Pagination
        v-if="total > 0"
        v-model:page="pageNum"
        v-model:limit="pageSize"
        :total="total"
        @pagination="fetchList"
      />
    </SectionCard>

    <DirectLedgerDialog
      v-model="dialogVisible"
      :ledger="editing"
      :business-unit="businessUnit"
      :readonly="isReadonly"
      :linked-inquiry="linkedInquiry"
      @saved="handleSaved"
    />
    <TourEditorDialog
      v-if="tourDraft"
      v-model="tourDialogVisible"
      :tour="null"
      :ledger-draft="tourDraft"
      @saved="fetchList"
    />
    <LinkedToursDialog v-model="linkedToursVisible" :tours="linkedTours" />
  </PageShell>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import { computed, nextTick, onDeactivated, onMounted, ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { formatDateTime } from "@/utils";
import RemoteSelect from "@/components/RemoteSelect/index.vue";
import { usePendingActions } from "@/composables/usePendingActions";
import { useRefreshOnActivated } from "@/composables";
import type { RemoteOptionsQuery } from "@/composables/useRemoteOptions";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { directLedgerService } from "@/services/direct-ledger.service";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type { WebsiteInquiry } from "@/types/website";
import { useUserStore } from "@/stores/user";
import type {
  DirectLedgerBusinessUnit,
  DirectLedgerItem,
  DirectLedgerLinkedTour,
  DirectLedgerOrderStatus,
  DirectLedgerWorkflowStatus,
} from "@/types/direct-ledger";
import { useResourcePagination } from "@/views/resources/useResourcePagination";
import TourEditorDialog from "@/views/tours/components/TourEditorDialog.vue";
import type { LedgerTourDraft } from "@/views/tours/tour-form";
import DirectLedgerDialog from "./components/DirectLedgerDialog.vue";
import LinkedToursDialog from "./components/LinkedToursDialog.vue";
import { directLedgerTourMode, ledgerTourDraft } from "./direct-ledger-tour";
import { parseLedgerLink, useRowHighlight, type LedgerLinkTarget } from "./ledger-link";

defineOptions({ name: "DirectLedger" });

const props = defineProps<{ businessUnit: DirectLedgerBusinessUnit }>();

const WORKFLOW_STATUSES: DirectLedgerWorkflowStatus[] = ["pending_confirmation", "pending_operation", "operated"];
const BOOLEAN_FIELDS = ["effectiveContact", "proposalSent", "loss", "priority"] as const;
const TRI_STATE_FIELDS = ["complaint", "satisfied"] as const;
const TEXT_FIELDS = [
  "notConvertedReason",
  "lossNote",
  "feedbackReason",
  "solution",
  "remark",
] as const;

const { t } = useI18n();
const user = useUserStore();
const businessUnit = computed(() => props.businessUnit);
const ownPath = computed(() => `/data-ledgers/${businessUnit.value === "linxi" ? "direct" : "website"}`);
const creatorId = ref("");
const operatorId = ref("");
const route = useRoute();
const router = useRouter();
const linkedInquiry = ref<WebsiteInquiry | null>(null);
const keyword = ref(typeof route.query.keyword === "string" ? route.query.keyword : "");
const orderStatus = ref<DirectLedgerOrderStatus | "">("");
const workflowStatus = ref<DirectLedgerWorkflowStatus | "">("");
const dateRange = ref<[string, string] | null>(null);
const loading = ref(false);
const loadError = ref("");
const rows = ref<DirectLedgerItem[]>([]);
const total = ref(0);
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
const dialogVisible = ref(false);
const editing = ref<DirectLedgerItem | null>(null);
const isReadonly = ref(false);
const openingId = ref("");
const tourDraft = ref<LedgerTourDraft | null>(null);
const tourDialogVisible = ref(false);
const linkedTours = ref<DirectLedgerLinkedTour[]>([]);
const linkedToursVisible = ref(false);
const { isPending, run } = usePendingActions();
const tableRef = ref<InstanceType<typeof DataTable>>();
const rowHighlight = useRowHighlight();
let listGeneration = 0;
/** 已取得详情、等待列表结果确认的飞书定位目标。 */
let pendingLocate: (LedgerLinkTarget & { orderNo: string }) | null = null;
let locateGeneration = 0;
let locatedId = "";

// 使用当前身份的有效动作权限；行级操作另结合后端 capabilities。
const canCreate = computed(
  () => hasPermission("ledger:direct:create"),
);
const hasActiveFilters = computed(() =>
  Boolean(keyword.value.trim() || orderStatus.value || workflowStatus.value || dateRange.value || creatorId.value || operatorId.value),
);

function hasPermission(permission: string) {
  return user.userInfo.perms.includes(permission);
}
function canEditRow(row: DirectLedgerItem) {
  return row.capabilities.canEdit;
}
function canDeleteRow(row: DirectLedgerItem) {
  return row.capabilities.canDelete;
}
function canReviewRow(row: DirectLedgerItem) {
  return row.capabilities.canReview;
}
function canOperateRow(row: DirectLedgerItem) {
  return row.capabilities.canOperate;
}
function canConvertRow(row: DirectLedgerItem) {
  return row.capabilities.canConvert;
}
function tourModeOf(row: DirectLedgerItem) {
  return directLedgerTourMode(row, canConvertRow(row));
}
function yesNo(value: boolean) {
  return t(value === true ? "common.yes" : "common.no");
}
function triStateText(value: boolean | null) {
  if (value === null) return t("ledger.direct.unset");
  return yesNo(value);
}
function textOrDash(_row: unknown, _column: unknown, value: string | null) {
  return value || "-";
}

async function loadFilterOptions(kind: "creator" | "operator", query: RemoteOptionsQuery) {
  const result = await directLedgerService.filterOptions({ ...query, kind, businessUnit: businessUnit.value });
  return { ...result, list: result.list.map((item) => ({ id: item.id, label: item.name })) };
}

async function fetchList() {
  const generation = ++listGeneration;
  // 仅按目标台账编号、无其它筛选的第一页结果确认定位，旧筛选的响应不能判定失败。
  const locate = pendingLocate && isLocateQuery(pendingLocate.orderNo) ? pendingLocate : null;
  loading.value = true;
  try {
    const result = await directLedgerService.list({
      ...paginationQuery(),
      creatorId: creatorId.value || undefined,
      operatorId: operatorId.value || undefined,
      keyword: keyword.value.trim() || undefined,
      from: dateRange.value?.[0],
      to: dateRange.value?.[1],
      orderStatus: orderStatus.value || undefined,
      workflowStatus: workflowStatus.value || undefined,
      businessUnit: businessUnit.value,
    });
    // 筛选后丢弃旧响应，避免旧结果覆盖当前列表。
    if (generation !== listGeneration) return;
    rows.value = result.list;
    total.value = result.total;
    loadError.value = "";
    if (locate && locate === pendingLocate) finishLocate(locate, result.list);
  } catch (error) {
    if (generation !== listGeneration) return;
    loadError.value = error instanceof Error ? error.message : String(error);
    ElMessage.error(loadError.value);
  } finally {
    if (generation === listGeneration) loading.value = false;
  }
}
const reload = useDebounceFn(() => {
  pageNum.value = 1;
  void fetchList();
}, 300);
watch([() => route.path, () => route.query.keyword], ([path, value]) => {
  if (path === ownPath.value && typeof value === "string") {
    resetQuery();
    keyword.value = value;
  }
});
watch([keyword, orderStatus, workflowStatus, dateRange, creatorId, operatorId], reload);

function resetQuery() {
  creatorId.value = "";
  operatorId.value = "";
  keyword.value = "";
  orderStatus.value = "";
  workflowStatus.value = "";
  dateRange.value = null;
}
function openCreate() {
  linkedInquiry.value = null;
  editing.value = null;
  isReadonly.value = false;
  dialogVisible.value = true;
}
// 打开前取最新详情，保证编辑基于最新 version 与能力。
async function handleOpenClick(row: DirectLedgerItem) {
  if (openingId.value || isPending(row.id)) return;
  openingId.value = row.id;
  linkedInquiry.value = null;
  try {
    const detail = await directLedgerService.detail(row.id);
    editing.value = detail;
    isReadonly.value = !canEditRow(detail);
    dialogVisible.value = true;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error));
  } finally {
    openingId.value = "";
  }
}
// 点击时重新取详情，版本和能力以服务端最新结果为准。
async function openLatestDetail(row: DirectLedgerItem, open: (detail: DirectLedgerItem) => void) {
  if (openingId.value || isPending(row.id)) return;
  openingId.value = row.id;
  try {
    open(await directLedgerService.detail(row.id));
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error));
  } finally {
    openingId.value = "";
  }
}
async function handleTourClick(row: DirectLedgerItem) {
  await openLatestDetail(row, (detail) => {
    const mode = tourModeOf(detail);
    if (!mode) {
      ElMessage.warning(t("ledger.direct.tourActionUnavailable"));
      void fetchList();
      return;
    }
    tourDraft.value = ledgerTourDraft(detail, mode, (tour) =>
      directLedgerService.convert(detail.id, { version: detail.version, tour }));
    tourDialogVisible.value = true;
  });
}
async function handleLinkedToursClick(row: DirectLedgerItem) {
  await openLatestDetail(row, (detail) => {
    linkedTours.value = detail.tours;
    linkedToursVisible.value = true;
  });
}
function handleSaved(saved: DirectLedgerItem) {
  editing.value = saved;
  void fetchList();
}
async function confirmAction(message: string) {
  try {
    await ElMessageBox.confirm(message, t("common.warning"), { type: "warning" });
    return true;
  } catch {
    return false;
  }
}
async function runRowAction(row: DirectLedgerItem, message: string, action: () => Promise<unknown>, success: string) {
  if (openingId.value === row.id) return;
  await run(row.id, async () => {
    if (!(await confirmAction(message))) return;
    try {
      await action();
      ElMessage.success(success);
    } catch (error) {
      // 请求层已按错误码本地化精确原因。
      ElMessage.error(error instanceof Error ? error.message : String(error));
    } finally {
      await fetchList();
    }
  });
}
async function handleReview(row: DirectLedgerItem) {
  await runRowAction(
    row,
    t("ledger.direct.reviewConfirm", { orderNo: row.orderNo }),
    () => directLedgerService.review(row.id, row.version),
    t("ledger.direct.reviewSuccess"),
  );
}
async function handleOperation(row: DirectLedgerItem) {
  await runRowAction(
    row,
    t("ledger.direct.markOperatedConfirm", { orderNo: row.orderNo }),
    () => directLedgerService.updateOperation(row.id, { version: row.version }),
    t("common.updateSuccess"),
  );
}
async function handleDelete(row: DirectLedgerItem) {
  await runRowAction(
    row,
    t("ledger.direct.deleteConfirm", { orderNo: row.orderNo }),
    () => directLedgerService.delete(row.id, row.version),
    t("common.deleteSuccess"),
  );
}

/**
 * 从 WhatsApp 会话的“创建台账”进入：读取询盘核对业务与收客计调后打开关联新增，不从参数直接信任关联。
 *
 * @param id - 查询参数中的独立站询盘 ID。
 */
async function openLinkedCreate(id: string) {
  void router.replace({ query: { ...route.query, websiteInquiryId: undefined } });
  if (businessUnit.value !== "website" || !canCreate.value) {
    ElMessage.warning(t("ledger.direct.linkUnavailable"));
    return;
  }
  try {
    const inquiry = await websiteService.inquiry(id);
    const isDelegate = user.userInfo.formAccess?.delegateDirectLedger === true;
    if (inquiry.businessUnit !== "website" || (!isDelegate && inquiry.ownerId !== user.userInfo.userId)) {
      ElMessage.warning(t("ledger.direct.linkOwnerMismatch"));
      return;
    }
    editing.value = null;
    isReadonly.value = false;
    linkedInquiry.value = inquiry;
    dialogVisible.value = true;
  } catch (error) {
    ElMessage.error(websiteErrorMessage(error));
  }
}
watch(() => route.query.websiteInquiryId, (id) => {
  if (typeof id === "string" && id) void openLinkedCreate(id);
}, { immediate: true });
watch(dialogVisible, (opened) => {
  if (!opened) linkedInquiry.value = null;
});

function isLocateQuery(orderNo: string) {
  return keyword.value.trim() === orderNo && pageNum.value === 1 &&
    !orderStatus.value && !workflowStatus.value && !dateRange.value && !creatorId.value && !operatorId.value;
}
function ledgerRowClass({ row }: { row: DirectLedgerItem }) {
  return row.id === rowHighlight.highlightedId.value ? "ledger-row--highlighted" : "";
}
/** 用 replace 消耗一次性高亮参数，刷新不重复；保留 keyword、ledgerId 等定位参数。 */
function consumeHighlight() {
  if (route.path !== ownPath.value || route.query.highlight === undefined) return;
  void router.replace({ query: { ...route.query, highlight: undefined } });
}

/**
 * 飞书链接按 ledgerId 读取详情确认业务归属，再以台账编号查询第一页并按 ID 精确定位，不用模糊结果第一条替代。
 *
 * @param target - 地址中的定位目标。
 */
async function locateLedger(target: LedgerLinkTarget) {
  const generation = ++locateGeneration;
  locatedId = target.ledgerId;
  pendingLocate = null;
  rowHighlight.clear();
  let detail: DirectLedgerItem;
  try {
    detail = await directLedgerService.detail(target.ledgerId);
  } catch (error) {
    if (generation !== locateGeneration) return;
    ElMessage.error(error instanceof Error ? error.message : String(error));
    consumeHighlight();
    return;
  }
  if (generation !== locateGeneration) return;
  if (detail.businessUnit !== businessUnit.value) {
    ElMessage.warning(t("ledger.direct.locateFailed"));
    consumeHighlight();
    return;
  }
  pendingLocate = { ...target, orderNo: detail.orderNo };
  resetQuery();
  keyword.value = detail.orderNo;
  void reload();
}
function finishLocate(target: LedgerLinkTarget, list: DirectLedgerItem[]) {
  pendingLocate = null;
  consumeHighlight();
  const index = list.findIndex((row) => row.id === target.ledgerId);
  if (index < 0) {
    ElMessage.warning(t("ledger.direct.locateFailed"));
    return;
  }
  // 刷新恢复只定位不高亮，动作提示也只在新的通知链接出现一次。
  if (target.highlight) {
    rowHighlight.start(target.ledgerId);
    if (target.action) ElMessage.info(t(`ledger.direct.linkActionHint.${target.action}`));
  }
  void nextTick(() => {
    if (rows.value[index]?.id !== target.ledgerId) return;
    const tableElement: HTMLElement | undefined = tableRef.value?.table?.$el;
    const element = tableElement?.querySelectorAll<HTMLElement>(".el-table__body-wrapper .el-table__row")[index];
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  });
}
// 同页或缓存页收到新通知链接时重新定位；消耗 highlight 后同一目标不再重复请求。
watch([() => route.path, () => route.query.ledgerId, () => route.query.highlight], () => {
  if (route.path !== ownPath.value) return;
  const target = parseLedgerLink(route.query);
  if (!target || (!target.highlight && target.ledgerId === locatedId)) return;
  void locateLedger(target);
}, { immediate: true });

onMounted(fetchList);
useRefreshOnActivated(fetchList);
onDeactivated(() => {
  // 离开页面后丢弃进行中的定位，避免过期响应高亮旧目标。
  locateGeneration++;
  pendingLocate = null;
  rowHighlight.clear();
});
</script>

<style lang="scss" scoped>
:deep(.ledger-row--highlighted > td.el-table__cell) {
  animation: ledger-row-flash 1.5s ease-out;
}

@keyframes ledger-row-flash {
  0%,
  100% {
    background-color: var(--el-table-tr-bg-color);
  }

  50% {
    background-color: var(--el-color-warning-light-8);
  }
}

@media (prefers-reduced-motion: reduce) {
  :deep(.ledger-row--highlighted > td.el-table__cell) {
    background-color: var(--el-color-warning-light-9);
    animation: none;
  }
}
</style>
