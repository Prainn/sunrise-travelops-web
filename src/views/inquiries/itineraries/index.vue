<template>
  <PageShell
    v-loading.fullscreen="isLoading || isSaving"
    element-loading-background="rgba(0, 0, 0, 0.2)"
    :inert="isSaving"
    :fill="false"
    class="itinerary-page [overflow-anchor:none]"
  >
    <el-alert
      v-if="loadError"
      :title="loadError"
      type="error"
      :closable="false"
    />
    <template v-if="inquiry">
      <ItineraryWorkspaceLayout
        ref="workspaceLayout"
        :days="dayEntries"
        :can-add="contentEditable && !isSaving"
        :reset-key="selectedItinerary?.id"
        :reorder-label="$t('itineraryWorkspace.reorderTitle')"
        @add="addDay"
        @expand="(id) => dayCards.get(id)?.expand()"
        @reorder="isReorderDialogVisible = true"
      >
        <template #header="{ collapsed }">
          <SectionCard class="itinerary-page__header">
            <el-page-header @back="openUserPage(router, { name: 'InquiryList' })">
              <template #content>
                <div class="flex flex-wrap items-center gap-[10px]">
                  <h1 class="m-0 text-[22px] text-strong">
                    {{ $t("itinerary.workspaceTitle") }}
                  </h1>
                  <el-tag>
                    {{ businessUnitName(inquiry.businessUnit) }}
                  </el-tag>
                  <el-select
                    v-if="selectedItinerary"
                    v-model="selectedItineraryId"
                    autocomplete="new-password"
                    class="itinerary-page__plan-select w-[min(360px,_60vw)]!"
                  >
                    <el-option
                      v-for="row in rows"
                      :key="row.id"
                      :label="row.title"
                      :value="row.id"
                    />
                  </el-select>
                </div>
              </template>
              <template #extra>
                <InquiryMessagePreview
                  v-if="inquiry.originalMessage"
                  :key="inquiry.id"
                  :text="inquiry.originalMessage"
                />
                <el-button v-if="canCreateItinerary" type="primary" @click="openCreateDialog">
                  {{ $t("itinerary.newPlan") }}
                </el-button>
              </template>
            </el-page-header>
            <el-collapse-transition>
              <div v-show="!collapsed" class="flow-root">
                <div
                  v-if="selectedItinerary"
                  class="itinerary-page__plan-bar flex flex-wrap items-center justify-between gap-3 mt-[12px] p-[12px_0] [border-top:1px_solid_var(--divider-color)] [border-bottom:1px_solid_var(--divider-color)]"
                >
                  <div class="itinerary-page__plan-summary min-w-0 flex flex-wrap items-center gap-2">
                    <h2 class="m-0 text-[16px] font-600 text-strong break-words">
                      {{ selectedItinerary.title }}
                    </h2>
                    <p class="m-0 flex flex-wrap items-center gap-[6px] text-[14px] text-muted">
                      <span v-if="!inquiry.isSeries && selectedItinerary.startDate">{{ selectedItinerary.startDate }} - {{ selectedItinerary.endDate }}</span>
                      <el-tag
                        v-for="pax in selectedItinerary.paxTiers"
                        :key="pax"
                        size="small"
                        effect="plain"
                      >
                        {{ pax }} PAX
                      </el-tag>
                    </p>
                  </div>
                  <div class="itinerary-page__plan-controls flex flex-wrap items-center gap-[10px]">
                    <el-tag :type="ITINERARY_STATUS_TAG_TYPES[selectedItinerary.status]">
                      {{ $t(`itinerary.statuses.${selectedItinerary.status}`) }}
                    </el-tag>
                    <el-tag v-if="hasUnsavedChanges" type="warning">
                      {{ $t("websiteWorkspace.unsavedChanges") }}
                    </el-tag>
                    <el-button v-if="canEditItineraryBasics" class="ml-0!" @click="openEditDialog">
                      {{ $t("itinerary.editItinerary") }}
                    </el-button>
                    <el-button v-if="!isDraft && canCreateItinerary" class="ml-0!" @click="copyItinerary">
                      {{ $t("itinerary.copyForRevision") }}
                    </el-button>
                  </div>
                </div>
                <div
                  class="itinerary-page__inquiry-summary grid [grid-template-columns:repeat(4,_minmax(0,_1fr))] items-center gap-x-[18px] gap-y-2 mt-[10px] text-[14px] max-[1100px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[650px]:grid-cols-1"
                >
                  <span class="min-w-0 flex gap-[6px]"><small class="shrink-0 text-[var(--el-text-color-secondary)]">{{
                    $t("inquiry.code")
                  }}</small>{{ inquiry.code }}</span>
                  <span class="min-w-0 flex gap-[6px]"><small class="shrink-0 text-[var(--el-text-color-secondary)]">{{
                    $t("inquiry.agencyName")
                  }}</small>{{ inquiry.agencyName }}</span>
                  <span class="min-w-0 flex gap-[6px]"><small class="shrink-0 text-[var(--el-text-color-secondary)]">{{
                    $t("common.contact")
                  }}</small>{{ inquiry.contactName }}</span>
                  <span class="min-w-0 flex gap-[6px]"><small class="shrink-0 text-[var(--el-text-color-secondary)]">{{
                    $t("inquiry.plannedDays")
                  }}</small>{{ inquiry.plannedDays === null ? "-" : $t("itinerary.durationDays", { days: inquiry.plannedDays }) }}</span>
                </div>
              </div>
            </el-collapse-transition>
            <div
              v-if="selectedItinerary"
              class="itinerary-page__section-actions flex flex-wrap items-center gap-[10px] mt-[12px]"
            >
              <span class="text-[12px] text-muted">{{ $t("itineraryWorkspace.wholeTripPlans") }}</span>
              <el-dropdown trigger="click" @command="openVehiclePlans">
                <el-button :type="hasVehiclePlans ? 'primary' : ''">
                  {{ $t("planning.vehiclePlans") }}
                  <el-icon class="ml-[6px]">
                    <ArrowDown />
                  </el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-for="mode in vehicleModes" :key="mode" :command="mode">
                      {{ $t(mode === "itinerary" ? "planning.byItinerary" : "planning.byStage") }}
                      <template v-if="savedVehicleMode === mode">
                        <el-icon class="ml-2" aria-hidden="true">
                          <Check />
                        </el-icon>
                        <span class="sr-only">{{ $t("planning.savedVehicleMode") }}</span>
                      </template>
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-button :type="hasGuidePlans ? 'primary' : ''" @click="openSectionDialog('guide')">
                {{ $t("planning.guideService") }}
              </el-button>
              <el-button :type="hasHotelPlans ? 'primary' : ''" @click="openSectionDialog('hotel')">
                {{ $t("itinerary.hotelPlans") }}
              </el-button>
              <el-button :type="hasPriceItems ? 'primary' : ''" @click="openSectionDialog('price')">
                {{ $t("identity.prices") }}
              </el-button>
            </div>
          </SectionCard>
        </template>

        <template #notice>
          <el-alert
            v-if="reorderIssues.length"
            type="warning"
            :title="$t('itineraryWorkspace.issuesTitle')"
            @close="reorderIssues = []"
          >
            <ul class="m-0 pl-4">
              <li v-for="(issue, index) in reorderIssues" :key="index">
                {{ $t(issue.key, issue.params ?? {}) }}
                <el-button
                  link
                  type="primary"
                  class="align-baseline!"
                  @click="locateReorderIssue(issue)"
                >
                  {{ $t("itineraryWorkspace.locate") }}
                </el-button>
              </li>
            </ul>
          </el-alert>
        </template>

        <template #day="{ index }">
          <ItineraryDayCard
            v-if="selectedItinerary?.dailyPlans[index]"
            :ref="(card) => setDayCard(selectedItinerary!.dailyPlans[index]!.id, card)"
            :day="selectedItinerary.dailyPlans[index]"
            :pax-tiers="selectedItinerary.paxTiers"
            :hide-date="inquiry.isSeries"
            :breakfast-status="getDayBreakfastStatus(selectedItinerary, index, mixedHotels)"
            :destinations="selectedItinerary.destinations"
            :content-editable="contentEditable"
            :is-last="index === selectedItinerary.dailyPlans.length - 1"
            :plans="dayPlanSummaries[index] ?? EMPTY_DAY_PLANS"
            @update-field="(field, value) => updateDayField(index, field, value)"
            @update-via="updateViaDestinations(index, $event)"
            @add-item="openResourceDialog(selectedItinerary!.dailyPlans[index]!.id)"
            @edit-item="(item) => openResourceDialog(selectedItinerary!.dailyPlans[index]!.id, item.mealSlot ?? null, item.id)"
            @update-meal="(slot, included) => updateMeal(index, slot, included)"
            @select-meal="openResourceDialog(selectedItinerary!.dailyPlans[index]!.id, $event)"
            @remove-item="removeItem(selectedItinerary!.dailyPlans[index]!.id, $event)"
            @open-plan="openDayPlan"
          />
        </template>

        <template #empty>
          <SectionCard v-if="!selectedItinerary">
            <FeedbackState :title="$t('itinerary.noPlans')">
              <el-button v-if="canCreateItinerary" type="primary" @click="openCreateDialog">
                {{ $t("itinerary.newPlan") }}
              </el-button>
            </FeedbackState>
          </SectionCard>
        </template>

        <template v-if="selectedItinerary?.quote.options.length" #overview>
          <SectionCard :title="$t('itinerary.quoteOverview')">
            <ItineraryQuoteSummary
              v-model:option-id="overviewOption"
              v-model:pax="overviewPax"
              :quote="selectedItinerary.quote"
              :calculation="quoteCalculation"
              :pending="quotePending"
              :failed="Boolean(quoteError)"
            />
          </SectionCard>
        </template>

        <template #footer>
          <ItineraryWorkspaceFooter v-if="selectedItinerary">
            <template #summary>
              {{ serviceDisplayText }}
              <span class="ml-4">{{ $t("itinerary.resourceItemCount", { count: itemCount }) }}</span>
            </template>
            <el-button :disabled="!canSaveItinerary" class="ml-0!" @click="saveItinerary">
              {{ $t("common.save") }}
            </el-button>
            <el-button type="primary" class="ml-0!" @click="isQuoteDrawerVisible = true">
              {{ $t("itinerary.viewQuote") }}
            </el-button>
          </ItineraryWorkspaceFooter>
        </template>
      </ItineraryWorkspaceLayout>

      <ItineraryInitialPlanDialog
        v-if="initialPlan"
        :days="initialPlan.dailyPlans"
        :destinations="initialPlan.destinations"
        :completed-days="completedInitialDays"
        :saving="isSaving"
        @move-day="(from, to) => moveInitialDay(initialPlan!, from, to)"
        @update-field="(index, field, value) => updatePlanDayField(initialPlan!, index, field, value)"
        @update-via="(index, cities) => updatePlanViaDestinations(initialPlan!, index, cities)"
        @cancel="cancelInitialPlan"
        @save="saveInitialPlan"
      />
      <ItineraryReorderDialog
        v-if="selectedItinerary"
        v-model="isReorderDialogVisible"
        :days="reorderBoardDays"
        :deleted-days="deletedBoardDays"
        :start-date="selectedItinerary.startDate"
        :hide-dates="inquiry.isSeries"
        :readonly="!contentEditable"
        compact
        :validate="(change) => reorderItineraryDays(selectedItinerary!, change).issues"
        @apply="applyReorder"
      />
      <ItineraryPlanDialog
        v-model="isPlanDialogVisible"
        :record="itineraryForm"
        :planned-days="isEditingPlan ? (selectedItinerary?.dailyPlans.length ?? null) : inquiry.plannedDays"
        :english="inquiry.businessUnit === 'shengxu'"
        :destination-options="destinationOptions"
        :is-editing="isEditingPlan"
        :is-series="inquiry.isSeries"
        @submit="submitItineraryPlan"
      />
      <ItineraryVehiclePlansDialog
        v-if="selectedItinerary && vehicleDraft"
        :model-value="isVehiclePlansDialogVisible"
        :plans="vehicleDraft"
        :saved-plans="savedItinerary?.vehiclePlans ?? []"
        :start-date="selectedItinerary.startDate"
        :is-series="inquiry.isSeries"
        :planned-days="selectedItinerary?.dailyPlans.length || inquiry.plannedDays || 0"
        :pax-tiers="selectedItinerary.paxTiers"
        :editable="contentEditable"
        :saving="isSaving"
        :mode="vehicleMaintenanceMode"
        @update-plan="updateVehicleDraftPlan"
        @save="saveSectionDialog('vehicle')"
        @cancel="cancelSectionDialog('vehicle')"
      />
      <ItineraryGuidePlansDialog
        v-if="selectedItinerary"
        :model-value="isGuidePlansDialogVisible"
        :plans="selectedItinerary.guidePlans"
        :saved-plans="savedItinerary?.guidePlans ?? []"
        :second-language="guideLanguage"
        :shopping="guideShopping"
        :editable="contentEditable"
        :loading="isGuideLoading"
        :missing="isGuideMissing"
        :can-create="canCreateGuide"
        :saving="isSaving"
        @update-type="updateGuideType"
        @update-price="updateGuidePrice"
        @update-reason="updateGuideReason"
        @create-guide="openGuideCreateDialog"
        @save="saveSectionDialog('guide')"
        @cancel="cancelSectionDialog('guide')"
      />
      <ItineraryHotelPlansDialog
        v-if="selectedItinerary"
        :model-value="isHotelPlansDialogVisible"
        :destinations="selectedItinerary.destinations"
        :daily-plans="selectedItinerary.dailyPlans"
        :hotel-plans="selectedItinerary.hotelPlans"
        :allow-mixed-hotels="inquiry.businessUnit === 'shengxu'"
        :saved-hotel-plans="savedItinerary?.hotelPlans ?? []"
        :editable="contentEditable"
        :saving="isSaving"
        @clear-plan="clearHotelPlan"
        @update-selection="updateHotelPlanSelection"
        @update-cost="updateHotelCost"
        @update-reason="updateHotelReason"
        @update-rate="updateHotelRate"
        @save="saveSectionDialog('hotel')"
        @cancel="cancelSectionDialog('hotel')"
      />
      <ItineraryPriceAdjustments
        v-if="selectedItinerary"
        :model-value="isPriceAdjustmentsDialogVisible"
        :plan="selectedItinerary"
        :saved-plan="savedItinerary"
        :editable="priceEditable"
        :saving="isSaving"
        @save="saveSectionDialog('price')"
        @cancel="cancelSectionDialog('price')"
      />
      <GuideEditorDialog
        v-model="isGuideDialogVisible"
        :record="guideForm"
        :is-editing="false"
        :submit="createGuide"
      />
      <ItineraryResourceDialog
        v-model="isResourceDialogVisible"
        :day-label="resourceDay ? `D${resourceDay.dayNumber}` : ''"
        :guest-count="guestCount"
        :destination="resourceDestination"
        :day-cities="resourceDay ? dayCities(resourceDay) : []"
        :english="inquiry.businessUnit === 'shengxu'"
        :meal-slot="resourceMealSlot"
        :current-item="resourceCurrentItem"
        :itinerary-items="selectedItinerary?.dailyPlans.flatMap((day) => day.items) ?? []"
        @submit="addResourceItem"
      />
      <ItineraryPdfPreviewDialog
        v-model="isPdfPreviewVisible"
        :loading="isDownloadingPdf"
        :src="pdfPreviewUrl"
        @confirm="confirmPdfDownload"
        @closed="closePdfPreview"
      />
      <AppDrawer
        v-model="isQuoteDrawerVisible"
        :title="$t('itinerary.quoteSettings')"
        size="xl"
      >
        <section
          v-if="validationIssues.length"
          class="itinerary-page__validation p-[12px_16px] mb-[16px] [background:var(--el-color-danger-light-9)] rounded-[8px]"
          role="alert"
        >
          <h3 class="m-0 text-[16px]">
            {{ $t("itinerary.validation.title") }}
          </h3>
          <ul>
            <li v-for="(issue, index) in validationIssues" :key="index">
              <el-button
                link
                type="danger"
                class="align-baseline!"
                @click="locateIssue(issue.target)"
              >
                {{ $t(issue.key, issue.params ?? {}) }}
              </el-button>
            </li>
          </ul>
        </section>
        <div
          v-if="quotePending"
          v-loading="true"
          :element-loading-text="$t('itinerary.quoteCalculating')"
          class="absolute inset-0 z-[10]"
          role="status"
          :aria-label="$t('itinerary.quoteCalculating')"
        />
        <el-alert
          v-if="quoteError"
          type="error"
          :closable="false"
          class="mb-3!"
        >
          {{ $t(quoteMaxRetriesReached ? "itinerary.quoteMaxRetriesReached" : "itinerary.quoteCalculationFailed") }}
          <el-button
            v-if="quoteError === 'retriable' && !quoteMaxRetriesReached"
            link
            type="primary"
            @click="retryQuote"
          >
            {{ $t("itinerary.retryQuoteCalculation") }}
          </el-button>
          <span v-if="quoteErrorReason" class="ml-2">[{{ quoteErrorReason }}]</span>
        </el-alert>
        <ItineraryQuoteSummary
          v-if="selectedItinerary?.quote.options.length && !quoteError && !quotePending"
          v-model:option-id="overviewOption"
          v-model:pax="overviewPax"
          class="mb-5"
          :quote="selectedItinerary.quote"
          :calculation="quoteCalculation"
          horizontal
        />
        <ItineraryQuotePanel
          v-if="selectedItinerary"
          :inert="isSaving || quotePending"
          :quote="selectedItinerary.quote"
          :guide-plans="selectedItinerary.guidePlans"
          :pax-tiers="selectedItinerary.paxTiers"
          :calculation="quoteCalculation"
          :destinations="quoteDestinations"
          :item-count="itemCount"
          :duration="itineraryDuration(selectedItinerary.dailyPlans)"
          :editable="priceEditable"
          :english="inquiry.businessUnit === 'shengxu'"
          @update-quote-option="updateQuoteOption"
          @update-settings="updateQuoteSettings"
        />
        <template #footer>
          <div class="mr-auto flex items-center gap-4">
            <el-switch
              v-model="showChildPrice"
              :active-text="$t('itinerary.showChildPriceInPdf')"
            />
            <!-- 客户文件语言独立于界面语言，默认中文；仅盛旭可选英文。 -->
            <el-radio-group v-if="canChooseExportLanguage" v-model="exportLanguage" size="small">
              <el-radio-button value="zh">
                {{ $t("itinerary.exportLanguages.zh") }}
              </el-radio-button>
              <el-radio-button value="en">
                {{ $t("itinerary.exportLanguages.en") }}
              </el-radio-button>
            </el-radio-group>
          </div>
          <el-button
            v-if="canDownloadOriginal || (isDraft && canGeneratePdf)"
            :loading="isGeneratingWord"
            @click="handleGenerateWord"
          >
            {{ $t("itinerary.exportWord") }}
          </el-button>
          <el-button
            v-if="canDownloadOriginal"
            :loading="isGeneratingPdf"
            @click="downloadOriginal"
          >
            {{ $t("itinerary.downloadOriginal") }}
          </el-button>
          <el-button v-if="!isDraft && canCreateItinerary" @click="copyItinerary">
            {{ $t("itinerary.copyForRevision") }}
          </el-button>
          <el-button v-if="canSaveItinerary" @click="saveItinerary">
            {{ $t("common.save") }}
          </el-button>
          <el-button @click="isQuoteDrawerVisible = false">
            {{ $t("common.close") }}
          </el-button>
          <el-button
            v-if="isDraft && canGeneratePdf"
            type="primary"
            :loading="isGeneratingPdf"
            @click="handleGeneratePdf"
          >
            {{ $t("itinerary.previewPdf") }}
          </el-button>
        </template>
      </AppDrawer>
    </template>

    <el-result
      v-else-if="!isLoading && !loadError"
      icon="warning"
      :title="$t('itinerary.inquiryNotFound')"
    >
      <template #extra>
        <el-button type="primary" @click="openUserPage(router, { name: 'InquiryList' })">
          {{ $t("common.goBack") }}
        </el-button>
      </template>
    </el-result>
  </PageShell>
