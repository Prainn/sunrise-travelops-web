<template>
  <SectionCard fill>
    <div class="flex flex-1 min-h-0">
      <div class="min-w-0 flex flex-1 flex-col gap-[var(--page-gap)]">
        <DataTable
          fill
          :loading="loading"
          :data="rows"
          :error="error"
          :filtered="filtered"
          row-key="id"
          :scrollbar-tabindex="0"
          :row-class-name="getRowClass"
          @row-click="selectRow"
          @retry="emit('refresh')"
        >
          <el-table-column
            prop="name"
            :label="nameLabel"
            min-width="148"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <button
                type="button"
                class="resource-name"
                :aria-expanded="selected?.id === row.id"
                @click.stop="showDetails(row.id)"
              >
                <strong class="w-full truncate font-semibold" :title="row.name">{{ row.name }}</strong>
                <span class="w-full truncate text-xs text-muted" :title="row.englishName || row.code">
                  {{ row.englishName || row.code }}
                </span>
              </button>
            </template>
          </el-table-column>
          <el-table-column :label="$t('common.cityRegion')" min-width="104" show-overflow-tooltip>
            <template #default="{ row }">
              {{ "city" in row ? row.city : row.area }}
            </template>
          </el-table-column>
          <el-table-column
            prop="description"
            :label="$t('resource.description')"
            min-width="148"
            :show-overflow-tooltip="false"
          >
            <template #default="{ row }">
              <span class="block truncate" :title="row.description">{{ row.description || "—" }}</span>
              <span v-if="row.englishDescription" class="block truncate text-xs text-muted" :title="row.englishDescription">
                {{ row.englishDescription }}
              </span>
            </template>
          </el-table-column>
          <!-- @vue-generic {PricedResource} -->
          <el-table-column
            prop="price"
            :label="$t('common.price')"
            :show-overflow-tooltip="false"
            min-width="122"
            align="right"
          >
            <template #default="{ row }">
              <span v-if="row.price == null" class="font-medium text-[var(--el-color-warning-dark-2)]">
                {{ $t("resource.pricePending") }}
              </span>
              <strong v-else class="font-semibold tabular-nums">{{ formatMoney(row.price) }}</strong>
              <span class="block text-xs text-muted">{{ getUnitLabel(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="$t('resource.isStandardPrice')" width="90" align="center">
            <template #default="{ row }">
              <el-tag :type="row.isStandardPrice ? 'success' : 'info'">
                {{ $t(row.isStandardPrice ? "common.yes" : "common.no") }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="$t('common.status')" width="100" align="center">
            <template #default="{ row }">
              <el-tag :type="row.status === 'enabled' ? 'success' : 'info'">
                {{ $t(`common.${row.status}`) }}
              </el-tag>
            </template>
          </el-table-column>
          <!-- @vue-generic {PricedResource} -->
          <el-table-column
            v-if="hasRowActions"
            column-key="actions"
            class-name="cursor-default"
            :show-overflow-tooltip="false"
            :label="$t('common.actions')"
            width="188"
            :fixed="isNarrow ? false : 'right'"
            align="center"
          >
            <template #default="{ row }">
              <slot name="actions" :row="row" />
            </template>
          </el-table-column>
        </DataTable>
        <Pagination
          v-if="total > 0"
          v-model:page="page"
          v-model:limit="limit"
          :total="total"
          @pagination="emit('refresh')"
        />
      </div>
      <aside
        v-if="isWide && selected"
        :key="selected.id"
        class="resource-detail"
        :aria-label="detailTitle"
      >
        <div class="mb-5 flex items-center justify-between">
          <h2 class="m-0 text-base font-semibold">
            {{ detailTitle }}
          </h2>
          <IconButton
            :icon="Close"
            :label="$t('common.close')"
            text
            @click="isCollapsed = true"
          />
        </div>
        <PricedResourceDetails :record="selected" />
      </aside>
    </div>
    <AppDrawer
      v-if="!isWide"
      v-model="isDrawerOpen"
      :title="detailTitle"
      size="sm"
    >
      <PricedResourceDetails v-if="current" :record="current" />
    </AppDrawer>
  </SectionCard>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Close } from "@element-plus/icons-vue";
import { useMediaQuery } from "@vueuse/core";
import { useI18n } from "vue-i18n";
import type { AttractionRecord, RestaurantRecord } from "@/types/resource";
import AppDrawer from "@/components/AppDrawer/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import IconButton from "@/components/IconButton/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { formatMoney } from "@/utils";
import { getResourceUnitName } from "@/utils/resource-unit";
import PricedResourceDetails from "./PricedResourceDetails.vue";

type PricedResource = RestaurantRecord | AttractionRecord;

const props = defineProps<{
  rows: PricedResource[];
  total: number;
  loading?: boolean;
  filtered: boolean;
  error?: string;
  nameLabel: string;
  detailTitle: string;
  hasRowActions: boolean;
}>();
const emit = defineEmits<{ refresh: [] }>();
defineSlots<{ actions(props: { row: PricedResource }): unknown }>();
const page = defineModel<number>("page", { required: true });
const limit = defineModel<number>("limit", { required: true });
const { t, locale } = useI18n();
const isWide = useMediaQuery("(min-width: 1510px)");
const isNarrow = useMediaQuery("(max-width: 768px)");
const selectedId = ref("");
const isCollapsed = ref(false);
const isDrawerOpen = ref(false);
const current = computed(() => props.rows.find(row => row.id === selectedId.value));
const selected = computed(() => {
  if (!isWide.value) return isDrawerOpen.value ? current.value : undefined;
  return isCollapsed.value ? undefined : current.value ?? props.rows[0];
});

watch(isWide, () => { isDrawerOpen.value = false; });
watch(current, row => {
  if (!row) {
    selectedId.value = "";
    isDrawerOpen.value = false;
  }
});

function showDetails(id: string) {
  selectedId.value = id;
  isCollapsed.value = false;
  isDrawerOpen.value = !isWide.value;
}

function selectRow(row: PricedResource, column: { columnKey?: string } | null) {
  if (column?.columnKey !== "actions") showDetails(row.id);
}

// 行操作也会改变表格内部的当前行，高亮始终跟随实际打开的详情。
function getRowClass({ row }: { row: PricedResource }) {
  return row.id === selected.value?.id ? "cursor-pointer current-row" : "cursor-pointer";
}

function getUnitLabel(row: PricedResource) {
  if ("dinerCount" in row) {
    if (row.unit === "personMeal") return t("restaurant.perPerson");
    if (row.unit === "table") {
      return row.dinerCount
        ? t("restaurant.tableForDiners", { count: row.dinerCount })
        : t("restaurant.perTable");
    }
  }
  return getResourceUnitName(row.unit, locale.value);
}
</script>

<style scoped lang="scss">
.resource-detail {
  @apply 'ml-4 shrink-0 overflow-y-auto pl-5';
  width: clamp(280px, 19vw, 360px);
  border-left: 1px solid var(--divider-color);
}

.resource-name {
  @apply 'flex w-full flex-col items-start gap-1 border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  font: inherit;
}

.resource-name:hover,
:deep(.current-row) .resource-name {
  color: var(--el-color-primary);
}

.resource-name:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}
</style>
