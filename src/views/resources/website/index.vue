<template>
  <PageShell v-loading="loading || writing" :inert="saving">
    <template v-if="editable && activeTab !== 'knowledge'" #actions>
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
      <el-tab-pane :label="$t('websiteConfig.tabs.places')" name="places" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.attractions')" name="attractions" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.hotels')" name="hotels" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.routes')" name="routes" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.trains')" name="trains" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.patterns')" name="patterns" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.skeletons')" name="skeletons" :disabled="saving" />
      <el-tab-pane :label="$t('websiteConfig.tabs.templates')" name="templates" :disabled="saving" />
      <el-tab-pane :label="$t('resource.vehicleModel')" name="vehicles" :disabled="saving" />
      <el-tab-pane
        v-if="canViewKnowledge"
        :label="$t('websiteKnowledge.tabLabel')"
        name="knowledge"
        :disabled="saving"
      />
    </el-tabs>

    <div v-if="activeTab === 'routes'" class="flex items-center gap-3 shrink-0">
      <el-radio-group v-model="routeSubTab" :disabled="saving">
        <el-radio-button value="routes">
          {{ $t("websiteConfig.catalog.routeSubTabs.standard") }}
        </el-radio-button>
        <el-radio-button value="journeys">
          {{ $t("websiteConfig.catalog.routeSubTabs.journeys") }}
        </el-radio-button>
      </el-radio-group>
    </div>

    <div v-if="activeTab === 'trains' && trainLinkFilterLabel" class="flex items-center gap-2 shrink-0">
      <el-tag type="primary" closable @close="clearTrainLinkFilter">
        {{ $t("websiteConfig.catalog.filters.activeLinkFilter", { name: trainLinkFilterLabel }) }}
      </el-tag>
    </div>

    <WebsiteVehicles v-if="activeTab === 'vehicles'" ref="editor" :editable="editable" />
    <WebsiteKnowledgePanel
      v-else-if="activeTab === 'knowledge' && canViewKnowledge"
      v-model:view="knowledgeSubView"
      :highlight-entry-id="knowledgeEntryId"
      :source-version="sourceVersion"
      @resources-updated="refreshPage"
    />
    <FilterBar v-else @reset="resetSearch">
      <el-form-item class="filter-bar__wide" :label="$t('common.keywords')">
        <el-input
          v-model="keyword"
          clearable
          :maxlength="100"
          :placeholder="$t(keywordPlaceholder)"
        />
      </el-form-item>

      <el-form-item v-if="hasCityFilter" :label="$t('common.cityRegion')">
        <WebsiteCatalogSelect
          v-if="isCatalogGroup"
          v-model="cityId"
          show-all
          group="cities"
          :business-unit="BUSINESS_UNIT"
          :version="activeVersion"
          :labels="filterLabels"
          @labels="Object.assign(filterLabels, $event)"
        />
        <WebsiteConfigSelect
          v-else
          v-model="cityId"
          show-all
          group="cities"
          :business-unit="BUSINESS_UNIT"
          :version="activeVersion"
          :labels="filterLabels"
          @labels="Object.assign(filterLabels, $event)"
        />
      </el-form-item>

      <el-form-item v-if="activeGroup === 'places'" :label="$t('websiteConfig.catalog.filters.placeType')">
        <el-select
          v-model="placeType"
          autocomplete="new-password"
          clearable
          value-on-clear=""
          :placeholder="$t('common.all')"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="item in CATALOG_PLACE_TYPES"
            :key="item"
            :value="item"
            :label="$t(`websiteConfig.catalog.placeTypes.${item}`)"
          />
        </el-select>
      </el-form-item>

      <template v-if="activeGroup === 'attractions'">
        <el-form-item :label="$t('websiteConfig.catalog.filters.chargeable')">
          <el-select
            v-model="chargeable"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option value="true" :label="$t('common.yes')" />
            <el-option value="false" :label="$t('common.no')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.openDay')">
          <el-date-picker
            v-model="openDay"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.parentAttraction')">
          <WebsiteCatalogSelect
            v-model="parentId"
            show-all
            group="attractions"
            :city-id="cityId || undefined"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
      </template>

      <template v-if="activeGroup === 'routes'">
        <el-form-item :label="$t('websiteItineraryUi.departureCity')">
          <WebsiteCatalogSelect
            v-model="fromCityId"
            show-all
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.arrivalCity')">
          <WebsiteCatalogSelect
            v-model="toCityId"
            show-all
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.transportMode')">
          <el-select
            v-model="routeMode"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="option in TRANSPORT_OPTIONS"
              :key="option.value"
              :value="option.value"
              :label="$t(option.labelKey)"
            />
          </el-select>
        </el-form-item>
      </template>

      <template v-if="activeGroup === 'journeys'">
        <el-form-item :label="$t('websiteItineraryUi.departureCity')">
          <WebsiteCatalogSelect
            v-model="fromCityId"
            show-all
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.fromKind')">
          <el-select v-model="fromTargetKind" autocomplete="new-password">
            <el-option value="places" :label="$t('websiteConfig.catalog.endpointKinds.place')" />
            <el-option value="attractions" :label="$t('websiteConfig.catalog.endpointKinds.attraction')" />
            <el-option value="hotels" :label="$t('websiteConfig.catalog.endpointKinds.hotel')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.fromTarget')">
          <WebsiteCatalogSelect
            v-model="fromId"
            show-all
            :group="fromTargetKind"
            :city-id="fromCityId || undefined"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.arrivalCity')">
          <WebsiteCatalogSelect
            v-model="toCityId"
            show-all
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.toKind')">
          <el-select v-model="toTargetKind" autocomplete="new-password">
            <el-option value="places" :label="$t('websiteConfig.catalog.endpointKinds.place')" />
            <el-option value="attractions" :label="$t('websiteConfig.catalog.endpointKinds.attraction')" />
            <el-option value="hotels" :label="$t('websiteConfig.catalog.endpointKinds.hotel')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.toTarget')">
          <WebsiteCatalogSelect
            v-model="toId"
            show-all
            :group="toTargetKind"
            :city-id="toCityId || undefined"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.journeys.mode')">
          <el-select
            v-model="journeyMode"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="item in CATALOG_TRAVEL_MODES"
              :key="item"
              :value="item"
              :label="$t(`websiteConfig.catalog.travelModes.${item}`)"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.linkedRoute')">
          <WebsiteCatalogSelect
            v-model="linkId"
            show-all
            group="routes"
            :from-city-id="fromCityId || undefined"
            :to-city-id="toCityId || undefined"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
      </template>

      <template v-if="activeGroup === 'trains'">
        <el-form-item :label="$t('websiteConfig.catalog.filters.trainDay')">
          <el-date-picker
            v-model="trainDay"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.departureCity')">
          <WebsiteCatalogSelect
            v-model="fromCityId"
            show-all
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.fromStation')">
          <WebsiteCatalogSelect
            v-model="fromId"
            show-all
            group="places"
            type="station"
            :city-id="fromCityId || undefined"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteItineraryUi.arrivalCity')">
          <WebsiteCatalogSelect
            v-model="toCityId"
            show-all
            group="cities"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.toStation')">
          <WebsiteCatalogSelect
            v-model="toId"
            show-all
            group="places"
            type="station"
            :city-id="toCityId || undefined"
            :business-unit="BUSINESS_UNIT"
            :version="activeVersion"
            :labels="filterLabels"
            @labels="Object.assign(filterLabels, $event)"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.seat')">
          <CatalogSeatSelect v-model="trainSeat" show-all />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.service')">
          <el-select
            v-model="trainService"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option
              v-for="item in CATALOG_TRAIN_SERVICES"
              :key="item"
              :value="item"
              :label="$t(`websiteConfig.catalog.trains.services.${item}`)"
            />
          </el-select>
        </el-form-item>
        <el-form-item class="filter-bar__wide" :label="$t('websiteConfig.catalog.filters.departureRange')">
          <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 w-full">
            <el-time-picker
              :model-value="departureFrom"
              class="!w-full"
              format="HH:mm"
              value-format="HH:mm"
              clearable
              :placeholder="$t('websiteConfig.catalog.filters.timeStart')"
              @update:model-value="departureFrom = $event ?? ''"
            />
            <span>–</span>
            <el-time-picker
              :model-value="departureTo"
              class="!w-full"
              format="HH:mm"
              value-format="HH:mm"
              clearable
              :placeholder="$t('websiteConfig.catalog.filters.timeEnd')"
              @update:model-value="departureTo = $event ?? ''"
            />
          </div>
        </el-form-item>
        <el-form-item class="filter-bar__wide" :label="$t('websiteConfig.catalog.filters.arrivalRange')">
          <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 w-full">
            <el-time-picker
              :model-value="arrivalFrom"
              class="!w-full"
              format="HH:mm"
              value-format="HH:mm"
              clearable
              :placeholder="$t('websiteConfig.catalog.filters.timeStart')"
              @update:model-value="arrivalFrom = $event ?? ''"
            />
            <span>–</span>
            <el-time-picker
              :model-value="arrivalTo"
              class="!w-full"
              format="HH:mm"
              value-format="HH:mm"
              clearable
              :placeholder="$t('websiteConfig.catalog.filters.timeEnd')"
              @update:model-value="arrivalTo = $event ?? ''"
            />
          </div>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.sort')">
          <el-select
            v-model="trainSort"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option value="departure" :label="$t('websiteConfig.catalog.filters.sortDeparture')" />
            <el-option value="arrival" :label="$t('websiteConfig.catalog.filters.sortArrival')" />
            <el-option value="duration" :label="$t('websiteConfig.catalog.filters.sortDuration')" />
            <el-option value="price" :label="$t('websiteConfig.catalog.filters.sortPrice')" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="trainSort" :label="$t('websiteConfig.catalog.filters.order')">
          <el-select v-model="trainOrder" autocomplete="new-password">
            <el-option value="asc" :label="$t('websiteConfig.catalog.filters.orderAsc')" />
            <el-option value="desc" :label="$t('websiteConfig.catalog.filters.orderDesc')" />
          </el-select>
        </el-form-item>
      </template>

      <template v-if="isCatalogGroup">
        <el-form-item :label="$t('websiteConfig.catalog.filters.status')">
          <el-select
            v-model="statusFilter"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option value="enabled" :label="$t('common.enabled')" />
            <el-option value="disabled" :label="$t('common.disabled')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.quality')">
          <el-select
            v-model="qualityFilter"
            autocomplete="new-password"
            clearable
            value-on-clear=""
            :placeholder="$t('common.all')"
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option value="missing" :label="$t('websiteConfig.catalog.filters.qualityMissing')" />
            <el-option value="expired" :label="$t('websiteConfig.catalog.filters.qualityExpired')" />
            <el-option value="pending" :label="$t('websiteConfig.catalog.filters.qualityPending')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.filters.checkedOn')">
          <el-date-picker
            v-model="checkedOnFilter"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            :placeholder="$t('websiteConfig.catalog.filters.datePlaceholder')"
          />
        </el-form-item>
      </template>

      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="refreshPage" />
      </template>
    </FilterBar>

    <el-alert
      v-if="priceSortHintVisible"
      type="warning"
      :title="$t('websiteConfig.catalog.filters.sortPriceNeedDayAndSeat')"
      :closable="false"
      show-icon
      class="shrink-0"
    />

    <SectionCard v-if="activeTab !== 'vehicles' && activeTab !== 'knowledge'" fill>
      <FeedbackState
        v-if="error"
        type="error"
        :description="error"
        retryable
        @retry="handleRetry"
      />
      <template v-else-if="activePageReady">
        <div :key="activeGroup" class="flex-1 min-h-0 overflow-hidden">
          <WebsiteConfigCities
            v-if="activeGroup === 'cities'"
            ref="editor"
            :rows="(catalogResult?.list ?? []) as CatalogRow<WebsiteCity, CatalogCityProfile>[]"
            v-bind="editorProps"
          />
          <WebsiteCatalogPlaces
            v-else-if="activeGroup === 'places'"
            ref="editor"
            :rows="(catalogResult?.list ?? []) as CatalogRow<CatalogPlace>[]"
            v-bind="editorProps"
          />
          <WebsiteConfigAttractions
            v-else-if="activeGroup === 'attractions'"
            ref="editor"
            :attraction-id="attractionId"
            :source-version="sourceVersion"
            :rows="(catalogResult?.list ?? []) as CatalogRow<WebsiteAttraction, CatalogAttractionProfile>[]"
            :active-day="openDay || undefined"
            v-bind="editorProps"
          />
          <WebsiteConfigHotels
            v-else-if="activeGroup === 'hotels'"
            ref="editor"
            :filtered="Object.keys(appliedFilters).length > 0"
            :rows="(catalogResult?.list ?? []) as CatalogRow<WebsiteConfigHotel, CatalogHotelProfile>[]"
            v-bind="editorProps"
          />
          <WebsiteConfigRoutes
            v-else-if="activeGroup === 'routes'"
            ref="editor"
            :rows="(catalogResult?.list ?? []) as CatalogRow<WebsiteRoute, CatalogRouteProfile>[]"
            v-bind="editorProps"
            @view-trains="openTrainsByLink"
          />
          <WebsiteCatalogJourneys
            v-else-if="activeGroup === 'journeys'"
            ref="editor"
            :rows="(catalogResult?.list ?? []) as CatalogRow<CatalogJourney>[]"
            v-bind="editorProps"
            @view-trains="openTrainsByLink"
          />
          <WebsiteCatalogTrains
            v-else-if="activeGroup === 'trains'"
            ref="editor"
            :rows="(catalogResult?.list ?? []) as CatalogRow<CatalogTrain>[]"
            :default-link-id="linkId || undefined"
            :default-link-source="trainLinkSource"
            v-bind="editorProps"
          />
          <WebsiteConfigPatterns
            v-else-if="activeGroup === 'patterns'"
            ref="editor"
            :rows="(configResult?.list ?? []) as WebsitePattern[]"
            v-bind="editorProps"
          />
          <WebsiteConfigSkeletons
            v-else-if="activeGroup === 'skeletons'"
            ref="editor"
            :rows="(configResult?.list ?? []) as WebsiteSkeleton[]"
            v-bind="editorProps"
          />
          <WebsiteConfigTemplates
            v-else-if="activeGroup === 'templates'"
            ref="editor"
            :rows="(configResult?.list ?? []) as WebsiteTemplate[]"
            v-bind="editorProps"
          />
        </div>
        <Pagination
          v-model:page="page"
          v-model:limit="pageSize"
          :total="activeTotal"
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
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import FeedbackState from "@/components/FeedbackState/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import {
  isWebsiteVersionConflict,
  websiteErrorMessage,
  websiteService,
} from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type {
  CatalogAttractionProfile,
  CatalogCityProfile,
  CatalogGroup,
  CatalogHotelProfile,
  CatalogJourney,
  CatalogListQuery,
  CatalogPage,
  CatalogPlace,
  CatalogPlaceType,
  CatalogProfile,
  CatalogQualityFilter,
  CatalogRouteProfile,
  CatalogRow,
  CatalogTrain,
  CatalogTrainService,
  CatalogTrainSort,
  CatalogTravelMode,
  ConfigStatus,
  TransportMode,
  WebsiteAttraction,
  WebsiteBusinessUnit,
  WebsiteCity,
  WebsiteConfigEditorProps,
  WebsiteConfigGroup,
  WebsiteConfigHotel,
  WebsiteConfigPage,
  WebsitePattern,
  WebsiteResourceGroup,
  WebsiteResourceRecord,
  WebsiteRoute,
  WebsiteSkeleton,
  WebsiteTemplate,
} from "@/types/website";
import { recordClientOperation } from "@/utils/client-operation-log";
import { formatDeleteLabel } from "@/utils/delete-confirmation";
import { hasUserPermission } from "@/utils/permission";
import { TRANSPORT_OPTIONS } from "@/views/website-inquiries/options";
import {
  CATALOG_GROUPS,
  CATALOG_PLACE_TYPES,
  CATALOG_TRAIN_SERVICES,
  CATALOG_TRAVEL_MODES,
} from "./catalog-utils";
import CatalogSeatSelect from "./components/CatalogSeatSelect.vue";
import WebsiteCatalogJourneys from "./components/WebsiteCatalogJourneys.vue";
import WebsiteCatalogPlaces from "./components/WebsiteCatalogPlaces.vue";
import WebsiteCatalogSelect from "./components/WebsiteCatalogSelect.vue";
import WebsiteCatalogTrains from "./components/WebsiteCatalogTrains.vue";
import WebsiteConfigAttractions from "./components/WebsiteConfigAttractions.vue";
import WebsiteConfigCities from "./components/WebsiteConfigCities.vue";
import WebsiteConfigHotels from "./components/WebsiteConfigHotels.vue";
import WebsiteConfigPatterns from "./components/WebsiteConfigPatterns.vue";
import WebsiteConfigRoutes from "./components/WebsiteConfigRoutes.vue";
import WebsiteConfigSelect from "./components/WebsiteConfigSelect.vue";
import WebsiteConfigSkeletons from "./components/WebsiteConfigSkeletons.vue";
import WebsiteConfigTemplates from "./components/WebsiteConfigTemplates.vue";
import WebsiteKnowledgePanel from "./components/WebsiteKnowledgePanel.vue";
import WebsiteVehicles from "./components/WebsiteVehicles.vue";

