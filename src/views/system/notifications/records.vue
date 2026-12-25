<template>
  <PageShell>
    <FilterBar :model="filters" @reset="reset">
      <el-form-item :label="$t('notificationSettings.type')" class="filter-bar__wide">
        <el-select
          :model-value="filters.type ?? ''"
          autocomplete="new-password"
          clearable
          :placeholder="$t('common.all')"
          @update:model-value="filters.type = $event === '' ? undefined : $event"
          @change="search"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="type in FEISHU_NOTIFICATION_TYPES"
            :key="type"
            :value="type"
            :label="$t('notificationSettings.types.' + type)"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('common.dateRange')" class="filter-bar__wide">
        <el-date-picker
          v-model="filters.range"
          type="daterange"
          value-format="YYYY-MM-DD"
          :start-placeholder="$t('common.startDate')"
          :end-placeholder="$t('common.endDate')"
          @change="search"
        />
      </el-form-item>
      <el-form-item :label="$t('notificationRecords.recipient')">
        <el-input
          v-model="filters.recipient"
          :placeholder="$t('operationLog.actorPlaceholder')"
          clearable
          maxlength="80"
          @input="debounce.schedule"
          @keydown.enter="runOnEnter($event, search)"
        />
      </el-form-item>
      <el-form-item :label="$t('notificationRecords.status')">
        <el-select
          :model-value="filters.status ?? ''"
          autocomplete="new-password"
          clearable
          :placeholder="$t('common.all')"
          @update:model-value="filters.status = $event === '' ? undefined : $event"
          @change="search"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="value in NOTIFICATION_STATUSES"
            :key="value"
            :label="$t(statusLabels[value])"
            :value="value"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('notificationRecords.mode')">
        <el-select
          :model-value="filters.mode ?? ''"
          autocomplete="new-password"
          clearable
          :placeholder="$t('common.all')"
          @update:model-value="filters.mode = $event === '' ? undefined : $event"
          @change="search"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="value in ['direct', 'digest']"
            :key="value"
            :label="$t('notificationRecords.' + value)"
            :value="value"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="filters.keyword"
          :placeholder="$t('notificationRecords.referenceHint')"
          clearable
          maxlength="100"
          @input="debounce.schedule"
          @keydown.enter="runOnEnter($event, search)"
        />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="search" />
      </template>
    </FilterBar>
    <SectionCard fill>
      <p class="m-0 mb-3 text-[13px] leading-5 text-muted">
        {{ $t("notificationRecords.hint") }}
      </p>
      <DataTable
        fill
        row-key="id"
        :data="rows"
        :loading="loading"
        :error="error"
        :filtered="filtered"
        @retry="load"
      >
        <el-table-column :label="$t('notificationSettings.type')" :min-width="narrow ? 195 : 184" :show-overflow-tooltip="!narrow">
          <template #default="{ row }">
            <span class="font-semibold text-strong">{{ $t("notificationSettings.types." + row.type) }}</span>
            <div v-if="narrow" class="text-xs text-muted">
              {{ $t("notificationRecords.recipient") }} {{ row.recipientName || row.username || $t("notificationRecords.missing") }}
            </div>
          </template>
        </el-table-column>
        <el-table-column
          v-if="!narrow"
          :label="$t('notificationRecords.recipient')"
          min-width="140"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ row.recipientName || row.username || $t("notificationRecords.missing") }}
            <span v-if="row.username && row.recipientName && row.username !== row.recipientName" class="text-muted">
              ({{ row.username }})
            </span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('notificationRecords.status')" :min-width="narrow ? 122 : 108">
          <template #default="{ row }">
            <el-tag :type="tagTypes[row.status as NotificationStatus]">
              {{ $t(statusLabels[row.status as NotificationStatus]) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.createdAt')" min-width="169">
          <template #default="{ row }">
            {{ formatBeijingTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('notificationRecords.sentAt')" min-width="169">
          <template #default="{ row }">
            {{ row.sentAt ? formatBeijingTime(row.sentAt) : row.status === "sent" ? $t("operationLog.legacyUnrecorded") : "-" }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('notificationRecords.mode')" min-width="97">
          <template #default="{ row }">
            {{ $t("notificationRecords." + row.mode) }}
          </template>
        </el-table-column>
        <el-table-column
          :label="$t('notificationRecords.reference')"
          prop="reference"
          min-width="149"
          show-overflow-tooltip
        />
        <el-table-column :label="$t('common.errorCode')" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">
            {{ row.errorCode || "-" }}
          </template>
        </el-table-column>
      </DataTable>
      <Pagination
        v-if="total"
        v-model:page="page"
        v-model:limit="pageSize"
        :total="total"
        @pagination="load"
      />
    </SectionCard>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useMediaQuery } from "@vueuse/core";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useRefreshOnActivated } from "@/composables";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { notificationService } from "@/services/notification.service";
import {
  FEISHU_NOTIFICATION_TYPES,
  NOTIFICATION_STATUSES,
  type NotificationRecordQuery,
  type NotificationRecord,
  type NotificationStatus,
} from "@/types/notification";
import { runOnEnter } from "@/utils";
import { formatBeijingTime } from "@/utils/operation-log-format";

defineOptions({ name: "NotificationRecords" });

const narrow = useMediaQuery("(max-width: 768px)");
const statusLabels = {
  pending: "notificationRecords.pending",
  sending: "mail.states.sending",
  sent: "mail.states.sent",
  failed: "mail.states.failed",
  unknown: "operationLog.resultStatus.unknown",
  skipped: "notificationRecords.skipped",
  cancelled: "operationLog.resultStatus.cancelled",
};
const tagTypes = {
  pending: "warning", sending: "primary", sent: "success", failed: "danger",
  unknown: "warning", skipped: "info", cancelled: "info",
} as const;
type Filters = Omit<NotificationRecordQuery, "page" | "pageSize" | "start" | "end"> & {
  range?: [string, string] | null;
};
const filters = ref<Filters>({});
const filtered = computed(() => Object.values(filters.value).some(Boolean));
const rows = ref<NotificationRecord[]>([]);
const page = ref(1);
const pageSize = ref(20);
const total = ref(0);
const loading = ref(false);
const error = ref("");
let sequence = 0;

const debounce = useDebouncedSearch({
  search,
  onInput() {
    sequence++;
    page.value = 1;
  },
});

async function load() {
  debounce.cancel();
  const current = ++sequence;
  loading.value = true;
  error.value = "";
  const { range, recipient, keyword, type, status, mode } = filters.value;
  try {
    const result = await notificationService.records({
      page: page.value,
      pageSize: pageSize.value,
      type: type || undefined,
      status: status || undefined,
      mode: mode || undefined,
      start: range?.[0],
      end: range?.[1],
      recipient: recipient?.trim() || undefined,
      keyword: keyword?.trim() || undefined,
    });
    if (current !== sequence) return;
    rows.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (current !== sequence) return;
    rows.value = [];
    total.value = 0;
    error.value = cause instanceof Error ? cause.message : String(cause);
  } finally {
    if (current === sequence) loading.value = false;
  }
}

function search() {
  page.value = 1;
  void load();
}

function reset() {
  filters.value = {};
  search();
}

onMounted(load);
useRefreshOnActivated(load);
</script>
