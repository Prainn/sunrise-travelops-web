<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      fill
      :data="rows"
      :row-key="(row: CatalogRow<WebsiteConfigHotel, CatalogHotelProfile>) => row.record.id"
      :empty-text="$t('websiteConfig.hotels.empty')"
    >
      <el-table-column :label="$t('common.nameZh')" class-name="table-primary" min-width="170">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>{{ row.record.nameZh }}</span>
            <span v-if="row.profile?.aliases?.length" class="text-xs text-muted">
              {{ row.profile.aliases.join($t("websiteConfig.listSeparator")) }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.nameEn')" min-width="160">
        <template #default="{ row }">
          {{ row.record.nameEn }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.cityRegion')" min-width="120">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>{{ labels[row.record.cityId] ?? row.record.cityId }}</span>
            <span v-if="row.profile?.areaId" class="text-xs text-muted">
              {{ labels[row.profile.areaId] ?? row.profile.areaId }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.hotels.price')" width="170" align="right">
        <template #default="{ row }">
          {{ formatMoney(row.record.price) }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.hotels.publicHotel')" width="110">
        <template #default="{ row }">
          {{ row.record.resourceId ? $t("websiteConfig.cities.linked") : $t("common.notLinked") }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('tripCard.resource.address')" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.record.address || "—" }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.evidence.checkedOn')" width="130">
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
        width="150"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <RowActions>
            <el-button type="primary" link @click="openEditor(row as CatalogRow<WebsiteConfigHotel, CatalogHotelProfile>)">
              {{ editable ? $t("common.edit") : $t("common.view") }}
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
        isNew
          ? $t('websiteConfig.hotels.create')
          : editable
            ? $t('websiteConfig.hotels.edit')
            : $t('websiteConfig.hotels.detail')
      "
      size="lg"
      :busy="saving || isSubmitting || detailLoading"
      destroy-on-close
    >
      <div v-loading="detailLoading">
        <CatalogWarningsBanner :warnings="activeWarnings" />
        <el-form
          v-if="record && profile"
          ref="formRef"
          :model="record"
          :rules="rules"
          :disabled="!editable || saving || isSubmitting"
          label-position="top"
        >
          <FormSection :title="$t('websiteConfig.catalog.hotelProfile.sectionBasic')">
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('common.cityRegion')" prop="cityId">
                <WebsiteCatalogSelect
                  :model-value="record.cityId"
                  group="cities"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  @update:model-value="handleCityChange"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.hotels.linkHotel')">
                <WebsiteResourceSelect
                  v-model="record.resourceId"
                  kind="hotel"
                  @select="handlePublicHotelSelect"
                />
              </el-form-item>
              <el-form-item :label="$t('common.nameZh')" prop="nameZh">
                <el-input v-model="record.nameZh" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('common.nameEn')" prop="nameEn">
                <el-input v-model="record.nameEn" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.aliases')">
                <CatalogTagsInput
                  v-model="profile.aliases"
                  :placeholder="$t('websiteConfig.catalog.aliasesPlaceholder')"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.hotels.price')" prop="price">
                <el-input v-model="record.price" inputmode="decimal" maxlength="13" />
              </el-form-item>
              <el-form-item :label="$t('tripCard.resource.address')">
                <div class="flex flex-col gap-1 w-full">
                  <el-input
                    v-model="record.address"
                    maxlength="500"
                    :placeholder="$t('tripCard.resource.addressPlaceholder')"
                  />
                  <p
                    v-if="record.resourceId && publicAddress !== null"
                    class="m-0 text-xs leading-4"
                    :class="publicAddress ? 'text-[var(--el-color-success)]' : 'text-muted'"
                  >
                    {{
                      publicAddress
                        ? $t("tripCard.resource.publicAddressActive", { address: publicAddress })
                        : $t("tripCard.resource.publicAddressEmpty")
                    }}
                  </p>
                </div>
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

          <FormSection :title="$t('websiteConfig.catalog.hotelProfile.sectionCondition')">
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.area')">
                <CatalogTypedPlaceSelect
                  v-model="profile.areaId"
                  :allowed-types="CATALOG_AREA_PLACE_TYPES"
                  :city-id="record.cityId"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :disabled="!record.cityId || !editable || saving || isSubmitting"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.lodgingType')">
                <CatalogPresetInput v-model="profile.lodgingType" preset="lodging" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.grade')">
                <CatalogPresetInput v-model="profile.grade" preset="grades" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.assessment')" class="col-span-full">
                <el-input
                  v-model="profile.assessment"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.hotelProfile.sectionAccess')">
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.directAccess')">
                <CatalogTriStateSelect v-model="profile.directAccess" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.vehicleTypes')">
                <CatalogTagsInput v-model="profile.vehicleTypes" preset="vehicles" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.parkingAvailable')">
                <CatalogTriStateSelect v-model="profile.parkingAvailable" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.dropOff')">
                <WebsiteCatalogSelect
                  v-model="profile.dropOffId"
                  group="places"
                  :city-id="record.cityId"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :disabled="!record.cityId"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.walkMeters')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="profile.walkMeters ?? null"
                  :min="1"
                  :max="1000000"
                  :precision="0"
                  @update:model-value="profile.walkMeters = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.walkMinutes')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="profile.walkMinutes ?? null"
                  :min="1"
                  :max="1000000"
                  :precision="0"
                  @update:model-value="profile.walkMinutes = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.parking')" class="col-span-full">
                <el-input
                  v-model="profile.parking"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.transfer')" class="col-span-full">
                <el-input
                  v-model="profile.transfer"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.hotelProfile.sectionService')">
            <p class="mt-0 mb-3 text-xs text-muted">
              {{ $t("websiteConfig.catalog.hotelProfile.breakfastNote") }}
            </p>
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.breakfast')">
                <CatalogTriStateSelect v-model="profile.breakfast" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.rateIncludesBreakfast')">
                <CatalogTriStateSelect v-model="profile.rateIncludesBreakfast" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.meals')">
                <CatalogTriStateSelect v-model="profile.meals" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.advanceBooking')">
                <CatalogTriStateSelect v-model="profile.advanceBooking" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.hotWater')">
                <CatalogTriStateSelect v-model="profile.hotWater" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.power')">
                <CatalogPresetInput v-model="profile.power" preset="power" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.hygiene')">
                <CatalogPresetInput v-model="profile.hygiene" preset="hygiene" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.hotelProfile.soundproofing')">
                <CatalogPresetInput v-model="profile.soundproofing" preset="soundproofing" />
              </el-form-item>
            </div>
          </FormSection>

          <CatalogEvidenceSection v-model="profile.evidence" :disabled="!editable || saving || isSubmitting" />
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
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import { websiteErrorMessage, websiteService, type WebsiteResourceOption } from "@/services/website.service";
import type { CatalogHotelProfile, CatalogRow, WebsiteConfigEditorProps, WebsiteConfigHotel } from "@/types/website";
import { formatMoney } from "@/utils";
import WebsiteResourceSelect from "@/views/website-inquiries/components/WebsiteResourceSelect.vue";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import { buildProfilePayload, CATALOG_AREA_PLACE_TYPES, cleanHotelProfile } from "../catalog-utils";
import { useWebsiteHotelRules } from "../useWebsiteConfigRules";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogTagsInput from "./CatalogTagsInput.vue";
import CatalogTriStateSelect from "./CatalogTriStateSelect.vue";
import CatalogTypedPlaceSelect from "./CatalogTypedPlaceSelect.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";
import CatalogPresetInput from "./CatalogPresetInput.vue";

const props = defineProps<WebsiteConfigEditorProps & { rows: CatalogRow<WebsiteConfigHotel, CatalogHotelProfile>[] }>();
const labels = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });
const visible = ref(false);
const isNew = ref(false);
const detailLoading = ref(false);
const hadProfile = ref(false);
const activeWarnings = ref<string[]>([]);
const record = ref<WebsiteConfigHotel>();
const profile = ref<CatalogHotelProfile>();
const publicAddress = ref<string | null>(null);
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const rules = useWebsiteHotelRules();

watch(
  () => [visible.value, record.value?.resourceId] as const,
  async ([isOpen, resourceId], _, onCleanup) => {
    publicAddress.value = null;
    if (!isOpen || !resourceId) return;
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    try {
      const detail = await websiteService.resource("hotel", resourceId);
      if (!cancelled) publicAddress.value = detail.address?.trim() ?? "";
    } catch {
      if (!cancelled) publicAddress.value = null;
    }
  },
);

function handlePublicHotelSelect(option: WebsiteResourceOption | undefined) {
  if (!option) {
    publicAddress.value = null;
    return;
  }
  const address = option.address?.trim() ?? "";
  publicAddress.value = address;
  if (address && record.value) record.value.address = address;
}

function handleCityChange(nextCityId: string) {
  if (!record.value || nextCityId === record.value.cityId) return;
  record.value.cityId = nextCityId;
  if (profile.value) {
    profile.value.areaId = undefined;
    profile.value.dropOffId = undefined;
  }
}

function hydrateDraft(hotel: WebsiteConfigHotel, hotelProfile: CatalogHotelProfile | undefined, warnings: string[]) {
  record.value = { ...cloneWebsiteDraft(hotel), address: hotel.address ?? "" };
  hadProfile.value = Boolean(hotelProfile);
  const nextProfile = hotelProfile ? cloneWebsiteDraft(hotelProfile) : { id: hotel.id };
  nextProfile.aliases ??= [];
  nextProfile.vehicleTypes ??= [];
  nextProfile.evidence ??= {};
  profile.value = nextProfile;
  activeWarnings.value = [...warnings];
}

async function openEditor(row?: CatalogRow<WebsiteConfigHotel, CatalogHotelProfile>) {
  isNew.value = !row;
  if (!row) {
    const id = crypto.randomUUID();
    hydrateDraft({
      id,
      status: "enabled",
      cityId: "",
      nameZh: "",
      nameEn: "",
      resourceId: null,
      price: "",
      address: "",
    }, undefined, []);
    visible.value = true;
    return;
  }
  hydrateDraft(row.record, row.profile, row.warnings);
  visible.value = true;
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<WebsiteConfigHotel, CatalogHotelProfile>("hotels", row.record.id, {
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
  if (!record.value || !profile.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !profile.value || !props.editable || props.saving) return;
    const result = cloneWebsiteDraft(record.value);
    const cleanedProfile = cleanHotelProfile(result.id, profile.value);
    const profilePayload = buildProfilePayload(cleanedProfile, hadProfile.value);
    if (await props.saveRecord(result, isNew.value, profilePayload)) visible.value = false;
  });
}

defineExpose({ openCreate: () => void openEditor() });
</script>