defineOptions({ name: "WebsiteResources" });

type PageTab = WebsiteConfigGroup | "places" | "trains" | "vehicles" | "knowledge";
type KnowledgeSubView = "live" | "mine" | "review" | "imports";

const VALID_TABS: readonly PageTab[] = [
  "cities",
  "places",
  "attractions",
  "hotels",
  "routes",
  "trains",
  "patterns",
  "skeletons",
  "templates",
  "vehicles",
  "knowledge",
];
const VALID_KNOWLEDGE_VIEWS: readonly KnowledgeSubView[] = ["live", "mine", "review", "imports"];

const user = useUserStore();
const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const BUSINESS_UNIT: WebsiteBusinessUnit = "website";
const canViewKnowledge = computed(() => hasUserPermission(user.userInfo, "website:knowledge:list"));
const knowledgeEntryId = computed(() =>
  typeof route.query.entryId === "string" ? route.query.entryId : undefined,
);
const attractionId = computed(() =>
  typeof route.query.attractionId === "string" ? route.query.attractionId : undefined,
);
const sourceVersion = computed(() =>
  typeof route.query.sourceVersion === "string" ? Number(route.query.sourceVersion) : undefined,
);

function parseTab(raw: unknown): PageTab | undefined {
  if (typeof raw !== "string" || !(VALID_TABS as readonly string[]).includes(raw)) return undefined;
  if (raw === "knowledge" && !canViewKnowledge.value) return undefined;
  return raw as PageTab;
}

