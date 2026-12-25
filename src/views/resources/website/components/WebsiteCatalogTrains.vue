<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <div v-if="editable && selectedIds.length" class="flex items-center justify-between gap-2 px-1">
      <el-button type="primary" :disabled="saving" @click="openBatchDialog">
        {{ $t("websiteConfig.catalog.trains.batchEdit", { count: selectedIds.length }) }}
      </el-button>
    </div>
    <DataTable
      v-if="!importReview"
      fill
      :data="rows"
      :row-key="(row: CatalogRow<CatalogTrain>) => row.record.id"
      :empty-text="$t('websiteConfig.catalog.trains.empty')"
      @selection-change="handleSelectionChange"
    >
      <el-table-column
        v-if="editable"
        type="selection"
        width="48"
        align="center"
      />
      <el-table-column :label="$t('websiteConfig.catalog.trains.number')" class-name="table-primary" width="130">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span class="font-semibold">{{ row.record.number }}</span>
            <el-tag size="small" effect="plain" class="self-start">
              {{ $t(`websiteConfig.catalog.trains.types.${row.record.type}`) }}
            </el-tag>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.trains.sectionBasic')" min-width="200">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>
              {{ labels[row.record.fromStationId] ?? row.record.fromStationId }}
              →
              {{ labels[row.record.toStationId] ?? row.record.toStationId }}
            </span>
            <span class="text-xs text-muted">
              {{ labels[row.record.linkId] ?? row.record.linkId }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.trains.duration')" width="170">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>
              {{ row.record.departure }} – {{ row.record.arrival }}
              <el-tag
                v-if="row.record.dayOffset > 0"
                size="small"
                type="warning"
                class="ml-1"
              >
                {{ $t("websiteConfig.catalog.trains.nextDayBadge", { days: row.record.dayOffset }) }}
              </el-tag>
            </span>
            <span class="text-xs text-muted">
              {{
                row.info.durationMinutes !== undefined
                  ? $t("websiteConfig.catalog.trains.durationDisplay", { minutes: row.info.durationMinutes })
                  : "-"
              }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.trains.schedule')" min-width="170">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5 text-xs">
            <span v-if="row.record.start && row.record.end">
              {{ row.record.start }} ~ {{ row.record.end }}
            </span>
            <span v-else class="text-muted">{{ $t("websiteConfig.catalog.noData") }}</span>
            <span v-if="row.info.scheduled !== undefined" :class="row.info.scheduled ? 'text-[var(--el-color-success)]' : 'text-muted'">
              {{ row.info.scheduled ? $t("websiteConfig.catalog.trains.scheduledYes") : $t("websiteConfig.catalog.trains.scheduledNo") }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.trains.fares')" min-width="190">
        <template #default="{ row }">
          <div v-if="row.record.fares?.length" class="flex flex-wrap gap-1">
            <el-tag
              v-for="fare in row.record.fares"
              :key="fare.id"
              size="small"
              :type="row.info.seatPrice !== undefined && fare.price === row.info.seatPrice ? 'primary' : 'info'"
              effect="plain"
            >
              {{ seatLabel(fare.seat) }}: {{ fare.price ? `¥${fare.price}` : $t("websiteConfig.catalog.trains.priceUnknown") }}
            </el-tag>
          </div>
          <span v-else class="text-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.trains.service')" width="130" align="center">
        <template #default="{ row }">
          <div class="flex flex-col items-center gap-1">
            <el-tag
              :class="{ 'w-16 !px-1': row.record.service === 'unknown' }"
              :type="row.record.service === 'normal' ? 'success' : row.record.service === 'suspended' ? 'danger' : 'warning'"
            >
              {{ $t(`websiteConfig.catalog.trains.services.${row.record.service}`) }}
            </el-tag>
            <el-tag v-if="row.record.evidence?.pending && row.record.service !== 'unknown'" class="w-16 !px-1" type="warning">
              {{ $t("websiteConfig.catalog.evidence.pendingTag") }}
            </el-tag>
            <el-tooltip v-if="row.warnings.length" :content="row.warnings.join('；')" placement="top">
              <el-tag size="small" type="danger">
                {{ $t("websiteConfig.catalog.warningsCount", { count: row.warnings.length }) }}
              </el-tag>
            </el-tooltip>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.status')" width="96" align="center">
        <template #default="{ row }">
          <el-tag class="w-16 !px-1" :type="row.record.status === 'enabled' ? 'success' : 'info'">
            {{ row.record.status === "enabled" ? $t("common.enabled") : $t("common.disabled") }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('common.actions')"
        width="190"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <RowActions>
            <el-button type="primary" link @click="openEditor(row as CatalogRow<CatalogTrain>)">
              {{ editable ? $t("common.edit") : $t("common.view") }}
            </el-button>
            <el-button
              v-if="editable"
              type="primary"
              link
              @click="openCopy(row as CatalogRow<CatalogTrain>)"
            >
              {{ $t("websiteConfig.catalog.trains.copy") }}
            </el-button>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="props.deleteRecord(row.record.id)"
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
          ? $t('websiteConfig.catalog.trains.copyTitle')
          : isNew
            ? $t('websiteConfig.catalog.trains.create')
            : editable
              ? $t('websiteConfig.catalog.trains.edit')
              : $t('websiteConfig.catalog.trains.detail')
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
          :title="$t('websiteConfig.catalog.trains.copyHint')"
          :closable="false"
          show-icon
        />
        <CatalogWarningsBanner :warnings="activeWarnings" />
        <el-form
          v-if="record"
          ref="formRef"
          :model="record"
          :rules="rules"
          :disabled="!editable || saving || isSubmitting"
          label-position="top"
        >
          <FormSection :title="$t('websiteConfig.catalog.trains.sectionBasic')">
            <div class="grid grid-cols-2 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.trains.number')" prop="number">
                <el-input v-model="record.number" maxlength="150" placeholder="D87" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.type')" prop="type">
                <el-select v-model="record.type" class="w-full" autocomplete="new-password">
                  <el-option
                    v-for="item in CATALOG_TRAIN_TYPES"
                    :key="item"
                    :value="item"
                    :label="$t(`websiteConfig.catalog.trains.types.${item}`)"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.linkSource')">
                <el-radio-group v-model="linkSource" @change="record.linkId = ''">
                  <el-radio value="routes">
                    {{ $t("websiteConfig.catalog.trains.linkSourceRoute") }}
                  </el-radio>
                  <el-radio value="journeys">
                    {{ $t("websiteConfig.catalog.trains.linkSourceJourney") }}
                  </el-radio>
                </el-radio-group>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.linkTarget')" prop="linkId">
                <WebsiteCatalogSelect
                  v-if="linkSource"
                  v-model="record.linkId"
                  :group="linkSource"
                  :mode="linkSource === 'routes' ? 'hsr' : 'rail'"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.fromStation')" prop="fromStationId">
                <WebsiteCatalogSelect
                  v-model="record.fromStationId"
                  group="places"
                  type="station"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.toStation')" prop="toStationId">
                <WebsiteCatalogSelect
                  v-model="record.toStationId"
                  group="places"
                  type="station"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.originStation')">
                <WebsiteCatalogSelect
                  v-model="record.originId"
                  group="places"
                  type="station"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.terminalStation')">
                <WebsiteCatalogSelect
                  v-model="record.terminalId"
                  group="places"
                  type="station"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.viaStations')">
                <WebsiteCatalogSelect
                  v-model="record.viaIds"
                  group="places"
                  type="station"
                  multiple
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.service')" prop="service">
                <el-select v-model="record.service" class="w-full" autocomplete="new-password">
                  <el-option
                    v-for="item in CATALOG_TRAIN_SERVICES"
                    :key="item"
                    :value="item"
                    :label="$t(`websiteConfig.catalog.trains.services.${item}`)"
                  />
                </el-select>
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

          <FormSection :title="$t('websiteConfig.catalog.trains.sectionSchedule')">
            <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.trains.departure')" prop="departure">
                <el-time-picker
                  :model-value="record.departure"
                  class="!w-full"
                  format="HH:mm"
                  value-format="HH:mm"
                  clearable
                  placeholder="08:08"
                  @update:model-value="record.departure = $event ?? ''"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.arrival')" prop="arrival">
                <el-time-picker
                  :model-value="record.arrival"
                  class="!w-full"
                  format="HH:mm"
                  value-format="HH:mm"
                  clearable
                  placeholder="11:24"
                  @update:model-value="record.arrival = $event ?? ''"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.dayOffset')">
                <StrictInputNumber
                  :model-value="record.dayOffset"
                  :min="0"
                  :max="30"
                  :precision="0"
                  @update:model-value="record.dayOffset = $event ?? 0"
                />
              </el-form-item>
            </div>
            <p
              v-if="computedDuration !== null"
              class="mt-0 mb-3 text-xs"
              :class="computedDuration > 0 ? 'text-muted' : 'text-[var(--el-color-danger)]'"
            >
              {{
                computedDuration > 0
                  ? `${$t("websiteConfig.catalog.trains.duration")}：${$t("websiteConfig.catalog.trains.durationDisplay", { minutes: computedDuration })}`
                  : $t("websiteConfig.catalog.trains.durationInvalid")
              }}
            </p>
            <div class="grid grid-cols-2 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.trains.startDate')">
                <el-date-picker
                  v-model="record.start"
                  type="date"
                  value-format="YYYY-MM-DD"
                  clearable
                  class="!w-full"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.endDate')">
                <el-date-picker
                  v-model="record.end"
                  type="date"
                  value-format="YYYY-MM-DD"
                  clearable
                  class="!w-full"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.weekdays')" class="col-span-full">
                <el-checkbox-group v-model="record.weekdays">
                  <el-checkbox v-for="day in CATALOG_WEEKDAYS" :key="day" :value="day">
                    {{ $t(`websiteConfig.catalog.weekdays.${day}`) }}
                  </el-checkbox>
                </el-checkbox-group>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.addedDates')">
                <div class="flex flex-col gap-2 w-full">
                  <div class="flex gap-2 w-full">
                    <el-date-picker
                      v-model="pendingAddedDate"
                      type="date"
                      value-format="YYYY-MM-DD"
                      clearable
                      class="!w-full flex-1"
                    />
                    <el-button v-if="editable" :disabled="!pendingAddedDate" @click="pushDate('added')">
                      {{ $t("websiteConfig.catalog.trains.addDate") }}
                    </el-button>
                  </div>
                  <div class="flex flex-wrap gap-1">
                    <el-tag
                      v-for="date in record.added"
                      :key="date"
                      :closable="editable"
                      @close="removeDate('added', date)"
                    >
                      {{ date }}
                    </el-tag>
                  </div>
                </div>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.trains.cancelledDates')">
                <div class="flex flex-col gap-2 w-full">
                  <div class="flex gap-2 w-full">
                    <el-date-picker
                      v-model="pendingCancelledDate"
                      type="date"
                      value-format="YYYY-MM-DD"
                      clearable
                      class="!w-full flex-1"
                    />
                    <el-button v-if="editable" :disabled="!pendingCancelledDate" @click="pushDate('cancelled')">
                      {{ $t("websiteConfig.catalog.trains.addDate") }}
                    </el-button>
                  </div>
                  <div class="flex flex-wrap gap-1">
                    <el-tag
                      v-for="date in record.cancelled"
                      :key="date"
                      type="warning"
                      :closable="editable"
                      @close="removeDate('cancelled', date)"
                    >
                      {{ date }}
                    </el-tag>
                  </div>
                </div>
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.trains.sectionFares')">
            <div class="flex flex-col gap-3">
              <div
                v-for="(fare, index) in record.fares"
                :key="fare.id"
                class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
                  <el-button
                    v-if="editable"
                    type="danger"
                    link
                    @click="record.fares?.splice(index, 1)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </div>
                <div class="grid grid-cols-2 gap-x-4 max-[768px]:grid-cols-1">
                  <el-form-item :label="$t('websiteConfig.catalog.trains.seat')">
                    <CatalogSeatSelect v-model="fare.seat" />
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.trains.seatPrice')">
                    <el-input
                      v-model="fare.price"
                      inputmode="decimal"
                      maxlength="13"
                      :placeholder="$t('websiteConfig.catalog.trains.priceUnknown')"
                    />
                  </el-form-item>
                </div>
                <CatalogEvidenceSection v-model="fare.evidence" compact :disabled="!editable || saving || isSubmitting" />
              </div>
              <el-button v-if="editable" class="self-start" @click="addFare">
                {{ $t("websiteConfig.catalog.trains.addFare") }}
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

    <AppDialog
      v-model="batchVisible"
      :title="$t('websiteConfig.catalog.trains.batchTitle')"
      size="md"
      :busy="saving || batchSaving"
      destroy-on-close
    >
      <el-alert
        class="mb-3"
        type="info"
        :title="$t('websiteConfig.catalog.trains.batchHint')"
        :closable="false"
        show-icon
      />
      <el-form label-position="top" :disabled="saving || batchSaving">
        <el-form-item :label="$t('websiteConfig.catalog.trains.startDate')">
          <el-date-picker
            v-model="batchForm.start"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            class="!w-full"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.trains.endDate')">
          <el-date-picker
            v-model="batchForm.end"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            class="!w-full"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.evidence.pending')">
          <el-select v-model="batchForm.pendingMode" class="w-full" autocomplete="new-password">
            <el-option value="" :label="$t('websiteConfig.catalog.trains.batchNoChange')" />
            <el-option value="true" :label="$t('websiteConfig.catalog.trains.batchMarkPending')" />
            <el-option value="false" :label="$t('websiteConfig.catalog.trains.batchMarkVerified')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('common.status')">
          <el-select v-model="batchForm.status" class="w-full" autocomplete="new-password">
            <el-option value="" :label="$t('websiteConfig.catalog.trains.batchNoChange')" />
            <el-option value="enabled" :label="$t('common.enabled')" />
            <el-option value="disabled" :label="$t('common.disabled')" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving || batchSaving" @click="batchVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button type="primary" :loading="batchSaving" @click="applyBatchUpdate">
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
  CatalogRow,
  CatalogTrain,
  CatalogTrainBatchInput,
  ConfigStatus,
  WebsiteConfigEditorProps,
} from "@/types/website";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import {
  CATALOG_TRAIN_SERVICES,
  CATALOG_TRAIN_TYPES,
  CATALOG_WEEKDAYS,
  cleanTrainRecord,
  computeTrainDuration,
} from "../catalog-utils";
import { useCatalogPreset } from "../catalog-presets";
import CatalogSeatSelect from "./CatalogSeatSelect.vue";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = defineProps<WebsiteConfigEditorProps & {
  rows: CatalogRow<CatalogTrain>[];
  defaultLinkId?: string;
  defaultLinkSource: "routes" | "journeys";
  batchUpdateTrains: (input: Omit<CatalogTrainBatchInput, "version">) => Promise<boolean>;
}>();

const { t } = useI18n();
const { label: seatLabel } = useCatalogPreset(() => "seats");
const labels = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });

const selectedIds = ref<string[]>([]);
const visible = ref(false);
const isNew = ref(false);
const isCopyDraft = ref(false);
const detailLoading = ref(false);
const activeWarnings = ref<string[]>([]);
const linkSource = ref<"routes" | "journeys">();
const record = ref<CatalogTrain>();
const pendingAddedDate = ref("");
const pendingCancelledDate = ref("");
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);

