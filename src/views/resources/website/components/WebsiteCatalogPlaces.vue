<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      fill
      :data="rows"
      :row-key="(row: CatalogRow<CatalogPlace>) => row.record.id"
      :empty-text="$t('websiteConfig.catalog.places.empty')"
    >
      <el-table-column :label="$t('common.nameZh')" class-name="table-primary" min-width="180">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>{{ row.record.nameZh }}</span>
            <span v-if="row.record.aliases?.length" class="text-xs text-muted">
              {{ row.record.aliases.join($t("websiteConfig.listSeparator")) }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.nameEn')" min-width="170">
        <template #default="{ row }">
          {{ row.record.nameEn }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.cityRegion')" min-width="110">
        <template #default="{ row }">
          {{ labels[row.record.cityId] ?? row.record.cityId }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.places.type')" width="120">
        <template #default="{ row }">
          <el-tag size="small" effect="plain">
            {{ $t(`websiteConfig.catalog.placeTypes.${row.record.type}`) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.places.parent')" min-width="140">
        <template #default="{ row }">
          <span>
            {{ row.record.parentId ? (labels[row.record.parentId] ?? row.record.parentId) : "—" }}
          </span>
          <span v-if="row.record.attractionId" class="block text-xs text-muted">
            {{ labels[row.record.attractionId] ?? row.record.attractionId }}
          </span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.catalog.evidence.checkedOn')" width="130">
        <template #default="{ row }">
          <div class="flex flex-col gap-1">
            <span>{{ row.record.evidence?.checkedOn || "—" }}</span>
            <el-tag v-if="row.record.evidence?.pending" size="small" type="warning">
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
            <el-button type="primary" link @click="openEditor(row as CatalogRow<CatalogPlace>)">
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
          ? $t('websiteConfig.catalog.places.create')
          : editable
            ? $t('websiteConfig.catalog.places.edit')
            : $t('websiteConfig.catalog.places.detail')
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
          :rules="rules"
          :disabled="!editable || saving || isSubmitting"
          label-position="top"
        >
          <FormSection :title="$t('websiteConfig.catalog.places.sectionBasic')">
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
              <el-form-item :label="$t('websiteConfig.catalog.places.type')" prop="type">
                <el-select v-model="record.type" class="w-full" autocomplete="new-password">
                  <el-option
                    v-for="item in CATALOG_PLACE_TYPES"
                    :key="item"
                    :value="item"
                    :label="$t(`websiteConfig.catalog.placeTypes.${item}`)"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('common.nameZh')" prop="nameZh">
                <el-input v-model="record.nameZh" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('common.nameEn')" prop="nameEn">
                <el-input v-model="record.nameEn" maxlength="150" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.aliases')">
                <CatalogTagsInput
                  v-model="record.aliases"
                  :placeholder="$t('websiteConfig.catalog.aliasesPlaceholder')"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.parent')">
                <WebsiteCatalogSelect
                  v-model="record.parentId"
                  group="places"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :city-id="record.cityId"
                  :exclude-id="record.id"
                  :disabled="!record.cityId"
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.attraction')">
                <WebsiteCatalogSelect
                  v-model="record.attractionId"
                  group="attractions"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :city-id="record.cityId"
                  :disabled="!record.cityId"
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
              <template v-if="record.attractionId">
                <el-form-item :label="$t('websiteConfig.catalog.places.gateDirection')">
                  <el-select
                    v-model="record.gateDirection"
                    class="w-full"
                    autocomplete="new-password"
                    clearable
                  >
                    <el-option
                      v-for="dir in CATALOG_GATE_DIRECTIONS"
                      :key="dir"
                      :value="dir"
                      :label="$t(`websiteConfig.catalog.gateDirections.${dir}`)"
                    />
                  </el-select>
                </el-form-item>
                <el-form-item :label="$t('websiteConfig.catalog.places.recommended')">
                  <CatalogTriStateSelect v-model="record.recommended" />
                </el-form-item>
              </template>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.places.sectionLocation')">
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.places.address')">
                <el-input v-model="record.address" maxlength="2000" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.mapSource')">
                <CatalogPresetInput v-model="record.mapSource" preset="maps" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.mapId')">
                <el-input v-model="record.mapId" maxlength="2000" />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.mapUrl')">
                <el-input v-model="record.mapUrl" maxlength="2000" placeholder="https://..." />
              </el-form-item>
            </div>
            <div class="grid grid-cols-3 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.places.lng')">
                <StrictInputNumber
                  v-model="coordLng"
                  class="w-full"
                  :min="-180"
                  :max="180"
                  :precision="6"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.lat')">
                <StrictInputNumber
                  v-model="coordLat"
                  class="w-full"
                  :min="-90"
                  :max="90"
                  :precision="6"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.coordSystem')">
                <el-select
                  v-model="coordSystem"
                  class="w-full"
                  autocomplete="new-password"
                  clearable
                  filterable
                  allow-create
                  default-first-option
                  :placeholder="$t('websiteConfig.catalog.places.coordSystemPlaceholder')"
                >
                  <el-option
                    v-for="system in CATALOG_COORDINATE_SYSTEMS"
                    :key="system"
                    :value="system"
                    :label="system"
                  />
                </el-select>
              </el-form-item>
            </div>
          </FormSection>

          <FormSection :title="$t('websiteConfig.catalog.places.sectionOnsite')">
            <div class="grid grid-cols-3 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.places.advanceMinutes')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="record.advanceMinutes ?? null"
                  :min="1"
                  :max="1000000"
                  :precision="0"
                  @update:model-value="record.advanceMinutes = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.waitMinutes')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="record.waitMinutes ?? null"
                  :min="1"
                  :max="1000000"
                  :precision="0"
                  @update:model-value="record.waitMinutes = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.walkMinutes')">
                <StrictInputNumber
                  class="w-full"
                  :model-value="record.walkMinutes ?? null"
                  :min="1"
                  :max="1000000"
                  :precision="0"
                  @update:model-value="record.walkMinutes = $event ?? undefined"
                />
              </el-form-item>
            </div>
            <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
              <el-form-item :label="$t('websiteConfig.catalog.places.pickup')" class="col-span-full">
                <el-input
                  v-model="record.pickup"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.parking')" class="col-span-full">
                <el-input
                  v-model="record.parking"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.access')" class="col-span-full">
                <el-input
                  v-model="record.access"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.features')" class="col-span-full">
                <el-input
                  v-model="record.features"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.dining')" class="col-span-full">
                <el-input
                  v-model="record.dining"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.places.lodging')" class="col-span-full">
                <el-input
                  v-model="record.lodging"
                  type="textarea"
                  :rows="2"
                  maxlength="2000"
                />
              </el-form-item>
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
import type { CatalogPlace, CatalogRow, WebsiteConfigEditorProps } from "@/types/website";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import {
  CATALOG_COORDINATE_SYSTEMS,
  CATALOG_GATE_DIRECTIONS,
  CATALOG_PLACE_TYPES,
  cleanPlaceRecord,
} from "../catalog-utils";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogTagsInput from "./CatalogTagsInput.vue";
import CatalogTriStateSelect from "./CatalogTriStateSelect.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";
import CatalogPresetInput from "./CatalogPresetInput.vue";

const props = defineProps<WebsiteConfigEditorProps & { rows: CatalogRow<CatalogPlace>[] }>();
const { t } = useI18n();
const labels = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });

const visible = ref(false);
const isNew = ref(false);
const detailLoading = ref(false);
const activeWarnings = ref<string[]>([]);
const record = ref<CatalogPlace>();
const coordLng = ref<number | null>(null);
const coordLat = ref<number | null>(null);
const coordSystem = ref("");
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);

const rules = computed<FormRules<CatalogPlace>>(() => ({
  cityId: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("common.cityRegion") }), trigger: "change" }],
  type: [{ required: true, message: t("websiteConfig.validation.selectRequired", { field: t("websiteConfig.catalog.places.type") }), trigger: "change" }],
  nameZh: [
    { required: true, whitespace: true, message: t("resource.fieldRequired", { field: t("common.nameZh") }), trigger: "blur" },
    { max: 150, message: t("websiteConfig.validation.maxLength", { field: t("common.nameZh"), max: 150 }), trigger: "blur" },
  ],
  nameEn: [
    { required: true, whitespace: true, message: t("resource.fieldRequired", { field: t("common.nameEn") }), trigger: "blur" },
    { max: 150, message: t("websiteConfig.validation.maxLength", { field: t("common.nameEn"), max: 150 }), trigger: "blur" },
  ],
}));

