<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      v-if="!importReview"
      fill
      :data="rows"
      :row-key="(row: CatalogRow<WebsiteAttraction, CatalogAttractionProfile>) => row.record.id"
      :empty-text="$t('websiteConfig.attractions.empty')"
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
      <el-table-column :label="$t('common.cityRegion')" min-width="115">
        <template #default="{ row }">
          <div class="flex flex-col gap-0.5">
            <span>{{ labels[row.record.cityId] ?? row.record.cityId }}</span>
            <span v-if="row.profile?.areaId" class="text-xs text-muted">
              {{ labels[row.profile.areaId] ?? row.profile.areaId }}
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.type')" width="105">
        <template #default="{ row }">
          {{
            row.record.kind === "attraction"
              ? $t("websiteConfig.attractions.attraction")
              : $t("websiteConfig.attractions.component")
          }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.attractions.recommendedMonths')" min-width="135">
        <template #default="{ row }">
          {{
            row.record.recommendedMonths.length
              ? $t("websiteConfig.attractions.months", {
                months: row.record.recommendedMonths.join($t("websiteConfig.listSeparator")),
              })
              : $t("websiteConfig.attractions.anyMonth")
          }}
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('websiteConfig.attractions.chargeable')"
        width="76"
        align="center"
      >
        <template #default="{ row }">
          {{ row.record.chargeable ? $t("common.yes") : $t("common.no") }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.attractions.referencePrice')" width="120" align="right">
        <template #default="{ row }">
          <div>{{ row.record.chargeable ? formatMoney(row.record.price) : "-" }}</div>
          <el-tag v-if="referencePending(row.profile)" size="small" type="warning">
            {{ $t("websiteConfig.catalog.evidence.pendingTag") }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        v-if="activeDay"
        :label="$t('websiteConfig.catalog.attractionProfile.openHoursColumn')"
        min-width="180"
      >
        <template #default="{ row }">
          <div v-if="row.info.hours?.length" class="flex flex-col gap-1 text-xs">
            <div v-for="(entry, idx) in row.info.hours" :key="`${entry.id}-${entry.targetId ?? 'all'}-${idx}`">
              <span v-if="entry.targetId" class="font-medium mr-1">
                {{ $t("websiteConfig.catalog.attractionProfile.targetExperience", { name: labels[entry.targetId] ?? entry.targetId }) }}
              </span>
              <span :class="entry.windows.length ? '' : 'text-[var(--el-color-danger)]'">
                {{
                  formatOpeningWindowRanges(
                    entry,
                    $t("websiteConfig.catalog.attractionProfile.closedAllDay"),
                    $t("websiteConfig.catalog.attractionProfile.closedOnlyRule"),
                  )
                }}
              </span>
            </div>
          </div>
          <span v-else class="text-muted">-</span>
        </template>
      </el-table-column>
      <CatalogVerificationColumn source="profile" />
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
            <span v-else class="text-muted">-</span>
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
            <el-button type="primary" link @click="openEditor(row as CatalogRow<WebsiteAttraction, CatalogAttractionProfile>)">
              {{ editable ? $t("common.edit") : $t("common.view") }}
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
      class="attraction-editor-dialog"
      :title="
        isNew
          ? $t('websiteConfig.attractions.create')
          : editable
            ? $t('websiteConfig.attractions.edit')
            : $t('websiteConfig.attractions.detail')
      "
      size="xl"
      :busy="saving || isSubmitting || detailLoading"
      destroy-on-close
      @closed="importReview?.close()"
    >
      <slot name="suggestions" />
      <div v-loading="detailLoading" class="flex flex-col flex-1 min-h-0 overflow-hidden">
        <div class="shrink-0 px-[var(--overlay-padding)] pt-2 bg-[var(--content-bg)]">
          <el-tabs v-model="dialogTab" class="attraction-dialog-tabs">
            <el-tab-pane :label="$t('websiteConfig.catalog.attractionProfile.tabBasic')" name="basic" />
            <el-tab-pane :label="$t('websiteConfig.catalog.attractionProfile.tabTickets')" name="tickets" />
            <el-tab-pane :label="$t('websiteConfig.catalog.attractionProfile.tabSchedule')" name="schedule" />
            <el-tab-pane :label="$t('websiteConfig.catalog.attractionProfile.tabExperiences')" name="experiences" />
            <el-tab-pane :label="$t('websiteConfig.catalog.attractionProfile.tabReservation')" name="reservation" />
          </el-tabs>
        </div>
        <div ref="scrollBody" class="flex-1 min-h-0 overflow-y-auto px-[var(--overlay-padding)] py-4">
          <CatalogWarningsBanner :warnings="activeWarnings" />
          <el-form
            v-if="record && profile"
            ref="formRef"
            :model="{ ...record, referenceTicketId: profile.referenceTicketId, tickets: profile.tickets, policies: profile.policies }"
            :rules="rules"
            :disabled="!editable || saving || isSubmitting"
            label-position="top"
          >
            <div v-show="dialogTab === 'basic'" data-section="basic" class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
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
              <el-form-item :label="$t('common.type')">
                <el-select v-model="record.kind" class="w-full" autocomplete="new-password">
                  <el-option value="attraction" :label="$t('websiteConfig.attractions.attraction')" />
                  <el-option value="component" :label="$t('websiteConfig.attractions.component')" />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.attractions.parent')" prop="parentId">
                <WebsiteCatalogSelect
                  v-model="record.parentId"
                  group="attractions"
                  :version="version"
                  :business-unit="businessUnit"
                  :labels="labels"
                  :city-id="record.cityId"
                  :disabled="!record.cityId"
                  :exclude-id="record.id"
                  nullable
                  @labels="Object.assign(labels, $event)"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.area')">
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
              <el-form-item :label="$t('websiteConfig.attractions.linkAttraction')">
                <WebsiteResourceSelect
                  v-model="record.resourceId"
                  kind="attraction"
                  :selected-name="record.nameZh"
                  @select="handlePublicAttractionSelect"
                />
              </el-form-item>
              <el-form-item :label="$t('tripCard.resource.address')">
                <el-input
                  v-model="record.address"
                  maxlength="500"
                  :placeholder="$t('tripCard.resource.addressPlaceholder')"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.attractions.recommendedMonths')">
                <el-select
                  v-model="record.recommendedMonths"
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
              <el-form-item :label="$t('websiteConfig.attractions.chargeableAttraction')">
                <el-switch v-model="record.chargeable" />
                <el-button
                  v-if="record.chargeable"
                  link
                  type="primary"
                  class="ml-3"
                  @click="dialogTab = 'tickets'"
                >
                  {{ $t("websiteConfig.attractions.setReference") }}
                </el-button>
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
              <el-form-item :label="$t('websiteConfig.templates.zh')" prop="descriptionZh" class="col-span-full">
                <el-input
                  v-model="record.descriptionZh"
                  type="textarea"
                  :rows="4"
                  maxlength="2000"
                  show-word-limit
                  @blur="validateCopyFields"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.templates.en')" prop="descriptionEn" class="col-span-full">
                <el-input
                  v-model="record.descriptionEn"
                  type="textarea"
                  :rows="4"
                  maxlength="2000"
                  show-word-limit
                  @blur="validateCopyFields"
                />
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

            <div v-show="dialogTab === 'tickets'" data-section="tickets">
              <AttractionTicketsEditor
                v-model:profile="profile"
                :chargeable="record.chargeable"
                :attraction-id="record.id"
                :city-id="record.cityId"
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :external-tickets="childTicketOptions"
                :editable="editable"
                :disabled="!editable || saving || isSubmitting"
                @labels="Object.assign(labels, $event)"
              />
            </div>

            <div v-show="dialogTab === 'schedule'" data-section="schedule">
              <AttractionScheduleEditor
                v-model:profile="profile"
                :attraction-id="record.id"
                :city-id="record.cityId"
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :external-tickets="childTicketOptions"
                :editable="editable"
                :disabled="!editable || saving || isSubmitting"
                @labels="Object.assign(labels, $event)"
              />
            </div>

            <div v-show="dialogTab === 'experiences'" data-section="experiences">
              <AttractionExperienceEditor
                v-model:profile="profile"
                :attraction-id="record.id"
                :city-id="record.cityId"
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :external-tickets="childTicketOptions"
                :editable="editable"
                :disabled="!editable || saving || isSubmitting"
                @labels="Object.assign(labels, $event)"
              />
            </div>

            <div v-show="dialogTab === 'reservation'" data-section="reservation" class="flex flex-col gap-4">
              <CatalogReservationEditor
                v-model="profile.reservation"
                :compact="false"
                :disabled="!editable || saving || isSubmitting"
              />
              <CatalogEvidenceSection
                v-model="profile.evidence"
                :disabled="!editable || saving || isSubmitting"
              />
            </div>
          </el-form>
        </div>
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
import { nextTick, onMounted, reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import { tripCardService } from "@/services/trip-card.service";
import { websiteErrorMessage, websiteService, type WebsiteResourceOption } from "@/services/website.service";
import type {
  CatalogAttractionProfile,
  CatalogRow,
  WebsiteAttraction,
  WebsiteCatalogEditorProps,
} from "@/types/website";
import { formatMoney } from "@/utils";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import WebsiteResourceSelect from "@/views/website-inquiries/components/WebsiteResourceSelect.vue";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import {
  buildProfilePayload,
  CATALOG_AREA_PLACE_TYPES,
  cleanAttractionProfile,
  formatOpeningWindowRanges,
} from "../catalog-utils";
import { useWebsiteAttractionRules } from "../useWebsiteConfigRules";
import AttractionExperienceEditor from "./AttractionExperienceEditor.vue";
import AttractionScheduleEditor from "./AttractionScheduleEditor.vue";
import AttractionTicketsEditor from "./AttractionTicketsEditor.vue";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogReservationEditor from "./CatalogReservationEditor.vue";
import CatalogTagsInput from "./CatalogTagsInput.vue";
import CatalogTypedPlaceSelect from "./CatalogTypedPlaceSelect.vue";
import CatalogVerificationColumn from "./CatalogVerificationColumn.vue";
import CatalogWarningsBanner from "./CatalogWarningsBanner.vue";
import TripCardImagePicker from "./TripCardImagePicker.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = defineProps<WebsiteCatalogEditorProps<WebsiteAttraction, CatalogAttractionProfile> & {
  activeDay?: string;
  attractionId?: string;
  sourceVersion?: number;
}>();

const { t } = useI18n();
const labels = reactive<Record<string, string>>({});
const imageUrls = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });
watch(
  () => (props.rows ?? []).map((row) => row.record.imageId).filter((id): id is string => Boolean(id)),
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

const visible = ref(false);
const isNew = ref(false);
const detailLoading = ref(false);
const hadProfile = ref(false);
const dialogTab = ref("basic");
const scrollBody = ref<HTMLElement>();
watch(dialogTab, () => scrollBody.value?.scrollTo({ top: 0 }), { flush: "post" });
const activeWarnings = ref<string[]>([]);
const record = ref<WebsiteAttraction>();
const profile = ref<CatalogAttractionProfile>();
const childTicketOptions = ref<Array<{ id: string; label: string; isBundle?: boolean; isPercent?: boolean }>>([]);
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const rules = useWebsiteAttractionRules(record, profile);

onMounted(() => {
  if (!props.attractionId || props.importReview) return;
  if (props.sourceVersion !== undefined && props.sourceVersion !== props.version) {
    ElMessage.warning(t("websiteAssistant.citationUnavailable"));
    return;
  }
  visible.value = true;
  void loadAttractionDetail(props.attractionId);
});

function referencePending(item?: CatalogAttractionProfile) {
  return item?.tickets?.find((ticket) => ticket.id === item.referenceTicketId)?.evidence?.pending;
}

function handlePublicAttractionSelect(option: WebsiteResourceOption | undefined) {
  const address = option?.address?.trim() ?? "";
  if (address && record.value) record.value.address = address;
}

function handleCityChange(nextCityId: string) {
  if (!record.value || nextCityId === record.value.cityId) return;
  record.value.cityId = nextCityId;
  record.value.parentId = null;
  if (profile.value) profile.value.areaId = undefined;
}

function hydrateDraft(
  item: WebsiteAttraction,
  itemProfile: CatalogAttractionProfile | undefined,
  warnings: string[],
) {
  record.value = {
    ...cloneWebsiteDraft(item),
    address: item.address ?? "",
    imageId: item.imageId ?? null,
  };
  hadProfile.value = Boolean(itemProfile);
  const nextProfile = itemProfile ? cloneWebsiteDraft(itemProfile) : { id: item.id };
  nextProfile.aliases ??= [];
  nextProfile.tickets ??= [];
  nextProfile.policies ??= [];
  nextProfile.visits ??= [];
  nextProfile.openings ??= [];
  nextProfile.sessions ??= [];
  nextProfile.experiences ??= [];
  nextProfile.observations ??= [];
  nextProfile.evidence ??= {};
  profile.value = nextProfile;
  activeWarnings.value = [...warnings];
}

async function loadChildComponentTickets(parentId: string) {
  childTicketOptions.value = [];
  try {
    const page = await websiteService.catalogRecords<WebsiteAttraction, CatalogAttractionProfile>("attractions", {
      businessUnit: props.businessUnit,
      version: props.version,
      parentId,
      page: 1,
      pageSize: 100,
    });
    const list: Array<{ id: string; label: string; isBundle?: boolean; isPercent?: boolean }> = [];
    for (const child of page.list) {
      for (const ticket of child.profile?.tickets ?? []) {
        list.push({
          id: ticket.id,
          label: `${child.record.nameZh} / ${ticket.name}`,
          isBundle: Boolean(ticket.bundle?.length),
          isPercent: ticket.pricing === "percent",
        });
      }
    }
    childTicketOptions.value = list;
  } catch {
    // 加载子组件票种失败不阻塞本景点编辑。
  }
}

async function openEditor(row?: CatalogRow<WebsiteAttraction, CatalogAttractionProfile>) {
  dialogTab.value = "basic";
  childTicketOptions.value = [];
  isNew.value = props.importReview?.create ?? !row;
  if (!row) {
    const id = crypto.randomUUID();
    hydrateDraft({
      id,
      status: props.importReview ? "disabled" : "enabled",
      cityId: "",
      parentId: null,
      nameZh: props.importReview?.target ?? "",
      nameEn: "",
      resourceId: null,
      kind: "attraction",
      chargeable: !props.importReview,
      price: "0.00",
      descriptionZh: "",
      descriptionEn: "",
      recommendedMonths: [],
      address: "",
      imageId: null,
    }, undefined, []);
    visible.value = true;
    return;
  }
  hydrateDraft(row.record, row.profile, row.warnings);
  visible.value = true;
  if (props.importReview) return;
  await loadAttractionDetail(row.record.id);
}

async function loadAttractionDetail(id: string) {
  detailLoading.value = true;
  try {
    const detail = await websiteService.catalogDetail<WebsiteAttraction, CatalogAttractionProfile>(
      "attractions",
      id,
      {
        businessUnit: props.businessUnit,
        version: props.version,
        ...(props.activeDay ? { day: props.activeDay } : {}),
      },
    );
    Object.assign(labels, detail.references);
    hydrateDraft(detail.item.record, detail.item.profile, detail.item.warnings);
    if (detail.item.record.kind === "attraction") {
      void loadChildComponentTickets(detail.item.record.id);
    }
  } catch (cause) {
    if (!record.value) visible.value = false;
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    detailLoading.value = false;
  }
}

/** 中英文变量须一致，任一侧修改后同时刷新两侧校验结果。 */
function validateCopyFields() {
  formRef.value?.validateField(["descriptionZh", "descriptionEn"]).catch(() => undefined);
}

async function applyEdit() {
  if (!record.value || !profile.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !profile.value || !props.editable || props.saving) return;
    const result = cloneWebsiteDraft(record.value);
    const cleanedProfile = cleanAttractionProfile(result.id, profile.value);
    if (!result.chargeable) delete cleanedProfile.referenceTicketId;
    const profilePayload = buildProfilePayload(cleanedProfile, hadProfile.value);
    if (await props.saveRecord(result, isNew.value, profilePayload)) visible.value = false;
  });
  if (!visible.value) return;
  await nextTick();
  const invalid = scrollBody.value?.querySelector<HTMLElement>(".el-form-item.is-error, [aria-invalid=true]");
  if (!invalid) return;
  dialogTab.value = invalid.closest<HTMLElement>("[data-section]")?.dataset.section ?? "basic";
  const detail = invalid.closest("details");
  if (detail) detail.open = true;
  await nextTick();
  invalid.scrollIntoView({ block: "center" });
}

defineExpose({ openCreate: () => void openEditor(), openEditor });
</script>

<style lang="scss">
.el-dialog.app-dialog.attraction-editor-dialog > .el-dialog__body {
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
}
</style>

<style scoped lang="scss">
.attraction-dialog-tabs {
  :deep(.el-tabs__header) {
    margin: 0;
  }

  :deep(.el-tabs__content) {
    display: none;
  }
}
</style>
