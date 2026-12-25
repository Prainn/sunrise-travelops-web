<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="RESOURCE_PERMISSIONS.guide.create"
        type="primary"
        :icon="Plus"
        @click="emit('create')"
      >
        {{ $t("common.create") }}
      </el-button>
    </template>
    <FilterBar @reset="resetQuery">
      <el-form-item :label="$t('planning.secondLanguage')">
        <el-select
          v-model="secondLanguage"
          autocomplete="new-password"
          clearable
          value-on-clear=""
          :placeholder="$t('common.all')"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="item in GUIDE_LANGUAGE_OPTIONS"
            :key="item.value"
            :value="item.value"
            :label="$t(`planning.languages.${item.value}`)"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('planning.shopping')">
        <el-select
          v-model="shopping"
          autocomplete="new-password"
          clearable
          value-on-clear=""
          :placeholder="$t('common.all')"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option :label="$t('planning.withShopping')" value="true" /><el-option
            :label="$t('planning.withoutShopping')"
            value="false"
          />
        </el-select>
      </el-form-item>
      <template #actions>
        <TableToolbar @refresh="refreshRows" />
      </template>
    </FilterBar>
    <SectionCard fill>
      <DataTable
        fill
        :loading="loading"
        :data="rows"
        row-key="id"
      >
        <el-table-column :label="$t('guide.referenceDailyPrice')" class-name="table-primary">
          <template #default="{ row }">
            ¥{{ formatMoney(row.dailyPrice) }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('planning.secondLanguage')">
          <template #default="{ row }">
            {{
              row.secondLanguage
                ? $t(`planning.languages.${row.secondLanguage}`)
                : $t("common.notSet")
            }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('planning.shopping')">
          <template #default="{ row }">
            <el-tag :type="row.shopping ? 'success' : 'info'">
              {{ $t(row.shopping ? "planning.withShopping" : "planning.withoutShopping") }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.status')" min-width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'enabled' ? 'success' : 'info'">
              {{ $t(row.status === "enabled" ? "common.enabled" : "common.disabled") }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.actions')" width="260">
          <template #default="{ row }">
            <el-button
              v-has-perm="RESOURCE_PERMISSIONS.guide.update"
              link
              type="primary"
              @click="emit('edit', row as GuideRecord)"
            >
              {{ $t("common.edit") }}
            </el-button><el-button
              v-has-perm="RESOURCE_PERMISSIONS.guide.update"
              link
              :type="row.status === 'enabled' ? 'warning' : 'success'"
              @click="emit('toggle-status', row as GuideRecord)"
            >
              {{
                $t(row.status === "enabled" ? "common.disabled" : "common.enabled")
              }}
            </el-button><el-button
              v-has-perm="RESOURCE_PERMISSIONS.guide.delete"
              link
              type="danger"
              @click="emit('delete', row as GuideRecord)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </template>
        </el-table-column>
      </DataTable>
      <pagination
        v-if="total > 0"
        v-model:page="pageNum"
        v-model:limit="pageSize"
        :total="total"
        @pagination="refreshRows"
      />
    </SectionCard>
  </PageShell>
</template>
<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import { ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { useResourcePagination } from "@/views/resources/useResourcePagination";
import { GUIDE_LANGUAGE_OPTIONS, type GuideRecord, type ResourceListQuery } from "@/types/resource";
import { RESOURCE_PERMISSIONS } from "@/constants";
import { formatMoney } from "@/utils";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
defineProps<{
  loading?: boolean;
  rows: GuideRecord[];
  total: number;
}>();
const emit = defineEmits<{
  refresh: [ResourceListQuery];
  "query-change": [ResourceListQuery];
  create: [];
  edit: [GuideRecord];
  "toggle-status": [GuideRecord];
  delete: [GuideRecord];
}>();
const secondLanguage = ref("");
const shopping = ref("");
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
function query(): ResourceListQuery {
  return {
    ...paginationQuery(),
    secondLanguage: secondLanguage.value || undefined,
    shopping: shopping.value || undefined,
  };
}
const requestRows = useDebounceFn(() => emit("query-change", query()), 300);
watch([secondLanguage, shopping], () => {
  pageNum.value = 1;
  requestRows();
});
function refreshRows() {
  emit("refresh", query());
}
function resetQuery() {
  secondLanguage.value = "";
  shopping.value = "";
  pageNum.value = 1;
  requestRows();
}
</script>
