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
      <el-button @click="emit('open-prices')">
        {{ $t("guide.priceSettings") }}
      </el-button>
    </template>
    <FilterBar @reset="resetQuery">
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="keyword"
          :placeholder="$t('guide.searchPeople')"
          clearable
        />
      </el-form-item>
      <el-form-item :label="$t('common.status')">
        <el-select
          v-model="status"
          autocomplete="new-password"
          clearable
          value-on-clear=""
          :placeholder="$t('common.all')"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option :label="$t('common.enabled')" value="enabled" />
          <el-option :label="$t('common.disabled')" value="disabled" />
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
        <el-table-column
          prop="name"
          class-name="table-primary"
          :label="$t('guide.name')"
          min-width="160"
        />
        <el-table-column :label="$t('common.gender')" min-width="100">
          <template #default="{ row }">
            {{ $t(`guide.genderOptions.${row.gender}`) }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('guide.age')" min-width="90">
          <template #default="{ row }">
            {{ row.age ?? $t("common.notSet") }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.language')" min-width="110">
          <template #default="{ row }">
            {{ row.language ?? $t("common.notSet") }}
          </template>
        </el-table-column>
        <el-table-column
          prop="contact"
          :label="$t('guide.contact')"
          min-width="180"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ row.contact ?? $t("common.notSet") }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('guide.employmentType')" width="140">
          <template #default="{ row }">
            {{
              row.employmentType
                ? $t(`guide.${row.employmentType === "full_time" ? "fullTime" : "partTime"}`)
                : $t("common.notSet")
            }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('guide.hasLaborContract')" width="140">
          <template #default="{ row }">
            {{
              row.hasLaborContract === null
                ? $t("common.notSet")
                : $t(row.hasLaborContract ? "guide.contractYes" : "guide.contractNo")
            }}
          </template>
        </el-table-column>
        <el-table-column
          prop="remark"
          :label="$t('common.remark')"
          min-width="180"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ row.remark ?? $t("common.notSet") }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('guide.certificateNo')" min-width="220">
          <template #default="{ row }">
            {{ row.certificateNo ?? $t("common.notSet") }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('guide.identityNumber')" min-width="220">
          <template #default="{ row }">
            {{ row.identityNumber ?? $t("common.notSet") }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.status')" min-width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'enabled' ? 'success' : 'info'">
              {{ $t(row.status === "enabled" ? "common.enabled" : "common.disabled") }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          :label="$t('common.actions')"
          min-width="260"
          :fixed="isNarrow ? false : 'right'"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <el-button link type="primary" @click="emit('detail', row as GuidePersonRecord)">
              {{ $t("guide.detail") }}
            </el-button>
            <el-button
              v-has-perm="RESOURCE_PERMISSIONS.guide.update"
              link
              type="primary"
              @click="emit('edit', row as GuidePersonRecord)"
            >
              {{ $t("common.edit") }}
            </el-button>
            <el-button
              v-has-perm="RESOURCE_PERMISSIONS.guide.update"
              link
              :type="row.status === 'enabled' ? 'warning' : 'success'"
              @click="emit('toggle-status', row as GuidePersonRecord)"
            >
              {{ $t(row.status === "enabled" ? "common.disabled" : "common.enabled") }}
            </el-button>
            <el-button
              v-has-perm="RESOURCE_PERMISSIONS.guide.delete"
              link
              type="danger"
              @click="emit('delete', row as GuidePersonRecord)"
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
import { useDebounceFn, useMediaQuery } from "@vueuse/core";
import { RESOURCE_PERMISSIONS } from "@/constants";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import type { GuidePersonRecord, ResourceListQuery, ResourceStatus } from "@/types/resource";
import { useResourcePagination } from "@/views/resources/useResourcePagination";

defineProps<{ loading?: boolean; rows: GuidePersonRecord[]; total: number }>();
const emit = defineEmits<{
  refresh: [ResourceListQuery];
  "query-change": [ResourceListQuery];
  create: [];
  "open-prices": [];
  detail: [GuidePersonRecord];
  edit: [GuidePersonRecord];
  "toggle-status": [GuidePersonRecord];
  delete: [GuidePersonRecord];
}>();
const isNarrow = useMediaQuery("(max-width: 768px)");
const keyword = ref("");
const status = ref<ResourceStatus | "">("");
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
function query(): ResourceListQuery {
  return {
    ...paginationQuery(),
    keyword: keyword.value || undefined,
    status: status.value || undefined,
  };
}
const requestRows = useDebounceFn(() => emit("query-change", query()), 300);
watch([keyword, status], () => {
  pageNum.value = 1;
  requestRows();
});
function refreshRows() {
  emit("refresh", query());
}
function resetQuery() {
  keyword.value = "";
  status.value = "";
  pageNum.value = 1;
  requestRows();
}
</script>