function parseRouteSubTab(raw: unknown): "routes" | "journeys" {
  return raw === "journeys" ? "journeys" : "routes";
}

function parseKnowledgeView(raw: unknown): KnowledgeSubView {
  if (typeof raw === "string" && (VALID_KNOWLEDGE_VIEWS as readonly string[]).includes(raw)) {
    return raw as KnowledgeSubView;
  }
  return "live";
}

const initialTab = parseTab(route.query.tab) ?? "cities";
const activeTab = ref<PageTab>(initialTab);
const routeSubTab = ref<"routes" | "journeys">(
  initialTab === "routes" ? parseRouteSubTab(route.query.view) : "routes",
);
const knowledgeSubView = ref<KnowledgeSubView>(
  initialTab === "knowledge" ? parseKnowledgeView(route.query.view) : "live",
);
const editor = ref<{ openCreate: () => void; canCreate?: boolean }>();

const activeGroup = computed<WebsiteResourceGroup | undefined>(() => {
  if (activeTab.value === "vehicles" || activeTab.value === "knowledge") return undefined;
  if (activeTab.value === "routes") return routeSubTab.value;
  return activeTab.value;
});

const isCatalogGroup = computed(() => (
  Boolean(activeGroup.value && (CATALOG_GROUPS as readonly string[]).includes(activeGroup.value))
));