const batchVisible = ref(false);
const batchSaving = ref(false);
const batchForm = reactive<{ start: string; end: string; pendingMode: "" | "true" | "false"; status: "" | ConfigStatus }>({
  start: "",
  end: "",
  pendingMode: "",
  status: "",
});

const computedDuration = computed(() => (
  record.value ? computeTrainDuration(record.value.departure, record.value.arrival, record.value.dayOffset) : null
));

const rules = computed<FormRules<CatalogTrain>>(() => ({
  linkId: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.trains.linkTarget") }), trigger: "change" }],
  number: [{ required: true, whitespace: true, message: t("resource.fieldRequired", { field: t("websiteConfig.catalog.trains.number") }), trigger: "blur" }],
  type: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.trains.type") }), trigger: "change" }],
  fromStationId: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.trains.fromStation") }), trigger: "change" }],
  toStationId: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.trains.toStation") }), trigger: "change" }],
  departure: [{ required: true, pattern: /^\d{2}:\d{2}$/, message: t("resource.fieldRequired", { field: t("websiteConfig.catalog.trains.departure") }), trigger: "blur" }],
  arrival: [{ required: true, pattern: /^\d{2}:\d{2}$/, message: t("resource.fieldRequired", { field: t("websiteConfig.catalog.trains.arrival") }), trigger: "blur" }],
  service: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.trains.service") }), trigger: "change" }],
}));

