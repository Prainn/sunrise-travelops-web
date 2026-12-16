<template>
  <AppDialog
    v-model="visible"
    :title="dialogTitle"
    size="lg"
    :busy="saving"
    :append-to-body="Boolean(ledgerDraft)"
    destroy-on-close
  >
    <el-form
      :key="formSession"
      ref="formRef"
      :model="form"
      :rules="rules"
      :validate-on-rule-change="false"
      :disabled="saving"
      label-width="auto"
    >
      <template v-if="!tour && !ledgerDraft">
        <el-form-item :label="$t('tour.createMode')">
          <el-radio-group v-model="createMode" @change="resetCreateForm">
            <el-radio-button value="manual">
              {{ $t("tour.createModes.manual") }}
            </el-radio-button>
            <el-radio-button value="linked">
              {{ $t("tour.createModes.linked") }}
            </el-radio-button>
          </el-radio-group>
        </el-form-item>
        <template v-if="createMode === 'linked'">
          <el-form-item v-if="isHeadquarters" :label="$t('common.source')">
            <el-radio-group v-model="sourceModule" @change="resetCreateForm">
              <el-radio-button value="standard">
                {{ $t("tour.sourceModule.standard") }}
              </el-radio-button>
              <el-radio-button value="website">
                {{ $t("tour.sourceModule.website") }}
              </el-radio-button>
            </el-radio-group>
          </el-form-item>
          <el-form-item :label="$t('tour.inquiry')" prop="inquiryId">
            <el-select
              v-model="form.inquiryId"
              autocomplete="new-password"
              filterable
              remote
              :remote-method="loadSources"
              :loading="sourcesLoading"
              :placeholder="$t(`tour.inquirySearch.${sourceModule}`)"
              class="w-full"
            >
              <el-option
                v-for="item in sources"
                :key="item.inquiryId"
                :value="item.inquiryId"
                :label="`${item.inquiryCode} ${item.isSeries ? $t('inquiry.series.tag') : item.agencyName}`"
              />
            </el-select>
          </el-form-item>
        </template>
      </template>
      <template v-if="!tour && source">
        <el-descriptions
          :column="2"
          border
          size="small"
          class="mb-[16px]"
        >
          <el-descriptions-item :label="$t('tour.quoteCode')">
            {{ source.quoteCode }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('itinerary.code')">
            {{ source.itineraryCode ?? "-" }}
          </el-descriptions-item>
          <el-descriptions-item v-if="!source.isSeries" :label="$t('common.startDate')">
            {{ source.startDate ?? "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('inquiry.plannedDays')">
            {{ serviceDates?.length ?? source.days ?? "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.countryOrRegion')">
            {{ source.countryName || "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('tour.collectCoordinator')">
            {{ source.ownerName }}
          </el-descriptions-item>
        </el-descriptions>
        <el-alert
          v-if="!source.downloaded"
          type="warning"
          :closable="false"
          :title="$t('tour.notDownloaded')"
          class="mb-3!"
        />
        <el-alert
          v-if="!source.startDate && !source.isSeries"
          type="warning"
          :closable="false"
          :title="$t('tour.noStartDate')"
          class="mb-3!"
        />
        <el-alert
          v-if="!source.countryCode"
          type="warning"
          :closable="false"
          :title="$t('tour.noCountry')"
          class="mb-3!"
        />
      </template>
      <el-form-item v-if="serviceDates?.length" :label="$t('tour.serviceDates')">
        {{ serviceDateRanges(serviceDates).join($t("websiteInquiry.listSeparator")) }}
      </el-form-item>
      <el-form-item
        v-if="isSeriesSource"
        :label="$t('tour.seriesStartDate')"
        prop="startDate"
      >
        <el-date-picker
          v-model="form.startDate"
          type="date"
          value-format="YYYY-MM-DD"
          class="w-full!"
        />
        <p class="m-0 text-[12px] text-muted">
          {{ $t("tour.seriesStartDateHint") }}
        </p>
      </el-form-item>

      <template v-if="isManual">
        <el-alert
          v-if="ledgerDraft && isItinerarySummaryTooLong(form.itinerarySummary)"
          type="warning"
          :closable="false"
          :title="$t('tour.itinerarySummaryTooLong')"
          class="mb-3!"
        />
        <el-row :gutter="12">
          <el-col :xs="24" :sm="12">
            <el-form-item :label="$t('identity.businessUnit')" prop="businessUnit">
              <el-select
                v-model="form.businessUnit"
                autocomplete="new-password"
                :disabled="Boolean(tour || ledgerDraft) || !isHeadquarters"
                class="w-full"
              >
                <el-option
                  v-for="item in UNITS"
                  :key="item"
                  :value="item"
                  :label="businessUnitName(item)"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item :label="$t('common.countryOrRegion')" prop="countryItemId">
              <BusinessItemSelect
                v-model="form.countryItemId"
                type-code="country-region"
                :disabled="Boolean(tour || ledgerDraft?.countryItemId)"
                :selected-label="tour ? `${tour.countryName} (${tour.countryCode})` : ledgerDraft?.countryName"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item :label="$t('tour.itinerarySummary')" prop="itinerarySummary">
          <el-input
            v-model.trim="form.itinerarySummary"
            :type="ledgerDraft ? 'textarea' : 'text'"
            :maxlength="ITINERARY_SUMMARY_MAX_LENGTH"
            :show-word-limit="Boolean(ledgerDraft)"
            :placeholder="$t('tour.itinerarySummaryPlaceholder')"
          />
        </el-form-item>
        <el-row :gutter="12">
          <el-col :xs="24" :sm="12">
            <el-form-item :label="$t('tour.agency')" prop="agencyId">
              <ResourceSelect
                v-if="unit === 'shengxu'"
                v-model="form.agencyId"
                kind="agencies"
                :filters="{ businessUnit: 'shengxu' }"
                :selected-label="tour?.agencyName"
                :placeholder="tour && !tour.agencyId ? tour.agencyName : $t('common.selectPlaceholder')"
              />
              <el-input v-else :model-value="fixedPlatform" readonly />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item :label="$t('tour.contact')">
              <el-input v-model.trim="form.contactName" maxlength="200" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="12">
          <el-col :xs="24" :sm="12">
            <el-form-item :label="$t('common.startDate')" prop="startDate">
              <el-date-picker
                v-model="form.startDate"
                type="date"
                value-format="YYYY-MM-DD"
                class="w-full!"
                @change="handleScheduleDateChange"
              />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12">
            <el-form-item :label="$t('inquiry.plannedDays')" prop="days">
              <StrictInputNumber
                v-model="form.days"
                :min="1"
                :max="365"
                :step="1"
                step-strictly
                controls-position="right"
                class="w-full"
                @update:model-value="ledgerDraft && handleScheduleDateChange()"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </template>

      <el-form-item
        v-if="!tour"
        :label="$t('tour.tourNo')"
        prop="tourNo"
        :error="numberError"
      >
        <el-input
          v-model="form.tourNo"
          :maxlength="160"
          autocomplete="off"
          :placeholder="$t(numberLoading ? 'tour.numberLoading' : 'tour.numberHint')"
          @input="handleNumberInput"
        >
          <template #append>
            <el-button v-if="ledgerDraft || !operators.length" @click="regenerateNumber()">
              {{ $t("tour.regenerateNumber") }}
            </el-button>
            <el-dropdown v-else trigger="click" @command="regenerateNumber">
              <el-button>
                {{ numberCoordinatorName || $t("tour.numberByCoordinator") }}
                <span class="ml-1" aria-hidden="true">▾</span>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="">
                    {{ $t("tour.numberByMe") }}
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-for="item in numberCoordinators"
                    :key="item.id"
                    :command="item.id"
                  >
                    {{ item.name }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-input>
      </el-form-item>

      <el-alert
        v-if="customerSelectionRequired"
        type="warning"
        :closable="false"
        show-icon
        :title="customerSelectionMessage || $t('websiteCustomer.selectionRequiredHint')"
        class="mb-3!"
      />
      <template v-if="showCustomerSelection">
        <el-form-item :label="$t('websiteCustomer.tourArchive')">
          <el-radio-group v-model="form.customerMode" @change="handleCustomerModeChange">
            <el-radio-button value="auto">
              {{ $t("websiteCustomer.modes.auto") }}
            </el-radio-button>
            <el-radio-button value="existing">
              {{ $t("websiteCustomer.modes.existing") }}
            </el-radio-button>
            <el-radio-button value="new">
              {{ $t("websiteCustomer.modes.new") }}
            </el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item
          v-if="form.customerMode === 'existing'"
          :label="$t('websiteCustomer.existingCustomer')"
          prop="customerId"
        >
          <RemoteSelect
            v-if="visible"
            :key="customerQueryKey"
            v-model="form.customerId"
            :load-options="loadWebsiteCustomers"
            :query-key="customerQueryKey"
            :selected-label="selectedCustomerLabel"
            :placeholder="$t('websiteCustomer.existingCustomerPlaceholder')"
            class="w-full"
          />
          <p v-if="selectedCustomerDescription" class="m-0 mt-[4px] text-[12px] text-muted">
            {{ selectedCustomerDescription }}
          </p>
        </el-form-item>
      </template>

      <el-row :gutter="12">
        <el-col v-if="isManual" :xs="24" :sm="12">
          <el-form-item :label="$t('tour.collectCoordinator')" prop="collectCoordinatorId">
            <el-select
              v-model="form.collectCoordinatorId"
              autocomplete="new-password"
              filterable
              :disabled="collectOptions.length <= 1"
              class="w-full"
            >
              <el-option
                v-for="item in collectOptions"
                :key="item.id"
                :value="item.id"
                :label="item.name"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="isManual ? 12 : 24">
          <el-form-item :label="$t('tour.operator')" prop="operatorId">
            <el-select
              v-model="form.operatorId"
              autocomplete="new-password"
              filterable
              :disabled="Boolean(ledgerDraft)"
              class="w-full"
            >
              <el-option
                v-for="item in operators"
                :key="item.id"
                :value="item.id"
                :label="item.name"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="12">
        <el-col :xs="24" :sm="8">
          <el-form-item :label="$t('tour.adults')" prop="adults">
            <StrictInputNumber
              v-model="form.adults"
              :min="0"
              :max="10000"
              :step="1"
              step-strictly
              controls-position="right"
              class="w-full"
            />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="8">
          <el-form-item :label="$t('tour.children')" prop="children">
            <StrictInputNumber
              v-model="form.children"
              :min="0"
              :max="10000"
              :step="1"
              step-strictly
              controls-position="right"
              class="w-full"
            />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="8">
          <el-form-item :label="$t('tour.leaders')" prop="leaders">
            <StrictInputNumber
              v-model="form.leaders"
              :min="0"
              :max="10000"
              :step="1"
              step-strictly
              controls-position="right"
              class="w-full"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item :label="$t('tour.totalPeople')">
        {{ (form.adults ?? 0) + (form.children ?? 0) + (form.leaders ?? 0) }}
      </el-form-item>
      <el-row :gutter="12">
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('common.language')">
            <RemoteSelect
              v-model="form.language"
              :load-options="loadLanguages"
              :placeholder="$t('common.selectPlaceholder')"
            />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('planning.shopping')">
            <el-switch v-model="form.shopping" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item v-if="isManual || serviceDates?.length" :label="$t('tour.scheduleModeLabel')">
        <el-radio-group v-model="form.scheduleMode" @change="handleScheduleDateChange">
          <el-radio-button value="flight">
            {{ $t("tour.scheduleMode.flight") }}
          </el-radio-button>
          <el-radio-button value="manual">
            {{ $t("tour.scheduleMode.manual") }}
          </el-radio-button>
        </el-radio-group>
      </el-form-item>
      <template v-if="form.scheduleMode === 'flight'">
        <el-form-item :label="$t('tour.pickupFlight')" prop="pickupFlightId">
          <RemoteSelect
            v-if="visible"
            :key="flightQueryKey"
            v-model="form.pickupFlightId"
            :load-options="loadPickupFlights"
            :query-key="flightQueryKey"
            :selected-label="selectedFlightLabel('pickup')"
            :disabled="!unit"
            :placeholder="$t('common.selectPlaceholder')"
            autocomplete="new-password"
            class="w-full"
          />
        </el-form-item>
        <el-form-item :label="$t('tour.dropFlight')" prop="dropFlightId">
          <RemoteSelect
            v-if="visible"
            :key="flightQueryKey"
            v-model="form.dropFlightId"
            :load-options="loadDropFlights"
            :query-key="flightQueryKey"
            :selected-label="selectedFlightLabel('drop')"
            :disabled="!unit"
            :placeholder="$t('common.selectPlaceholder')"
            autocomplete="new-password"
            class="w-full"
          />
        </el-form-item>
        <p v-if="lastServiceDate" class="mb-3 text-sm text-muted">
          {{ $t("tour.selectedDatesFlightHint", { date: lastServiceDate }) }}
          <span v-if="estimatedDropAt">{{ $t("tour.estimatedDropAt", { time: estimatedDropAt }) }}</span>
        </p>
      </template>
      <el-row v-else :gutter="12">
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('tour.pickupAt')" prop="pickupAt">
            <el-date-picker
              v-model="form.pickupAt"
              type="datetime"
              format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm"
              :default-value="pickerDefault"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('tour.dropAt')" prop="dropAt">
            <el-date-picker
              v-model="form.dropAt"
              type="datetime"
              format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm"
              :default-value="pickerDefault"
              class="w-full!"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item :label="$t('common.remark')">
        <el-input
          v-model.trim="form.remark"
          type="textarea"
          :rows="3"
          maxlength="2000"
          show-word-limit
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="requesting"
        :disabled="saving || numberLoading"
        @click="save"
      >
        {{ $t("common.save") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import { computed, nextTick, reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import RemoteSelect from "@/components/RemoteSelect/index.vue";
import ResourceSelect from "@/components/ResourceSelect/index.vue";
import type { RemoteOptionsQuery } from "@/composables/useRemoteOptions";
import BusinessItemSelect from "@/components/BusinessItemSelect/index.vue";
import { businessUnitName } from "@/constants/identity";
import { tourService } from "@/services/tour.service";
import { websiteCustomerService } from "@/services/website-customer.service";
import { useUserStore } from "@/stores/user";
import { hasUserPermission } from "@/utils/permission";
import { serviceDateRanges } from "@/utils/service-dates";
import type {
  TourBusinessUnit,
  TourFlightOption,
  TourLinkedSourceModule,
  TourRecord,
  TourSource,
} from "@/types/tour";
import type { WebsiteCustomerItem } from "@/types/website-customer";
import {
  customerDisplayName,
  customerErrorMessage,
  customerOptionDescription,
} from "@/views/website-customers/customer-helpers";
import {
  createTourRequest,
  emptyTourForm,
  isCustomerSelectionRequiredError,
  isItinerarySummaryTooLong,
  ITINERARY_SUMMARY_MAX_LENGTH,
  ledgerTourInput,
  manualScheduleError,
  selectedDatesDropAt,
  syncLedgerDropDate,
  syncManualPickupDate,
  tourFormFromLedgerDraft,
  tourFormFromRecord,
  updateTourRequest,
  type LedgerTourDraft,
  type TourCreateMode,
} from "../tour-form";

const UNITS: TourBusinessUnit[] = ["shengxu", "linxi", "website"];
const props = defineProps<{
  modelValue: boolean;
  tour: TourRecord | null;
  /** 从直客台账成团或补建；提交走台账原子接口。 */
  ledgerDraft?: LedgerTourDraft | null;
}>();
const emit = defineEmits<{ "update:modelValue": [value: boolean]; saved: [] }>();
const { t, locale } = useI18n();
const user = useUserStore();
const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});
const formRef = ref<FormInstance>();
const formSession = ref(0);
const validating = ref(false);
const requesting = ref(false);
const saving = computed(() => validating.value || requesting.value);
const createMode = ref<TourCreateMode>("manual");
const sourceModule = ref<TourLinkedSourceModule>("standard");
const sources = ref<TourSource[]>([]);
const sourcesLoading = ref(false);
const operators = ref<Array<{ id: string; name: string }>>([]);
const flightSession = ref(0);
const flightOptions = {
  pickup: reactive(new Map<string, TourFlightOption>()),
  drop: reactive(new Map<string, TourFlightOption>()),
};
const customerOptions = reactive(new Map<string, WebsiteCustomerItem>());
const customerSelectionRequired = ref(false);
const customerSelectionMessage = ref("");
const form = reactive(emptyTourForm());
const numberLoading = ref(false);
const numberError = ref("");
const numberRevision = ref(0);
const numberCoordinators = computed(() => operators.value.filter((item) => item.id !== user.userInfo.userId));
const numberCoordinatorName = computed(() =>
  numberCoordinators.value.find((item) => item.id === form.numberCoordinatorId)?.name,
);

const dialogTitle = computed(() => {
  if (props.ledgerDraft) return t(`ledger.direct.tourActions.${props.ledgerDraft.mode}`);
  return t(props.tour ? "common.edit" : "common.create");
});
const isHeadquarters = computed(() => user.userInfo.scope === "headquarters");
// 与后端一致：ROOT/业务负责人可指定本业务收客计调，其他计调只能是本人。最终由服务端授权。
const canAssignCollector = computed(() =>
  user.userInfo.formAccess?.assignTourCollector === true,
);
const isManual = computed(() =>
  props.tour ? props.tour.sourceModule === "manual" : createMode.value === "manual",
);
const source = computed(() =>
  !props.tour && createMode.value === "linked"
    ? sources.value.find((item) => item.inquiryId === form.inquiryId)
    : undefined,
);
const serviceDates = computed(() => {
  const selected = props.tour ?? source.value;
  return selected?.businessUnit === "website" ? selected.serviceDates ?? null : null;
});
const lastServiceDate = computed(() => serviceDates.value?.at(-1));
const estimatedDropAt = computed(() => {
  const flight = selectedFlight("drop");
  return lastServiceDate.value && flight ? selectedDatesDropAt(lastServiceDate.value, flight.departureTime) : "";
});
/** 系列询盘来源：每次成团单独填写本团出发日，天数继承冻结报价。 */
const isSeriesSource = computed(() =>
  props.tour ? props.tour.isSeriesSource : Boolean(source.value?.isSeries),
);
const unit = computed<TourBusinessUnit | null>(() => {
  if (props.tour) return props.tour.businessUnit;
  if (isManual.value) return form.businessUnit || null;
  return source.value?.businessUnit ?? null;
});
const flightQueryKey = computed(() => JSON.stringify([
  unit.value, props.tour?.id ?? "new", flightSession.value, locale.value, form.scheduleMode,
]));
const canSelectCustomer = computed(() => hasUserPermission(user.userInfo, "website:customer:list"));
const showCustomerSelection = computed(
  () => !props.tour && unit.value === "website" && canSelectCustomer.value,
);
const customerQueryKey = computed(() => JSON.stringify([
  unit.value, flightSession.value, locale.value,
]));
const selectedCustomer = computed(() => (form.customerId ? customerOptions.get(form.customerId) : undefined));
const selectedCustomerLabel = computed(() =>
  selectedCustomer.value
    ? customerDisplayName(selectedCustomer.value.name, t("websiteCustomer.unnamed"))
    : "",
);
const selectedCustomerDescription = computed(() =>
  selectedCustomer.value ? customerOptionDescription(selectedCustomer.value, t) : "",
);
const fixedPlatform = computed(() =>
  unit.value === "linxi" || unit.value === "website"
    ? t(`tour.fixedPlatforms.${unit.value}`)
    : "",
);
const collectOptions = computed(() => {
  const draft = props.ledgerDraft;
  if (draft) return [{ id: draft.collectCoordinatorId, name: draft.collectCoordinatorName }];
  // 普通计调编辑关联团时不改收客计调，避免操作计调把团转到自己名下。
  if (props.tour && !canAssignCollector.value) {
    return [{ id: props.tour.collectCoordinatorId, name: props.tour.collectCoordinatorName }];
  }
  const self = { id: user.userInfo.userId ?? "", name: user.userInfo.nickname || user.userInfo.username || "" };
  const options = canAssignCollector.value ? [...operators.value] : self.id ? [self] : [];
  const current = props.tour;
  if (current && !options.some((item) => item.id === current.collectCoordinatorId))
    options.push({ id: current.collectCoordinatorId, name: current.collectCoordinatorName });
  return options;
});
const pickerDefault = computed(() =>
  form.startDate ? new Date(`${form.startDate}T00:00:00`) : undefined,
);

function selectRule(labelKey: string) {
  return { required: true, message: t("common.selectRequired", { field: t(labelKey) }), trigger: "change" };
}
const inputRule = computed(() => ({
  required: true,
  whitespace: true,
  message: t("tour.inputRequired"),
  trigger: "blur",
}));
const headcountRule = computed(() => ({
  required: true,
  validator: (_rule: unknown, value: unknown, callback: (error?: Error) => void) =>
    typeof value === "number" && Number.isInteger(value) && value >= 0
      ? callback()
      : callback(new Error(t("tour.headcountRequired"))),
  trigger: "change",
}));
const rules = computed<FormRules>(() => ({
  tourNo: [{ ...inputRule.value, message: t("tour.numberRequired") }],
  adults: [headcountRule.value],
  children: [headcountRule.value],
  leaders: [headcountRule.value],
  inquiryId: [selectRule("tour.inquiry")],
  businessUnit: [selectRule("identity.businessUnit")],
  countryItemId: [selectRule("common.countryOrRegion")],
  collectCoordinatorId: [selectRule("tour.collectCoordinator")],
  agencyId: unit.value === "shengxu" && (!props.tour || props.tour.agencyId) ? [selectRule("tour.agency")] : [],
  itinerarySummary: [
    inputRule.value,
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
        isItinerarySummaryTooLong(value ?? "")
          ? callback(new Error(t("tour.itinerarySummaryTooLong")))
          : callback(),
      trigger: "blur",
    },
  ],
  startDate: [selectRule(isSeriesSource.value ? "tour.seriesStartDate" : "common.startDate")],
  days: [
    {
      validator: (_rule: unknown, value: unknown, callback: (error?: Error) => void) =>
        typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 365
          ? callback()
          : callback(new Error(t("itinerary.daysRange", { label: t("inquiry.plannedDays") }))),
      trigger: "change",
    },
  ],
  operatorId: [selectRule("tour.operator")],
  customerId: showCustomerSelection.value && form.customerMode === "existing"
    ? [selectRule("websiteCustomer.existingCustomer")]
    : [],
  pickupFlightId: [selectRule("tour.pickupFlight")],
  dropFlightId: [selectRule("tour.dropFlight")],
  pickupAt: [
    selectRule("tour.pickupAt"),
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
        manualScheduleError(form.startDate, value, "") === "pickupDate"
          ? callback(new Error(t("tour.pickupDateMismatch")))
          : callback(),
      trigger: "change",
    },
  ],
  dropAt: [
    selectRule("tour.dropAt"),
    {
      validator: (_rule: unknown, _value: unknown, callback: (error?: Error) => void) =>
        form.pickupAt && form.dropAt && form.dropAt < form.pickupAt
          ? callback(new Error(t("tour.dropBeforePickup")))
          : callback(),
      trigger: "change",
    },
  ],
}));

async function handleScheduleDateChange() {
  if (form.scheduleMode !== "manual") return;
  syncManualPickupDate(form);
  if (props.ledgerDraft && !props.tour) syncLedgerDropDate(form);
  await nextTick();
  const fields = ["pickupAt", "dropAt"] as const;
  const filledFields = fields.filter((field) => form[field]);
  if (filledFields.length) await formRef.value?.validateField(filledFields).catch(() => false);
}

async function loadLanguages(query: RemoteOptionsQuery) {
  const result = await tourService.guideLanguages(query);
  return { ...result, list: result.list.map((item) => ({ id: item.id, label: item.name })) };
}

function flightLabel(item: TourFlightOption) {
  const name = (zh: string, en: string) => (locale.value === "en" ? en : zh);
  return `${item.flightNumber} ${name(item.departureName, item.departureEnglishName)} ${item.departureTime} → ${name(item.arrivalName, item.arrivalEnglishName)} ${item.arrivalTime}`;
}

function originalFlight(kind: "pickup" | "drop"): TourFlightOption | undefined {
  const current = props.tour;
  const id = current?.[`${kind}FlightId`];
  const snapshot = current?.[`${kind}Flight`];
  if (!id || !snapshot) return;
  return {
    id,
    flightNumber: snapshot.flightNumber,
    departureTime: snapshot.departureTime,
    arrivalTime: snapshot.arrivalTime,
    departureCode: snapshot.departureAirport.code,
    departureName: snapshot.departureAirport.name,
    departureEnglishName: snapshot.departureAirport.englishName,
    arrivalCode: snapshot.arrivalAirport.code,
    arrivalName: snapshot.arrivalAirport.name,
    arrivalEnglishName: snapshot.arrivalAirport.englishName,
  };
}

function selectedFlight(kind: "pickup" | "drop") {
  const id = form[`${kind}FlightId`];
  const original = originalFlight(kind);
  return original?.id === id ? original : flightOptions[kind].get(id);
}

function selectedFlightLabel(kind: "pickup" | "drop") {
  const selected = selectedFlight(kind);
  return selected ? flightLabel(selected) : "";
}

async function loadFlights(query: RemoteOptionsQuery, kind: "pickup" | "drop") {
  const businessUnit = unit.value;
  if (!visible.value || form.scheduleMode !== "flight" || !businessUnit) return { list: [], total: 0 };
  const key = flightQueryKey.value;
  const result = await tourService.flights({ ...query, businessUnit });
  if (!visible.value || key !== flightQueryKey.value) return { list: [], total: 0 };
  const original = originalFlight(kind);
  return {
    ...result,
    list: result.list.map((item) => {
      flightOptions[kind].set(item.id, item);
      // 同一 ID 保存时继续沿用原团快照，候选页也显示这份快照。
      return { id: item.id, label: flightLabel(original?.id === item.id ? original : item) };
    }),
  };
}

function loadPickupFlights(query: RemoteOptionsQuery) {
  return loadFlights(query, "pickup");
}
function loadDropFlights(query: RemoteOptionsQuery) {
  return loadFlights(query, "drop");
}
async function loadWebsiteCustomers(query: RemoteOptionsQuery) {
  if (!visible.value || !showCustomerSelection.value) return { list: [], total: 0 };
  const result = await websiteCustomerService.list({
    page: query.page,
    pageSize: query.pageSize,
    keyword: query.keyword?.trim() || undefined,
  });
  return {
    total: result.total,
    list: result.list.map((item) => {
      customerOptions.set(item.id, item);
      return {
        id: item.id,
        label: customerDisplayName(item.name, t("websiteCustomer.unnamed")),
        description: customerOptionDescription(item, t),
      };
    }),
  };
}
function handleCustomerModeChange() {
  if (form.customerMode !== "existing") {
    form.customerId = "";
    formRef.value?.clearValidate(["customerId"]);
  }
}
function fail(error: unknown) {
  ElMessage.error(error instanceof Error ? error.message : String(error));
}

let sourcesGeneration = 0;
let choicesGeneration = 0;
let choicesUnit: TourBusinessUnit | null | undefined;

async function loadSources(keyword = "") {
  const generation = ++sourcesGeneration;
  sourcesLoading.value = true;
  try {
    const selected = source.value;
    const result = await tourService.sources(sourceModule.value, keyword);
    if (generation !== sourcesGeneration) return;
    sources.value = selected && !result.some((item) => item.inquiryId === selected.inquiryId)
      ? [selected, ...result] : result;
  } catch (error) {
    if (generation === sourcesGeneration) fail(error);
  } finally {
    if (generation === sourcesGeneration) sourcesLoading.value = false;
  }
}
async function loadChoices(businessUnit: TourBusinessUnit | null) {
  if (businessUnit === choicesUnit) return;
  choicesUnit = businessUnit;
  const generation = ++choicesGeneration;
  operators.value = [];
  if (!businessUnit) return;
  try {
    const result = await tourService.operators(businessUnit);
    if (generation !== choicesGeneration) return;
    operators.value = result;
    const current = props.tour;
    if (current) {
      if (!operators.value.some((item) => item.id === current.operatorId))
        operators.value.push({ id: current.operatorId, name: current.operatorName });
    } else if (
      isManual.value &&
      !form.collectCoordinatorId &&
      operators.value.some((item) => item.id === user.userInfo.userId)
    ) {
      form.collectCoordinatorId = user.userInfo.userId ?? "";
    }
  } catch (error) {
    if (generation !== choicesGeneration) return;
    choicesUnit = undefined;
    fail(error);
  }
}
function resetCreateForm() {
  sourcesGeneration++;
  sources.value = [];
  sourcesLoading.value = false;
  customerOptions.clear();
  customerSelectionRequired.value = false;
  customerSelectionMessage.value = "";
  const manual = createMode.value === "manual";
  Object.assign(form, emptyTourForm(), { scheduleMode: manual ? "manual" : "flight" });
  if (manual) {
    const scope = user.userInfo.scope;
    if (scope && scope !== "headquarters") form.businessUnit = scope;
    if (!canAssignCollector.value) form.collectCoordinatorId = user.userInfo.userId ?? "";
    void loadChoices(unit.value);
  } else {
    void loadChoices(null);
    void loadSources();
  }
}
function onOpen() {
  flightSession.value++;
  flightOptions.pickup.clear();
  flightOptions.drop.clear();
  customerOptions.clear();
  customerSelectionRequired.value = false;
  customerSelectionMessage.value = "";
  choicesUnit = undefined;
  const current = props.tour;
  if (current) {
    Object.assign(form, tourFormFromRecord(current));
    void loadChoices(current.businessUnit);
    return;
  }
  createMode.value = "manual";
  const draft = props.ledgerDraft;
  if (draft) {
    Object.assign(form, tourFormFromLedgerDraft(draft));
    // 业务和人员按台账固定，不加载候选，历史停用人员也能回显。
    operators.value = [{ id: draft.operatorId, name: draft.operatorName }];
    return;
  }
  sourceModule.value = ["linxi", "website"].includes(user.userInfo.scope ?? "") ? "website" : "standard";
  resetCreateForm();
}

function handleNumberInput() {
  form.manualTourNo = true;
  form.numberCoordinatorId = "";
  numberError.value = "";
}
function regenerateNumber(coordinatorId = "") {
  form.manualTourNo = false;
  form.numberCoordinatorId = coordinatorId;
  numberRevision.value++;
}

// 只预览，不领号。输入、切换来源或关闭弹窗后丢弃旧响应。
watch([
  visible, formSession, numberRevision, unit,
  () => form.manualTourNo,
  () => form.numberCoordinatorId,
  () => form.countryItemId,
  () => source.value?.countryCode,
  () => isManual.value || isSeriesSource.value ? form.startDate : source.value?.startDate,
], async (_, __, onCleanup) => {
  numberLoading.value = false;
  if (!visible.value || props.tour || form.manualTourNo) return;
  numberError.value = "";
  form.tourNo = "";
  const startDate = isManual.value || isSeriesSource.value ? form.startDate : source.value?.startDate;
  const countryCode = props.ledgerDraft?.countryCode || source.value?.countryCode;
  if (!unit.value || !startDate || (!countryCode && !form.countryItemId)) return;
  let stale = false;
  onCleanup(() => { stale = true; });
  numberLoading.value = true;
  try {
    const result = await tourService.previewNumber({
      businessUnit: unit.value,
      startDate,
      ...(countryCode ? { countryCode } : { countryItemId: form.countryItemId }),
      ...(form.numberCoordinatorId ? { numberCoordinatorId: form.numberCoordinatorId } : {}),
    });
    if (stale || form.manualTourNo) return;
    form.tourNo = result.tourNo;
    formRef.value?.clearValidate("tourNo");
  } catch (error) {
    if (!stale && !form.manualTourNo) {
      numberError.value = error instanceof Error ? error.message : t("tour.numberFailed");
    }
  } finally {
    if (!stale) numberLoading.value = false;
  }
});

watch(source, (current, previous) => {
  if (props.tour || isManual.value || current?.quoteId === previous?.quoteId) return;
  form.customerMode = "auto";
  form.customerId = "";
  customerSelectionRequired.value = false;
  customerSelectionMessage.value = "";
  if (!current?.serviceDates?.length && !previous?.serviceDates?.length) return;
  form.startDate = current?.isSeries ? "" : current?.startDate ?? "";
  form.scheduleMode = "flight";
  form.pickupFlightId = "";
  form.dropFlightId = "";
  form.pickupAt = "";
  form.dropAt = "";
});

// 新建时业务随来源或手选业务确定；业务变化后计调、航班和导游都需重新选择。
watch(unit, (value, previous) => {
  flightOptions.pickup.clear();
  flightOptions.drop.clear();
  if (props.tour || props.ledgerDraft || !visible.value || value === previous) return;
  form.numberCoordinatorId = "";
  form.agencyId = "";
  form.operatorId = "";
  form.pickupFlightId = "";
  form.dropFlightId = "";
  form.guideServices = [];
  form.customerMode = "auto";
  form.customerId = "";
  customerSelectionRequired.value = false;
  customerSelectionMessage.value = "";
  if (canAssignCollector.value) form.collectCoordinatorId = "";
  void loadChoices(value);
});
async function save() {
  if (saving.value || numberLoading.value) return;
  validating.value = true;
  try {
    const valid = await formRef.value?.validate().then(
      () => true,
      () => false,
    );
    if (!valid) return;
    const draft = props.ledgerDraft;
    if (draft) {
      const input = ledgerTourInput(form);
      if (!input) return;
      requesting.value = true;
      validating.value = false;
      await draft.submit(input);
      ElMessage.success(t("common.createSuccess"));
      visible.value = false;
      emit("saved");
      return;
    }
    const current = props.tour;
    const body = current
      ? null
      : isManual.value
        ? createTourRequest(form, { sourceModule: "manual" })
        : source.value
          ? createTourRequest(form, {
            sourceModule: sourceModule.value,
            inquiryId: source.value.inquiryId,
            quoteId: source.value.quoteId,
            businessUnit: source.value.businessUnit,
            ...(source.value.isSeries ? { seriesStartDate: form.startDate } : {}),
          }, serviceDates.value)
          : null;
    if (!current && !body) return;
    requesting.value = true;
    validating.value = false;
    if (current) await tourService.update(current.id, updateTourRequest(current, form));
    else if (body) await tourService.create(body);
    ElMessage.success(t(current ? "common.updateSuccess" : "common.createSuccess"));
    visible.value = false;
    emit("saved");
  } catch (error) {
    if ((error as { details?: { reasonCode?: string } } | null)?.details?.reasonCode === "TOUR_NUMBER_TAKEN") {
      numberError.value = t("tour.numberTaken");
      ElMessage.error(numberError.value);
      return;
    }
    if (isCustomerSelectionRequiredError(error)) {
      customerSelectionRequired.value = true;
      customerSelectionMessage.value = customerErrorMessage(error);
      if (canSelectCustomer.value && form.customerMode === "auto") {
        form.customerMode = "existing";
      }
      ElMessage.warning(customerSelectionMessage.value || t("websiteCustomer.selectionRequiredHint"));
      return;
    }
    // 冲突（如版本变化）保留表单内容，由用户调整后重试。
    fail(error);
  } finally {
    validating.value = false;
    requesting.value = false;
  }
}
// 在控件挂载前回填；重建表单以隔离旧校验状态及关闭动画期间残留的控件。
watch(visible, (opened) => {
  if (!opened) return;
  onOpen();
  formSession.value++;
}, { immediate: true });
</script>