const createLabel = computed(() => {
  if (activeTab.value === "vehicles") return "vehicleGallery.create";
  if (activeGroup.value === "cities") return "city.create";
  if (activeGroup.value === "places") return "websiteConfig.catalog.places.create";
  if (activeGroup.value === "journeys") return "websiteConfig.catalog.journeys.create";
  if (activeGroup.value === "trains") return "websiteConfig.catalog.trains.create";
  return `websiteConfig.${activeGroup.value}.create`;
});

const keywordPlaceholder = computed(() => {
  if (activeGroup.value === "places") return "websiteConfig.catalog.places.searchPlaceholder";
  if (activeGroup.value === "journeys") return "websiteConfig.catalog.journeys.searchPlaceholder";
  if (activeGroup.value === "trains") return "websiteConfig.catalog.trains.searchPlaceholder";
  if (activeGroup.value === "routes") return "websiteReport.routeSearch";
  return "websiteConfig.searchPlaceholder";
});

const catalogResult = ref<CatalogPage<WebsiteResourceRecord, CatalogProfile>>();
const configResult = ref<WebsiteConfigPage>();
const page = ref(1);
const pageSize = ref(20);

const initialKeyword = typeof route.query.keyword === "string" ? route.query.keyword.trim() : "";
const keyword = ref(initialKeyword);
const cityId = ref("");
const placeType = ref<CatalogPlaceType | "">("");
const chargeable = ref<"" | "true" | "false">("");
const openDay = ref("");
const parentId = ref("");
const fromCityId = ref("");
const toCityId = ref("");
const fromTargetKind = ref<"places" | "attractions" | "hotels">("places");
const toTargetKind = ref<"places" | "attractions" | "hotels">("places");
const fromId = ref("");
const toId = ref("");
const routeMode = ref<TransportMode | "">("");
const journeyMode = ref<CatalogTravelMode | "">("");
const linkId = ref("");
const trainLinkFilterLabel = ref("");
const trainLinkSource = ref<"routes" | "journeys">("routes");
const trainDay = ref("");
const trainSeat = ref("");
const trainService = ref<CatalogTrainService | "">("");
const departureFrom = ref("");
const departureTo = ref("");
const arrivalFrom = ref("");
const arrivalTo = ref("");
const trainSort = ref<CatalogTrainSort | "">("");
const trainOrder = ref<"asc" | "desc">("asc");
const statusFilter = ref<ConfigStatus | "">("");
const qualityFilter = ref<CatalogQualityFilter | "">("");
const checkedOnFilter = ref("");
const filterLabels = ref<Record<string, string>>({});