</template>

<script setup lang="ts">
import { openUserPage } from "@/utils/user-interaction";
import { recordClientOperation } from "@/utils/client-operation-log";
import { businessUnitName } from "@/constants/identity";
import { ArrowDown, Bowl, Check, Location, OfficeBuilding, User, Van } from "@element-plus/icons-vue";
import { itineraryDayNumber, itineraryDuration } from "@/views/inquiries/itineraries/duration";
import { computed, markRaw, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import type { ItineraryDayRecord, ItineraryHotelTier, ItineraryRecord } from "@/types/itinerary";
import { getDayBreakfastStatus, getEnabledHotelPlans, hotelForDay, mixedHotelNights } from "./hotel-plans";
import { reorderItineraryDays } from "./day-order";
import type { DayOrderChange, DayOrderIssue, ReorderBoardDay } from "./reorder-board";
import ItineraryWorkspaceFooter from "./components/ItineraryWorkspaceFooter.vue";
import ItineraryWorkspaceLayout from "./components/ItineraryWorkspaceLayout.vue";
import ItineraryReorderDialog from "./components/ItineraryReorderDialog.vue";
import InquiryMessagePreview from "./components/InquiryMessagePreview.vue";
import ItineraryGuidePlansDialog from "./components/ItineraryGuidePlansDialog.vue";
import GuideEditorDialog from "@/views/resources/guide/components/GuideEditorDialog.vue";
import ItineraryInitialPlanDialog from "./components/ItineraryInitialPlanDialog.vue";
import ItineraryDayCard from "./components/ItineraryDayCard.vue";
import ItineraryHotelPlansDialog from "./components/ItineraryHotelPlansDialog.vue";
import ItineraryVehiclePlansDialog from "./components/ItineraryVehiclePlansDialog.vue";
import ItineraryPdfPreviewDialog from "./components/ItineraryPdfPreviewDialog.vue";
import ItineraryPlanDialog from "./components/ItineraryPlanDialog.vue";
import ItineraryPriceAdjustments from "./components/ItineraryPriceAdjustments.vue";
import ItineraryQuoteSummary from "./components/ItineraryQuoteSummary.vue";
import ItineraryQuotePanel from "./components/ItineraryQuotePanel.vue";
import ItineraryResourceDialog from "./components/ItineraryResourceDialog.vue";
import AppDrawer from "@/components/AppDrawer/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { usePageTitle } from "@/composables/usePageTitle";
import { ITINERARY_STATUS_TAG_TYPES } from "./options";
import { getVehicleQuotationMode, needsVehicleModeChangeConfirm } from "./vehicle-plans";
import type { VehicleMaintenanceMode } from "./vehicle-plans";
import { useItineraryWorkspace } from "./useItineraryWorkspace";
import { clonePlainData } from "@/utils";

defineOptions({ name: "InquiryItineraries" });
const { t } = useI18n();
/** 服务天数与报价天数；住宿晚数按活动日实际住宿统计，不按天数减一。 */
const serviceDisplayText = computed(() => {
  const plan = selectedItinerary.value;
  if (!plan) return "";
  const { days, nights } = itineraryDuration(plan.dailyPlans);
  const displayDays = days + (plan.customerDisplayMode === "returnArrival" ? 1 : 0);
  return t("itinerary.serviceDisplay", { days, displayDays, nights });
});
const EMPTY_DAY_PLANS = { hotel: "", vehicle: "", guide: "" };
const workspaceLayout = useTemplateRef<InstanceType<typeof ItineraryWorkspaceLayout>>("workspaceLayout");
const isReorderDialogVisible = ref(false);
const reorderIssues = ref<DayOrderIssue[]>([]);
const isQuoteDrawerVisible = ref(false);
const overviewOption = ref<string>();
const overviewPax = ref<number>();
const isVehiclePlansDialogVisible = ref(false);
const isGuidePlansDialogVisible = ref(false);
const isHotelPlansDialogVisible = ref(false);
const isPriceAdjustmentsDialogVisible = ref(false);
type SectionDialog = "vehicle" | "guide" | "hotel" | "price";
const activeSectionDialog = ref<SectionDialog>();
const vehicleMaintenanceMode = ref<VehicleMaintenanceMode>("itinerary");

async function confirmAction(key: string, params: Record<string, unknown> = {}) {
  try {
    const isDayCountMismatch = key === "itinerary.dayCountMismatch";
    await ElMessageBox.confirm(
      t(key, params),
      t(isDayCountMismatch ? "common.warning" : "common.tip"),
      {
        type: "warning",
        confirmButtonText: isDayCountMismatch
          ? t("itinerary.generateDespiteMismatch")
          : t("common.confirm"),
        cancelButtonText: t("common.cancel"),
      },
    );
    return true;
  } catch {
    return false;
  }
}

const {
  isSaving,
  isLoading,
  loadError,
  addResourceItem,
  applyDayOrder,
  addDay,
  hasUnsavedChanges,
  resourceDay,
  canCreateItinerary,
  canEditItineraryBasics,
  canGeneratePdf,
  canSaveItinerary,
  contentEditable,
  copyItinerary,
  closePdfPreview,
  confirmPdfDownload,
  destinationOptions,
  guestCount,
  handleGeneratePdf,
  handleGenerateWord,
  isGeneratingWord,
  inquiry,
  isGeneratingPdf,
  isEditingPlan,
  isPdfPreviewVisible,
  isPlanDialogVisible,
  isResourceDialogVisible,
  isGuideDialogVisible,
  isGuideLoading,
  isGuideMissing,
  isDraft,
  itemCount,
  itineraryForm,
  loadDestinationResourceOptions,
  openCreateDialog,
  openResourceDialog,
  priceEditable,
  quoteCalculation,
  quotePending,
  quoteError,
  quoteErrorReason,
  quoteMaxRetriesReached,
  retryQuote,
  openEditDialog,
  pdfPreviewUrl,
  removeItem,
  router,
  rows,
  saveItinerary,
  selectedItinerary,
  selectedItineraryId,
  resourceMealSlot,
  resourceCurrentItem,
  updateMeal,
  updateQuoteSettings,
  canCreateGuide,
  createGuide,
  guideForm,
  guideLanguage,
  guideShopping,
  openGuideCreateDialog,
  updateGuideType,
  validationIssues,
  isDownloadingPdf,
  canDownloadOriginal,
  downloadOriginal,
  submitItineraryPlan,
  initialPlan,
  completedInitialDays,
  cancelInitialPlan,
  saveInitialPlan,
  moveInitialDay,
  updatePlanDayField,
  updatePlanViaDestinations,
  clearHotelPlan,
  updateDayField,
  updateViaDestinations,
  exportLanguage,
  canChooseExportLanguage,
  updateHotelPlanSelection,
  updateQuoteOption,
  updateHotelCost,
  updateHotelRate,
  updateGuidePrice,
  resourceDestination,
  sectionDialogSnapshot,
  vehicleDraft,
  openVehicleDraft,
  discardVehicleDraft,
  updateVehicleDraftPlan,
  saveVehicleDraft,
  savedItinerary,
  showChildPrice,
} = useItineraryWorkspace({
  confirm: confirmAction,
  error: (key, params) => ElMessage.error(t(key, params ?? {})),
  errorText: (text) => ElMessage.error(text),
  success: (key) => ElMessage.success(t(key)),
  warning: (key, params) => ElMessage.warning(t(key, params)),
  translate: t,
});
usePageTitle(() => {
  const name = inquiry.value?.contactName || inquiry.value?.agencyName;
  return name ? t("itineraryWorkspace.pageTitles.inquiry", { name }) : "";
});

const vehicleModes = ["itinerary", "stage"] as const;
const savedVehicleMode = computed(() => getVehicleQuotationMode(savedItinerary.value?.vehiclePlans ?? []));
const hasVehiclePlans = computed(() => savedVehicleMode.value !== null);
const hasGuidePlans = computed(() => Boolean(selectedItinerary.value?.guidePlans.length));
const hasHotelPlans = computed(
  () => selectedItinerary.value?.hotelPlans.some((plan) => plan.hotels.length) ?? false,
);
const quoteDestinations = computed(() => {
  const plan = selectedItinerary.value;
  if (!plan) return [];
  const destinations = new Set(plan.destinations);
  const dailyOrder = plan.dailyPlans
    .map((day) => day.destination)
    .filter((destination) => destinations.has(destination));
  return [...new Set([...dailyOrder, ...plan.destinations])];
});
const hasPriceItems = computed(() =>
  Boolean(
    selectedItinerary.value &&
    (selectedItinerary.value.dailyPlans.some((day) => day.items.length) ||
      hasHotelPlans.value ||
      hasGuidePlans.value ||
      hasVehiclePlans.value),
  ),
);

const dayEntries = computed(() =>
  (selectedItinerary.value?.dailyPlans ?? []).map((day) => ({
    id: day.id,
    label: `D${day.dayNumber}`,
    summary: dayRoute(day),
  })),
);
const dayPlanSummaries = computed(() =>
  (selectedItinerary.value?.dailyPlans ?? []).map((day) => ({
    hotel: dayHotelSummary(day),
    vehicle: dayVehicleSummary(day),
    guide: guideSummary.value,
  })),
);
const guideSummary = computed(() => {
  const guide = selectedItinerary.value?.guidePlans[0];
  return guide ? `${guide.guideName} (${t("itineraryWorkspace.scopes.wholeTrip")})` : "";
});
/** 顺序看板分组图标，与日卡资源按钮一致 */
const BOARD_ICONS = {
  attractions: markRaw(Location),
  meals: markRaw(Bowl),
  hotel: markRaw(OfficeBuilding),
  vehicle: markRaw(Van),
  guide: markRaw(User),
};
const mixedHotels = computed(() => {
  const plan = selectedItinerary.value;
  if (!plan || inquiry.value?.businessUnit !== "shengxu") return;
  if (plan.status === "quoted" && !plan.quote.options.some((option) => option.hotelTier === "mixed")) return;
  return mixedHotelNights(plan.hotelPlans);
});
const allReorderBoardDays = computed<ReorderBoardDay[]>(() => {
  const plan = selectedItinerary.value;
  if (!plan) return [];
  return [...plan.dailyPlans, ...(plan.deletedDays ?? []).map((entry) => entry.day)].map((day, index) => {
    const summaries = { hotel: dayHotelSummary(day), vehicle: dayVehicleSummary(day), guide: guideSummary.value };
    const breakfast = index < plan.dailyPlans.length ? getDayBreakfastStatus(plan, index, mixedHotels.value) : day.meals.breakfast ? "included" : "excluded";
    return {
      id: day.id,
      title: dayRoute(day) || t("itineraryWorkspace.notArranged"),
      viaDestinations: day.viaDestinations,
      dayNumber: day.dayNumber,
      date: plan.deletedDays?.find((entry) => entry.day.id === day.id)?.originalDate ?? day.date,
      groups: [
        {
          key: "guide",
          label: t("itineraryWorkspace.actions.guide"),
          icon: BOARD_ICONS.guide,
          scope: t("itineraryWorkspace.scopes.wholeTrip"),
          items: summaries.guide ? [{ id: `${day.id}-guide`, label: summaries.guide }] : [],
        },
        {
          key: "attractions",
          label: t("itineraryWorkspace.actions.attraction"),
          icon: BOARD_ICONS.attractions,
          sortable: true,
          items: day.items
            .filter((item) => item.type === "attraction")
            .map((item) => ({ id: item.id, label: item.resourceName, detail: item.priceName })),
        },
        {
          key: "meals",
          label: t("itineraryWorkspace.groups.meals"),
          icon: BOARD_ICONS.meals,
          items: [
            {
              id: `${day.id}-breakfast`,
              label: t(
                breakfast === "pending"
                  ? "itinerary.breakfastPending"
                  : breakfast === "included"
                    ? "websitePrint.breakfastIncluded"
                    : "websitePrint.breakfastExcluded",
              ),
            },
            ...day.items
              .filter((item) => item.type === "restaurant")
              .map((item) => ({
                id: item.id,
                label: `${item.mealSlot ? t(`itinerary.meals.${item.mealSlot}`) : ""} ${item.resourceName}`.trim(),
              })),
          ],
        },
        ...(["hotel", "vehicle"] as const).map((key) => ({
          key,
          label: t(`itineraryWorkspace.actions.${key}`),
          icon: BOARD_ICONS[key],
          scope: t(
            key === "hotel"
              ? "itineraryWorkspace.scopes.byNight"
              : "itineraryWorkspace.scopes.byDateRange",
          ),
          items: summaries[key] ? [{ id: `${day.id}-${key}`, label: summaries[key] }] : [],
        })),
      ],
    };
  });
});

const reorderBoardDays = computed(() => allReorderBoardDays.value.slice(0, selectedItinerary.value?.dailyPlans.length ?? 0));
const deletedBoardDays = computed(() => allReorderBoardDays.value.slice(selectedItinerary.value?.dailyPlans.length ?? 0));

function dayRoute(day: ItineraryDayRecord) {
  if (day.departure || day.destination) return `${day.departure || "-"} → ${day.destination || "-"}`;
  return day.items.map((item) => item.resourceName).join(t("websiteInquiry.listSeparator"));
}

/** 酒店按住宿日搭配；多个档次是备选方案，不是同晚连住多家。 */
function dayHotelSummary(day: ItineraryDayRecord) {
  const plan = selectedItinerary.value;
  const city = day.overnightDestination;
  if (!plan || !city) return "";
  const hotels = getEnabledHotelPlans(plan).flatMap((hotelPlan) => {
    const hotel = hotelForDay(hotelPlan.hotels, day);
    return hotel ? [`${t(`itinerary.hotelTiers.${hotelPlan.tier}`)} ${hotel.hotelName}`] : [];
  });
  if (!hotels.length) return "";
  const text = `${city}：${hotels.join(" / ")}`;
  return hotels.length > 1 ? t("itineraryWorkspace.alternativePlans", { plans: text }) : text;
}

/** 用车按全程或绝对日期段保存，只展示覆盖当天的安排。 */
function dayVehicleSummary(day: ItineraryDayRecord) {
  const plan = selectedItinerary.value;
  if (!plan) return "";
  const lines = plan.vehiclePlans.flatMap((vehicle) =>
    vehicle.arrangements
      .filter((arrangement) => !day.date || !arrangement.startDate || (arrangement.startDate <= day.date && day.date <= arrangement.endDate))
      .map((arrangement) => {
        const vehicles = (arrangement.paxPrices ?? []).filter((price) => price.vehicles?.length).map((price) => {
          const fleet = price.vehicles!.map((item) => `${item.vehicleName}×${item.quantity}`).join("、");
          return `${t("planning.vehiclePaxTier", { pax: price.pax })} ${fleet}`;
        }).join(" / ") || arrangement.vehicles.map((item) => `${item.vehicleName}×${item.quantity}`).join("、");
        const range = inquiry.value?.isSeries
          ? seriesVehicleRange(plan.startDate, arrangement.startDate, arrangement.endDate)
          : arrangement.startDate ? `${arrangement.startDate}~${arrangement.endDate}` : "";
        return `${t(`itinerary.vehicleServiceLevels.${vehicle.tier}`)} ${vehicles || range}`.trim();
      }),
  );
  if (!lines.length) return "";
  return lines.length > 1 ? t("itineraryWorkspace.alternativePlans", { plans: lines.join(" / ") }) : lines[0]!;
}

function seriesVehicleRange(startDate: string, from: string, to: string) {
  const start = itineraryDayNumber(startDate, from);
  const end = itineraryDayNumber(startDate, to);
  if (start === undefined || end === undefined) return "";
  return start === end ? `D${start}` : `D${start}–D${end}`;
}

function openDayPlan(section: "hotel" | "vehicle" | "guide", command?: string) {
  if (section === "vehicle" && command) void openVehiclePlans(command);
  else openSectionDialog(section);
}

function applyReorder(change: DayOrderChange) {
  const issues = applyDayOrder(change);
  if (!issues) return;
  reorderIssues.value = issues;
  recordClientOperation({
    page: "InquiryItineraries",
    action: "reorder",
    result: "success",
    recordId: selectedItinerary.value?.id,
  });
  ElMessage.success(t("itineraryWorkspace.orderApplied"));
}

/** 当日出发 → 途经 → 到达城市，供资源弹窗置顶切换。 */
function dayCities(day: ItineraryDayRecord) {
  return [...new Set([day.departure, ...day.viaDestinations, day.destination].filter(Boolean))];
}
function locateReorderIssue(issue: DayOrderIssue) {
  if (issue.dayId) void workspaceLayout.value?.scrollToDay(issue.dayId);
  else openSectionDialog("vehicle");
}

function setSectionDialogVisible(section: SectionDialog, visible: boolean) {
  if (section === "vehicle") isVehiclePlansDialogVisible.value = visible;
  if (section === "guide") isGuidePlansDialogVisible.value = visible;
  if (section === "hotel") isHotelPlansDialogVisible.value = visible;
  if (section === "price") isPriceAdjustmentsDialogVisible.value = visible;
}

function updateGuideReason(reason: string) {
  if (!contentEditable.value) return;
  const guide = selectedItinerary.value?.guidePlans[0];
  if (guide) guide.adjustmentReason = reason;
}

function updateHotelReason(tier: ItineraryHotelTier, dayId: string, reason: string) {
  if (!contentEditable.value) return;
  const hotel = selectedItinerary.value?.hotelPlans
    .find((plan) => plan.tier === tier)
    ?.hotels.find((item) => item.dayId === dayId);
  if (hotel) hotel.adjustmentReason = reason;
}

function openSectionDialog(section: SectionDialog) {
  const plan = selectedItinerary.value;
  if (!plan) return;
  if (section === "vehicle") {
    void openVehiclePlans(getVehicleQuotationMode(plan.vehiclePlans) ?? "itinerary");
    return;
  }
  activeSectionDialog.value = section;
  sectionDialogSnapshot.value = cloneItinerary(plan);
  setSectionDialogVisible(section, true);
}

async function openVehiclePlans(command: string | number | object) {
  if (command !== "itinerary" && command !== "stage") return;
  const plan = selectedItinerary.value;
  if (!plan) return;
  const current = getVehicleQuotationMode(plan.vehiclePlans);
  // 只读时始终查看已保存的方式；可编辑时切换已有安排须先确认，取消则不打开弹窗。
  const mode = contentEditable.value ? command : (current ?? command);
  const reset = contentEditable.value && needsVehicleModeChangeConfirm(plan.vehiclePlans, mode);
  if (reset && !(await confirmAction("planning.vehicleModeChangeConfirm"))) return;
  if (selectedItinerary.value !== plan) return;
  vehicleMaintenanceMode.value = mode;
  openVehicleDraft(mode, reset);
  activeSectionDialog.value = "vehicle";
  sectionDialogSnapshot.value = undefined;
  setSectionDialogVisible("vehicle", true);
}

function cancelSectionDialog(section: SectionDialog) {
  const plan = selectedItinerary.value;
  const snapshot = sectionDialogSnapshot.value;
  if (activeSectionDialog.value === section && plan && snapshot?.id === plan.id) {
    Object.assign(plan, cloneItinerary(snapshot));
    if (section === "guide") {
      guideLanguage.value = plan.guidePlans[0]?.secondLanguage ?? "";
      guideShopping.value = plan.guidePlans[0]?.shopping ?? false;
    }
  }
  if (section === "vehicle") discardVehicleDraft();
  activeSectionDialog.value = undefined;
  sectionDialogSnapshot.value = undefined;
  setSectionDialogVisible(section, false);
}

function cloneItinerary(plan: ItineraryRecord) {
  return clonePlainData(plan);
}

async function saveSectionDialog(section: SectionDialog) {
  if (activeSectionDialog.value !== section) return;
  if (!(await (section === "vehicle" ? saveVehicleDraft() : saveItinerary()))) return;
  activeSectionDialog.value = undefined;
  sectionDialogSnapshot.value = undefined;
  setSectionDialogVisible(section, false);
}

watch(selectedItineraryId, () => {
  validationIssues.value = [];
  reorderIssues.value = [];
  isReorderDialogVisible.value = false;
  isVehiclePlansDialogVisible.value = false;
  isGuidePlansDialogVisible.value = false;
  isHotelPlansDialogVisible.value = false;
  isPriceAdjustmentsDialogVisible.value = false;
  activeSectionDialog.value = undefined;
  sectionDialogSnapshot.value = undefined;
  discardVehicleDraft();
});
const dayCards = new Map<string, { expand: () => void }>();
function setDayCard(id: string, card: unknown) {
  if (card) dayCards.set(id, card as { expand: () => void });
  else dayCards.delete(id);
}
async function locateIssue(target: string) {
  if (!target) return;
  if (target === "itinerary-basics") {
    isQuoteDrawerVisible.value = false;
    await openEditDialog();
    return;
  }
  if (target.startsWith("day-")) {
    isQuoteDrawerVisible.value = false;
    await nextTick();
    await workspaceLayout.value?.scrollToDay(target.slice(4));
    return;
  }
  if (target === "quote") {
    document
      .querySelector(".quote-panel__settings")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  isQuoteDrawerVisible.value = false;
  if (target === "itinerary-vehicles") openSectionDialog("vehicle");
  if (target === "itinerary-guides") openSectionDialog("guide");
  if (target === "itinerary-hotels") openSectionDialog("hotel");
  await nextTick();
  document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
onMounted(loadDestinationResourceOptions);
</script>

<style scoped>
.itinerary-page__section-actions > :deep(.el-button) {
  margin-left: 0;
}
</style>
