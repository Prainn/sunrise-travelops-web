<template>
  <PageShell :fill="!activeCardId" :heading="!activeCardId">
    <template v-if="!activeCardId && can('website:itinerary:create')" #actions>
      <el-button type="primary" :icon="Plus" @click="openManual">
        {{ $t("tripCard.manual.create") }}
      </el-button>
    </template>
    <!-- Card Chinese Editor View -->
    <TripCardEditor
      v-if="activeCardId"
      :card-id="activeCardId"
      @back="closeEditor"
      @changed="load"
    />

    <!-- Trip Cards List View -->
    <template v-else>
      <FilterBar @reset="reset">
        <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
          <el-input
            v-model="query.keyword"
            :placeholder="$t('tripCard.keywordPlaceholder')"
            clearable
            @input="debouncedSearch.schedule"
            @keydown.enter="runOnEnter($event, search)"
            @clear="search"
          />
        </el-form-item>
        <el-form-item :label="$t('common.status')">
          <el-select
            v-model="query.status"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
            @change="search"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="item in TRIP_CARD_STATUSES"
              :key="item"
              :value="item"
              :label="$t(`tripCard.statusLabels.${item}`)"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('tripCard.departureRange')" class="filter-bar__wide">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            :start-placeholder="$t('common.startDate')"
            :end-placeholder="$t('common.endDate')"
            @change="handleDateRangeChange"
          />
        </el-form-item>
        <el-form-item v-if="showCoordinatorFilters" :label="$t('tripCard.receptionOwner')">
          <el-select
            v-model="query.ownerId"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            filterable
            :placeholder="$t('common.all')"
            @change="search"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="owner in coordinatorOptions"
              :key="owner.id"
              :value="owner.id"
              :label="owner.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="showCoordinatorFilters" :label="$t('tripCard.operationOwner')">
          <el-select
            v-model="query.operatorId"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            filterable
            :placeholder="$t('common.all')"
            @change="search"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="owner in coordinatorOptions"
              :key="owner.id"
              :value="owner.id"
              :label="owner.name"
            />
          </el-select>
        </el-form-item>
        <template #actions>
          <TableToolbar :refreshing="loading" @refresh="load" />
        </template>
      </FilterBar>

      <SectionCard fill>
        <DataTable
          fill
          :data="rows"
          :loading="loading"
          :error="error"
          :filtered="hasActiveFilters"
          row-key="id"
          @retry="load"
        >
          <el-table-column
            :label="`${$t('websiteInquiry.customer')} / ${$t('tripCard.manual.number')}`"
            min-width="168"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <button type="button" class="card-customer" @click="openCard(row.id)">
                <NameAvatar :name="row.customerName || row.cardCode" />
                <span class="flex min-w-0 flex-col gap-0.5">
                  <strong class="truncate font-semibold" :title="row.customerName">{{ row.customerName }}</strong>
                  <span class="text-xs text-muted">
                    {{ row.cardCode }}<span v-if="!row.inquiryId" class="ml-2">{{ $t("tripCard.manual.source") }}</span>
                  </span>
                </span>
              </button>
            </template>
          </el-table-column>

          <el-table-column
            :label="`${$t('itinerary.title')} / ${$t('tripCard.route')}`"
            min-width="180"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <div class="flex flex-col gap-0.5 min-w-0">
                <strong class="truncate text-strong" :title="row.itineraryTitle">{{ row.itineraryTitle }}</strong>
                <span class="truncate text-xs text-muted" :title="row.route?.join(' → ')">
                  {{ row.route?.length ? row.route.join(" → ") : "-" }}
                </span>
              </div>
            </template>
          </el-table-column>

          <el-table-column :label="$t('tripCard.serviceDates')" min-width="224">
            <template #default="{ row }">
              <template v-if="row.startDate">
                <span class="tabular-nums">
                  {{ row.endDate && row.endDate !== row.startDate ? `${row.startDate} ~ ${row.endDate}` : row.startDate }}
                </span>
              </template>
              <el-tag v-else type="warning" size="small">
                {{ $t("tripCard.datePending") }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column :label="$t('inquiry.plannedDays')" min-width="96" align="center">
            <template #default="{ row }">
              {{ $t("websiteInquiry.dayCount", { days: row.duration }, row.duration) }}
            </template>
          </el-table-column>

          <el-table-column :label="$t('common.pax')" min-width="84" align="center">
            <template #default="{ row }">
              {{ row.pax ?? "-" }}
            </template>
          </el-table-column>

          <el-table-column
            :label="`${$t('tripCard.receptionOwner')} / ${$t('tripCard.operationOwner')}`"
            min-width="118"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <div class="flex flex-col gap-0.5 min-w-0">
                <span class="truncate text-strong">{{ row.owner || "-" }}</span>
                <span class="truncate text-xs text-muted">{{ row.operator || "-" }}</span>
              </div>
            </template>
          </el-table-column>

          <el-table-column
            :label="$t('common.status')"
            min-width="124"
            align="center"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <div class="inline-flex flex-col items-center gap-1">
                <el-tag :type="TRIP_CARD_STATUS_TAG_TYPES[row.status as TripCardStatus]">
                  {{ $t(`tripCard.statusLabels.${row.status}`) }}
                </el-tag>
                <span v-if="row.publishing" class="text-[11px] text-[var(--el-color-primary)]">
                  {{ $t("tripCard.publishing") }}
                </span>
                <span v-else-if="row.status === 'draft' && row.live" class="text-[11px] text-[var(--el-color-warning)]">
                  {{ $t("tripCard.liveOldVersion") }}
                </span>
                <span v-else-if="row.failure" class="text-[11px] text-[var(--el-color-danger)]">
                  {{ $t("tripCard.publishFailed") }}
                </span>
              </div>
            </template>
          </el-table-column>

          <el-table-column
            :label="$t('common.actions')"
            :width="locale === 'en' ? 380 : 320"
            :fixed="narrow ? false : 'right'"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <RowActions>
                <el-button
                  v-if="!row.inquiryId && row.status !== 'revoked' && row.status !== 'expired' && can('website:itinerary:update')"
                  type="primary"
                  link
                  :disabled="row.publishing || isPending(row.id)"
                  @click="editManual(row.id)"
                >
                  {{ $t("common.edit") }}
                </el-button>
                <el-button type="primary" link @click="openCard(row.id)">
                  {{
                    row.status === "revoked" || row.status === "expired" || !can("website:itinerary:update")
                      ? $t("tripCard.viewCard")
                      : row.status === "waiting"
                        ? $t("tripCard.makeCard")
                        : $t("tripCard.editCard")
                  }}
                </el-button>
                <el-button
                  v-if="row.live"
                  type="success"
                  link
                  :disabled="isPending(row.id)"
                  @click="openQrFromList(row.id)"
                >
                  {{ $t("tripCard.actions.qrAndLink") }}
                </el-button>
                <el-button
                  v-if="row.live && can('website:itinerary:confirm')"
                  type="danger"
                  link
                  :disabled="isPending(row.id)"
                  @click="revokeFromList(row.id, row.version)"
                >
                  {{ $t("tripCard.actions.revoke") }}
                </el-button>
              </RowActions>
            </template>
          </el-table-column>
        </DataTable>

        <Pagination
          v-if="total"
          v-model:page="query.page"
          v-model:limit="query.pageSize"
          :total="total"
          @pagination="load"
        />
      </SectionCard>

      <ManualCardDialog
        v-if="manualVisible"
        v-model="manualVisible"
        :card-id="manualCardId"
        @created="editCreatedCard"
        @updated="load"
      />
      <TripCardQrDialog
        v-model="qrDialogVisible"
        :card="qrCardDetail"
        :can-revoke="can('website:itinerary:confirm')"
        :revoking="qrRevoking"
        @revoke="revokeFromQrDialog"
      />
    </template>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { Plus } from "@element-plus/icons-vue";
import { useMediaQuery } from "@vueuse/core";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import NameAvatar from "@/components/NameAvatar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useOpenInNewTab, usePendingActions, useRefreshOnActivated } from "@/composables";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { tripCardService } from "@/services/trip-card.service";
import {
  websiteErrorMessage,
  websiteService,
  type WebsiteOwnerOption,
} from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type {
  TripCardDetail,
  TripCardListItem,
  TripCardListQuery,
  TripCardStatus,
} from "@/types/trip-card";
import { recordClientOperation } from "@/utils/client-operation-log";
import { runOnEnter } from "@/utils";
import { hasUserPermission } from "@/utils/permission";
import ManualCardDialog from "./components/ManualCardDialog.vue";
import TripCardEditor from "./components/TripCardEditor.vue";
import TripCardQrDialog from "./components/TripCardQrDialog.vue";
import { TRIP_CARD_STATUS_TAG_TYPES, TRIP_CARD_STATUSES } from "./helpers";

defineOptions({ name: "WebsiteTripCards" });

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
const openInNewTab = useOpenInNewTab();
const user = useUserStore();
const narrow = useMediaQuery("(max-width: 768px)");

function can(permission: string) {
  return hasUserPermission(user.userInfo, permission);
}

const showCoordinatorFilters = computed(() =>
  can("website:inquiry:list")
  && (user.userInfo.scope === "headquarters" || user.userInfo.roles.includes("BUSINESS_MANAGER")),
);

const manualVisible = ref(false);
const manualCardId = ref<string>();
function openManual() {
  manualCardId.value = undefined;
  manualVisible.value = true;
}
function editManual(id: string) {
  manualCardId.value = id;
  manualVisible.value = true;
}

const activeCardId = ref("");
const query = reactive<TripCardListQuery>({
  page: 1,
  pageSize: 20,
  keyword: "",
  status: "",
  from: "",
  to: "",
  ownerId: "",
  operatorId: "",
});
const dateRange = ref<[string, string] | null>(null);
const rows = ref<TripCardListItem[]>([]);
const total = ref(0);
const loading = ref(false);
const error = ref("");
const coordinatorOptions = ref<WebsiteOwnerOption[]>([]);

const qrDialogVisible = ref(false);
const qrCardDetail = ref<TripCardDetail | null>(null);
const qrRevoking = ref(false);

const { isPending, run } = usePendingActions();

const hasActiveFilters = computed(() =>
  Boolean(query.keyword?.trim() || query.status || query.from || query.to || query.ownerId || query.operatorId),
);

let generation = 0;

const debouncedSearch = useDebouncedSearch({
  search,
  onInput() {
    generation++;
    query.page = 1;
  },
});

async function load() {
  debouncedSearch.cancel();
  const current = ++generation;
  loading.value = true;
  error.value = "";
  try {
    const result = await tripCardService.list(query);
    if (current !== generation) return;
    rows.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (current === generation) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === generation) loading.value = false;
  }
}