const hasCityFilter = computed(() => (
  Boolean(activeGroup.value && ["places", "attractions", "hotels", "patterns"].includes(activeGroup.value))
));

const priceSortHintVisible = computed(() => (
  activeGroup.value === "trains" && trainSort.value === "price" && (!trainDay.value || !trainSeat.value.trim())
));

function validClock(value: string) {
  return /^\d{2}:\d{2}$/.test(value.trim()) ? value.trim() : undefined;
}

type AppliedFilters = Omit<CatalogListQuery, "businessUnit" | "page" | "pageSize" | "version" | "view">;

const searchFilters = computed<AppliedFilters>(() => {
  const group = activeGroup.value;
  if (!group) return {};
  const filters: AppliedFilters = {};
  if (keyword.value.trim()) filters.keyword = keyword.value.trim();
  if (hasCityFilter.value && cityId.value) filters.cityId = cityId.value;
  if (isCatalogGroup.value) {
    if (statusFilter.value) filters.status = statusFilter.value;
    if (qualityFilter.value) filters.quality = qualityFilter.value;
    if (checkedOnFilter.value) filters.checkedOn = checkedOnFilter.value;
  }
  if (group === "places" && placeType.value) {
    filters.type = placeType.value;
  }
  if (group === "attractions") {
    if (chargeable.value) filters.chargeable = chargeable.value;
    if (openDay.value) filters.day = openDay.value;
    if (parentId.value) filters.parentId = parentId.value;
  }
  if (group === "routes") {
    if (fromCityId.value) filters.fromCityId = fromCityId.value;
    if (toCityId.value) filters.toCityId = toCityId.value;
    if (routeMode.value) filters.mode = routeMode.value;
  }
  if (group === "journeys") {
    if (fromCityId.value) filters.fromCityId = fromCityId.value;
    if (toCityId.value) filters.toCityId = toCityId.value;
    if (fromId.value) filters.fromId = fromId.value;
    if (toId.value) filters.toId = toId.value;
    if (journeyMode.value) filters.mode = journeyMode.value;
    if (linkId.value) filters.linkId = linkId.value;
  }
  if (group === "trains") {
    if (fromCityId.value) filters.fromCityId = fromCityId.value;
    if (toCityId.value) filters.toCityId = toCityId.value;
    if (fromId.value) filters.fromId = fromId.value;
    if (toId.value) filters.toId = toId.value;
    if (linkId.value) filters.linkId = linkId.value;
    if (trainDay.value) filters.day = trainDay.value;
    if (trainSeat.value.trim()) filters.seat = trainSeat.value.trim();
    if (trainService.value) filters.service = trainService.value;
    const depFrom = validClock(departureFrom.value);
    const depTo = validClock(departureTo.value);
    const arrFrom = validClock(arrivalFrom.value);
    const arrTo = validClock(arrivalTo.value);
    if (depFrom) filters.departureFrom = depFrom;
    if (depTo) filters.departureTo = depTo;
    if (arrFrom) filters.arrivalFrom = arrFrom;
    if (arrTo) filters.arrivalTo = arrTo;
    if (trainSort.value && (trainSort.value !== "price" || (trainDay.value && trainSeat.value.trim()))) {
      filters.sort = trainSort.value;
      filters.order = trainOrder.value;
    }
  }
  return filters;
});

