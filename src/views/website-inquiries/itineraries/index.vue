<template>
  <PageShell
    v-loading="loading || saving"
    :fill="false"
    :inert="loading || saving"
    class="website-itinerary-page"
  >
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    />
    <template v-if="inquiry">
      <ItineraryWorkspaceLayout
        ref="workspaceLayout"
        :accent="LYNXTOUR_ACCENT"
        :stripe="LYNXTOUR_GOLD"
        :days="plan && config ? dayEntries : []"
        :reset-key="plan?.id"
        :can-add="editable && !saving && (plan?.days.length ?? 0) < maxDays"
        :reorder-label="$t('websiteItineraryUi.organizeItinerary')"
        :day-view-label="plan?.businessUnit === 'website' ? $t('websiteItineraryUi.viewDay') : undefined"
        @expand="(id) => dayCards.get(id)?.expand()"
        @view-day="openDayArrangements"
        @add="addDay"
        @reorder="isReorderDialogVisible = true"
      >
        <template #header="{ collapsed }">
          <SectionCard class="website-itinerary-page__overview">
            <el-page-header @back="openUserPage(router, '/website-inquiries')">
              <template #content>
                <div class="flex flex-wrap items-center gap-3">
                  <el-tag>{{ $t("websiteWorkspace.businessLabel") }}</el-tag>
                  <el-select
                    autocomplete="new-password"
                    :model-value="plan?.id"
                    :placeholder="$t('websiteWorkspace.selectItinerary')"
                    class="w-[min(380px,60vw)]!"
                    @change="selectPlan"
                  >
                    <el-option
                      v-for="record in plans"
                      :key="record.id"
                      :value="record.id"
                      :label="`${record.title} (${$t(record.status === 'draft' ? 'itinerary.statuses.draft' : 'itinerary.statuses.quoted')}${record.customerConfirmed ? ` - ${$t('tripCard.customerConfirmedBadge')}` : ''})`"
                    />
                  </el-select>
                </div>
              </template>
              <template #extra>
                <InquiryMessagePreview v-if="inquiry.requirements" :key="inquiry.id" :text="inquiry.requirements" />
                <el-button v-if="canCreate" type="primary" @click="create">
                  {{ $t("common.create") }}
                </el-button>
              </template>
            </el-page-header>
            <div v-show="!collapsed" class="flow-root">
              <div
                v-if="plan"
                class="flex flex-wrap items-center justify-between gap-3 mt-3 py-3 [border-top:1px_solid_var(--divider-color)] [border-bottom:1px_solid_var(--divider-color)]"
              >
                <div class="min-w-0 flex flex-wrap items-center gap-2">
                  <h2 class="m-0 text-[16px] font-600 text-strong break-words">
                    {{ plan.title }}
                  </h2>
                  <span v-if="plan.serviceDates" class="text-sm text-muted">
                    {{ $t("websiteWorkspace.serviceDatesWithCount", {
                      dates: serviceDateRanges(plan.serviceDates).join($t("websiteInquiry.listSeparator")),
                      count: plan.serviceDates.length,
                    }) }}
                  </span>
                  <span v-else-if="plan.startDate" class="text-sm text-muted">
                    {{ plan.startDate }}
                  </span>
                  <el-tag v-if="plan.pax !== null" size="small" effect="plain">
                    {{ plan.pax }} PAX
                  </el-tag>
                </div>
                <div class="flex flex-wrap items-center gap-[10px]">
                  <el-tag :type="plan.status === 'draft' ? 'info' : 'success'">
                    {{ $t(plan.status === "draft" ? "itinerary.statuses.draft" : "itinerary.pdfGenerated") }}
                  </el-tag>
                  <el-tag v-if="plan.customerConfirmed" type="success" effect="dark">
                    {{ $t("tripCard.customerConfirmedBadge") }}
                  </el-tag>
                  <el-tag v-if="dirty" type="warning">
                    {{ $t("websiteWorkspace.unsavedChanges") }}
                  </el-tag>
                  <span
                    v-if="currentConfig && plan.configVersion !== currentConfig.version"
                    class="text-sm text-muted"
                  >
                    {{
                      $t("websiteWorkspace.configVersions", {
                        used: plan.configVersion,
                        current: currentConfig?.version,
                      })
                    }}
                  </span>
                  <el-button v-if="editable" class="ml-0!" @click="isBasicsDialogVisible = true">
                    {{ $t("itinerary.editItinerary") }}
                  </el-button>
                  <el-button
                    v-if="editable && plan.configVersion !== currentConfig?.version"
                    class="ml-0!"
                    @click="useCurrentConfig"
                  >
                    {{ $t("websiteWorkspace.useCurrentConfig") }}
                  </el-button>
                  <el-button v-if="canCreate && plan.status === 'quoted'" class="ml-0!" @click="copy">
                    {{ $t("websiteWorkspace.copyToEdit") }}
                  </el-button>
                </div>
              </div>
              <div class="grid grid-cols-4 gap-x-[18px] gap-y-2 mt-3 text-sm max-[1100px]:grid-cols-2 max-[650px]:grid-cols-1">
                <span class="flex flex-wrap items-center gap-[6px]">
                  <small class="text-muted">{{ $t("websiteInquiry.systemCode") }}</small>
                  {{ inquiry.code }}
                  <el-tag size="small" effect="plain">{{ $t(`inquiry.statuses.${inquiry.status}`) }}</el-tag>
                </span>
                <span class="flex gap-[6px]">
                  <small class="shrink-0 text-muted">{{ $t("websiteInquiry.customerName") }}</small>
                  {{ inquiry.customerName }}
                </span>
                <span class="flex gap-[6px]">
                  <small class="shrink-0 text-muted">{{ $t("inquiry.owner") }}</small>
                  {{ inquiry.owner }}
                </span>
                <span class="flex gap-[6px]">
                  <small class="shrink-0 text-muted">{{ $t("inquiry.plannedDays") }}</small>
                  {{ $t("websiteInquiry.dayCount", { days: inquiry.plannedDays }) }}
                </span>
                <span v-if="inquiry.serviceDates" class="flex gap-[6px] col-span-full">
                  <small class="shrink-0 text-muted">{{ $t("websiteInquiry.serviceDates.label") }}</small>
                  {{ serviceDateRanges(inquiry.serviceDates).join($t("websiteInquiry.listSeparator")) }}
                </span>
              </div>
            </div>
          </SectionCard>
        </template>

        <template #notice>
          <template v-if="plan && config">
            <el-alert
              v-if="!config.cities.length"
              :title="$t('websiteWorkspace.noCityConfig')"
              type="info"
              :closable="false"
            />
            <el-alert
              v-if="plan.configVersion !== currentConfig?.version && plan.status === 'draft'"
              :title="$t('websiteWorkspace.historicalConfigWarning')"
              type="warning"
              :closable="false"
            />
            <el-alert
              v-if="editable && datesMismatch"
              type="warning"
              :closable="false"
              :title="$t('websiteWorkspace.rescheduleNotice')"
            >
              <el-button
                type="primary"
                size="small"
                class="mt-2"
                @click="openReschedule"
              >
                {{ $t("websiteWorkspace.reviewReschedule") }}
              </el-button>
            </el-alert>
            <el-alert
              v-if="reorderIssues.length"
              type="warning"
              :title="$t('itineraryWorkspace.issuesTitle')"
              @close="reorderIssues = []"
            >
              <ul class="m-0 pl-4">
                <li v-for="(issue, issueIndex) in reorderIssues" :key="issueIndex">
                  {{ $t(issue.key, issue.params ?? {}) }}
                  <el-button
                    v-if="issue.dayId"
                    link
                    class="align-baseline!"
                    type="primary"
                    @click="workspaceLayout?.scrollToDay(issue.dayId)"
                  >
                    {{ $t("itineraryWorkspace.locate") }}
                  </el-button>
                </li>
              </ul>
            </el-alert>
            <div v-if="editable" class="flex flex-wrap items-center justify-between gap-3 min-h-[48px]">
              <div class="flex flex-wrap gap-3">
                <el-select
                  v-model="skeletonId"
                  autocomplete="new-password"
                  filterable
                  clearable
                  :placeholder="$t('websiteWorkspace.selectSkeleton')"
                  class="w-[min(300px,75vw)]!"
                >
                  <el-option
                    v-for="skeleton in availableSkeletons"
                    :key="skeleton.id"
                    :value="skeleton.id"
                    :label="
                      $t('websiteWorkspace.skeletonLabel', {
                        name: locale === 'en' ? skeleton.nameEn : skeleton.nameZh,
                        days: skeleton.days.length,
                      })
                    "
                  />
                </el-select>
                <el-button
                  :disabled="!availableSkeletons.some(skeleton => skeleton.id === skeletonId) || dirty || plan.configVersion !== currentConfig?.version"
                  @click="generate"
                >
                  {{ $t("websiteWorkspace.generateDraft") }}
                </el-button>
                <el-button
                  :disabled="!config.cities.length || plan.days.length >= maxDays"
                  class="ml-0!"
                  @click="addDay"
                >
                  {{ $t("itineraryWorkspace.addDay") }}
                </el-button>
                <span v-if="plan.serviceDates && plan.days.length >= maxDays" class="self-center text-sm text-muted">
                  {{ $t("websiteWorkspace.serviceDatesFull", { days: maxDays }) }}
                </span>
              </div>
            </div>
          </template>
        </template>

        <template #day="{ index }">
          <WebsiteDayCard
            v-if="plan && config && plan.days[index]"
            :ref="(card) => setDayCard(plan!.days[index]!.id, card)"
            :nightly="plan.hotelPricingMode === 'nightly'"
            :day="plan.days[index]"
            :sequence="boardDay(plan.days[index]).groups[0]?.items.filter(item => !item.placeholder)"
            :config="config"
            :selectable-city-ids="selectableCityIds"
            :editable="editable"
            :saving="saving"
            :date="serviceDayDate(plan, plan.days[index]!.dayNumber)"
            :airport-transfers="airportTransferOptions(plan, plan.days[index])"
            :business-unit="plan.businessUnit"
            :last="plan.serviceDates ? !isConsecutiveServiceDay(plan.serviceDates, plan.days[index]!.dayNumber + 1) : index === plan.days.length - 1"
            @update:day="plan.days.splice(index, 1, $event)"
            @open-resource="selection => openResource(index, selection)"
            @insert-resource="(kind, afterId) => openInsertResource(index, kind, afterId)"
            @remove-item="(id, name) => removeItem(plan!.days[index]!.id, id, name)"
          />
        </template>

        <template #empty>
          <SectionCard v-if="plan && config">
            <FeedbackState :title="$t('websiteWorkspace.noDays')" />
          </SectionCard>
          <SectionCard v-else>
            <FeedbackState :title="$t('websiteWorkspace.noItineraries')" />
          </SectionCard>
        </template>

        <template #footer>
          <ItineraryWorkspaceFooter v-if="plan && config">
            <template #summary>
              {{ $t("websiteWorkspace.plannedDaysSummary", { days: plan.duration }) }}
            </template>
            <el-button v-if="editable" :disabled="!dirty || saving" @click="reset">
              {{ $t("websiteWorkspace.cancelChanges") }}
            </el-button>
            <el-button
              v-if="editable"
              :loading="saving"
              class="ml-0!"
              @click="save"
            >
              {{ $t("websiteWorkspace.saveDraft") }}
            </el-button>
            <el-button class="ml-0!" @click="isVehiclePricesDialogVisible = true">
              {{ $t("websiteItineraryUi.packagePriceTitle") }}
            </el-button>
            <el-button
              type="primary"
              :disabled="dirty || saving"
              class="ml-0!"
              @click="openPreview"
            >
              {{
                $t(
                  plan.status === "quoted"
                    ? "websiteWorkspace.viewFrozenQuotation"
                    : "websiteWorkspace.validateAndPreview",
                )
              }}
            </el-button>
          </ItineraryWorkspaceFooter>
        </template>
      </ItineraryWorkspaceLayout>

      <WebsiteItineraryBasics
        v-if="plan && editable"
        v-model="isBasicsDialogVisible"
        :plan="plan"
        @submit="Object.assign(plan, $event)"
      />
      <template v-if="plan && config">
        <WebsiteDayArrangementsDialog
          :model-value="Boolean(arrangementsDay)"
          :day="arrangementsDay"
          :date="arrangementsDay ? serviceDayDate(plan, arrangementsDay.dayNumber) : null"
          :route="arrangementsDay ? dayRoute(arrangementsDay) : ''"
          :config="config"
          :selectable-city-ids="selectableCityIds"
          :airport-transfers="airportTransferOptions(plan, arrangementsDay)"
          :nightly="plan.hotelPricingMode === 'nightly'"
          :editable="editable"
          :saving="saving"
          @update:model-value="closeDayArrangements"
          @closed="handleDayArrangementsClosed"
          @open-resource="(selection) => arrangementsDay && openDayResource(arrangementsDay.id, selection)"
          @remove-item="(id, name) => arrangementsDay && removeItem(arrangementsDay.id, id, name)"
        />
        <WebsiteAttractionDialog
          :model-value="resourceDialog?.kind === 'attraction'"
          :day-label="resourceDayLabel"
          :day="resourceDay"
          :days="plan.days"
          :config="config"
          :selectable-city-ids="selectableCityIds"
          @update:model-value="closeResource"
          @submit="submitAttractions"
        />
        <WebsiteTransportDialog
          :model-value="resourceDialog?.kind === 'transport'"
          :airport-transfers="airportTransferOptions(plan, resourceDay)"
          :day-label="resourceDayLabel"
          :day="resourceDay"
          :config="config"
          :selectable-city-ids="selectableCityIds"
          @update:model-value="closeResource"
          @submit="submitTransport"
        />
        <WebsiteHotelDialog
          :model-value="resourceDialog?.kind === 'hotel'"
          :day-label="resourceDayLabel"
          :day="resourceDay"
          :config="config"
          :selectable-city-ids="selectableCityIds"
          :hotel="resourceHotel"
          :nightly="plan.hotelPricingMode === 'nightly' && (!resourceHotel || resourceHotel.nightlyOnly)"
          :initial-tier="resourceDialog?.kind === 'hotel' ? resourceDialog.tier : undefined"
          @update:model-value="closeResource"
          @submit="submitHotel"
        />
        <WebsiteMealDialog
          :model-value="resourceDialog?.kind === 'meal'"
          :day-label="resourceDayLabel"
          :day="resourceDay"
          :config="config"
          :initial-slot="resourceDialog?.kind === 'meal' ? resourceDialog.slot : 'lunch'"
          @update:model-value="closeResource"
          @submit="submitMeal"
        />
        <WebsiteTransportDialog
          :model-value="Boolean(boardTransport)"
          :day-label="$t('itineraryWorkspace.transfer.copyTag')"
          :config="config"
          :selectable-city-ids="selectableCityIds"
          :leg="boardTransport"
          @update:model-value="(visible) => !visible && closeBoardTransport()"
          @submit="finishBoardTransport"
        />
        <WebsiteVehiclePrices
          v-model="isVehiclePricesDialogVisible"
          v-model:plan="plan"
          :editable="editable"
          :dirty="dirty"
          :attraction-price-total="attractionPriceReference?.total ?? null"
          :config="config"
          @applied="save"
        />
        <WebsiteGuideDialog
          :model-value="resourceDialog?.kind === 'guide'"
          :day-label="resourceDayLabel"
          :day="resourceDay"
          @update:model-value="closeResource"
          @submit="(guide) => resourceDay && Object.assign(resourceDay, guide)"
        />
        <ItineraryReorderDialog
          v-model="isReorderDialogVisible"
          :days="reorderBoardDays"
          :deleted-days="deletedBoardDays"
          :start-date="plan.startDate"
          :service-dates="plan.serviceDates"
          :max-days="maxDays"
          :readonly="!editable || saving"
          transfer
          save-whole-plan
          :pending-changes="isReorderDialogVisible ? pendingChanges : []"
          :compact="plan.businessUnit === 'website'"
          :draft="plan.reorderDraft"
          :create-day="createBoardDay"
          :stash="stashReorder"
          :edit-transport="editBoardTransport"
          :transport-item="transportBoardItem"
          @apply="applyReorder"
        />
        <WebsiteRescheduleDialog
          v-if="editable && inquiry"
          v-model="isRescheduleDialogVisible"
          :plan="plan"
          :dates="inquiry.serviceDates ?? null"
          :start-date="inquiry.startDate"
          :describe-day="dayRoute"
          :apply="reschedule"
          :saving="saving"
        />
      </template>
    </template>
    <WebsiteQuotationPreview
      v-model="previewVisible"
      :preview="preview"
      :print-source="plan?.status === 'draft' ? draftPreview : preview"
      :days="plan?.days ?? []"
      :business-unit="plan?.businessUnit"
      :confirmed="plan?.status === 'quoted'"
      :can-confirm="canConfirm"
      :can-download="canDownload"
      :loading="saving"
      :can-locate-issue="issue => Boolean(previewIssueLocation(issue))"
      @set-no-shopping="setNoShopping"
      @confirm="confirm"
      @print="print"
      @export-word="exportWord"
      @locate-issue="locatePreviewIssue"
    />
  </PageShell>
