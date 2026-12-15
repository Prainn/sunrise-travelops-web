<!-- 账号关联：总部管理同一人员在不同业务的账号组，组内账号可免密切换 -->
<template>
  <PageShell>
    <template #actions>
      <el-button
        v-hasPerm="'sys:account-link:manage'"
        type="primary"
        :icon="Plus"
        @click="openEditor(null)"
      >
        {{ $t("accountLink.create") }}
      </el-button>
    </template>
    <FilterBar
      ref="filterBarRef"
      class="account-filters"
      :model="params"
      @reset="handleResetQuery"
    >
      <el-form-item :label="$t('common.keywords')" prop="keyword" class="filter-bar__wide">
        <el-input
          v-model="params.keyword"
          :placeholder="$t('accountLink.searchPlaceholder')"
          :prefix-icon="Search"
          maxlength="100"
          clearable
        />
      </el-form-item>
      <template #actions>
        <div class="hidden lg:flex items-center gap-2 text-[13px] text-[var(--el-text-color-secondary)]">
          <span v-if="sampleCode" class="account-code" aria-hidden="true">{{ sampleCode }}</span>
          {{ $t("accountLink.tourCode") }}
          <span class="ml-4" aria-hidden="true">—</span>
          {{ $t("accountLink.unlinked") }}
          <el-divider direction="vertical" />
        </div>
        <TableToolbar :refreshing="loading" @refresh="fetchData" />
      </template>
    </FilterBar>

    <SectionCard class="account-results" fill>
      <DataTable
        fill
        :error="error"
        :loading="loading"
        :data="rows"
        class="account-link-table"
        :filtered="Boolean(params.keyword)"
        row-key="id"
        @retry="fetchData"
      >
        <el-table-column :label="$t('accountLink.members')" min-width="180" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <NameAvatar :name="row.displayName" />
              <strong class="font-semibold text-[var(--el-text-color-primary)]">{{ row.displayName }}</strong>
              <span v-if="mobile" class="ml-auto text-muted" :title="$t('accountLink.memberCount')">{{ row.memberCount }}</span>
            </div>
            <template v-if="mobile">
              <div
                v-for="member in row.group.members"
                :key="member.userId"
                class="my-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"
              >
                <span class="text-muted">{{ $t(`accountLink.businessOptions.${member.scope}`) }}</span>
                <span>
                  {{ row.differentNames ? member.nickname : "" }} {{ member.username }}
                  <el-tag v-if="member.status !== 'enabled'" type="info" size="small">{{ $t("common.disabled") }}</el-tag>
                </span>
                <span class="account-code">{{ member.tourCode || $t("accountLink.missingCode") }}</span>
              </div>
              <AccountLinkActions :group="row.group" @edit="openEditor" @unlink="openUnlink" />
            </template>
          </template>
        </el-table-column>
        <template v-if="!mobile">
          <el-table-column
            v-for="scope in scopes"
            :key="scope"
            min-width="188"
            :show-overflow-tooltip="false"
          >
            <template #header>
              <span class="inline-flex items-center gap-2 align-middle">
                <el-icon :size="16"><component :is="scope === 'website' ? Location : OfficeBuilding" /></el-icon>
                {{ $t(`accountLink.businessOptions.${scope}`) }}
              </span>
            </template>
            <template #default="{ row }">
              <div v-if="row.accounts[scope]" class="grid grid-cols-[minmax(0,1fr)_minmax(38px,40%)] items-center gap-2">
                <div class="min-w-0">
                  <div v-if="row.differentNames" class="text-xs text-[var(--el-text-color-secondary)]">
                    {{ row.accounts[scope].nickname }}
                  </div>
                  {{ row.accounts[scope].username }}
                  <el-tag v-if="row.accounts[scope].status !== 'enabled'" type="info" size="small">
                    {{ $t("common.disabled") }}
                  </el-tag>
                </div>
                <span v-if="row.accounts[scope].tourCode" class="account-code justify-self-start">
                  {{ row.accounts[scope].tourCode }}
                </span>
                <span v-else class="text-xs text-[var(--el-text-color-secondary)]">{{ $t('accountLink.missingCode') }}</span>
              </div>
              <span v-else class="text-[var(--el-text-color-placeholder)]" :aria-label="$t('accountLink.unlinked')">—</span>
            </template>
          </el-table-column>
          <el-table-column
            :label="$t('accountLink.memberCount')"
            width="118"
            align="center"
            prop="memberCount"
          />
        </template>
        <el-table-column
          v-if="!mobile"
          :label="$t('common.actions')"
          :fixed="narrow ? false : 'right'"
          width="184"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <AccountLinkActions :group="row.group" @edit="openEditor" @unlink="openUnlink" />
          </template>
        </el-table-column>
      </DataTable>

      <Pagination
        v-if="total > 0"
        v-model:page="params.page"
        v-model:limit="params.pageSize"
        :total="total"
        :layout="narrow ? 'prev, pager, next' : 'sizes, prev, pager, next'"
        @pagination="fetchData"
      >
        <template v-if="!narrow" #summary>
          <span class="mr-auto flex items-center gap-2 whitespace-nowrap text-[13px] text-[var(--el-text-color-secondary)]">
            {{ $t("accountLink.totalGroups", { count: total }) }}
            <el-divider direction="vertical" />
            {{ $t("accountLink.onPage", { count: accountCount }) }}
          </span>
        </template>
      </Pagination>
    </SectionCard>

    <AccountLinkEditor
      v-model="editorVisible"
      :group="current"
      @saved="fetchData"
      @stale="closeStale"
    />
    <AccountLinkUnlink
      v-model="unlinkVisible"
      :group="current"
      @removed="fetchData"
      @stale="closeStale"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { Location, OfficeBuilding, Plus, Search } from "@element-plus/icons-vue";
