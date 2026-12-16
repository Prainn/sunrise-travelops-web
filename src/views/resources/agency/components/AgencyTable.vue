<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="RESOURCE_PERMISSIONS.agency.create"
        type="primary"
        :icon="Plus"
        @click="emit('create')"
      >
        {{ $t("resource.createAgencyTitle") }}
      </el-button>
    </template>
    <FilterBar @reset="keywords = ''">
      <el-form-item label-width="auto" :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input v-model.trim="keywords" :placeholder="$t('resource.agencySearchPlaceholder')" clearable />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="emit('refresh')" />
      </template>
    </FilterBar>

    <SectionCard fill>
      <div class="flex flex-1 min-h-0">
        <div class="min-w-0 flex flex-1 flex-col gap-[var(--page-gap)]">
          <DataTable
            fill
            :loading="loading"
            :data="rows"
            :filtered="searching"
            :empty-text="$t('resource.noAgencies')"
            row-key="id"
            :scrollbar-tabindex="0"
            :row-class-name="getRowClass"
            @row-click="selectRow"
          >
            <el-table-column :label="$t('inquiry.agencyName')" min-width="245" :show-overflow-tooltip="false">
              <template #default="{ row }">
                <div v-if="row.agency" class="flex items-center gap-2" :class="{ 'pl-14': row.agency.parentId && !searching, 'pl-8': !searching && !row.agency.parentId && !row.agency.childCount && hasBranches }">
                  <button
                    v-if="!searching && row.agency.childCount"
                    type="button"
                    class="agency-toggle"
                    :aria-label="$t('resource.agencyToggleChildren', { name: row.agency.name })"
                    :aria-expanded="expandedIds.includes(row.id)"
                    @click.stop="expandedIds.includes(row.id) ? emit('collapse', row as AgencyTreeNode) : emit('expand', row as AgencyTreeNode)"
                  >
                    <el-icon><ArrowRight /></el-icon>
                  </button>
                  <button
                    type="button"
                    class="agency-name"
                    :aria-expanded="openId === row.id"
                    @click.stop="showDetails(row.agency)"
                  >
                    <strong class="w-full truncate font-semibold" :title="row.agency.name">{{ row.agency.name }}</strong>
                    <span class="w-full truncate text-xs text-muted" :title="row.agency.parentName">
                      {{ row.agency.code }}
                      <span v-if="searching" class="ml-2">{{ row.agency.parentName ? $t("resource.agencyParentContext", { name: row.agency.parentName }) : $t("resource.agencyPrimary") }}</span>
                    </span>
                  </button>
                  <el-tag
                    v-if="!searching && row.agency.childCount"
                    type="info"
                    size="small"
                    class="shrink-0"
                  >
                    {{ $t("resource.agencyChildCount", { count: row.agency.childCount }) }}
                  </el-tag>
                </div>
                <el-button
                  v-else
                  link
                  type="primary"
                  class="ml-14"
                  :loading="row.loading"
                  @click.stop="emit('load-more', row.parentId)"
                >
                  {{ $t("resource.agencyLoadMore") }}
                </el-button>
              </template>
            </el-table-column>
            <el-table-column :label="$t('common.countryOrRegion')" min-width="122">
              <template #default="{ row }">
                <template v-if="row.agency">
                  {{ row.agency.countryOrRegion || "—" }}
                  <span v-if="row.agency.city" class="block text-xs text-muted">{{ row.agency.city }}</span>
                </template>
              </template>
            </el-table-column>
            <el-table-column :label="$t('resource.agencyCoordinator')" min-width="110">
              <template #default="{ row }">
                <span v-if="row.agency">{{ row.agency.coordinatorName || "—" }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="$t('resource.agencyEmail')" min-width="165">
              <template #default="{ row }">
                <span v-if="row.agency">{{ row.agency.email || "—" }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="$t('resource.contactCount')" width="86" align="center">
              <template #default="{ row }">
                {{ row.agency?.contactCount }}
              </template>
            </el-table-column>
            <el-table-column :label="$t('common.status')" width="90" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.agency" :type="row.agency.status === 'enabled' ? 'success' : 'info'">
                  {{ $t("common." + row.agency.status) }}
                </el-tag>
              </template>
            </el-table-column>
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
                <RowActions v-if="row.agency">
                  <el-button
                    v-has-perm="RESOURCE_PERMISSIONS.agency.update"
                    type="primary"
                    link
                    @click="emit('edit', row.agency)"
                  >
                    {{ $t("common.edit") }}
                  </el-button>
                  <el-button
                    v-has-perm="RESOURCE_PERMISSIONS.agency.update"
                    :type="row.agency.status === 'enabled' ? 'warning' : 'success'"
                    link
                    @click="emit('toggle-status', row.agency)"
                  >
                    {{ $t(row.agency.status === "enabled" ? "common.disable" : "common.enable") }}
                  </el-button>
                  <el-button
                    v-has-perm="RESOURCE_PERMISSIONS.agency.delete"
                    type="danger"
                    link
                    @click="emit('delete', row.agency)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </RowActions>
              </template>
            </el-table-column>
          </DataTable>
          <Pagination
            v-if="total > 0"
            :page="page"
            :limit="RESOURCE_PAGE_SIZE"
            :total="total"
            :layout="isNarrow ? 'total, prev, pager, next' : 'total, prev, pager, next, jumper'"
            @update:page="emit('page-change', $event)"
          />
        </div>
        <aside
          v-if="isWide && openId"
          :key="openId"
          class="agency-detail"
          :aria-label="$t('resource.agencyDetail')"
        >
          <div class="mb-5 flex items-center justify-between">
            <h2 class="m-0 text-base font-semibold">
              {{ $t("resource.agencyDetail") }}
            </h2>
            <IconButton
              :icon="Close"
              :label="$t('common.close')"
              text
              @click="collapsed = true"
            />
          </div>
          <slot />
        </aside>
      </div>
      <AppDrawer
        v-if="!isWide"
        v-model="drawerOpen"
        :title="$t('resource.agencyDetail')"
        size="sm"
      >
        <slot />
      </AppDrawer>
    </SectionCard>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ArrowRight, Close, Plus } from "@element-plus/icons-vue";
import { useDebounceFn, useMediaQuery } from "@vueuse/core";
import AppDrawer from "@/components/AppDrawer/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import IconButton from "@/components/IconButton/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { RESOURCE_PERMISSIONS } from "@/constants";
import type { AgencyRecord } from "@/types/resource";
import { RESOURCE_PAGE_SIZE } from "../../useResourcePagination";
import type { AgencyTreeNode } from "../useAgencyTree";

const props = defineProps<{
  loading: boolean;
  rows: AgencyTreeNode[];
  selectedId: string;
  hasRowActions: boolean;
  expandedIds: string[];
  searching: boolean;
  page: number;
  total: number;
}>();
const emit = defineEmits<{
  select: [agency: AgencyRecord];
  create: [];
  edit: [agency: AgencyRecord];
  delete: [agency: AgencyRecord];
  "toggle-status": [agency: AgencyRecord];
  expand: [node: AgencyTreeNode];
  collapse: [node: AgencyTreeNode];
  "load-more": [parentId: string];
  "query-change": [keyword: string];
  "page-change": [page: number];
  refresh: [];
}>();
const keywords = ref("");
const requestRows = useDebounceFn(() => emit("query-change", keywords.value), 300);
watch(keywords, () => requestRows());

const hasBranches = computed(() => props.rows.some(row => "agency" in row && row.agency.childCount > 0));
const isWide = useMediaQuery("(min-width: 1510px)");
const isNarrow = useMediaQuery("(max-width: 768px)");
const collapsed = ref(false);
const drawerOpen = ref(false);
const openId = computed(() => (isWide.value ? !collapsed.value : drawerOpen.value) ? props.selectedId : "");
watch(isWide, () => { drawerOpen.value = false; });
watch(() => props.selectedId, id => {
  if (!id) drawerOpen.value = false;
});

function showDetails(agency: AgencyRecord) {
  emit("select", agency);
  collapsed.value = false;
  drawerOpen.value = !isWide.value;
}
function selectRow(row: AgencyTreeNode, column: { columnKey?: string } | null) {
  if (column?.columnKey !== "actions" && "agency" in row) showDetails(row.agency);
}
function getRowClass({ row }: { row: AgencyTreeNode }) {
  if (!("agency" in row)) return "";
  return row.id === openId.value ? "cursor-pointer current-row" : "cursor-pointer";
}
</script>

<style scoped lang="scss">
.agency-detail {
  @apply 'ml-4 shrink-0 overflow-y-auto pl-5';
  width: clamp(300px, 20vw, 380px);
  border-left: 1px solid var(--divider-color);
}
.agency-name {
  @apply 'flex min-w-0 flex-1 flex-col items-start gap-1 border-0 bg-transparent text-left p-0 cursor-pointer text-strong';
  font: inherit;
}
.agency-toggle {
  @apply 'flex h-6 w-6 items-center justify-center shrink-0 rounded-md bg-transparent border-0 cursor-pointer text-muted';
  &[aria-expanded="true"] { transform: rotate(90deg); }
  &:hover { background: var(--el-color-primary-light-9); }
}
.agency-name:hover,
.agency-toggle:hover,
:deep(.current-row) .agency-name {
  color: var(--el-color-primary);
}
.agency-name:focus-visible, .agency-toggle:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}
</style>