const appliedFilters = ref<AppliedFilters>({});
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
watch(fromTargetKind, () => { fromId.value = ""; });
watch(toTargetKind, () => { toId.value = ""; });

function clearSearch(preserveTrainLink = false) {
  keyword.value = "";
  cityId.value = "";
  placeType.value = "";
  chargeable.value = "";
  openDay.value = "";
  parentId.value = "";
  fromCityId.value = "";
  toCityId.value = "";
  fromTargetKind.value = "places";
  toTargetKind.value = "places";
  fromId.value = "";
  toId.value = "";
  routeMode.value = "";
  journeyMode.value = "";
  if (!preserveTrainLink) {
    linkId.value = "";
    trainLinkFilterLabel.value = "";
  }
  trainDay.value = "";
  trainSeat.value = "";
  trainService.value = "";
  departureFrom.value = "";
  departureTo.value = "";
  arrivalFrom.value = "";
  arrivalTo.value = "";
  trainSort.value = "";
  trainOrder.value = "asc";
  statusFilter.value = "";
  qualityFilter.value = "";
  checkedOnFilter.value = "";
}

function resetSearch() {
  clearSearch();
  appliedFilters.value = {};
  page.value = 1;
  void refreshPage();
}

function clearTrainLinkFilter() {
  linkId.value = "";
  trainLinkFilterLabel.value = "";
  appliedFilters.value = { ...searchFilters.value };
  page.value = 1;
  void refreshPage();
}

let skipNextReset = Boolean(initialKeyword);
let syncingFromRoute = false;

