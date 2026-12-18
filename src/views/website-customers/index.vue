<template>
  <PageShell>
    <FilterBar @reset="handleReset">
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="keyword"
          :placeholder="$t('websiteCustomer.searchPlaceholder')"
          maxlength="200"
          clearable
        />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="fetchList" />
      </template>
    </FilterBar>

    <SectionCard fill>
      <DataTable
        fill
        :data="rows"
        :loading="loading"
        :error="loadError"
        :filtered="Boolean(keyword.trim())"
        row-key="id"
        @retry="fetchList"
      >
        <el-table-column
          :label="$t('websiteCustomer.name')"
          min-width="160"
          fixed="left"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            <span class="font-semibold" :class="{ 'text-muted': !(row as WebsiteCustomerItem).name.trim() }">
              {{ customerDisplayName((row as WebsiteCustomerItem).name, $t("websiteCustomer.unnamed")) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('common.countryOrRegion')"
          min-width="120"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatCustomerText((row as WebsiteCustomerItem).countryName) }}
          </template>
        </el-table-column>

        <el-table-column
          prop="tourCount"
          :label="$t('common.tourCount')"
          width="96"
          align="right"
        >
          <template #default="{ row }">
            {{ (row as WebsiteCustomerItem).tourCount }}
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('common.source')"
          min-width="190"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <div
              v-if="(row as WebsiteCustomerItem).sources.length"
              class="flex flex-wrap items-center gap-[6px]"
            >
              <template
                v-for="group in channelGroups((row as WebsiteCustomerItem).sources)"
                :key="group.channel"
              >
                <template v-if="group.items.length === 1">
                  <el-button
                    v-if="sourceRoute(group.items[0]!)"
                    link
                    :type="group.channel === 'whatsapp' ? 'success' : 'primary'"
                    size="small"
                    class="px-0!"
                    @click="openSource(group.items[0]!)"
                  >
                    {{ $t(`websiteCustomer.channels.${group.channel}`) }}
                  </el-button>
                  <el-tag
                    v-else
                    size="small"
                    :type="group.channel === 'whatsapp' ? 'success' : 'primary'"
                    effect="plain"
                  >
                    {{ $t(`websiteCustomer.channels.${group.channel}`) }}
                  </el-tag>
                </template>
                <el-dropdown
                  v-else-if="group.hasOpenable"
                  trigger="click"
                  @command="(source: WebsiteCustomerSource) => openSource(source)"
                >
                  <el-button
                    link
                    :type="group.channel === 'whatsapp' ? 'success' : 'primary'"
                    size="small"
                    class="px-0!"
                  >
                    {{
                      $t("websiteCustomer.sourceCountLabel", {
                        channel: $t(`websiteCustomer.channels.${group.channel}`),
                        count: group.items.length,
                      })
                    }}
                    <el-icon class="ml-[2px]">
                      <ArrowDown />
                    </el-icon>
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item
                        v-for="(source, index) in group.items"
                        :key="`${group.channel}-${source.id ?? 'hidden'}-${index}`"
                        :command="source"
                        :disabled="!sourceRoute(source)"
                      >
                        <div class="flex items-center justify-between gap-[12px]">
                          <span>
                            {{
                              $t("websiteCustomer.sourceItemLabel", {
                                channel: $t(`websiteCustomer.channels.${group.channel}`),
                                index: index + 1,
                              })
                            }}
                          </span>
                          <span v-if="!sourceRoute(source)" class="text-[12px] text-muted">
                            {{ $t("websiteCustomer.sourceUnavailable") }}
                          </span>
                        </div>
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
                <el-tag
                  v-else
                  size="small"
                  :type="group.channel === 'whatsapp' ? 'success' : 'primary'"
                  effect="plain"
                >
                  {{
                    $t("websiteCustomer.sourceCountLabel", {
                      channel: $t(`websiteCustomer.channels.${group.channel}`),
                      count: group.items.length,
                    })
                  }}
                </el-tag>
              </template>
            </div>
            <span v-else>{{ CUSTOMER_EMPTY_CELL }}</span>
          </template>
        </el-table-column>

        <el-table-column :label="$t('websiteCustomer.lastContactAt')" width="156">
          <template #default="{ row }">
            {{ formatCustomerDateTime((row as WebsiteCustomerItem).lastContactAt) }}
          </template>
        </el-table-column>

        <el-table-column :label="$t('websiteCustomer.lastBookedAt')" width="156">
          <template #default="{ row }">
            {{ formatCustomerDateTime((row as WebsiteCustomerItem).lastBookedAt) }}
          </template>
        </el-table-column>

        <el-table-column :label="$t('websiteCustomer.lastDepartureDate')" width="126">
          <template #default="{ row }">
            {{ formatCustomerText((row as WebsiteCustomerItem).lastDepartureDate) }}
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('websiteCustomer.preferences')"
          min-width="200"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatCustomerText((row as WebsiteCustomerItem).preferences) }}
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('websiteCustomer.lastFollowerName')"
          min-width="116"
          show-overflow-tooltip
        >
          <template #default="{ row }">
            {{ formatCustomerText((row as WebsiteCustomerItem).lastFollowerName) }}
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('common.actions')"
          width="156"
          fixed="right"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <RowActions v-if="(row as WebsiteCustomerItem).canEdit">
              <el-button
                v-if="(row as WebsiteCustomerItem).canEdit"
                link
                type="primary"
                @click="openEdit(row as WebsiteCustomerItem)"
              >
                {{ $t("common.edit") }}
              </el-button>
              <el-button
                v-if="(row as WebsiteCustomerItem).canEdit && canManageSources"
                link
                type="primary"
                @click="openSources(row as WebsiteCustomerItem)"
              >
                {{ $t("websiteCustomer.manageSources") }}
              </el-button>
            </RowActions>
            <span v-else class="text-muted">{{ CUSTOMER_EMPTY_CELL }}</span>
          </template>
        </el-table-column>
      </DataTable>

      <Pagination
        v-if="total > 0"
        v-model:page="page"
        v-model:limit="pageSize"
        :total="total"
        @pagination="fetchList"
      />
    </SectionCard>

    <WebsiteCustomerEditorDialog
      v-model="editorVisible"
      :customer="editingCustomer"
      @saved="fetchList"
    />

    <WebsiteCustomerSourcesDialog
      v-model="sourcesVisible"
      :customer="activeSourcesCustomer"
      @updated="fetchList"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { ArrowDown } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useOpenInNewTab, useRefreshOnActivated } from "@/composables";
