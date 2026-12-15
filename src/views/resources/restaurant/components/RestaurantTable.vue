<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="RESOURCE_PERMISSIONS.restaurant.create"
        type="primary"
        :icon="Plus"
        @click="emit('create')"
      >
        {{ $t("common.create") }}
      </el-button>
    </template>
    <RestaurantSearchForm
      v-model:keywords="keywords"
      v-model:city="city"
      v-model:price-unit="priceUnit"
      v-model:is-standard-price="isStandardPrice"
      :city-options="cityOptions"
      @reset="resetQuery"
    >
      <TableToolbar :refreshing="loading" @refresh="refreshRows" />
    </RestaurantSearchForm>

    <PricedResourceTable
      v-model:page="pageNum"
      v-model:limit="pageSize"
      :rows="rows"
      :total="total"
      :loading="loading"
      :error="error"
      :filtered="hasActiveFilters"
      :name-label="$t('resource.restaurantName')"
      :detail-title="$t('restaurant.detail')"
      :has-row-actions="hasPerm([RESOURCE_PERMISSIONS.restaurant.update, RESOURCE_PERMISSIONS.restaurant.delete])"
      @refresh="refreshRows"
    >
      <template #actions="scope">
        <RowActions>
          <el-button
            v-has-perm="RESOURCE_PERMISSIONS.restaurant.update"
            type="primary"
            link
            @click="emit('edit', scope.row as RestaurantRecord)"
          >
            {{ $t("common.edit") }}
          </el-button>
          <el-button
            v-has-perm="RESOURCE_PERMISSIONS.restaurant.update"
            :type="scope.row.status === 'enabled' ? 'warning' : 'success'"
            link
            @click="emit('toggle-status', scope.row as RestaurantRecord)"
          >
            {{ $t(scope.row.status === "enabled" ? "common.disable" : "common.enable") }}
          </el-button>
          <el-button
            v-has-perm="RESOURCE_PERMISSIONS.restaurant.delete"
            type="danger"
            link
            @click="emit('delete', scope.row as RestaurantRecord)"
          >
            {{ $t("common.delete") }}
          </el-button>
        </RowActions>
      </template>
    </PricedResourceTable>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Plus } from "@element-plus/icons-vue";
import { useDebounceFn } from "@vueuse/core";
import type {
  ResourceListQuery,
  RestaurantPriceUnit,
  RestaurantRecord,
} from "@/types/resource";
import PageShell from "@/components/PageShell/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useCityOptions } from "@/composables/useCityOptions";
import { RESOURCE_PERMISSIONS } from "@/constants";
import { hasPerm } from "@/utils/auth";
import PricedResourceTable from "../../components/PricedResourceTable.vue";
import { useResourcePagination } from "../../useResourcePagination";
import RestaurantSearchForm from "./RestaurantSearchForm.vue";

defineProps<{
  loading?: boolean;
  rows: RestaurantRecord[];
  total: number;
  /** 列表加载失败信息 */
  error?: string;
}>();
const emit = defineEmits<{
  refresh: [query: ResourceListQuery];
  "query-change": [query: ResourceListQuery];
  create: [];
  edit: [record: RestaurantRecord];
  delete: [record: RestaurantRecord];
  "toggle-status": [record: RestaurantRecord];
}>();

const keywords = ref("");
const city = ref("");
const priceUnit = ref<RestaurantPriceUnit | "">("");
const isStandardPrice = ref<boolean | "">("");
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
const cityOptions = useCityOptions();
const hasActiveFilters = computed(
  () => Boolean(keywords.value || city.value || priceUnit.value) || isStandardPrice.value !== "",
);
const requestRows = useDebounceFn(() => emit("query-change", currentQuery()), 300);

watch([keywords, city, priceUnit, isStandardPrice], () => {
  pageNum.value = 1;
  requestRows();
});

function currentQuery(): ResourceListQuery {
  return {
    ...paginationQuery(),
    keyword: keywords.value,
    city: city.value,
    unit: priceUnit.value,
    isStandardPrice: isStandardPrice.value === "" ? undefined : isStandardPrice.value,
  };
}

function resetQuery() {
  keywords.value = "";
  city.value = "";
  priceUnit.value = "";
  isStandardPrice.value = "";
  pageNum.value = 1;
  requestRows();
}

function refreshRows() {
  emit("refresh", currentQuery());
}
</script>
