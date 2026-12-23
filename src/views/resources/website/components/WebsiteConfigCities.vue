<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      fill
      :data="rows"
      :row-key="(row: CatalogRow<WebsiteCity, CatalogCityProfile>) => row.record.id"
      :empty-text="$t('websiteConfig.cities.empty')"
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
      <el-table-column :label="$t('common.nameEn')" min-width="170">
        <template #default="{ row }">
          {{ row.record.nameEn }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteItineraryUi.publicCity')" min-width="120">
        <template #default="{ row }">
          {{
            row.record.resourceId
              ? $t("websiteConfig.cities.linked")
              : $t("common.notLinked")
          }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.cityProfile.recommendedDays')" width="110" align="center">
        <template #default="{ row }">
          {{ row.profile?.recommendedDays ?? "—" }}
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
      <el-table-column
        :label="$t('tripCard.resource.photoColumn')"
        width="96"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <div class="h-[38px] flex items-center justify-center">
            <el-image
              v-if="row.record.imageId && imageUrls[row.record.imageId]"
              class="block w-[56px] h-[38px] rounded bg-[var(--el-fill-color-light)] cursor-pointer"
              fit="cover"
              :src="tripCardThumbnail(imageUrls[row.record.imageId])"
              loading="lazy"
              :preview-src-list="[imageUrls[row.record.imageId]!]"
              preview-teleported
            />
            <div
              v-else-if="row.record.imageId"
              class="w-[56px] h-[38px] rounded bg-[var(--el-fill-color-light)]"
              aria-hidden="true"
            />
            <span v-else class="text-muted">—</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.status')" width="100" align="center">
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
            <el-button type="primary" link @click="openEditor(row as CatalogRow<WebsiteCity, CatalogCityProfile>)">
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
          ? $t('city.create')
          : editable
            ? $t('city.edit')
            : $t('websiteConfig.cities.detail')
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
          <FormSection :title="$t('websiteConfig.catalog.cityProfile.sectionBasic')">
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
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
              <el-form-item :label="$t('websiteConfig.cities.linkCity')">
                <WebsiteResourceSelect v-model="record.resourceId" kind="city" />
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
              <el-form-item :label="$t('tripCard.resource.photo')" class="col-span-full">
                <TripCardImagePicker
                  v-model="record.imageId"
                  :initial-url="record.imageId ? imageUrls[record.imageId] : undefined"
                  :editable="editable && !saving && !isSubmitting"
                  @uploaded="(url) => record?.imageId && (imageUrls[record.imageId] = url)"
                />
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.cityProfile.sectionGuide')">
            <el-form-item :label="$t('websiteConfig.catalog.cityProfile.overview')">
              <el-input
                v-model="profile.overview"
                type="textarea"
                :rows="3"
                maxlength="2000"
              />
            </el-form-item>
            <div class="grid grid-cols-3 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.minDays')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="profile.minDays ?? null"
                  :min="1"
                  :max="1000"
                  :precision="0"
                  @update:model-value="profile.minDays = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.recommendedDays')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="profile.recommendedDays ?? null"
                  :min="1"
                  :max="1000"
                  :precision="0"
                  @update:model-value="profile.recommendedDays = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.maxDays')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="profile.maxDays ?? null"
                  :min="1"
                  :max="1000"
                  :precision="0"
                  @update:model-value="profile.maxDays = $event ?? undefined"
                />
              </el-form-item>
            </div>
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.bestMonths')">
                <el-select
                  v-model="profile.bestMonths"
                  class="w-full"
                  autocomplete="new-password"
                  multiple
                >
                  <el-option
                    v-for="month in 12"
                    :key="month"
                    :value="month"
                    :label="$t('websiteConfig.attractions.month', { month })"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.areaIds')">
                <WebsiteCatalogSelect
                  v-model="profile.areaIds"
                  group="places"
                  :city-id="record.id"
                  multiple
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :disabled="isNew"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.lodging')" class="col-span-full">
                <el-input
                  v-model="profile.lodging"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.cityProfile.tips')" class="col-span-full">
                <el-input
                  v-model="profile.tips"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.cityProfile.sectionArrivals')">
            <div class="flex flex-col gap-3">
              <div
                v-for="(arrival, index) in profile.arrivals"
                :key="arrival.id"
                class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
                  <el-button
                    v-if="editable"
                    type="danger"
                    link
                    @click="profile.arrivals?.splice(index, 1)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </div>
                <div class="grid grid-cols-1 gap-x-4 sm:grid-cols-2 min-w-0">
                  <el-form-item :label="$t('websiteConfig.catalog.cityProfile.hub')" class="min-w-0">
                    <CatalogTypedPlaceSelect
                      v-model="arrival.hubId"
                      :allowed-types="CATALOG_HUB_PLACE_TYPES"
                      :version="version"
                      :business-unit="businessUnit"
                      :labels="labels"
                      :disabled="!editable || saving || isSubmitting"
                      @labels="Object.assign(labels, $event)"
                    />
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.cityProfile.journey')" class="min-w-0">
                    <WebsiteCatalogSelect
                      v-model="arrival.journeyId"
                      group="journeys"
                      :to-city-id="isNew ? undefined : record.id"
                      :version="version"
                      :business-unit="businessUnit"
                      :labels="labels"
                      @labels="Object.assign(labels, $event)"
                    />
                  </el-form-item>
                  <el-form-item :label="$t('websiteConfig.catalog.cityProfile.advice')" class="sm:col-span-2 mb-0 min-w-0">
                    <el-input
                      v-model="arrival.advice"
                      type="textarea"
                      :rows="2"
                      maxlength="2000"
                    />
                  </el-form-item>
                </div>
                <CatalogEvidenceSection v-model="arrival.evidence" compact :disabled="!editable || saving || isSubmitting" />
              </div>
              <el-button v-if="editable" class="self-start" @click="addArrival">
                {{ $t("websiteConfig.catalog.cityProfile.addArrival") }}
              </el-button>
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
import { tripCardService } from "@/services/trip-card.service";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type { CatalogCityProfile, CatalogRow, WebsiteCity, WebsiteConfigEditorProps } from "@/types/website";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import WebsiteResourceSelect from "@/views/website-inquiries/components/WebsiteResourceSelect.vue";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import { buildProfilePayload, CATALOG_HUB_PLACE_TYPES, cleanCityProfile } from "../catalog-utils";
import { useWebsiteCityRules } from "../useWebsiteConfigRules";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogTagsInput from "./CatalogTagsInput.vue";
import CatalogTypedPlaceSelect from "./CatalogTypedPlaceSelect.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import TripCardImagePicker from "./TripCardImagePicker.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = defineProps<WebsiteConfigEditorProps & { rows: CatalogRow<WebsiteCity, CatalogCityProfile>[] }>();
const labels = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });
const visible = ref(false);
const isNew = ref(false);
const detailLoading = ref(false);
const hadProfile = ref(false);
const activeWarnings = ref<string[]>([]);
const record = ref<WebsiteCity>();
const profile = ref<CatalogCityProfile>();
const formRef = ref<FormInstance>();
const imageUrls = reactive<Record<string, string>>({});
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const rules = useWebsiteCityRules();