function handleSelectionChange(rows: CatalogRow<CatalogTrain>[]) {
  selectedIds.value = rows.map((row) => row.record.id);
}

function hydrateDraft(train: CatalogTrain, warnings: string[]) {
  const cloned = cloneWebsiteDraft(train);
  cloned.weekdays ??= [];
  cloned.added ??= [];
  cloned.cancelled ??= [];
  cloned.viaIds ??= [];
  cloned.fares ??= [];
  cloned.evidence ??= {};
  record.value = cloned;
  activeWarnings.value = [...warnings];
  pendingAddedDate.value = "";
  pendingCancelledDate.value = "";
}

async function openEditor(row?: CatalogRow<CatalogTrain>) {
  isCopyDraft.value = false;
  isNew.value = props.importReview?.create ?? !row;
  if (!row) {
    linkSource.value = props.defaultLinkId ? props.defaultLinkSource : "routes";
    hydrateDraft({
      id: crypto.randomUUID(),
      status: props.importReview ? "disabled" : "enabled",
      linkId: props.defaultLinkId ?? "",
      number: props.importReview?.target ?? "",
      type: "hsr",
      fromStationId: "",
      toStationId: "",
      departure: "",
      arrival: "",
      dayOffset: 0,
      service: "normal",
      weekdays: [],
      added: [],
      cancelled: [],
      viaIds: [],
      fares: [],
      evidence: {},
    }, []);
    visible.value = true;
    return;
  }
  linkSource.value = row.info.linkSource;
  hydrateDraft(row.record, row.warnings);
  visible.value = true;
  if (props.importReview) return;
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<CatalogTrain>("trains", row.record.id, {
      businessUnit: props.businessUnit,
      version: props.version,
    });
    Object.assign(labels, detail.references);
    linkSource.value = detail.item.info.linkSource;
    hydrateDraft(detail.item.record, detail.item.warnings);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    detailLoading.value = false;
  }
}

