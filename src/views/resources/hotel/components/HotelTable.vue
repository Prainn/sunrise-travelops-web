<template>
  <SectionCard fill>
    <div class="flex flex-1 min-h-0">
      <div class="min-w-0 flex flex-1 flex-col gap-[var(--page-gap)]">
        <DataTable
          fill
          :loading="loading"
          :data="rows"
          highlight-current-row
          :current-row-key="selected?.id"
          :error="error"
          :filtered="filtered"
          row-key="id"
          @row-click="selectRow"
          @retry="emit('refresh')"
        >
          <!-- @vue-generic {HotelRecord} -->
          <el-table-column
            prop="name"
            :label="$t('hotel.nameColumn')"
            min-width="240"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <button type="button" class="hotel-name" @click.stop="showDetails(row)">
                <strong class="text-[14px] font-semibold">{{ row.name }}</strong>
                <span class="text-xs text-muted">{{ row.englishName || row.code }}</span>
              </button>
            </template>
          </el-table-column>
          <el-table-column prop="city" :label="$t('common.cityRegion')" min-width="112" />
          <el-table-column prop="rating" :label="$t('resource.starRating')" min-width="104">
            <template #default="scope">
              <span class="inline-flex gap-1 items-center">
                <el-icon :color="scope.row.rating === 5 ? 'var(--el-color-warning)' : 'var(--el-color-primary)'">
                  <StarFilled />
                </el-icon>
                {{ $t(`hotel.ratings.${scope.row.rating}`) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column
            prop="individualPrice"
            :label="$t('hotel.individualPrice')"
            min-width="110"
            align="right"
          >
            <template #default="{ row }">
              {{ formatMoney(row.individualPrice) }}
            </template>
          </el-table-column>
          <el-table-column
            prop="groupPrice"
            :label="$t('hotel.groupPrice')"
            min-width="110"
            align="right"
          >
            <template #default="{ row }">
              {{ formatMoney(row.groupPrice) }}
            </template>
          </el-table-column>
          <el-table-column
            prop="minimumGroupSize"
            :label="$t('hotel.minimumGroupSize')"
            min-width="110"
            align="center"
          />
          <el-table-column prop="unit" :label="$t('itinerary.priceUnit')" min-width="110">
            <template #default="scope">
              {{ getResourceUnitName(scope.row.unit, locale) }}
            </template>
          </el-table-column>
          <el-table-column :label="$t('common.status')" min-width="90" align="center">
            <template #default="scope">
              <el-tag :type="scope.row.status === 'enabled' ? 'success' : 'info'">
                {{ $t(`common.${scope.row.status}`) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column
            v-if="hasRowActions"
            :label="$t('common.actions')"
            width="212"
            :fixed="narrow ? false : 'right'"
            :show-overflow-tooltip="false"
          >
            <template #default="scope">
              <RowActions>
                <el-button
                  v-has-perm="RESOURCE_PERMISSIONS.hotel.update"
                  type="primary"
                  link
                  :disabled="isPending?.(scope.row.id)"
                  @click="emit('edit', scope.row as HotelRecord)"
                >
                  {{ $t("common.edit") }}
                </el-button>
                <el-button
                  v-has-perm="RESOURCE_PERMISSIONS.hotel.update"
                  :type="scope.row.status === 'enabled' ? 'warning' : 'success'"
                  link
                  :disabled="isPending?.(scope.row.id)"
                  @click="emit('toggle-status', scope.row as HotelRecord)"
                >
                  {{ $t(scope.row.status === "enabled" ? "common.disable" : "common.enable") }}
                </el-button>
                <el-button
                  v-has-perm="RESOURCE_PERMISSIONS.hotel.delete"
                  type="danger"
                  link
                  :disabled="isPending?.(scope.row.id)"
                  @click="emit('delete', scope.row as HotelRecord)"
                >
                  {{ $t("common.delete") }}
                </el-button>
              </RowActions>
            </template>
          </el-table-column>
        </DataTable>
        <Pagination
          v-if="total > 0"
          v-model:page="page"
          v-model:limit="limit"
          :total="total"
          @pagination="emit('pagination')"
        />
      </div>
      <aside v-if="wide && selected" class="hotel-table__detail">
        <div class="mb-5 flex items-center justify-between">
          <h2 class="m-0 text-base font-semibold">
            {{ $t("hotel.detail") }}
          </h2>
          <IconButton
            :icon="Close"
            :label="$t('common.close')"
            text
            @click="collapsed = true"
          />
        </div>
        <HotelDetails :hotel="selected" />
      </aside>
    </div>
    <AppDrawer
      v-if="!wide"
      v-model="drawer"
      :title="$t('hotel.detail')"
      size="sm"
    >
      <HotelDetails v-if="selected" :hotel="selected" />
    </AppDrawer>
  </SectionCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { formatMoney } from "@/utils";
import { useI18n } from "vue-i18n";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { Close, StarFilled } from "@element-plus/icons-vue";
import { useMediaQuery } from "@vueuse/core";
import IconButton from "@/components/IconButton/index.vue";
import AppDrawer from "@/components/AppDrawer/index.vue";
import HotelDetails from "./HotelDetails.vue";
import { RESOURCE_PERMISSIONS } from "@/constants";
import type { HotelRecord } from "@/types/resource";
import { getResourceUnitName } from "@/utils/resource-unit";

const props = defineProps<{
  loading?: boolean;
  rows: HotelRecord[];
  hasRowActions: boolean;
  total: number;
  /** 列表加载失败信息 */
  error?: string;
  /** 存在生效的筛选条件 */
  filtered?: boolean;
  /** 行写操作处理中时禁用该行的编辑、启停与删除 */
  isPending?: (id: string) => boolean;
}>();

const emit = defineEmits<{
  refresh: [];
  pagination: [];
  edit: [hotel: HotelRecord];
  delete: [hotel: HotelRecord];
  "toggle-status": [hotel: HotelRecord];
}>();

const page = defineModel<number>("page", { required: true });
const limit = defineModel<number>("limit", { required: true });
const { locale } = useI18n();
const wide = useMediaQuery("(min-width: 1510px)");
const narrow = useMediaQuery("(max-width: 768px)");
const selectedId = ref("");
const collapsed = ref(false);
const drawer = ref(false);
const selected = computed(() => {
  const row = props.rows.find(hotel => hotel.id === selectedId.value);
  return wide.value ? (collapsed.value ? undefined : row ?? props.rows[0]) : row;
});

watch(wide, () => { drawer.value = false; });
watch(selected, hotel => {
  if (!hotel) drawer.value = false;
});

function showDetails(hotel: HotelRecord) {
  selectedId.value = hotel.id;
  collapsed.value = false;
  drawer.value = !wide.value;
}

function selectRow(hotel: HotelRecord, _column: unknown, event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest(".row-actions, button")) return;
  showDetails(hotel);
}
</script>

<style scoped lang="scss">
.hotel-table__detail {
  @apply 'ml-4 shrink-0 overflow-y-auto pl-5';
  width: clamp(280px, 19vw, 360px);
  border-left: 1px solid var(--divider-color);
}

.hotel-name {
  @apply 'flex w-full flex-col items-start gap-1 border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  overflow-wrap: anywhere;
  font: inherit;
}

.hotel-name:hover,
:deep(.current-row) .hotel-name {
  color: var(--el-color-primary);
}

:deep(.data-table__table .el-table__body td.el-table__cell) {
  font-variant-numeric: tabular-nums;
}
</style>
