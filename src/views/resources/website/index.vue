<template>
  <PageShell v-loading="loading || writing" :inert="saving">
    <template v-if="editable" #actions>
      <el-button
        type="primary"
        :icon="Plus"
        :disabled="!canCreate"
        @click="openCreate"
      >
        {{ $t(createLabel) }}
      </el-button>
    </template>
    <el-tabs v-model="activeTab" class="website-config-tabs shrink-0 min-w-0" @tab-click="handleTabChange">
      <el-tab-pane :label="$t('websiteConfig.tabs.cities')" name="cities" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.attractions')" name="attractions" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.hotels')" name="hotels" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.routes')" name="routes" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.patterns')" name="patterns" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.skeletons')" name="skeletons" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.templates')" name="templates" :disabled="saving" />
      <el-tab-pane :label="$t('resource.vehicleModel')" name="vehicles" :disabled="saving" />
    </el-tabs>
    <WebsiteVehicles v-if="activeTab === 'vehicles'" ref="editor" :editable="editable" />
    <FilterBar v-else @reset="resetSearch">
      <el-form-item class="filter-bar__wide" :label="$t('common.keywords')">
        <el-input
          v-model="keyword"
          clearable
          :maxlength="100"
          :placeholder="$t(activeTab === 'routes' ? 'websiteReport.routeSearch' : 'websiteConfig.searchPlaceholder')"
        />
      </el-form-item>
      <el-form-item v-if="hasCityFilter" :label="$t('common.cityRegion')">
        <WebsiteConfigSelect
          v-model="cityId"
          group="cities"
          :business-unit="BUSINESS_UNIT"
          :version="result?.version"
          :labels="cityLabels"
          @labels="Object.assign(cityLabels, $event)"
        />
      </el-form-item>
      <template v-if="activeTab === 'routes'">
        <el-form-item :label="$t('websiteItineraryUi.departureCity')">
          <WebsiteConfigSelect
            v-model="fromCityId"
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="result?.version"
            :labels="cityLabels"
            @labels="Object.assign(cityLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.arrivalCity')">
          <WebsiteConfigSelect
            v-model="toCityId"
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="result?.version"
            :labels="cityLabels"
            @labels="Object.assign(cityLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.transportMode')">
          <el-select
            v-model="mode"
            autocomplete="new-password"
            clearable
            :placeholder="$t('common.all')"
          >
            <el-option
              v-for="option in TRANSPORT_OPTIONS"
              :key="option.value"
              :value="option.value"
              :label="$t(option.labelKey)"
            />
          </el-select>
        </el-form-item>
      </template>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="refreshPage" />
      </template>
    </FilterBar>
    <SectionCard v-if="activeTab !== 'vehicles'" fill>
      <FeedbackState
        v-if="error"
        type="error"
        :description="error"
        retryable
        @retry="handleRetry"
      />
      <template v-else-if="result">
        <div :key="activeTab" class="flex-1 min-h-0 overflow-hidden">
          <WebsiteConfigCities
            v-if="activeTab === 'cities'"
            ref="editor"
            :rows="result.list as WebsiteCity[]"
            v-bind="editorProps"
          />
          <WebsiteConfigAttractions
            v-else-if="activeTab === 'attractions'"
            ref="editor"
            :rows="result.list as WebsiteAttraction[]"
            v-bind="editorProps"
          />
          <WebsiteConfigHotels
            v-else-if="activeTab === 'hotels'"
            ref="editor"
            :rows="result.list as WebsiteConfigHotel[]"
            v-bind="editorProps"
          />
          <WebsiteConfigRoutes
            v-else-if="activeTab === 'routes'"
            ref="editor"
            :rows="result.list as WebsiteRoute[]"
            v-bind="editorProps"
          />
          <WebsiteConfigPatterns
            v-else-if="activeTab === 'patterns'"
            ref="editor"
            :rows="result.list as WebsitePattern[]"
            v-bind="editorProps"
          />
          <WebsiteConfigSkeletons
            v-else-if="activeTab === 'skeletons'"
            ref="editor"
            :rows="result.list as WebsiteSkeleton[]"
            v-bind="editorProps"
          />
          <WebsiteConfigTemplates
            v-else-if="activeTab === 'templates'"
            ref="editor"
            :rows="result.list as WebsiteTemplate[]"
            v-bind="editorProps"
          />
        </div>
        <Pagination
          v-model:page="page"
          v-model:limit="pageSize"
          :total="result.total"
          @pagination="refreshPage"
        />
      </template>
    </SectionCard>
  </PageShell>