watch(
  () => props.rows.map((row) => row.record.imageId).filter((id): id is string => Boolean(id)),
  async (ids, _, onCleanup) => {
    const missing = [...new Set(ids)].filter((id) => !(id in imageUrls));
    if (!missing.length) return;
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    try {
      const urls = await tripCardService.imageUrls(missing);
      if (!cancelled) Object.assign(imageUrls, urls);
    } catch {
      // 图片缩略图查询失败不阻塞列表编辑。
    }
  },
  { immediate: true },
);

function hydrateDraft(city: WebsiteCity, cityProfile: CatalogCityProfile | undefined, warnings: string[]) {
  record.value = { ...cloneWebsiteDraft(city), imageId: city.imageId ?? null };
  hadProfile.value = Boolean(cityProfile);
  const nextProfile = cityProfile ? cloneWebsiteDraft(cityProfile) : { id: city.id };
  nextProfile.aliases ??= [];
  nextProfile.bestMonths ??= [];
  nextProfile.areaIds ??= [];
  nextProfile.arrivals ??= [];
  nextProfile.evidence ??= {};
  profile.value = nextProfile;
  activeWarnings.value = [...warnings];
}

async function openEditor(row?: CatalogRow<WebsiteCity, CatalogCityProfile>) {
  isNew.value = !row;
  if (!row) {
    const id = crypto.randomUUID();
    hydrateDraft({
      id,
      status: "enabled",
      nameZh: "",
      nameEn: "",
      resourceId: null,
      imageId: null,
    }, undefined, []);
    visible.value = true;
    return;
  }
  hydrateDraft(row.record, row.profile, row.warnings);
  visible.value = true;
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<WebsiteCity, CatalogCityProfile>("cities", row.record.id, {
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

function addArrival() {
  profile.value?.arrivals?.push({ id: crypto.randomUUID(), hubId: "" });
}

async function applyEdit() {
  if (!record.value || !profile.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !profile.value || !props.editable || props.saving) return;
    const result = cloneWebsiteDraft(record.value);
    const cleanedProfile = cleanCityProfile(result.id, profile.value);
    const profilePayload = buildProfilePayload(cleanedProfile, hadProfile.value);
    if (await props.saveRecord(result, isNew.value, profilePayload)) visible.value = false;
  });
}

defineExpose({ openCreate: () => void openEditor() });
</script>