import { useDebounceFn, useMediaQuery } from "@vueuse/core";

import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import NameAvatar from "@/components/NameAvatar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { usePageTable, useRefreshOnActivated } from "@/composables";
import { accountLinkService } from "@/services/account-link.service";
import type { AccountLink, AccountLinkQueryParams } from "@/types/account-link";
import AccountLinkActions from "./components/AccountLinkActions.vue";
import AccountLinkEditor from "./components/AccountLinkEditor.vue";
import AccountLinkUnlink from "./components/AccountLinkUnlink.vue";

defineOptions({ name: "AccountLinks", inheritAttrs: false });

const filterBarRef = ref<InstanceType<typeof FilterBar>>();

const { loading, list, total, error, params, fetchData, handleQuery, resetParams } = usePageTable<
  AccountLink,
  AccountLinkQueryParams
>({
  initialParams: { page: 1, pageSize: 20, keyword: "" },
  request: accountLinkService.getPage,
});

const mobile = useMediaQuery("(max-width: 680px)");
const narrow = useMediaQuery("(max-width: 900px)");
const scopes = ["shengxu", "linxi", "website"] as const;
const sampleCode = computed(() => list.value.flatMap(group => group.members).find(member => member.tourCode)?.tourCode);
const accountCount = computed(() => list.value.reduce((sum, row) => sum + row.members.length, 0));
const rows = computed(() => list.value.map(group => {
  const names = [...new Set(group.members.map(member => member.nickname || member.username))];
  return {
    group,
    id: group.id,
    displayName: names.join(" / "),
    differentNames: names.length > 1,
    memberCount: group.members.length,
    accounts: Object.fromEntries(group.members.map(member => [member.scope, member])),
  };
}));

const requestRows = useDebounceFn(handleQuery, 300);
watch(
  () => params.keyword,
  () => {
    params.page = 1;
    requestRows();
  },
);

function handleResetQuery(): void {
  filterBarRef.value?.form?.resetFields();
  resetParams();
  requestRows();
}

const current = ref<AccountLink | null>(null);
const editorVisible = ref(false);
const unlinkVisible = ref(false);

function openEditor(row: AccountLink | null): void {
  current.value = row;
  editorVisible.value = true;
}

function openUnlink(row: AccountLink): void {
  current.value = row;
  unlinkVisible.value = true;
}

/** 版本已变化：关闭弹窗并刷新列表，由管理员基于最新数据重新操作，不自动重试。 */
function closeStale(): void {
  editorVisible.value = false;
  unlinkVisible.value = false;
  void fetchData();
}

onMounted(handleQuery);
useRefreshOnActivated(fetchData);
</script>

<style lang="scss" scoped>
.account-filters :deep(.filter-bar__fields) {
  flex-basis: 260px;
  flex-wrap: nowrap;

  > .el-form-item.filter-bar__wide {
    min-width: 0;
  }
}

@media (width <= 680px) {
  .account-filters :deep(.filter-bar__fields) {
    flex-basis: 0;
  }
}

.account-code {
  @apply 'inline-block min-w-[36px] max-w-full rounded-md px-2 py-0.5 text-center text-xs font-semibold';
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  overflow-wrap: anywhere;
}

.account-results {
  :deep(.account-link-table:not(.el-table--small) .el-table__body td.el-table__cell) {
    height: 54px;
  }

  :deep(.el-table__row:hover .account-code) {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}
</style>