async function openCopy(row: CatalogRow<CatalogTrain>) {
  isCopyDraft.value = true;
  record.value = undefined;
  linkSource.value = row.info.linkSource;
  isNew.value = true;
  visible.value = true;
  detailLoading.value = true;
  try {
    const copied = await websiteService.catalogCopy<CatalogTrain>("trains", row.record.id, {
      businessUnit: props.businessUnit,
      version: props.version,
    });
    hydrateDraft(copied.record, []);
  } catch (cause) {
    visible.value = false;
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    detailLoading.value = false;
  }
}

function pushDate(field: "added" | "cancelled") {
  if (!record.value) return;
  const value = field === "added" ? pendingAddedDate.value : pendingCancelledDate.value;
  if (!value) return;
  const list = record.value[field] ?? [];
  if (!list.includes(value)) list.push(value);
  record.value[field] = list;
  if (field === "added") pendingAddedDate.value = "";
  else pendingCancelledDate.value = "";
}

function removeDate(field: "added" | "cancelled", date: string) {
  if (!record.value?.[field]) return;
  record.value[field] = record.value[field]!.filter((item) => item !== date);
}

function addFare() {
  record.value?.fares?.push({
    id: crypto.randomUUID(),
    seat: "二等座",
    price: "",
  });
}

async function applyEdit() {
  if (!record.value || !props.editable || props.saving) return;
  if (computedDuration.value !== null && computedDuration.value <= 0) {
    ElMessage.error(t("websiteConfig.catalog.trains.durationInvalid"));
    return;
  }
  await submitForm(async () => {
    if (!record.value || !props.editable || props.saving) return;
    const payload = cleanTrainRecord(record.value);
    if (await props.saveRecord(payload, isNew.value)) visible.value = false;
  });
}

function openBatchDialog() {
  batchForm.start = "";
  batchForm.end = "";
  batchForm.pendingMode = "";
  batchForm.status = "";
  batchVisible.value = true;
}

async function applyBatchUpdate() {
  if (!props.editable || !selectedIds.value.length || batchSaving.value) return;
  const payload: Omit<CatalogTrainBatchInput, "version"> = {
    ids: [...selectedIds.value],
    ...(batchForm.start ? { start: batchForm.start } : {}),
    ...(batchForm.end ? { end: batchForm.end } : {}),
    ...(batchForm.status ? { status: batchForm.status } : {}),
    ...(batchForm.pendingMode === "true" ? { pending: true } : batchForm.pendingMode === "false" ? { pending: false } : {}),
  };
  if (!payload.start && !payload.end && !payload.status && payload.pending === undefined) {
    ElMessage.error(t("websiteConfig.catalog.trains.batchEmptyError"));
    return;
  }
  batchSaving.value = true;
  try {
    if (await props.batchUpdateTrains(payload)) {
      batchVisible.value = false;
      selectedIds.value = [];
    }
  } finally {
    batchSaving.value = false;
  }
}

defineExpose({ openCreate: () => void openEditor(), openEditor });
</script>