function hydrateDraft(place: CatalogPlace, warnings: string[]) {
  record.value = cloneWebsiteDraft(place);
  activeWarnings.value = [...warnings];
  coordLng.value = place.coordinates?.lng ?? null;
  coordLat.value = place.coordinates?.lat ?? null;
  coordSystem.value = place.coordinates?.system ?? "";
}

async function openEditor(row?: CatalogRow<CatalogPlace>) {
  isNew.value = !row;
  if (!row) {
    hydrateDraft({
      id: crypto.randomUUID(),
      status: "enabled",
      cityId: "",
      type: "area",
      nameZh: "",
      nameEn: "",
      aliases: [],
      evidence: {},
    }, []);
    visible.value = true;
    return;
  }
  hydrateDraft(row.record, row.warnings);
  visible.value = true;
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<CatalogPlace>("places", row.record.id, {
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

function handleCityChange(nextCityId: string) {
  if (!record.value || nextCityId === record.value.cityId) return;
  record.value.cityId = nextCityId;
  record.value.parentId = undefined;
  record.value.attractionId = undefined;
  record.value.gateDirection = undefined;
  record.value.recommended = undefined;
}

async function applyEdit() {
  if (!record.value || !props.editable || props.saving) return;
  const hasAnyCoord = coordLng.value !== null || coordLat.value !== null || Boolean(coordSystem.value.trim());
  const hasAllCoord = coordLng.value !== null && coordLat.value !== null && Boolean(coordSystem.value.trim());
  if (hasAnyCoord && !hasAllCoord) {
    ElMessage.error(t("websiteConfig.catalog.places.coordIncomplete"));
    return;
  }
  await submitForm(async () => {
    if (!record.value || !props.editable || props.saving) return;
    const payload = cleanPlaceRecord({
      ...record.value,
      coordinates: hasAllCoord
        ? { lng: coordLng.value!, lat: coordLat.value!, system: coordSystem.value.trim() }
        : undefined,
    });
    if (await props.saveRecord(payload, isNew.value)) visible.value = false;
  });
}

defineExpose({ openCreate: () => void openEditor() });
</script>
