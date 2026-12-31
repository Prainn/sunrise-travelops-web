<template>
  <SectionCard fill>
    <DataTable
      ref="table"
      fill
      :data="rows"
      :loading="loading"
      :error="error"
      :filtered="filtered"
      row-key="id"
      @retry="emit('refresh')"
    >
      <el-table-column v-if="showBusiness" :label="$t('identity.businessUnit')" min-width="100">
        <template #default="{ row }">
          {{ $t(`websiteInquiry.businessUnits.${row.businessUnit}`) }}
        </template>
      </el-table-column>
      <!-- @vue-generic {WebsiteInquiry} -->
      <el-table-column
        prop="customerName"
        :label="`${$t('websiteInquiry.customer')} / ${$t('websiteInquiry.systemCode')}`"
        :min-width="compact ? 188 : 220"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <button type="button" class="inquiry-customer" @click="emit('view', row)">
            <NameAvatar :name="row.customerName || row.code" />
            <span class="flex min-w-0 flex-col gap-1">
              <strong class="truncate font-semibold" :title="row.customerName">{{ row.customerName }}</strong>
              <span class="text-xs text-muted">{{ row.code }}</span>
            </span>
          </button>
        </template>
      </el-table-column>
      <el-table-column prop="owner" :label="$t('inquiry.owner')" min-width="100" />
      <el-table-column
        v-if="!compact"
        :label="$t('inquiry.plannedDays')"
        min-width="85"
        align="center"
      >
        <template #default="{ row }">
          {{ $t("websiteInquiry.dayCount", { days: row.plannedDays }, row.plannedDays) }}
        </template>
      </el-table-column>
      <el-table-column
        :label="compact ? [$t('common.startDate'), $t('inquiry.plannedDays')].join(' / ') : $t('common.startDate')"
        :min-width="compact ? 156 : 120"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          <template v-if="row.serviceDates">
            {{ serviceDateRanges(row.serviceDates).join($t("websiteInquiry.listSeparator")) }}
          </template>
          <template v-else>
            {{ row.startDate || $t("websiteInquiry.unconfirmed") }}
          </template>
          <div v-if="compact" class="text-muted text-xs">
            {{ $t("websiteInquiry.dayCount", { days: row.plannedDays }, row.plannedDays) }}
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.pax')" :min-width="compact ? 68 : 85" align="center">
        <template #default="{ row }">
          {{ row.pax ?? $t("websiteInquiry.unconfirmed") }}
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('common.status')"
        :min-width="locale === 'en' ? 155 : 115"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <el-tag :type="INQUIRY_STATUS_TAG_TYPES[row.status as WebsiteInquiry['status']]">
            {{ $t(`inquiry.statuses.${row.status}`) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        :label="compact ? [$t('common.createdAt'), $t('common.updatedAt')].join(' / ') : $t('common.createdAt')"
        min-width="160"
      >
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
          <div v-if="compact" class="text-muted text-xs">
            {{ formatDateTime(row.updatedAt) }}
          </div>
        </template>
      </el-table-column>
      <el-table-column v-if="!compact" :label="$t('common.updatedAt')" min-width="160">
        <template #default="{ row }">
          {{ formatDateTime(row.updatedAt) }}
        </template>
      </el-table-column>
      <!-- @vue-generic {WebsiteInquiry} -->
      <el-table-column
        :label="$t('common.actions')"
        :width="actionWidth"
        :fixed="width <= 740 ? false : 'right'"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <RowActions :more-icon-label="$t('common.moreActions')">
            <el-button
              v-if="can('website:itinerary:list')"
              type="primary"
              link
              @click="emit('itineraries', row)"
            >
              {{ $t("inquiry.shortPlans") }}
            </el-button>
            <el-button
              v-if="row.canEdit"
              type="primary"
              link
              :disabled="isPending?.(row.id)"
              @click="emit('edit', row)"
            >
              {{ $t("common.edit") }}
            </el-button>
            <el-button
              v-if="row.businessUnit === 'website' && row.tripCardId && can('website:itinerary:list')"
              type="success"
              link
              :disabled="isPending?.(row.id)"
              @click="emit('view-confirmed-itinerary', row)"
            >
              {{ $t("tripCard.itineraryConfirmed") }}
            </el-button>
            <el-button
              v-else-if="row.businessUnit === 'website' && row.hasLockedItinerary && !['lost', 'archived'].includes(row.status) && can('website:itinerary:confirm')"
              type="primary"
              link
              :disabled="isPending?.(row.id)"
              @click="emit('confirm-itinerary', row)"
            >
              {{ $t("tripCard.confirmItinerary") }}
            </el-button>
            <template #more>
              <el-dropdown-item @click="emit('view', row)">
                {{ $t("common.view") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="row.canTransfer"
                :disabled="isPending?.(row.id)"
                @click="emit('transfer', row)"
              >
                {{ $t("identity.transfer") }}
              </el-dropdown-item>
              <el-dropdown-item @click="emit('view-logs', row)">
                {{ $t("inquiry.log.title") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="row.canArchive"
                :disabled="isPending?.(row.id)"
                @click="emit('archive', row)"
              >
                {{ $t("inquiry.archive") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="row.canDelete"
                class="is-danger"
                :disabled="isPending?.(row.id)"
                @click="emit('delete', row)"
              >
                {{ $t("common.delete") }}
              </el-dropdown-item>
            </template>
          </RowActions>
        </template>
      </el-table-column>
    </DataTable>
    <Pagination
      v-if="total"
      :page="page"
      :limit="pageSize"
      :total="total"
      @update:page="emit('update:page', $event)"
      @update:limit="emit('update:pageSize', $event)"
      @pagination="emit('refresh')"
    />
  </SectionCard>
</template>
<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { computed, useTemplateRef } from "vue";
import { useElementSize } from "@vueuse/core";
import NameAvatar from "@/components/NameAvatar/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import { formatDateTime } from "@/utils";
import { serviceDateRanges } from "@/utils/service-dates";
import type { WebsiteInquiry } from "@/types/website";
import { INQUIRY_STATUS_TAG_TYPES } from "@/views/inquiries/options";
const props = defineProps<{
  rows: WebsiteInquiry[];
  showBusiness: boolean;
  total: number;
  page: number;
  pageSize: number;
  loading?: boolean;
  /** 列表加载失败信息 */
  error?: string;
  /** 存在生效的筛选条件 */
  filtered?: boolean;
  can: (permission: string) => boolean;
  /** 行写操作处理中时禁用该行的编辑、转交与归档 */
  isPending?: (id: string) => boolean;
}>();
const emit = defineEmits<{
  refresh: [];
  view: [record: WebsiteInquiry];
  edit: [record: WebsiteInquiry];
  transfer: [record: WebsiteInquiry];
  archive: [record: WebsiteInquiry];
  delete: [record: WebsiteInquiry];
  itineraries: [record: WebsiteInquiry];
  "confirm-itinerary": [record: WebsiteInquiry];
  "view-confirmed-itinerary": [record: WebsiteInquiry];
  "view-logs": [record: WebsiteInquiry];
  "update:page": [value: number];
  "update:pageSize": [value: number];
}>();
const { locale } = useI18n();
const { width } = useElementSize(useTemplateRef("table"));
const actionWidth = computed(() => {
  const showConfirm = props.rows.some(row => row.businessUnit === "website" && (
    row.tripCardId && props.can("website:itinerary:list")
    || row.hasLockedItinerary && !["lost", "archived"].includes(row.status) && props.can("website:itinerary:confirm")
  ));
  if (locale.value === "en") return showConfirm ? 350 : 168;
  return showConfirm ? 235 : 145;
});
const compact = computed(() => width.value < 1050 + actionWidth.value + (props.showBusiness ? 100 : 0));
</script>

<style scoped lang="scss">
.inquiry-customer {
  @apply 'flex w-full gap-3 items-center border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  font: inherit;

  &:hover { color: var(--el-color-primary); }
}
</style>