</template>
<script setup lang="ts">
import { openUserPage } from "@/utils/user-interaction";
import { recordClientOperation } from "@/utils/client-operation-log";
import { computed, markRaw, ref, useTemplateRef, watch } from "vue";
import { Bowl, Location, OfficeBuilding, Service, User, Van } from "@element-plus/icons-vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { usePageTitle } from "@/composables/usePageTitle";
import { ElMessage } from "element-plus";
import PageShell from "@/components/PageShell/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import type { WebsiteDay, WebsiteHotelStay, WebsiteItem, WebsiteLeg, WebsiteMeal, WebsiteValidation } from "@/types/website";
import InquiryMessagePreview from "@/views/inquiries/itineraries/components/InquiryMessagePreview.vue";
import ItineraryWorkspaceLayout from "@/views/inquiries/itineraries/components/ItineraryWorkspaceLayout.vue";
import ItineraryWorkspaceFooter from "@/views/inquiries/itineraries/components/ItineraryWorkspaceFooter.vue";
import ItineraryReorderDialog from "@/views/inquiries/itineraries/components/ItineraryReorderDialog.vue";
import type { DayOrderChange, DayOrderIssue, ReorderBoardDay, ReorderBoardItem } from "@/views/inquiries/itineraries/reorder-board";
import { emptyDay, isHotelBreakfastArranged, isMealArranged, TRANSPORT_OPTIONS } from "../options";
import { reorderWebsiteDays, WEBSITE_BOARD_GROUPS, websiteGuideBoardId } from "./day-order";
import { insertWebsiteEvent, updateWebsiteMeal } from "./event-order";
import { selectableWebsiteCityIds } from "./city-options";
import { useWebsiteWorkspace } from "./useWebsiteWorkspace";
import WebsiteDayCard, { type WebsiteResourceSelection } from "./components/WebsiteDayCard.vue";
import WebsiteDayArrangementsDialog from "./components/WebsiteDayArrangementsDialog.vue";
import WebsiteItineraryBasics from "./components/WebsiteItineraryBasics.vue";
import WebsiteVehiclePrices from "./components/WebsiteVehiclePrices.vue";
import WebsiteQuotationPreview from "./components/WebsiteQuotationPreview.vue";
import WebsiteAttractionDialog from "./components/WebsiteAttractionDialog.vue";
import WebsiteTransportDialog from "./components/WebsiteTransportDialog.vue";
import { transportDescription } from "./transport-route";
import { airportTransferOptions, setTransportLeg } from "./airport-transfers";
import WebsiteHotelDialog from "./components/WebsiteHotelDialog.vue";
import WebsiteMealDialog from "./components/WebsiteMealDialog.vue";
import WebsiteGuideDialog from "./components/WebsiteGuideDialog.vue";
import WebsiteRescheduleDialog from "./components/WebsiteRescheduleDialog.vue";
import { clonePlainData } from "@/utils";
import { isConsecutiveServiceDay, serviceDateRanges, serviceDayDate } from "@/utils/service-dates";
defineOptions({ name: "WebsiteItineraryWorkspace" });
/** 霖熹 Lynxtour 品牌色：酒红（取自 logo #811e21，色相略偏梅红以区别危险红）作主色，金色仅作装饰条。 */
const LYNXTOUR_ACCENT = "#862742";
const LYNXTOUR_GOLD = "#f1b92e";
/** 顺序看板分组图标，与日卡资源按钮一致 */
const BOARD_ICONS = {
  attractions: markRaw(Location),
  legs: markRaw(Van),
  hotels: markRaw(OfficeBuilding),
  meals: markRaw(Bowl),
  services: markRaw(Service),
  guide: markRaw(User),
};
const router = useRouter();
const { t, locale } = useI18n();
const isBasicsDialogVisible = ref(false);
const isReorderDialogVisible = ref(false);
const isVehiclePricesDialogVisible = ref(false);
const isRescheduleDialogVisible = ref(false);
const reorderIssues = ref<DayOrderIssue[]>([]);
const workspaceLayout = useTemplateRef<InstanceType<typeof ItineraryWorkspaceLayout>>("workspaceLayout");
/** 资源弹窗目标：按日 ID 定位，避免弹窗期间日序变化写错日 */
const resourceDialog = ref<WebsiteResourceSelection & {
  dayId: string;
  afterId?: string;
}>();
/** 「查看当天」弹窗目标：按稳定 day.id 定位，不改变主页面浏览位置 */
const arrangementsDayId = ref<string>();
let focusReturnDayId: string | undefined;
const {
  inquiry,
  plans,
  plan,
  config,
  currentConfig,
  attractionPriceReference,
  loading,
  saving,
  error,
  dirty,
  pendingChanges,
  editable,
  canCreate,
  canConfirm,
  canDownload,
  maxDays,
  datesMismatch,
  preview,
  previewVisible,
  draftPreview,
  skeletonId,
  save,
  removeItem,
  create,
  copy,
  reset,
  selectPlan,
  useCurrentConfig,
  generate,
  openPreview,
  setNoShopping,
  previewIssueLocation,
  confirm,
  print,
  exportWord,
  addDay,
  reschedule,
} = useWebsiteWorkspace();
usePageTitle(() =>
  inquiry.value ? t("itineraryWorkspace.pageTitles.website", { name: inquiry.value.customerName }) : "",
);