function syncRouteQuery(tabChanged = false) {
  if (syncingFromRoute) return;
  const nextTab = activeTab.value;
  const nextView =
    nextTab === "knowledge"
      ? (knowledgeSubView.value === "live" ? undefined : knowledgeSubView.value)
      : nextTab === "routes"
        ? (routeSubTab.value === "journeys" ? "journeys" : undefined)
        : undefined;

  const currentTab = typeof route.query.tab === "string" ? route.query.tab : undefined;
  const currentView = typeof route.query.view === "string" ? route.query.view : undefined;
  const keepEntryId = nextTab === "knowledge" && !nextView && !tabChanged;
  const keepAttractionId = nextTab === "attractions" && !tabChanged;
  const keepKeyword = !tabChanged;

  const changed =
    currentTab !== nextTab ||
    currentView !== nextView ||
    (!keepEntryId && route.query.entryId !== undefined) ||
    (!keepAttractionId && route.query.attractionId !== undefined) ||
    (!keepKeyword && route.query.keyword !== undefined);
  if (!changed) return;

  const nextQuery: Record<string, string | undefined> = {
    ...Object.fromEntries(
      Object.entries(route.query).map(([k, v]) => [k, Array.isArray(v) ? (v[0] ?? undefined) : (v ?? undefined)]),
    ),
    tab: nextTab,
    view: nextView,
    ...(keepEntryId ? {} : { entryId: undefined }),
    ...(keepAttractionId ? {} : { attractionId: undefined }),
    ...(keepEntryId || keepAttractionId ? {} : { sourceVersion: undefined }),
    ...(keepKeyword ? {} : { keyword: undefined }),
  };
  void router.replace({ query: nextQuery });
}
function openTrainsByLink(payload: { id: string; label: string }) {
  clearSearch(true);
  trainLinkSource.value = activeGroup.value === "journeys" ? "journeys" : "routes";
  linkId.value = payload.id;
  trainLinkFilterLabel.value = payload.label;
  filterLabels.value[payload.id] = payload.label;
  skipNextReset = true;
  activeTab.value = "trains";
}

function handleTabChange() {
  recordClientOperation({ page: "WebsiteResources", action: "tab", result: "success" });
}

function handleRetry() {
  recordClientOperation({ page: "WebsiteResources", action: "retry", result: "success" });
  void refreshPage();
}

const loading = ref(false);
const confirming = ref(false);
const writing = ref(false);
const saving = computed(() => confirming.value || writing.value);
const error = ref("");
const editable = computed(() => hasUserPermission(user.userInfo, "website:config:update"));

const activeVersion = computed(() => (
  isCatalogGroup.value ? catalogResult.value?.version : configResult.value?.version
));

const activeReferences = computed(() => (
  isCatalogGroup.value ? (catalogResult.value?.references ?? {}) : (configResult.value?.references ?? {})
));

const activePageReady = computed(() => (
  isCatalogGroup.value ? Boolean(catalogResult.value) : Boolean(configResult.value)
));

const activeTotal = computed(() => (
  isCatalogGroup.value ? (catalogResult.value?.total ?? 0) : (configResult.value?.total ?? 0)
));

const canCreate = computed(() => editable.value && !saving.value && !loading.value && !!editor.value
  && (activeTab.value === "vehicles" ? editor.value.canCreate === true : !error.value && activePageReady.value));

function openCreate() {
  if (canCreate.value) editor.value?.openCreate();
}

const editorProps = computed<WebsiteConfigEditorProps>(() => ({
  version: activeVersion.value ?? 0,
  businessUnit: BUSINESS_UNIT,
  references: activeReferences.value,
  editable: editable.value,
  saving: saving.value,
  saveRecord,
  deleteRecord,
}));

let requestId = 0;

async function loadPage() {
  const current = ++requestId;
  const group = activeGroup.value;
  if (!group) {
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    if ((CATALOG_GROUPS as readonly string[]).includes(group)) {
      const data = await websiteService.catalogRecords<WebsiteResourceRecord, CatalogProfile>(
        group as CatalogGroup,
        {
          businessUnit: BUSINESS_UNIT,
          page: page.value,
          pageSize: pageSize.value,
          ...appliedFilters.value,
        },
      );
      if (current !== requestId) return;
      const lastPage = Math.max(1, Math.ceil(data.total / pageSize.value));
      if (page.value > lastPage) {
        page.value = lastPage;
        await loadPage();
        return;
      }
      catalogResult.value = data;
    } else {
      const data = await websiteService.configRecords(group as WebsiteConfigGroup, {
        businessUnit: BUSINESS_UNIT,
        page: page.value,
        pageSize: pageSize.value,
        ...(appliedFilters.value.keyword ? { keyword: appliedFilters.value.keyword } : {}),
        ...(appliedFilters.value.cityId ? { cityId: appliedFilters.value.cityId } : {}),
      });
      if (current !== requestId) return;
      const lastPage = Math.max(1, Math.ceil(data.total / pageSize.value));
      if (page.value > lastPage) {
        page.value = lastPage;
        await loadPage();
        return;
      }
      configResult.value = data;
    }
  } catch (cause) {
    if (current === requestId) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === requestId) loading.value = false;
  }
}

