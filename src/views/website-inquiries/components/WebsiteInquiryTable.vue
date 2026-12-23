<template>
  <SectionCard fill>
    <DataTable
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
        min-width="220"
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
      <el-table-column :label="$t('inquiry.plannedDays')" min-width="100" align="center">
        <template #default="{ row }">
          {{ $t("websiteInquiry.dayCount", { days: row.plannedDays }, row.plannedDays) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.startDate')" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">
          <template v-if="row.serviceDates">
            {{ serviceDateRanges(row.serviceDates).join($t("websiteInquiry.listSeparator")) }}
          </template>
          <template v-else>
            {{ row.startDate || $t("websiteInquiry.unconfirmed") }}
          </template>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.pax')" min-width="100" align="center">
        <template #default="{ row }">
          {{ row.pax ?? $t("websiteInquiry.unconfirmed") }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.createdAt')" min-width="160">
        <template #default="{ row }">
          {{ formatDateTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.updatedAt')" min-width="160">
        <template #default="{ row }">
          {{ formatDateTime(row.updatedAt) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.status')" min-width="140" align="center">
        <template #default="{ row }">
          <el-tag :type="INQUIRY_STATUS_TAG_TYPES[row.status as WebsiteInquiry['status']]">
            {{ $t(`inquiry.statuses.${row.status}`) }}
          </el-tag>
        </template>
      </el-table-column>
      <!-- @vue-generic {WebsiteInquiry} -->
      <el-table-column
        :label="$t('common.actions')"
        :width="locale === 'en' ? 350 : 255"
        :fixed="narrow ? false : 'right'"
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
import { useMediaQuery } from "@vueuse/core";
import NameAvatar from "@/components/NameAvatar/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import { formatDateTime } from "@/utils";
import { serviceDateRanges } from "@/utils/service-dates";
import type { WebsiteInquiry } from "@/types/website";
import { INQUIRY_STATUS_TAG_TYPES } from "@/views/inquiries/options";
// 常用操作需在一行内展示，英文按钮文案更长
const narrow = useMediaQuery("(max-width: 768px)");
const { locale } = useI18n();
defineProps<{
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
</script>

<style scoped lang="scss">
.inquiry-customer {
  @apply 'flex w-full gap-3 items-center border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  font: inherit;

  &:hover { color: var(--el-color-primary); }
}
</style>