const selectableCityIds = computed(() => selectableWebsiteCityIds(
  config.value?.cities ?? [],
  inquiry.value?.destinations ?? [],
));
const availableSkeletons = computed(() => config.value?.skeletons.filter((skeleton) =>
  skeleton.status === "enabled" && (!plan.value?.serviceDates || skeleton.days.length === plan.value.serviceDates.length) &&
  skeleton.days.every((day) => selectableCityIds.value.has(day.cityId)),
) ?? []);
const dayEntries = computed(() =>
  (plan.value?.days ?? []).map((day) => ({
    id: day.id,
    label: `D${day.dayNumber}`,
    // 自选服务日存在空档，目录同时标出实际日期。
    summary: [plan.value?.serviceDates?.[day.dayNumber - 1], dayRoute(day)].filter(Boolean).join(" "),
    remark: plan.value?.businessUnit === "website" ? (day.internalRemark?.trim() || undefined) : undefined,
  })),
);
const arrangementsDay = computed(() =>
  plan.value?.businessUnit === "website"
    ? plan.value.days.find((day) => day.id === arrangementsDayId.value)
    : undefined,
);
const resourceDay = computed(() => plan.value?.days.find((day) => day.id === resourceDialog.value?.dayId));
const resourceDayLabel = computed(() => {
  const day = resourceDay.value;
  return day ? [`D${day.dayNumber}`, plan.value?.serviceDates?.[day.dayNumber - 1]].filter(Boolean).join(" ") : "";
});
const resourceHotel = computed(() => {
  const selection = resourceDialog.value;
  return selection?.kind === "hotel" ? resourceDay.value?.hotels.find(hotel => selection.id ? hotel.id === selection.id : !hotel.nightlyOnly && hotel.tier === selection.tier) : undefined;
});
const boardTransport = ref<WebsiteLeg>();
let resolveBoardTransport: ((leg: WebsiteLeg | undefined) => void) | undefined;
function editBoardTransport(leg: WebsiteLeg): Promise<WebsiteLeg | undefined> {
  boardTransport.value = { ...leg };
  return new Promise(resolve => { resolveBoardTransport = resolve; });
}
function closeBoardTransport() {
  resolveBoardTransport?.(undefined);
  resolveBoardTransport = undefined;
  boardTransport.value = undefined;
}
function finishBoardTransport(leg: WebsiteLeg) {
  resolveBoardTransport?.(leg);
  resolveBoardTransport = undefined;
  boardTransport.value = undefined;
}
function transportBoardItem(leg: WebsiteLeg): ReorderBoardItem {
  const { label, detail } = transportDescription(t, {
    from: cityName(leg.fromCityId), to: cityName(leg.toCityId), mode: transportLabel(leg.mode), name: localName(leg),
    pickup: leg.isAirportPickup, dropoff: leg.isAirportDropoff,
  });
  const tags = [leg.isAirportPickup && t("websiteItineraryUi.airportPickup"), leg.isAirportDropoff && t("websiteItineraryUi.airportDropoff")]
    .filter(tag => tag && !detail.includes(tag));
  return {
    id: leg.id,
    label,
    detail: [detail, ...tags].filter(Boolean).join(" / "),
    icon: BOARD_ICONS.legs,
    transportLeg: leg,
  };
}
function boardDay(day: WebsiteDay): ReorderBoardDay {
  const result: ReorderBoardDay = {
    id: day.id,
    title: dayRoute(day) || t("itineraryWorkspace.notArranged"),
    remark: plan.value?.businessUnit === "website" ? (day.internalRemark?.trim() || undefined) : undefined,
    dayNumber: day.dayNumber,
    noOvernight: day.overnightCityId === null,
    overnightCityId: day.overnightCityId,
    date: plan.value?.deletedDays?.find((entry) => entry.day.id === day.id)?.originalDate ?? null,
    groups: [
      {
        key: WEBSITE_BOARD_GROUPS.attractions,
        label: t("websiteItineraryUi.attractions"),
        icon: BOARD_ICONS.attractions,
        sortable: true,
        transferable: true,
        items: day.items.map((item) => ({
          id: item.id,
          label: localName(item) || t("websiteItineraryUi.manualAttractionOrComponent"),
          detail: attractionKindLabel(item.attractionId),
        })),
      },
      {
        key: WEBSITE_BOARD_GROUPS.legs,
        label: t("websiteConfig.tabs.routes"),
        icon: BOARD_ICONS.legs,
        transferable: true,
        items: day.legs.map(transportBoardItem),
      },
      {
        key: WEBSITE_BOARD_GROUPS.hotels,
        label: t("itinerary.hotelPlans"),
        icon: BOARD_ICONS.hotels,
        transferable: true,
        scope: day.hotels.length > 1 ? t("itineraryWorkspace.scopes.alternatives") : undefined,
        // 不住宿时仍列出已有酒店，便于移出。
        items: [
          ...day.hotels.map((hotel) => ({
            id: hotel.id,
            label: `${t("websiteItineraryUi.hotelTier" + hotel.tier)} / ${localName(hotel) || "-"}`,
            detail: cityName(hotel.cityId),
            slot: hotel.nightlyOnly ? `hotel-${hotel.id}` : `hotel-${hotel.tier}`,
            hotelCityId: hotel.cityId,
            breakfastIncluded: isHotelBreakfastArranged(hotel),
          })),
        ],
      },
      {
        key: WEBSITE_BOARD_GROUPS.meals,
        label: t("itineraryWorkspace.groups.meals"),
        icon: BOARD_ICONS.meals,
        transferable: true,
        items: day.meals.map((meal) => ({
          id: meal.id,
          label: `${t(`itinerary.meals.${meal.slot}`)} (${t(`websiteInquiry.feeStates.${meal.feeState}`)})`,
          detail: (locale.value === "en" ? meal.restaurantEn : meal.restaurantZh) || meal.restaurantZh || undefined,
          slot: `meal-${meal.slot}`,
          placeholder: !isMealArranged(meal),
        })),
      },
      {
        key: WEBSITE_BOARD_GROUPS.services,
        label: t("itineraryWorkspace.groups.guideAndServices"),
        icon: BOARD_ICONS.services,
        transferable: true,
        items: [
          ...(day.guideLanguage
            ? [{
              id: websiteGuideBoardId(day.id),
              label: `${t("itineraryWorkspace.actions.guide")} (${day.guideLanguage})`,
              slot: "guide",
              icon: BOARD_ICONS.guide,
              pinned: true,
            }]
            : []),
          ...day.services.map((service) => ({ id: service.id, label: localName(service) || "-" })),
        ],
      },
    ],
  };
  const items = result.groups.flatMap(group => group.items.map(item => ({ ...item, icon: item.icon ?? group.icon })));
  // 只有备注的日也算已有内容，回收恢复时不能当作空白日直接替换。
  result.emptySlot = !day.departCityId && !day.endCityId && !day.viaCityIds?.length && day.overnightCityId === null && !result.remark && items.every(item => item.placeholder);
  const byId = new Map(items.map(item => [item.id, item]));
  const ordered = (day.eventOrder ?? []).flatMap(id => { const item = byId.get(id); byId.delete(id); return item ? [item] : []; });
  const merged = [...ordered, ...byId.values()];
  result.groups = [{
    key: "events",
    label: t("itineraryWorkspace.eventOrder"),
    sortable: true,
    transferable: true,
    items: [...merged.filter(item => item.pinned), ...merged.filter(item => !item.pinned)],
  }];
  return result;
}
const allReorderBoardDays = computed(() => [...(plan.value?.days ?? []), ...(plan.value?.deletedDays ?? []).map(entry => entry.day)].map(boardDay));
function createBoardDay(id: string) { return boardDay({ ...emptyDay(1), id }); }