async function refreshPage() {
  if (!saving.value) await loadPage();
}

async function saveRecord(
  record: WebsiteResourceRecord,
  isNew: boolean,
  profile?: CatalogProfile,
): Promise<boolean> {
  const group = activeGroup.value;
  const version = activeVersion.value;
  if (!group || version === undefined || !editable.value || loading.value || saving.value) return false;
  writing.value = true;
  try {
    if (isNew) {
      await websiteService.createConfigRecord(group, version, record, BUSINESS_UNIT, profile);
    } else {
      await websiteService.updateConfigRecord(group, version, record, BUSINESS_UNIT, profile);
    }
    ElMessage.success(t("common.saveSuccess"));
    await loadPage();
    return true;
  } catch (cause) {
    if (isWebsiteVersionConflict(cause)) {
      ElMessage.error(t("websiteConfig.catalog.conflictReload"));
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
    return false;
  } finally {
    writing.value = false;
  }
}

async function deleteRecord(id: string): Promise<boolean> {
  const group = activeGroup.value;
  const version = activeVersion.value;
  if (!group || version === undefined || !editable.value || loading.value || saving.value) return false;
  const references = activeReferences.value;
  const record = isCatalogGroup.value
    ? catalogResult.value?.list.find((item) => item.record.id === id)?.record
    : configResult.value?.list.find((item) => item.id === id);
  if (!record) return false;

  const type = group === "journeys"
    ? t("websiteConfig.catalog.routeSubTabs.journeys")
    : t(`websiteConfig.tabs.${group}`);
  let title: string;
  let reference: string | undefined;
  if ("code" in record) {
    title = record.name;
    reference = record.code;
  } else if ("number" in record) {
    title = record.number;
    const from = references[record.fromStationId];
    const to = references[record.toStationId];
    if (from && to) reference = `${from} → ${to}`;
  } else if ("from" in record && "to" in record) {
    title = record.nameZh || record.nameEn || "";
    const from = references[record.from.cityId];
    const to = references[record.to.cityId];
    if (from && to) reference = `${from} → ${to}`;
  } else {
    title = record.nameZh || record.nameEn;
    if ("cityId" in record) reference = references[record.cityId];
    else if ("fromCityId" in record) {
      const from = references[record.fromCityId];
      const to = references[record.toCityId];
      if (from && to) reference = `${from} → ${to}`;
    }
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
    if (isWebsiteVersionConflict(cause)) {
      ElMessage.error(t("websiteConfig.catalog.conflictReload"));
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
    return false;
  } finally {
    writing.value = false;
  }
}

watch([activeTab, routeSubTab], ([nextTab], prev) => {
  if (skipNextReset) {
    skipNextReset = false;
    appliedFilters.value = { ...searchFilters.value };
  } else {
    clearSearch();
    appliedFilters.value = {};
    filterLabels.value = {};
  }
  if (prev?.[0] !== undefined) {
    syncRouteQuery(nextTab !== prev[0]);
  }
  page.value = 1;
  catalogResult.value = undefined;
  configResult.value = undefined;
  void loadPage();
}, { immediate: true });

watch(knowledgeSubView, () => {
  if (activeTab.value === "knowledge") {
    syncRouteQuery(false);
  }
});

watch(
  () => [route.query.tab, route.query.view, route.query.keyword] as const,
  ([tabParam, viewParam, kwParam]) => {
    const nextTab = parseTab(tabParam) ?? "cities";
    syncingFromRoute = true;
    try {
      if (activeTab.value !== nextTab) {
        activeTab.value = nextTab;
      }
      if (nextTab === "routes") {
        const nextRouteSub = parseRouteSubTab(viewParam);
        if (routeSubTab.value !== nextRouteSub) {
          routeSubTab.value = nextRouteSub;
        }
      } else if (nextTab === "knowledge") {
        const nextKnowledgeView = parseKnowledgeView(viewParam);
        if (knowledgeSubView.value !== nextKnowledgeView) {
          knowledgeSubView.value = nextKnowledgeView;
        }
      }
      if (typeof kwParam === "string" && kwParam.trim()) {
        keyword.value = kwParam.trim();
      }
    } finally {
      syncingFromRoute = false;
    }
  },
);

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
