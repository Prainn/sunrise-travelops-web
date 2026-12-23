<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      fill
      :data="rows"
      row-key="id"
      :empty-text="$t('websiteConfig.attractions.empty')"
    >
      <el-table-column
        prop="nameZh"
        class-name="table-primary"
        :label="$t('common.nameZh')"
        min-width="160"
      />
      <el-table-column prop="nameEn" :label="$t('common.nameEn')" min-width="180" />
      <el-table-column :label="$t('common.cityRegion')" min-width="120">
        <template #default="{ row }">
          {{ labels[row.cityId] ?? row.cityId }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.type')" width="110">
        <template #default="{ row }">
          {{
            row.kind === "attraction"
              ? $t("websiteConfig.attractions.attraction")
              : $t("websiteConfig.attractions.component")
          }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('websiteConfig.attractions.recommendedMonths')" min-width="160">
        <template #default="{ row }">
          {{
            row.recommendedMonths.length
              ? $t("websiteConfig.attractions.months", {
                months: row.recommendedMonths.join($t("websiteConfig.listSeparator")),
              })
              : $t("websiteConfig.attractions.anyMonth")
          }}
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('websiteConfig.attractions.chargeable')"
        width="80"
        align="center"
      >
        <template #default="{ row }">
          {{ row.chargeable ? $t("common.yes") : $t("common.no") }}
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.price')" width="130" align="right">
        <template #default="{ row }">
          {{ row.chargeable ? formatMoney(row.price) : "-" }}
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('tripCard.resource.photoColumn')"
        width="96"
        align="center"
        :show-overflow-tooltip="false"
      >
        <template #default="{ row }">
          <el-image
            v-if="row.imageId && imageUrls[row.imageId]"
            class="w-[56px] h-[38px] rounded bg-[var(--el-fill-color-light)] cursor-pointer align-middle"
            fit="cover"
            :src="tripCardThumbnail(imageUrls[row.imageId])"
            loading="lazy"
            :preview-src-list="[imageUrls[row.imageId]!]"
            preview-teleported
          />
          <span v-else class="text-muted">—</span>
        </template>
      </el-table-column>
      <el-table-column :label="$t('common.status')" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="row.status === 'enabled' ? 'success' : 'info'">
            {{ row.status === "enabled" ? $t("common.enabled") : $t("common.disabled") }}
          </el-tag>
        </template>
      </el-table-column>
      <!-- @vue-generic {WebsiteAttraction} -->
      <WebsiteConfigActionsColumn
        :editable="editable"
        @open="openEditor"
        @remove="props.deleteRecord"
      />
    </DataTable>
    <AppDialog
      v-model="visible"
      :title="
        isNew
          ? $t('websiteConfig.attractions.create')
          : editable
            ? $t('websiteConfig.attractions.edit')
            : $t('websiteConfig.attractions.detail')
      "
      size="lg"
      :busy="saving || isSubmitting"
      destroy-on-close
    >
      <el-form
        v-if="record"
        ref="formRef"
        :model="record"
        :rules="rules"
        :disabled="!editable || saving || isSubmitting"
        label-width="auto"
      >
        <div class="grid grid-cols-2 gap-x-[20px] max-[650px]:grid-cols-1">
          <el-form-item :label="$t('common.cityRegion')" prop="cityId">
            <WebsiteConfigSelect
              v-model="record.cityId"
              group="cities"
              :version="version"
              :business-unit="businessUnit"
              :labels="labels"
              @labels="Object.assign(labels, $event)"
            />
          </el-form-item>
          <el-form-item :label="$t('common.type')">
            <el-select v-model="record.kind" autocomplete="new-password">
              <el-option value="attraction" :label="$t('websiteConfig.attractions.attraction')" />
              <el-option value="component" :label="$t('websiteConfig.attractions.component')" />
            </el-select>
          </el-form-item>
          <el-form-item :label="$t('common.nameZh')" prop="nameZh">
            <el-input v-model="record.nameZh" maxlength="150" />
          </el-form-item>
          <el-form-item :label="$t('common.nameEn')" prop="nameEn">
            <el-input v-model="record.nameEn" maxlength="150" />
          </el-form-item>
          <el-form-item :label="$t('websiteConfig.attractions.parent')" prop="parentId">
            <WebsiteConfigSelect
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
          <el-form-item :label="$t('websiteConfig.attractions.linkAttraction')">
            <WebsiteResourceSelect
              v-model="record.resourceId"
              kind="attraction"
              :selected-name="record.nameZh"
              @select="handlePublicAttractionSelect"
            />
          </el-form-item>
          <el-form-item :label="$t('websiteConfig.attractions.recommendedMonths')">
            <el-select v-model="record.recommendedMonths" autocomplete="new-password" multiple>
              <el-option
                v-for="month in 12"
                :key="month"
                :value="month"
                :label="$t('websiteConfig.attractions.month', { month })"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="$t('tripCard.resource.address')" class="col-span-full">
            <div class="flex flex-col gap-1 w-full">
              <p v-if="record.resourceId && publicAddress !== null" class="m-0 text-xs leading-4" :class="publicAddress ? 'text-[var(--el-color-success)]' : 'text-muted'">
                {{
                  publicAddress
                    ? $t("tripCard.resource.publicAddressActive", { address: publicAddress })
                    : $t("tripCard.resource.publicAddressEmpty")
                }}
              </p>
              <el-input
                v-model="record.address"
                maxlength="500"
                :placeholder="$t('tripCard.resource.addressPlaceholder')"
              />
            </div>
          </el-form-item>
          <el-form-item :label="$t('tripCard.resource.photo')" class="col-span-full">
            <TripCardImagePicker
              v-model="record.imageId"
              :initial-url="record.imageId ? imageUrls[record.imageId] : undefined"
              :editable="editable && !saving && !isSubmitting"
              @uploaded="(url) => record?.imageId && (imageUrls[record.imageId] = url)"
            />
          </el-form-item>
          <el-form-item :label="$t('websiteConfig.attractions.chargeableAttraction')">
            <el-switch v-model="record.chargeable" />
          </el-form-item>
          <el-form-item
            v-if="record.chargeable"
            :label="$t('websiteConfig.attractions.price')"
            prop="price"
          >
            <el-input v-model="record.price" inputmode="decimal" maxlength="13" />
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
      </el-form>
      <template #footer>
        <el-button :disabled="saving || isSubmitting" @click="visible = false">
          {{ editable ? $t("common.cancel") : $t("common.close") }}
        </el-button>
        <el-button
          v-if="editable"
          type="primary"
          :loading="saving || isSaving"
          :disabled="isSubmitting"
          @click="applyEdit"
        >
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>
  </section>
</template>

<script setup lang="ts">
import { tripCardThumbnail } from "@/utils/trip-card-image";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import WebsiteConfigActionsColumn from "./WebsiteConfigActionsColumn.vue";
import { reactive, ref, watch } from "vue";
import type { FormInstance } from "element-plus";
import type { WebsiteAttraction, WebsiteConfigEditorProps } from "@/types/website";
import { tripCardService } from "@/services/trip-card.service";
import { websiteService, type WebsiteResourceOption } from "@/services/website.service";
import { formatMoney } from "@/utils";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import WebsiteResourceSelect from "@/views/website-inquiries/components/WebsiteResourceSelect.vue";
import { useWebsiteAttractionRules } from "../useWebsiteConfigRules";
import WebsiteConfigSelect from "./WebsiteConfigSelect.vue";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import TripCardImagePicker from "./TripCardImagePicker.vue";

const props = defineProps<WebsiteConfigEditorProps & { rows: WebsiteAttraction[] }>();
const labels = reactive<Record<string, string>>({});
const imageUrls = reactive<Record<string, string>>({});
watch(() => props.references, (value) => Object.assign(labels, value), { immediate: true });
watch(
  () => props.rows.map((row) => row.imageId).filter((id): id is string => Boolean(id)),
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
const record = ref<WebsiteAttraction>();
const publicAddress = ref<string | null>(null);
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const rules = useWebsiteAttractionRules(record);

watch(
  () => [visible.value, record.value?.resourceId] as const,
  async ([isOpen, resourceId], _, onCleanup) => {
    publicAddress.value = null;
    if (!isOpen || !resourceId) return;
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    try {
      const detail = await websiteService.resource("attraction", resourceId);
      if (!cancelled) publicAddress.value = detail.address?.trim() ?? "";
    } catch {
      if (!cancelled) publicAddress.value = null;
    }
  },
);

function handlePublicAttractionSelect(option: WebsiteResourceOption | undefined) {
  if (!option) {
    publicAddress.value = null;
    return;
  }
  const address = option.address?.trim() ?? "";
  publicAddress.value = address;
  if (address && record.value) record.value.address = address;
}

function openEditor(item?: WebsiteAttraction) {
  isNew.value = !item;
  record.value = item
    ? {
      ...cloneWebsiteDraft(item),
      address: item.address ?? "",
      imageId: item.imageId ?? null,
    }
    : {
      id: crypto.randomUUID(),
      status: "enabled",
      cityId: "",
      parentId: null,
      nameZh: "",
      nameEn: "",
      resourceId: null,
      kind: "attraction",
      chargeable: true,
      price: "0.00",
      descriptionZh: "",
      descriptionEn: "",
      recommendedMonths: [],
      address: "",
      imageId: null,
    };
  visible.value = true;
}

/** 中英文变量须一致，任一侧修改后同时刷新两侧校验结果。 */
function validateCopyFields() {
  formRef.value?.validateField(["descriptionZh", "descriptionEn"]).catch(() => undefined);
}

async function applyEdit() {
  if (!record.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !props.editable || props.saving) return;
    const result = cloneWebsiteDraft(record.value);
    if (!result.chargeable) result.price = "0.00";
    if (await props.saveRecord(result, isNew.value)) visible.value = false;
  });
}

defineExpose({ openCreate: () => openEditor() });
</script>