</template>
<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from "vue";
import { Plus } from "@element-plus/icons-vue";
import { useDebounceFn } from "@vueuse/core";
import { onBeforeRouteLeave } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { formatDeleteLabel } from "@/utils/delete-confirmation";
import FeedbackState from "@/components/FeedbackState/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import { hasUserPermission } from "@/utils/permission";
import { recordClientOperation } from "@/utils/client-operation-log";
import { TRANSPORT_OPTIONS } from "@/views/website-inquiries/options";
import type {
  WebsiteBusinessUnit, WebsiteConfigGroup, WebsiteConfigRecord, WebsiteConfigPage,
  WebsiteConfigEditorProps, WebsiteCity, WebsiteAttraction, WebsiteConfigHotel,
  WebsiteRoute, WebsitePattern, WebsiteSkeleton, WebsiteTemplate, WebsiteConfigListQuery, TransportMode,
} from "@/types/website";
import WebsiteVehicles from "./components/WebsiteVehicles.vue";
import WebsiteConfigCities from "./components/WebsiteConfigCities.vue";
import WebsiteConfigAttractions from "./components/WebsiteConfigAttractions.vue";
import WebsiteConfigHotels from "./components/WebsiteConfigHotels.vue";
import WebsiteConfigRoutes from "./components/WebsiteConfigRoutes.vue";
import WebsiteConfigPatterns from "./components/WebsiteConfigPatterns.vue";
import WebsiteConfigSkeletons from "./components/WebsiteConfigSkeletons.vue";
import WebsiteConfigTemplates from "./components/WebsiteConfigTemplates.vue";
import WebsiteConfigSelect from "./components/WebsiteConfigSelect.vue";
defineOptions({ name: "WebsiteResources" });
const user = useUserStore();
const { t } = useI18n();
const BUSINESS_UNIT: WebsiteBusinessUnit = "website";
const activeTab = ref<WebsiteConfigGroup | "vehicles">("cities");
const editor = ref<{ openCreate: () => void; canCreate?: boolean }>();
const createLabel = computed(() => {
  if (activeTab.value === "vehicles") return "vehicleGallery.create";
  if (activeTab.value === "cities") return "city.create";
  return `websiteConfig.${activeTab.value}.create`;
});
const result = ref<WebsiteConfigPage>();
const page = ref(1);
const keyword = ref("");

function handleTabChange() {
  recordClientOperation({ page: "WebsiteResources", action: "tab", result: "success" });
}

function handleRetry() {
  recordClientOperation({ page: "WebsiteResources", action: "retry", result: "success" });
  void refreshPage();
}
const cityId = ref("");
const fromCityId = ref("");
const toCityId = ref("");
const mode = ref<TransportMode | "">("");
const cityLabels = ref<Record<string, string>>({});
const hasCityFilter = computed(() => ["attractions", "hotels", "patterns"].includes(activeTab.value));
type SearchFilters = Pick<WebsiteConfigListQuery, "keyword" | "cityId" | "fromCityId" | "toCityId" | "mode">;
const searchFilters = computed<SearchFilters>(() => ({
  ...(keyword.value.trim() ? { keyword: keyword.value.trim() } : {}),
  ...(hasCityFilter.value && cityId.value ? { cityId: cityId.value } : {}),
  ...(activeTab.value === "routes" ? {
    ...(fromCityId.value ? { fromCityId: fromCityId.value } : {}),
    ...(toCityId.value ? { toCityId: toCityId.value } : {}),
    ...(mode.value ? { mode: mode.value } : {}),
  } : {}),
}));
const appliedFilters = ref<SearchFilters>({});
let disposed = false;
onScopeDispose(() => { disposed = true; });
function searchRecords() {
  if (disposed || JSON.stringify(searchFilters.value) === JSON.stringify(appliedFilters.value)) return;
  appliedFilters.value = { ...searchFilters.value };
  page.value = 1;
  void refreshPage();
}
const requestSearch = useDebounceFn(searchRecords, 300);
watch(searchFilters, () => { void requestSearch(); });
function clearSearch() {
  keyword.value = "";
  cityId.value = "";
  fromCityId.value = "";
  toCityId.value = "";
  mode.value = "";
}
function resetSearch() {
  clearSearch();
  appliedFilters.value = {};
  page.value = 1;
  void refreshPage();
}
const pageSize = ref(20);
const loading = ref(false);
const confirming = ref(false);
const writing = ref(false);
const saving = computed(() => confirming.value || writing.value);
const error = ref("");
const editable = computed(() => hasUserPermission(user.userInfo, "website:config:update"));
const canCreate = computed(() => editable.value && !saving.value && !loading.value && !!editor.value
  && (activeTab.value === "vehicles" ? editor.value.canCreate === true : !error.value && !!result.value));