watch(plan, () => {
  isBasicsDialogVisible.value = false;
  isVehiclePricesDialogVisible.value = false;
  isReorderDialogVisible.value = false;
  isRescheduleDialogVisible.value = false;
  closeBoardTransport();
  resourceDialog.value = undefined;
  arrangementsDayId.value = undefined;
  focusReturnDayId = undefined;
});
watch(
  () => plan.value?.id,
  () => {
    reorderIssues.value = [];
  },
);

const dayCards = new Map<string, InstanceType<typeof WebsiteDayCard>>();
function setDayCard(id: string, card: unknown) {
  if (card) dayCards.set(id, card as InstanceType<typeof WebsiteDayCard>);
  else dayCards.delete(id);
}
async function locatePreviewIssue(issue: WebsiteValidation) {
  const location = previewIssueLocation(issue);
  if (!location) return;
  if (location.kind === "day") {
    await workspaceLayout.value?.scrollToDay(location.id);
    dayCards.get(location.id)?.openValidationIssue(location.target);
  } else if (location.kind === "prices") isVehiclePricesDialogVisible.value = true;
  else if (location.kind === "reorder") isReorderDialogVisible.value = true;
  else if (location.kind === "basics") isBasicsDialogVisible.value = true;
  else if (location.kind === "reschedule") openReschedule();
}
function openReschedule() {
  if (plan.value?.reorderDraft) {
    ElMessage.warning(t("websiteWorkspace.rescheduleBoardPending"));
    return;
  }
  isRescheduleDialogVisible.value = true;
}
function localName(item: { nameZh: string; nameEn: string }) {
  return (locale.value === "en" ? item.nameEn : item.nameZh) || item.nameZh || item.nameEn;
}
function cityName(id: string | null) {
  const city = config.value?.cities.find((item) => item.id === id);
  return city ? localName(city) : "";
}
function dayRoute(day: WebsiteDay) {
  const from = cityName(day.departCityId);
  const to = cityName(day.endCityId);
  const via = (day.viaCityIds ?? []).map(cityName);
  if (from && from === to && !via.length) return from;
  return from || to || via.length ? [from || "-", ...via, to || "-"].join(" → ") : "";
}
function transportLabel(mode: string) {
  const option = TRANSPORT_OPTIONS.find((item) => item.value === mode);
  return option ? t(option.labelKey) : "";
}
function attractionKindLabel(attractionId: string | null) {
  const kind = config.value?.attractions.find((item) => item.id === attractionId)?.kind;
  return kind ? t(`websiteItineraryUi.attractionKinds.${kind}`) : t("websiteItineraryUi.sourceManual");
}
function openDayArrangements(dayId: string) {
  if (plan.value?.businessUnit !== "website") return;
  if (!plan.value.days.some((day) => day.id === dayId)) return;
  focusReturnDayId = undefined;
  arrangementsDayId.value = dayId;
}
function closeDayArrangements(visible: boolean) {
  if (visible) return;
  focusReturnDayId = arrangementsDayId.value;
  arrangementsDayId.value = undefined;
}
function handleDayArrangementsClosed() {
  const dayId = focusReturnDayId;
  focusReturnDayId = undefined;
  if (dayId) workspaceLayout.value?.focusDayView(dayId);
}
function openDayResource(dayId: string, selection: WebsiteResourceSelection, afterId?: string) {
  if (!editable.value || saving.value) return;
  if (!plan.value?.days.some((day) => day.id === dayId)) return;
  resourceDialog.value = { ...selection, dayId, afterId };
}
function openResource(index: number, selection: WebsiteResourceSelection, afterId?: string) {
  const day = plan.value?.days[index];
  if (day) openDayResource(day.id, selection, afterId);
}
function closeResource(visible: boolean) {
  if (!visible) resourceDialog.value = undefined;
}
function openInsertResource(index: number, kind: "attraction" | "transport" | "meal", afterId: string) {
  if (kind === "meal") {
    const slot = plan.value?.days[index]?.meals.find(meal => !isMealArranged(meal))?.slot ?? "lunch";
    openResource(index, { kind, slot }, afterId);
  } else openResource(index, { kind }, afterId);
}
function submitAttractions(items: WebsiteItem[]) {
  const day = resourceDay.value;
  if (!day) return;
  day.items.push(...items);
  let anchorId = resourceDialog.value?.afterId;
  if (!anchorId) return;
  for (const item of items) {
    insertWebsiteEvent(day, item.id, anchorId);
    anchorId = item.id;
  }
}
function submitTransport(leg: WebsiteLeg) {
  const day = resourceDay.value;
  if (!day) return;
  setTransportLeg(day, leg);
  if (resourceDialog.value?.afterId) insertWebsiteEvent(day, leg.id, resourceDialog.value.afterId);
}
function submitHotel(hotel: WebsiteHotelStay) {
  const day = resourceDay.value;
  if (!day) return;
  const previous = day.hotels.find(item => item.id === hotel.id);
  const duplicateTier = day.hotels.some(item => !item.nightlyOnly && item.id !== hotel.id && item.tier === hotel.tier);
  if (!previous && plan.value?.hotelPricingMode === "nightly" && duplicateTier) hotel.nightlyOnly = true;
  if (!hotel.nightlyOnly && duplicateTier) {
    ElMessage.error(t("websiteItineraryUi.hotelTierTaken"));
    return;
  }
  const index = day.hotels.findIndex((item) => item.id === hotel.id);
  if (previous && (previous.configHotelId !== hotel.configHotelId || previous.resourceId !== hotel.resourceId ||
    (!hotel.configHotelId && !hotel.resourceId && previous.nameZh !== hotel.nameZh))) {
    delete hotel.nightlySelected;
    delete hotel.nightlyRate;
    delete hotel.nightlyRooms;
  }
  if (index >= 0) day.hotels.splice(index, 1, hotel);
  else day.hotels.push(hotel);
}
function submitMeal(meal: WebsiteMeal) {
  const day = resourceDay.value;
  if (!day) return;
  updateWebsiteMeal(day, meal);
  if (resourceDialog.value?.afterId) insertWebsiteEvent(day, meal.id, resourceDialog.value.afterId);
}
const reorderBoardDays = computed(() => allReorderBoardDays.value.slice(0, plan.value?.days.length ?? 0));
const deletedBoardDays = computed(() => allReorderBoardDays.value.slice(plan.value?.days.length ?? 0));