function search() {
  query.page = 1;
  void load();
}

function handleDateRangeChange(value: [string, string] | null) {
  query.from = value?.[0] ?? "";
  query.to = value?.[1] ?? "";
  search();
}

function reset() {
  dateRange.value = null;
  Object.assign(query, {
    page: 1,
    keyword: "",
    status: "",
    from: "",
    to: "",
    ownerId: "",
    operatorId: "",
  });
  void load();
}

async function loadCoordinators() {
  if (!showCoordinatorFilters.value) return;
  try {
    coordinatorOptions.value = await websiteService.owners("website");
  } catch {
    coordinatorOptions.value = [];
  }
}

function openCard(cardId: string) {
  openInNewTab({ name: "WebsiteTripCards", query: { cardId } });
}

function editCreatedCard(cardId: string) {
  activeCardId.value = cardId;
  if (route.query.cardId !== cardId) {
    void router.replace({ query: { ...route.query, cardId } });
  }
}

function closeEditor() {
  activeCardId.value = "";
  if (route.query.cardId) {
    const nextQuery = { ...route.query };
    delete nextQuery.cardId;
    void router.replace({ query: nextQuery });
  }
  void load();
}

async function openQrFromList(id: string) {
  await run(id, async () => {
    try {
      qrCardDetail.value = await tripCardService.detail(id);
      qrDialogVisible.value = true;
    } catch (cause) {
      ElMessage.error(websiteErrorMessage(cause));
    }
  });
}

