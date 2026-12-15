<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="RESOURCE_PERMISSIONS.attraction.create"
        type="primary"
        :icon="Plus"
        @click="emit('create')"
      >
        {{ $t("common.create") }}
      </el-button>
    </template>
    <AttractionSearchForm
      v-model:keywords="keywords"
      v-model:area="area"
      v-model:category="category"
      v-model:is-standard-price="isStandardPrice"
      @reset="resetQuery"
    >
      <TableToolbar :refreshing="loading" @refresh="refreshRows" />
    </AttractionSearchForm>

    <PricedResourceTable
      v-model:page="pageNum"
      v-model:limit="pageSize"
      :rows="rows"
      :total="total"
      :loading="loading"
      :error="error"
      :filtered="hasActiveFilters"
      :name-label="$t('resource.attractionName')"
      :detail-title="$t('attraction.detail')"
      :has-row-actions="hasPerm([RESOURCE_PERMISSIONS.attraction.update, RESOURCE_PERMISSIONS.attraction.delete])"
      @refresh="refreshRows"
    >
      <template #actions="scope">
        <RowActions>
          <el-button
            v-has-perm="RESOURCE_PERMISSIONS.attraction.update"
            type="primary"
            link
            @click="emit('edit', scope.row as AttractionRecord)"
          >
            {{ $t("common.edit") }}
          </el-button>
          <el-button
            v-has-perm="RESOURCE_PERMISSIONS.attraction.update"
            :type="scope.row.status === 'enabled' ? 'warning' : 'success'"
            link
            @click="emit('toggle-status', scope.row as AttractionRecord)"
          >
            {{ $t(scope.row.status === "enabled" ? "common.disable" : "common.enable") }}
          </el-button>
          <el-button
            v-has-perm="RESOURCE_PERMISSIONS.attraction.delete"
            type="danger"
            link
            @click="emit('delete', scope.row as AttractionRecord)"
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
  AttractionCategory,
  AttractionRecord,
  ResourceListQuery,
} from "@/types/resource";
import PageShell from "@/components/PageShell/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { RESOURCE_PERMISSIONS } from "@/constants";
import { hasPerm } from "@/utils/auth";
import PricedResourceTable from "../../components/PricedResourceTable.vue";
import { useResourcePagination } from "../../useResourcePagination";
import AttractionSearchForm from "./AttractionSearchForm.vue";

defineProps<{
  loading?: boolean;
  rows: AttractionRecord[];
  total: number;
  /** 列表加载失败信息 */
  error?: string;
}>();
const emit = defineEmits<{
  refresh: [query: ResourceListQuery];
  "query-change": [query: ResourceListQuery];
  create: [];
  edit: [record: AttractionRecord];
  delete: [record: AttractionRecord];
  "toggle-status": [record: AttractionRecord];
}>();

const keywords = ref("");
const area = ref("");
const category = ref<AttractionCategory | "">("");
const isStandardPrice = ref<boolean | "">("");
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
const hasActiveFilters = computed(
  () => Boolean(keywords.value || area.value || category.value) || isStandardPrice.value !== "",
);
const requestRows = useDebounceFn(() => emit("query-change", currentQuery()), 300);

watch([keywords, area, category, isStandardPrice], () => {
  pageNum.value = 1;
  requestRows();
});

function currentQuery(): ResourceListQuery {
  return {
    ...paginationQuery(),
    keyword: keywords.value,
    area: area.value,
    category: category.value || undefined,
    isStandardPrice: isStandardPrice.value === "" ? undefined : isStandardPrice.value,
  };
}

function resetQuery() {
  keywords.value = "";
  area.value = "";
  category.value = "";
  isStandardPrice.value = "";
  pageNum.value = 1;
  requestRows();
}
function refreshRows() {
  emit("refresh", currentQuery());
}
</script>