async function stashReorder(change: DayOrderChange) {
  if (!plan.value || !editable.value) return false;
  const previous = plan.value.reorderDraft;
  // 看板状态继续变化，暂存按纯数据复制；保存失败则撤回，避免残留未保存的暂存。
  plan.value.reorderDraft = change.draft ? clonePlainData(change.draft) : null;
  const saved = await save();
  if (!saved && plan.value) plan.value.reorderDraft = previous;
  return saved;
}

async function applyReorder(change: DayOrderChange) {
  if (!plan.value || !editable.value) return;
  const result = reorderWebsiteDays(plan.value.days, change, plan.value.deletedDays, plan.value.serviceDates);
  plan.value.reorderDraft = null;
  plan.value.days = result.days;
  plan.value.deletedDays = result.deletedDays;
  plan.value.duration = plan.value.serviceDates?.length ?? result.days.length;
  reorderIssues.value = result.issues;
  const recordId = plan.value.id;
  const saved = await save();
  recordClientOperation({
    page: "InquiryItineraries",
    action: "reorder",
    result: saved ? "success" : "failure",
    recordId,
  });
}
</script>
<style scoped lang="scss">
@media (max-width: 650px) {
  .website-itinerary-page__overview {
    :deep(.el-page-header__header) {
      flex-wrap: wrap;
      gap: 12px;
    }

    :deep(.el-page-header__left) {
      margin-right: 0;
    }

    :deep(.el-page-header__back) {
      flex-shrink: 0;
      white-space: nowrap;
    }
  }
}
</style>
