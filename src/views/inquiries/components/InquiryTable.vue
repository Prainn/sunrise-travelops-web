<template>
  <SectionCard fill>
    <DataTable
      fill
      :loading="loading"
      :data="rows"
      :error="error"
      :filtered="filtered"
      row-key="id"
      @retry="emit('refresh')"
    >
      <!-- @vue-generic {InquiryRecord} -->
      <el-table-column
        prop="agencyName"
        :label="$t('inquiry.agencyAndCode')"
        min-width="202"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <button type="button" class="inquiry-subject" @click="emit('view', row)">
            <NameAvatar :name="row.isSeries ? $t('inquiry.series.tag') : row.agencyName" />
            <span class="flex flex-col min-w-0 gap-1">
              <strong class="truncate font-semibold" :title="row.agencyName">
                {{ row.isSeries ? $t("inquiry.series.tag") : row.agencyName }}
              </strong>
              <span class="text-muted text-xs">{{ row.code }}</span>
            </span>
          </button>
        </template>
      </el-table-column>
      <el-table-column
        v-if="userStore.userInfo.scope === 'headquarters'"
        :label="$t('identity.businessUnit')"
        width="92"
      >
        <template #default="{ row }">
          {{ businessUnitName(row.businessUnit) }}
        </template>
      </el-table-column>
      <el-table-column prop="contactName" :label="$t('common.contact')" width="120" />
      <el-table-column
        prop="countryOrRegion"
        :label="$t('common.countryOrRegion')"
        width="104"
      />
      <el-table-column prop="sourceChannel" :label="$t('inquiry.sourceChannel')" width="104">
        <template #default="{ row }">
          {{ inquirySourceChannelLabel(row.sourceChannel, t) }}
        </template>
      </el-table-column>
      <el-table-column prop="owner" :label="$t('inquiry.owner')" min-width="132">
        <template #default="{ row }">
          <span v-if="row.owner" class="inline-flex items-center gap-2">
            <NameAvatar class="inquiry-owner" :name="row.owner" />{{ row.owner }}
          </span>
          <span v-else>—</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="plannedDays"
        :label="$t('inquiry.plannedDays')"
        min-width="90"
        align="center"
      >
        <template #default="scope">
          {{
            scope.row.plannedDays == null
              ? "-"
              : $t("itinerary.durationDays", { days: scope.row.plannedDays })
          }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('inquiry.nextFollowUpAt')" width="164">
        <template #default="scope">
          <span
            :class="{
              'text-[var(--el-color-danger)] font-semibold': isOverdue(scope.row as InquiryRecord),
            }"
          >
            {{
              formatDateTime(scope.row.nextFollowUpAt) === "-"
                ? $t("common.notSet")
                : formatDateTime(scope.row.nextFollowUpAt)
            }}
          </span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.status')" min-width="90" align="center">
        <template #default="scope">
          <el-tag :type="INQUIRY_STATUS_TAG_TYPES[scope.row.status as InquiryStatus]">
            {{ $t(`inquiry.statuses.${scope.row.status}`) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        prop="createdAt"
        :formatter="(row: InquiryRecord) => formatDateTime(row.createdAt)"
        :label="$t('common.createdAt')"
        width="164"
      />
      <el-table-column
        :label="$t('common.actions')"
        :width="locale === 'en' ? 270 : 200"
        :fixed="narrow ? false : 'right'"
        :show-overflow-tooltip="false"
      >
        <template #default="scope">
          <RowActions :more-icon-label="$t('common.moreActions')">
            <el-button
              v-hasPerm="'itinerary:list'"
              type="primary"
              link
              @click="emit('manage-itineraries', scope.row as InquiryRecord)"
            >
              {{ $t("inquiry.shortPlans") }}
            </el-button>
            <el-button type="primary" link @click="emit('follow-ups', scope.row as InquiryRecord)">
              {{ $t("inquiry.shortFollow") }}
            </el-button>
            <InquiryTransferButton
              v-if="scope.row.canTransfer"
              :inquiry="scope.row as InquiryRecord"
              @transferred="emit('refresh')"
            />
            <template #more>
              <el-dropdown-item @click="emit('view', scope.row as InquiryRecord)">
                {{ $t("common.view") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="scope.row.canEdit"
                :disabled="isPending?.(scope.row.id)"
                @click="emit('edit', scope.row as InquiryRecord)"
              >
                {{ $t("common.edit") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="scope.row.isSeries && hasPerm('tour:list')"
                @click="emit('view-tours', scope.row as InquiryRecord)"
              >
                {{ $t("tour.records") }}
              </el-dropdown-item>
              <el-dropdown-item @click="emit('view-logs', scope.row as InquiryRecord)">
                {{ $t("inquiry.log.title") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="
                  scope.row.canArchive
                "
                :disabled="isPending?.(scope.row.id)"
                @click="emit('archive', scope.row as InquiryRecord)"
              >
                {{ $t("inquiry.archive") }}
              </el-dropdown-item>
              <el-dropdown-item
                v-if="scope.row.canDelete"
                class="is-danger"
                :disabled="isPending?.(scope.row.id)"
                @click="emit('delete', scope.row as InquiryRecord)"
              >
                {{ $t("common.delete") }}
              </el-dropdown-item>
            </template>
          </RowActions>
        </template>
      </el-table-column>
    </DataTable>
    <!-- 页码与条数由父级 watch 统一触发一次加载，这里不再监听 pagination 事件 -->
    <Pagination
      v-if="total > 0"
      :page="pageNum"
      :limit="pageSize"
      :total="total"
      @update:page="emit('update:pageNum', $event)"
      @update:limit="emit('update:pageSize', $event)"
    />
  </SectionCard>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import NameAvatar from "@/components/NameAvatar/index.vue";
import { useMediaQuery } from "@vueuse/core";
import { businessUnitName } from "@/constants/identity";
import { useUserStore } from "@/stores/user";
import InquiryTransferButton from "./InquiryTransferButton.vue";
import { formatDateTime } from "@/utils";
import { hasPerm } from "@/utils/auth";
import type { InquiryRecord, InquiryStatus } from "@/types/inquiry";
import { inquirySourceChannelLabel, INQUIRY_STATUS_TAG_TYPES } from "../options";

const userStore = useUserStore();
const narrow = useMediaQuery("(max-width: 768px)");
const { locale, t } = useI18n();

defineProps<{
  rows: InquiryRecord[];
  total: number;
  pageNum: number;
  pageSize: number;
  loading?: boolean;
  /** 列表加载失败信息 */
  error?: string;
  /** 存在生效的筛选条件 */
  filtered?: boolean;
  /** 行写操作处理中时禁用该行的编辑与归档 */
  isPending?: (id: string) => boolean;
}>();
const emit = defineEmits<{
  refresh: [];
  view: [record: InquiryRecord];
  edit: [record: InquiryRecord];
  archive: [record: InquiryRecord];
  delete: [record: InquiryRecord];
  "manage-itineraries": [record: InquiryRecord];
  "view-logs": [record: InquiryRecord];
  "follow-ups": [record: InquiryRecord];
  "view-tours": [record: InquiryRecord];
  "update:pageNum": [value: number];
  "update:pageSize": [value: number];
}>();

function isOverdue(record: InquiryRecord) {
  if (!record.nextFollowUpAt || ["lost", "archived"].includes(record.status)) return false;
  return new Date(record.nextFollowUpAt.replace(" ", "T")).getTime() < Date.now();
}
</script>

<style lang="scss" scoped>
.inquiry-subject {
  @apply 'flex w-full gap-3 items-center border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  font: inherit;

  &:hover { color: var(--el-color-primary); }
}

.inquiry-owner.name-avatar {
  @apply 'w-6 h-6 text-xs';
}
</style>
