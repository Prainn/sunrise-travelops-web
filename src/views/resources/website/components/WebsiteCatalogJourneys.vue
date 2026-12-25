<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      v-if="!importReview"
      fill
      :data="rows"
      :row-key="(row: CatalogRow<CatalogJourney>) => row.record.id"
      :empty-text="$t('websiteConfig.catalog.journeys.empty')"
    >
      <el-table-column :label="$t('websiteConfig.catalog.journeys.nameZh')" class-name="table-primary" min-width="180">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>{{ row.record.nameZh }}</span>
            <span v-if="row.record.nameEn" class="text-xs text-muted">{{ row.record.nameEn }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.journeys.from')" min-width="150">
        <template #default="{ row }">
          {{ formatEndpointSummary(row.record.from, labels, $t("websiteConfig.catalog.endpointKinds.city")) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.journeys.to')" min-width="150">
        <template #default="{ row }">
          {{ formatEndpointSummary(row.record.to, labels, $t("websiteConfig.catalog.endpointKinds.city")) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.journeys.mode')" width="120">
        <template #default="{ row }">
          {{ $t(`websiteConfig.catalog.travelModes.${row.record.mode}`) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteReport.distanceKm')" width="110" align="right">
        <template #default="{ row }">
          {{ row.record.distanceKm ? `${row.record.distanceKm} km` : "-" }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.journeys.sectionEstimates')" min-width="150">
        <template #default="{ row }">
          <span v-if="row.record.estimates?.length">
            {{ summarizeEstimates(row.record.estimates) }}
          </span>
          <span v-else class="text-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.journeys.sectionExpenses')" min-width="160">
        <template #default="{ row }">
          <span v-if="row.record.expenses?.length">
            {{ summarizeExpenses(row.record.expenses) }}
          </span>
          <span v-else class="text-muted">-</span>
        </template>
      </el-table-column>
      <CatalogVerificationColumn source="record" />
      <el-table-column :label="$t('common.status')" width="96" align="center">
        <template #default="{ row }">
          <el-tag :type="row.record.status === 'enabled' ? 'success' : 'info'">
            {{ row.record.status === "enabled" ? $t("common.enabled") : $t("common.disabled") }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('common.actions')"
        width="230"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <RowActions>
            <el-button type="primary" link @click="openEditor(row as CatalogRow<CatalogJourney>)">
              {{ editable ? $t("common.edit") : $t("common.view") }}
            </el-button>
            <el-button
              v-if="row.record.mode === 'rail'"
              type="primary"
              link
              @click="emit('viewTrains', { id: row.record.id, label: row.record.nameZh })"
            >
              {{ $t("websiteConfig.catalog.journeys.viewTrains") }}
            </el-button>
            <el-button
              v-if="editable"
              type="primary"
              link
              @click="openReverseCopy(row as CatalogRow<CatalogJourney>)"
            >
              {{ $t("websiteConfig.catalog.journeys.reverseCopy") }}
            </el-button>
            <el-button
              v-if="editable && props.deleteRecord"
              type="danger"
              link
              @click="props.deleteRecord?.(row.record.id)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </RowActions>
        </template>
      </el-table-column>
    </DataTable>

    <AppDialog
      v-model="visible"
      :append-to-body="!!importReview"
      :title="
        isCopyDraft
          ? $t('websiteConfig.catalog.journeys.reverseCopyTitle')
          : isNew
            ? $t('websiteConfig.catalog.journeys.create')
            : editable
              ? $t('websiteConfig.catalog.journeys.edit')
              : $t('websiteConfig.catalog.journeys.detail')
      "
      size="xl"
      :busy="saving || isSubmitting || detailLoading"
      destroy-on-close
      @closed="importReview?.close()"
    >
      <slot name="suggestions" />
      <div v-loading="detailLoading">
        <el-alert
          v-if="isCopyDraft"
          class="mb-3"
          type="info"
          :title="$t('websiteConfig.catalog.journeys.reverseCopyHint')"
          :closable="false"
          show-icon
        />
        <CatalogWarningsBanner :warnings="activeWarnings" />
        <el-form
          v-if="record"
          ref="formRef"
          scroll-to-error
          :model="record"
          :rules="rules"
          :disabled="!editable || saving || isSubmitting"
          label-position="top"
        >
          <FormSection :title="$t('websiteConfig.catalog.journeys.sectionBasic')">
            <div class="grid grid-cols-2 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.journeys.from')" prop="from" class="col-span-full">
                <CatalogEndpointPicker
                  v-model="record.from"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :disabled="!editable || saving || isSubmitting"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.to')" prop="to" class="col-span-full">
                <CatalogEndpointPicker
                  v-model="record.to"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :disabled="!editable || saving || isSubmitting"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.nameZh')" prop="nameZh">
                <el-input v-model="record.nameZh" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.nameEn')">
                <el-input v-model="record.nameEn" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.mode')" prop="mode">
                <el-select v-model="record.mode" class="w-full" autocomplete="new-password">
                  <el-option
                    v-for="item in CATALOG_TRAVEL_MODES"
                    :key="item"
                    :value="item"
                    :label="$t(`websiteConfig.catalog.travelModes.${item}`)"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.distanceKm')">
                <el-input v-model="record.distanceKm" inputmode="decimal" maxlength="13" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.linkedRoute')">
                <WebsiteCatalogSelect
                  v-model="record.routeId"
                  group="routes"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :from-city-id="record.from.cityId || undefined"
                  :to-city-id="record.to.cityId || undefined"
                  :disabled="!record.from.cityId || !record.to.cityId"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('common.status')">
                <el-radio-group v-model="record.status">
                  <el-radio value="enabled">
                    {{ $t("common.enabled") }}
                  </el-radio>
                  <el-radio value="disabled">
                    {{ $t("common.disabled") }}
                  </el-radio>
                </el-radio-group>
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.journeys.sectionEstimates')">
            <div class="flex flex-col gap-3">
              <div
                v-for="(item, index) in record.estimates"
                :key="item.id"
                class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
                  <el-button
                    v-if="editable"
                    type="danger"
                    link
                    @click="record.estimates?.splice(index, 1)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </div>
                <div class="grid grid-cols-4 gap-x-4 max-[768px]:grid-cols-1">
                  <el-form-item :label="$t('common.type')">
                    <el-select v-model="item.kind" class="w-full" autocomplete="new-password">
                      <el-option
                        v-for="k in CATALOG_ESTIMATE_KINDS"
                        :key="k"
                        :value="k"
                        :label="$t(`websiteConfig.catalog.journeys.estimateKinds.${k}`)"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item
                    :label="$t('websiteConfig.catalog.journeys.minMinutes')"
                    :prop="`estimates.${index}.minMinutes`"
                    :rules="[{ required: true, message: $t('websiteConfig.catalog.journeys.estimateRequired'), trigger: 'blur' }]"
                  >
                    <StrictInputNumber
                      v-model="item.minMinutes"
                      :placeholder="$t('websiteConfig.catalog.journeys.estimatePlaceholder')"
                      :min="1"
                      :max="1000000"
                      :precision="0"
                    />
                  </el-form-item>
                  <el-form-item
                    :label="$t('websiteConfig.catalog.journeys.maxMinutes')"
                    :prop="`estimates.${index}.maxMinutes`"
                    :rules="[{ type: 'number', min: item.minMinutes ?? 1, message: $t('websiteConfig.catalog.journeys.estimateOrder'), trigger: 'blur' }]"
                  >
                    <StrictInputNumber
                      :model-value="item.maxMinutes ?? null"
                      :min="1"
                      :max="1000000"
                      :precision="0"
                      @update:model-value="item.maxMinutes = $event ?? undefined"
                    />
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.vehicleType')">
                    <CatalogPresetInput v-model="item.vehicleType" preset="vehicles" />
                  </el-form-item>
                </div>
                <el-form-item :label="$t('websiteConfig.catalog.journeys.conditions')" class="mb-0">
                  <CatalogPresetInput v-model="item.conditions" preset="travelConditions" />
                </el-form-item>
                <CatalogEvidenceSection v-model="item.evidence" compact :disabled="!editable || saving || isSubmitting" />
              </div>
              <el-button v-if="editable" class="self-start" @click="addEstimate">
                {{ $t("websiteConfig.catalog.journeys.addEstimate") }}
              </el-button>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.journeys.sectionExpenses')">
            <div class="flex flex-col gap-3">
              <div
                v-for="(item, index) in record.expenses"
                :key="item.id"
                class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
                  <el-button
                    v-if="editable"
                    type="danger"
                    link
                    @click="record.expenses?.splice(index, 1)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </div>
                <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.mode')">
                    <el-select v-model="item.mode" class="w-full" autocomplete="new-password">
                      <el-option
                        v-for="m in CATALOG_TRAVEL_MODES"
                        :key="m"
                        :value="m"
                        :label="$t(`websiteConfig.catalog.travelModes.${m}`)"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.unit')">
                    <el-select v-model="item.unit" class="w-full" autocomplete="new-password">
                      <el-option
                        v-for="u in CATALOG_EXPENSE_UNITS"
                        :key="u"
                        :value="u"
                        :label="$t(`websiteConfig.catalog.journeys.expenseUnits.${u}`)"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.priceType')">
                    <el-select
                      :model-value="expensePriceMode(item)"
                      class="w-full"
                      autocomplete="new-password"
                      @update:model-value="setExpensePriceMode(item, $event)"
                    >
                      <el-option value="fixed" :label="$t('websiteConfig.catalog.journeys.priceFixed')" />
                      <el-option value="range" :label="$t('websiteConfig.catalog.journeys.priceRange')" />
                      <el-option value="none" :label="$t('websiteConfig.catalog.journeys.priceNone')" />
                    </el-select>
                  </el-form-item>
                  <el-form-item
                    v-if="expensePriceMode(item) === 'fixed'"
                    :label="$t('websiteConfig.catalog.journeys.amount')"
                  >
                    <el-input v-model="item.amount" inputmode="decimal" maxlength="13" />
                  </el-form-item>
                  <template v-else-if="expensePriceMode(item) === 'range'">
                    <el-form-item :label="$t('websiteConfig.catalog.journeys.minAmount')">
                      <el-input v-model="item.min" inputmode="decimal" maxlength="13" />
                    </el-form-item>
                    <el-form-item :label="$t('websiteConfig.catalog.journeys.maxAmount')">
                      <el-input v-model="item.max" inputmode="decimal" maxlength="13" />
                    </el-form-item>
                  </template>
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.conditions')">
                    <el-input v-model="item.conditions" maxlength="2000" />
                  </el-form-item>
                </div>
                <CatalogEvidenceSection v-model="item.evidence" compact :disabled="!editable || saving || isSubmitting" />
              </div>
              <el-button v-if="editable" class="self-start" @click="addExpense">
                {{ $t("websiteConfig.catalog.journeys.addExpense") }}
              </el-button>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.journeys.sectionTransit')">
            <div class="grid grid-cols-2 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.journeys.transitLine')">
                <el-input v-model="transitDraft.line" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.intervalMinutes')">
                <StrictInputNumber
                  :model-value="transitDraft.intervalMinutes ?? null"
                  :min="1"
                  :max="1000000"
                  :precision="0"
                  @update:model-value="transitDraft.intervalMinutes = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.firstTime')">
                <el-time-picker
                  :model-value="transitDraft.first ?? ''"
                  class="!w-full"
                  format="HH:mm"
                  value-format="HH:mm"
                  clearable
                  placeholder="HH:mm"
                  @update:model-value="transitDraft.first = $event ?? ''"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.lastTime')">
                <div class="flex items-center gap-3 w-full min-w-0">
                  <el-time-picker
                    :model-value="transitDraft.last ?? ''"
                    class="!w-full flex-1"
                    format="HH:mm"
                    value-format="HH:mm"
                    clearable
                    placeholder="HH:mm"
                    @update:model-value="transitDraft.last = $event ?? ''"
                  />
                  <el-checkbox v-model="transitDraft.nextDay" class="shrink-0">
                    {{ $t("websiteConfig.catalog.journeys.nextDay") }}
                  </el-checkbox>
                </div>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.dispatch')">
                <CatalogPresetInput v-model="transitDraft.dispatch" preset="dispatch" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.roads')">
                <CatalogTagsInput v-model="record.roads" preset="roads" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.vehicleTypes')">
                <CatalogTagsInput v-model="record.vehicleTypes" preset="vehicles" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.journeys.restrictions')" class="col-span-full">
                <el-input
                  v-model="record.restrictions"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
            </div>

            <div class="mt-2 flex flex-col gap-2">
              <div class="text-sm font-medium text-strong">
                {{ $t("websiteConfig.catalog.journeys.stops") }}
              </div>
              <div
                v-for="(stop, index) in record.stops"
                :key="stop.id"
                class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
                  <el-button
                    v-if="editable"
                    type="danger"
                    link
                    @click="record.stops?.splice(index, 1)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </div>
                <div class="grid grid-cols-4 gap-x-4 max-[768px]:grid-cols-1">
                  <el-form-item :label="$t('common.type')">
                    <el-select v-model="stop.kind" class="w-full" autocomplete="new-password">
                      <el-option
                        v-for="k in CATALOG_STOP_KINDS"
                        :key="k"
                        :value="k"
                        :label="$t(`websiteConfig.catalog.journeys.stopKinds.${k}`)"
                      />
                    </el-select>
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.stopPlace')">
                    <WebsiteCatalogSelect
                      v-model="stop.placeId"
                      group="places"
                      :version="version"
                      :business-unit="businessUnit"
                      :labels="labels"
                      @labels="Object.assign(labels, $event)"
                    />
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.stopLabel')">
                    <el-input v-model="stop.label" maxlength="2000" />
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.journeys.walkMinutes')">
                    <StrictInputNumber
                      :model-value="stop.walkMinutes ?? null"
                      :min="1"
                      :max="1000000"
                      :precision="0"
                      @update:model-value="stop.walkMinutes = $event ?? undefined"
                    />
                  </el-form-item>
                </div>
                <CatalogEvidenceSection
                  v-model="stop.evidence"
                  compact
                  :disabled="!editable || saving || isSubmitting"
                />
              </div>
              <el-button v-if="editable" class="self-start" @click="addStop">
                {{ $t("websiteConfig.catalog.journeys.addStop") }}
              </el-button>
            </div>
          </FormSection>

          <CatalogEvidenceSection v-model="record.evidence" :disabled="!editable || saving || isSubmitting" />
        </el-form>
      </div>
      <template #footer>
        <el-button :disabled="saving || isSubmitting" @click="visible = false">
          {{ editable ? $t("common.cancel") : $t("common.close") }}
        </el-button>
        <el-button
          v-if="editable"
          type="primary"
          :loading="saving || isSaving"
          :disabled="isSubmitting || detailLoading"
          @click="applyEdit"
        >
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type {
  CatalogJourney,
  CatalogJourneyEstimate,
  CatalogJourneyExpense,
  CatalogJourneyTransit,
  CatalogRow,
  WebsiteCatalogEditorProps,
} from "@/types/website";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import {
  CATALOG_ESTIMATE_KINDS,
  CATALOG_EXPENSE_UNITS,
  CATALOG_STOP_KINDS,
  CATALOG_TRAVEL_MODES,
  cleanJourneyRecord,
  formatEndpointSummary,
} from "../catalog-utils";
import CatalogEndpointPicker from "./CatalogEndpointPicker.vue";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogTagsInput from "./CatalogTagsInput.vue";
import CatalogVerificationColumn from "./CatalogVerificationColumn.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";
import CatalogPresetInput from "./CatalogPresetInput.vue";

const props = defineProps<WebsiteCatalogEditorProps<CatalogJourney>>();
const emit = defineEmits<{ viewTrains: [payload: { id: string; label: string }] }>();
const { t } = useI18n();
const labels = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });

const visible = ref(false);
const isNew = ref(false);
const isCopyDraft = ref(false);
const detailLoading = ref(false);
const activeWarnings = ref<string[]>([]);
type EstimateDraft = Omit<CatalogJourneyEstimate, "minMinutes"> & { minMinutes?: number };
type JourneyDraft = Omit<CatalogJourney, "estimates"> & { estimates?: EstimateDraft[] };
const record = ref<JourneyDraft>();
const transitDraft = reactive<CatalogJourneyTransit>({ line: "" });
const expenseModes = reactive<Record<string, "fixed" | "range" | "none">>({});
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);

const rules = computed<FormRules<CatalogJourney>>(() => ({
  nameZh: [
    { required: true, whitespace: true, message: t("resource.fieldRequired", { field: t("websiteConfig.catalog.journeys.nameZh") }), trigger: "blur" },
    { max: 150, message: t("websiteConfig.validation.maxLength", { field: t("websiteConfig.catalog.journeys.nameZh"), max: 150 }), trigger: "blur" },
  ],
  mode: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.journeys.mode") }), trigger: "change" }],
  from: [{
    validator: (_rule, value: CatalogJourney["from"], callback) => {
      if (!value?.cityId || (value.kind !== "city" && !value.id)) {
        callback(new Error(t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.journeys.from") })));
      } else {
        callback();
      }
    },
    trigger: "change",
  }],
  to: [{
    validator: (_rule, value: CatalogJourney["to"], callback) => {
      if (!value?.cityId || (value.kind !== "city" && !value.id)) {
        callback(new Error(t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.journeys.to") })));
      } else {
        callback();
      }
    },
    trigger: "change",
  }],
}));

function expensePriceMode(item: CatalogJourneyExpense): "fixed" | "range" | "none" {
  if (expenseModes[item.id]) return expenseModes[item.id]!;
  if (item.amount !== undefined && item.amount !== "") return "fixed";
  if (item.min !== undefined || item.max !== undefined) return "range";
  return "none";
}

function setExpensePriceMode(item: CatalogJourneyExpense, mode: "fixed" | "range" | "none") {
  expenseModes[item.id] = mode;
  if (mode === "fixed") {
    item.min = undefined;
    item.max = undefined;
    item.amount ??= "";
  } else if (mode === "range") {
    item.amount = undefined;
    item.min ??= "";
    item.max ??= "";
  } else {
    item.amount = undefined;
    item.min = undefined;
    item.max = undefined;
  }
}

function summarizeEstimates(estimates: CatalogJourneyEstimate[]) {
  return estimates
    .slice(0, 2)
    .map((item) => {
      const span = item.maxMinutes ? `${item.minMinutes}–${item.maxMinutes}` : String(item.minMinutes);
      return `${t(`websiteConfig.catalog.journeys.estimateKinds.${item.kind}`)} ${span} min`;
    })
    .join(" / ");
}

function summarizeExpenses(expenses: CatalogJourneyExpense[]) {
  return expenses
    .slice(0, 2)
    .map((item) => {
      const unit = t(`websiteConfig.catalog.journeys.expenseUnits.${item.unit}`);
      if (item.amount !== undefined) return `${item.amount} ${unit}`;
      if (item.min !== undefined && item.max !== undefined) return `${item.min}–${item.max} ${unit}`;
      return item.conditions || t(`websiteConfig.catalog.travelModes.${item.mode}`);
    })
    .join(" / ");
}

function hydrateDraft(journey: CatalogJourney, warnings: string[]) {
  const cloned = cloneWebsiteDraft(journey);
  cloned.estimates ??= [];
  cloned.expenses ??= [];
  cloned.stops ??= [];
  cloned.roads ??= [];
  cloned.vehicleTypes ??= [];
  cloned.evidence ??= {};
  record.value = cloned;
  activeWarnings.value = [...warnings];
  Object.keys(expenseModes).forEach((key) => delete expenseModes[key]);
  cloned.expenses.forEach((item) => {
    expenseModes[item.id] = expensePriceMode(item);
  });
  transitDraft.line = cloned.transit?.line ?? "";
  transitDraft.first = cloned.transit?.first ?? "";
  transitDraft.last = cloned.transit?.last ?? "";
  transitDraft.nextDay = Boolean(cloned.transit?.nextDay);
  transitDraft.intervalMinutes = cloned.transit?.intervalMinutes;
  transitDraft.dispatch = cloned.transit?.dispatch ?? "";
}

async function openEditor(row?: CatalogRow<CatalogJourney>) {
  isCopyDraft.value = false;
  isNew.value = props.importReview?.create ?? !row;
  if (!row) {
    hydrateDraft({
      id: crypto.randomUUID(),
      status: props.importReview ? "disabled" : "enabled",
      nameZh: props.importReview?.target ?? "",
      from: { cityId: "", kind: "city" },
      to: { cityId: "", kind: "city" },
      mode: "private_vehicle",
      estimates: [],
      expenses: [],
      stops: [],
      roads: [],
      vehicleTypes: [],
      evidence: {},
    }, []);
    visible.value = true;
    return;
  }
  hydrateDraft(row.record, row.warnings);
  visible.value = true;
  if (props.importReview) return;
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<CatalogJourney>("journeys", row.record.id, {
      businessUnit: props.businessUnit,
      version: props.version,
    });
    Object.assign(labels, detail.references);
    hydrateDraft(detail.item.record, detail.item.warnings);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    detailLoading.value = false;
  }
}

async function openReverseCopy(row: CatalogRow<CatalogJourney>) {
  isCopyDraft.value = true;
  isNew.value = true;
  visible.value = true;
  detailLoading.value = true;
  try {
    const copied = await websiteService.catalogCopy<CatalogJourney>("journeys", row.record.id, {
      businessUnit: props.businessUnit,
      version: props.version,
    });
    hydrateDraft({
      ...copied.record,
      nameZh: "",
      nameEn: "",
    }, []);
  } catch (cause) {
    visible.value = false;
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    detailLoading.value = false;
  }
}

function addEstimate() {
  record.value?.estimates?.push({
    id: crypto.randomUUID(),
    kind: "map",
  });
}

function addExpense() {
  const id = crypto.randomUUID();
  expenseModes[id] = "range";
  record.value?.expenses?.push({
    id,
    mode: record.value.mode,
    unit: "vehicle",
    min: "",
    max: "",
  });
}

function addStop() {
  record.value?.stops?.push({
    id: crypto.randomUUID(),
    kind: "transfer",
  });
}

async function applyEdit() {
  if (!record.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !props.editable || props.saving) return;
    const estimates = record.value.estimates ?? [];
    if (!estimates.every((item): item is CatalogJourneyEstimate => item.minMinutes !== undefined)) return;
    const payload = cleanJourneyRecord({
      ...record.value,
      estimates,
      transit: transitDraft.line.trim()
        ? {
          line: transitDraft.line,
          first: transitDraft.first || undefined,
          last: transitDraft.last || undefined,
          nextDay: transitDraft.nextDay || undefined,
          intervalMinutes: transitDraft.intervalMinutes,
          dispatch: transitDraft.dispatch || undefined,
        }
        : undefined,
    });
    if (await props.saveRecord(payload, isNew.value)) visible.value = false;
  });
}

defineExpose({ openCreate: () => void openEditor(), openEditor });
</script>