function openCreate() {
  if (canCreate.value) editor.value?.openCreate();
}
const editorProps = computed<WebsiteConfigEditorProps>(() => ({
  version: result.value?.version ?? 0, businessUnit: BUSINESS_UNIT,
  references: result.value?.references ?? {}, editable: editable.value, saving: saving.value,
  saveRecord, deleteRecord,
}));
let requestId = 0;
async function loadPage() {
  const current = ++requestId;
  if (activeTab.value === "vehicles") {
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    const data = await websiteService.configRecords(activeTab.value, {
      businessUnit: BUSINESS_UNIT, page: page.value, pageSize: pageSize.value,
      ...appliedFilters.value,
    });
    if (current !== requestId) return;
    const lastPage = Math.max(1, Math.ceil(data.total / pageSize.value));
    if (page.value > lastPage) {
      page.value = lastPage;
      await loadPage();
      return;
    }
    result.value = data;
  } catch (cause) {
    if (current === requestId) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === requestId) loading.value = false;
  }
}
async function refreshPage() {
  if (!saving.value) await loadPage();
}
async function saveRecord(record: WebsiteConfigRecord, isNew: boolean): Promise<boolean> {
  if (activeTab.value === "vehicles" || !result.value || !editable.value || loading.value || saving.value) return false;
  writing.value = true;
  try {
    if (isNew) await websiteService.createConfigRecord(activeTab.value, result.value.version, record, BUSINESS_UNIT);
    else await websiteService.updateConfigRecord(activeTab.value, result.value.version, record, BUSINESS_UNIT);
    ElMessage.success(t("common.saveSuccess"));
    await loadPage();
    return true;
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
    return false;
  } finally {
    writing.value = false;
  }
}
async function deleteRecord(id: string): Promise<boolean> {
  if (activeTab.value === "vehicles" || !result.value || !editable.value || loading.value || saving.value) return false;
  const { list, version, references } = result.value;
  const record = list.find(item => item.id === id);
  if (!record) return false;
  const group = activeTab.value;
  const type = t(`websiteConfig.tabs.${group}`);
  const title = "code" in record ? record.name : record.nameZh || record.nameEn;
  let reference: string | undefined;
  if ("code" in record) reference = record.code;
  else if ("cityId" in record) reference = references[record.cityId];
  else if ("fromCityId" in record) {
    const from = references[record.fromCityId];
    const to = references[record.toCityId];
    if (from && to) reference = `${from} → ${to}`;
  }
  const name = formatDeleteLabel(title, reference) || id;
  confirming.value = true;
  try {
    await ElMessageBox.confirm(t("common.deleteConfirm", { type, name }), t("common.tip"), { type: "warning" });
  } catch {
    return false;
  } finally {
    confirming.value = false;
  }
  writing.value = true;
  try {
    await websiteService.deleteConfigRecord(group, id, version, BUSINESS_UNIT);
    ElMessage.success(t("common.deleteSuccess"));
    await loadPage();
    return true;
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
    return false;
  } finally {
    writing.value = false;
  }
}
watch(activeTab, () => {
  clearSearch();
  appliedFilters.value = {};
  cityLabels.value = {};
  page.value = 1;
  result.value = undefined;
  void loadPage();
}, { immediate: true });
onBeforeRouteLeave(() => !saving.value);
</script>

<style scoped lang="scss">
.website-config-tabs {
  :deep(.el-tabs__header) {
    @apply 'm-0';
  }

  :deep(.el-tabs__content) {
    @apply 'hidden';
  }
}
</style>