async function revokeFromList(id: string, version: number) {
  if (!can("website:itinerary:confirm")) return;
  await run(id, async () => {
    try {
      await ElMessageBox.confirm(
        t("tripCard.qr.revokeConfirm"),
        t("common.warning"),
        {
          type: "warning",
          confirmButtonType: "danger",
          confirmButtonText: t("tripCard.actions.revoke"),
          cancelButtonText: t("common.cancel"),
        },
      );
    } catch {
      recordClientOperation({ page: "WebsiteTripCards", action: "cancel", value: "trip-revoke", result: "cancelled", recordId: id });
      return;
    }
    try {
      await tripCardService.revoke(id, version);
      ElMessage.success(t("tripCard.qr.revoked"));
      await load();
    } catch (cause) {
      ElMessage.error(websiteErrorMessage(cause));
    }
  });
}

async function revokeFromQrDialog() {
  const card = qrCardDetail.value;
  if (!card || !can("website:itinerary:confirm") || qrRevoking.value) return;
  try {
    await ElMessageBox.confirm(
      t("tripCard.qr.revokeConfirm"),
      t("common.warning"),
      {
        type: "warning",
        confirmButtonType: "danger",
        confirmButtonText: t("tripCard.actions.revoke"),
        cancelButtonText: t("common.cancel"),
      },
    );
  } catch {
    recordClientOperation({ page: "WebsiteTripCards", action: "cancel", value: "trip-revoke", result: "cancelled", recordId: card.id });
    return;
  }
  qrRevoking.value = true;
  try {
    await tripCardService.revoke(card.id, card.version);
    qrDialogVisible.value = false;
    qrCardDetail.value = null;
    ElMessage.success(t("tripCard.qr.revoked"));
    await load();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    qrRevoking.value = false;
  }
}

// 响应飞书链接 ?cardId= 定位：首次进入与已挂载后的参数变化均直接打开目标卡片。
watch(
  () => route.query.cardId,
  (cardId) => {
    if (typeof cardId === "string" && cardId.trim()) {
      activeCardId.value = cardId.trim();
    } else if (activeCardId.value && !cardId) {
      activeCardId.value = "";
    }
  },
  { immediate: true },
);

onMounted(() => {
  void load();
  void loadCoordinators();
});

function refreshList() {
  if (!activeCardId.value) void load();
}

useRefreshOnActivated(refreshList, { refreshOnVisible: refreshList });
</script>

<style scoped lang="scss">
.card-customer {
  @apply 'flex w-full gap-2.5 items-center border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  font: inherit;

  &:hover {
    color: var(--el-color-primary);
  }
}
</style>
