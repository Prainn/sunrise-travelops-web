<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      fill
      :data="rows"
      :row-key="(row: CatalogRow<WebsiteRoute, CatalogRouteProfile>) => row.record.id"
      :empty-text="$t('websiteConfig.routes.empty')"
    >
      <el-table-column :label="$t('websiteConfig.routes.nameZh')" class-name="table-primary" min-width="160">
        <template #default="{ row }">
          {{ row.record.nameZh }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.routes.nameEn')" min-width="170">
        <template #default="{ row }">
          {{ row.record.nameEn }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteItineraryUi.departureCity')" min-width="110">
        <template #default="{ row }">
          {{ labels[row.record.fromCityId] ?? row.record.fromCityId }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteItineraryUi.arrivalCity')" min-width="110">
        <template #default="{ row }">
          {{ labels[row.record.toCityId] ?? row.record.toCityId }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.routes.transport')" min-width="110">
        <template #default="{ row }">
          {{ getOptionLabel(TRANSPORT_OPTIONS, row.record.mode) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteReport.durationMinutes')" min-width="110" :show-overflow-tooltip="false">
        <template #default="{ row }">
          <el-button
            v-if="row.record.mode === 'private_vehicle'"
            type="primary"
            link
            :disabled="saving || isSubmitting"
            @click="openEditor(row as CatalogRow<WebsiteRoute, CatalogRouteProfile>, true)"
          >
            {{ $t("common.view") }}
          </el-button>
          <span v-else>
            {{
              row.record.durationMinutes == null
                ? $t("websiteReport.notSpecified")
                : $t("websiteReport.minutesValue", { value: row.record.durationMinutes })
            }}
          </span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteReport.distanceKm')" min-width="100">
        <template #default="{ row }">
          {{ row.record.distanceKm ?? "—" }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.routes.feeState')" min-width="140">
        <template #default="{ row }">
          {{ getOptionLabel(FEE_OPTIONS, row.record.feeState) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.evidence.checkedOn')" width="120">
        <template #default="{ row }">
          <div class="flex flex-col gap-1">
            <span>{{ row.profile?.evidence?.checkedOn || "—" }}</span>
            <el-tag v-if="row.profile?.evidence?.pending" size="small" type="warning">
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
          <el-tag :type="row.record.status === 'enabled' ? 'success' : 'info'">
            {{ row.record.status === "enabled" ? $t("common.enabled") : $t("common.disabled") }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('common.actions')"
        width="200"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <RowActions>
            <el-button type="primary" link @click="openEditor(row as CatalogRow<WebsiteRoute, CatalogRouteProfile>)">
              {{ editable ? $t("common.edit") : $t("common.view") }}
            </el-button>
            <el-button
              v-if="row.record.mode === 'hsr'"
              type="primary"
              link
              @click="emit('viewTrains', { id: row.record.id, label: row.record.nameZh })"
            >
              {{ $t("websiteConfig.catalog.journeys.viewTrains") }}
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
      :title="
        durationOnly
          ? $t('websiteConfig.routes.vehicleDurations', { name: record?.nameZh })
          : isNew
            ? $t('websiteConfig.routes.create')
            : editable
              ? $t('websiteConfig.routes.edit')
              : $t('websiteConfig.routes.detail')
      "
      size="lg"
      :busy="saving || isSubmitting || detailLoading"
      destroy-on-close
    >
      <div v-loading="detailLoading">
        <CatalogWarningsBanner :warnings="activeWarnings" />
        <el-form
          v-if="record"
          ref="formRef"
          :model="record"
          :rules="durationOnly ? { vehicleOptions: rules.vehicleOptions } : rules"
          :disabled="!editable || saving || isSubmitting"
          label-position="top"
        >
          <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
            <template v-if="!durationOnly">
              <el-form-item :label="$t('websiteItineraryUi.departureCity')" prop="fromCityId">
                <WebsiteCatalogSelect
                  v-model="record.fromCityId"
                  group="cities"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteItineraryUi.arrivalCity')" prop="toCityId">
                <WebsiteCatalogSelect
                  v-model="record.toCityId"
                  group="cities"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.routes.nameZh')" prop="nameZh">
                <el-input v-model="record.nameZh" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.routes.nameEn')" prop="nameEn">
                <el-input v-model="record.nameEn" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.routes.transport')">
                <el-select v-model="record.mode" class="w-full" autocomplete="new-password">
                  <el-option
                    v-for="option in TRANSPORT_OPTIONS"
                    :key="option.value"
                    :value="option.value"
                    :label="$t(option.labelKey)"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.routes.feeState')">
                <FeeStateSelect v-model="record.feeState" />
              </el-form-item>
            </template>
            <template v-if="record.mode === 'private_vehicle'">
              <el-form-item prop="vehicleOptions" label-width="0" class="col-span-2 max-[650px]:col-span-1">
                <div class="flex w-full min-w-0 flex-col gap-[12px]">
                  <DataTable :data="record.vehicleOptions" :empty-text="$t('websiteReport.notSpecified')">
                    <el-table-column :label="$t('resource.vehicleModel')" min-width="180">
                      <template #default="{ row, $index }">
                        <BusinessDictionarySelect
                          v-model="row.vehicleType"
                          type-code="vehicle-type"
                          :disabled-values="vehicleTypesInOtherRows($index)"
                          :placeholder="$t('websiteReport.vehicleSelectOrEnter')"
                          :aria-label="$t('resource.vehicleModel')"
                          @update:model-value="formRef?.validateField('vehicleOptions').catch(() => undefined)"
                        />
                      </template>
                    </el-table-column>
                    <el-table-column :label="$t('websiteReport.durationMinutes')" min-width="180">
                      <template #default="{ row }">
                        <StrictInputNumber
                          v-model="row.durationMinutes"
                          :min="1"
                          :max="525600"
                          :precision="0"
                          :placeholder="$t('websiteReport.notSpecified')"
                          :aria-label="$t('websiteReport.durationMinutes')"
                          @update:model-value="row.durationMinutes = $event ?? null"
                          @change="formRef?.validateField('vehicleOptions').catch(() => undefined)"
                        />
                      </template>
                    </el-table-column>
                    <el-table-column
                      v-if="editable"
                      :label="$t('common.actions')"
                      width="90"
                      align="center"
                    >
                      <template #default="{ $index }">
                        <el-button type="danger" link @click="record.vehicleOptions?.splice($index, 1)">
                          {{ $t("common.delete") }}
                        </el-button>
                      </template>
                    </el-table-column>
                  </DataTable>
                  <el-button
                    v-if="editable"
                    class="self-start"
                    :disabled="(record.vehicleOptions?.length ?? 0) >= 100"
                    @click="record.vehicleOptions?.push({ vehicleType: '', durationMinutes: null })"
                  >
                    {{ $t("common.create") }}
                  </el-button>
                </div>
              </el-form-item>
            </template>
            <WebsiteTransportFields
              v-if="!durationOnly"
              v-model="record"
              :mode="record.mode"
              :show-vehicle="false"
              :show-mileage="false"
              :show-duration="record.mode !== 'private_vehicle'"
            />
            <el-form-item v-if="!durationOnly" :label="$t('common.status')">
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
          <CatalogEvidenceSection
            v-if="!durationOnly && profile"
            v-model="profile.evidence"
            :disabled="!editable || saving || isSubmitting"
          />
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
import { reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import BusinessDictionarySelect from "@/components/BusinessDictionarySelect/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type { CatalogRouteProfile, CatalogRow, WebsiteConfigEditorProps, WebsiteRoute } from "@/types/website";
import FeeStateSelect from "@/views/website-inquiries/components/FeeStateSelect.vue";
import WebsiteTransportFields from "@/views/website-inquiries/itineraries/components/WebsiteTransportFields.vue";
import { cloneWebsiteDraft, FEE_OPTIONS, TRANSPORT_OPTIONS } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import { buildProfilePayload, cleanRouteProfile } from "../catalog-utils";
import { useWebsiteRouteRules } from "../useWebsiteConfigRules";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = defineProps<WebsiteConfigEditorProps & { rows: CatalogRow<WebsiteRoute, CatalogRouteProfile>[] }>();
const emit = defineEmits<{ viewTrains: [payload: { id: string; label: string }] }>();
const labels = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });
const visible = ref(false);
const isNew = ref(false);
const durationOnly = ref(false);
const detailLoading = ref(false);
const hadProfile = ref(false);
const activeWarnings = ref<string[]>([]);
const record = ref<WebsiteRoute>();
const profile = ref<CatalogRouteProfile>();
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const rules = useWebsiteRouteRules();

watch(() => record.value?.mode, (mode) => {
  if (!record.value) return;
  if (mode === "private_vehicle") {
    delete record.value.durationMinutes;
    record.value.vehicleOptions ??= [];
  } else {
    delete record.value.vehicleOptions;
    record.value.durationMinutes ??= null;
  }
});

const { t } = useI18n();

function getOptionLabel(options: Array<{ value: string; labelKey: string }>, value: string) {
  const labelKey = options.find((option) => option.value === value)?.labelKey;
  return labelKey ? t(labelKey) : value;
}

function vehicleTypesInOtherRows(rowIndex: number) {
  return (record.value?.vehicleOptions ?? [])
    .filter((_, index) => index !== rowIndex)
    .map((option) => option.vehicleType.trim())
    .filter(Boolean);
}

function hydrateDraft(route: WebsiteRoute, routeProfile: CatalogRouteProfile | undefined, warnings: string[]) {
  record.value = cloneWebsiteDraft(route);
  hadProfile.value = Boolean(routeProfile);
  profile.value = routeProfile ? cloneWebsiteDraft(routeProfile) : { id: route.id, evidence: {} };
  activeWarnings.value = [...warnings];
}

async function openEditor(row?: CatalogRow<WebsiteRoute, CatalogRouteProfile>, onlyDuration = false) {
  durationOnly.value = onlyDuration;
  isNew.value = !row;
  if (!row) {
    const id = crypto.randomUUID();
    hydrateDraft({
      id,
      status: "enabled",
      fromCityId: "",
      toCityId: "",
      mode: "private_vehicle",
      nameZh: "",
      nameEn: "",
      feeState: "INCLUDED",
      vehicleOptions: [],
      distanceKm: null,
    }, undefined, []);
    visible.value = true;
    return;
  }
  hydrateDraft(row.record, row.profile, row.warnings);
  visible.value = true;
  if (onlyDuration) return;
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<WebsiteRoute, CatalogRouteProfile>("routes", row.record.id, {
      businessUnit: props.businessUnit,
      version: props.version,
    });
    Object.assign(labels, detail.references);
    hydrateDraft(detail.item.record, detail.item.profile, detail.item.warnings);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    detailLoading.value = false;
  }
}

async function applyEdit() {
  if (!record.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !props.editable || props.saving) return;
    const result = cloneWebsiteDraft(record.value);
    const profilePayload = durationOnly.value
      ? undefined
      : buildProfilePayload(cleanRouteProfile(result.id, profile.value), hadProfile.value);
    if (await props.saveRecord(result, isNew.value, profilePayload)) visible.value = false;
  });
}

defineExpose({ openCreate: () => void openEditor() });
</script>