import { websiteCustomerService } from "@/services/website-customer.service";
import { useUserStore } from "@/stores/user";
import type {
  WebsiteCustomerItem,
  WebsiteCustomerSource,
  WebsiteCustomerSourceChannel,
} from "@/types/website-customer";
import { hasUserPermission } from "@/utils/permission";
import WebsiteCustomerEditorDialog from "./components/WebsiteCustomerEditorDialog.vue";
import WebsiteCustomerSourcesDialog from "./components/WebsiteCustomerSourcesDialog.vue";
import {
  CUSTOMER_EMPTY_CELL,
  customerDisplayName,
  customerErrorMessage,
  customerSourceRoute,
  formatCustomerDateTime,
  formatCustomerText,
  groupCustomerSources,
} from "./customer-helpers";

defineOptions({ name: "WebsiteCustomerList" });

const user = useUserStore();
const openInNewTab = useOpenInNewTab();

const rows = ref<WebsiteCustomerItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const keyword = ref("");
const loading = ref(false);
const loadError = ref("");

const editorVisible = ref(false);
const editingCustomer = ref<WebsiteCustomerItem | null>(null);

const sourcesVisible = ref(false);
const activeSourcesCustomerId = ref("");
const activeSourcesCustomerSnapshot = ref<WebsiteCustomerItem | null>(null);

const canManageSources = computed(
  () =>
    hasUserPermission(user.userInfo, "mail:thread:list") ||
    hasUserPermission(user.userInfo, "whatsapp:conversation:list"),
);

const activeSourcesCustomer = computed(() => {
  if (!activeSourcesCustomerId.value) return null;
  return (
    rows.value.find((item) => item.id === activeSourcesCustomerId.value) ??
    activeSourcesCustomerSnapshot.value
  );
});

let listGeneration = 0;
let searchTimer: ReturnType<typeof setTimeout> | undefined;
let lastRequestedKeyword = "";

function cancelSearchTimer() {
  if (searchTimer !== undefined) {
    clearTimeout(searchTimer);
    searchTimer = undefined;
  }
}

async function fetchList() {
  const generation = ++listGeneration;
  const trimmedKeyword = keyword.value.trim();
  lastRequestedKeyword = keyword.value;
  loading.value = true;
  try {
    const result = await websiteCustomerService.list({
      page: page.value,
      pageSize: pageSize.value,
      keyword: trimmedKeyword || undefined,
    });
    if (generation !== listGeneration) return;
    rows.value = result.list;
    total.value = result.total;
    page.value = result.page;
    pageSize.value = result.pageSize;
    loadError.value = "";
  } catch (error) {
    if (generation !== listGeneration) return;
    loadError.value = customerErrorMessage(error);
    ElMessage.error(loadError.value);
  } finally {
    if (generation === listGeneration) loading.value = false;
  }
}

watch(keyword, (value) => {
  if (value === lastRequestedKeyword && searchTimer === undefined) return;
  cancelSearchTimer();
  searchTimer = setTimeout(() => {
    searchTimer = undefined;
    page.value = 1;
    void fetchList();
  }, 300);
});

function handleReset() {
  cancelSearchTimer();
  keyword.value = "";
  lastRequestedKeyword = "";
  page.value = 1;
  void fetchList();
}

function sourceRoute(source: WebsiteCustomerSource) {
  return customerSourceRoute(source, user.userInfo.allowedRoutes);
}

function channelGroups(sources: readonly WebsiteCustomerSource[]) {
  const grouped = groupCustomerSources(sources);
  const groups: Array<{
    channel: WebsiteCustomerSourceChannel;
    items: WebsiteCustomerSource[];
    hasOpenable: boolean;
  }> = [];
  for (const channel of ["mail", "whatsapp"] as const) {
    const items = grouped[channel];
    if (!items.length) continue;
    groups.push({
      channel,
      items,
      hasOpenable: items.some((source) => Boolean(sourceRoute(source))),
    });
  }
  return groups;
}

function openSource(source: WebsiteCustomerSource) {
  const target = sourceRoute(source);
  if (target) openInNewTab(target);
}

function openEdit(row: WebsiteCustomerItem) {
  editingCustomer.value = row;
  editorVisible.value = true;
}

function openSources(row: WebsiteCustomerItem) {
  activeSourcesCustomerId.value = row.id;
  activeSourcesCustomerSnapshot.value = row;
  sourcesVisible.value = true;
}

onMounted(fetchList);
onBeforeUnmount(cancelSearchTimer);
useRefreshOnActivated(fetchList);
</script>
