<template>
  <section class="flex flex-col gap-[12px] h-full min-h-0">
    <DataTable
      fill
      :data="rows"
      row-key="id"
      :empty-text="$t('websiteConfig.cities.empty')"
    >
      <el-table-column
        prop="nameZh"
        class-name="table-primary"
        :label="$t('common.nameZh')"
        min-width="160"
      />
      <el-table-column prop="nameEn" :label="$t('common.nameEn')" min-width="180" />
      <el-table-column :label="$t('websiteItineraryUi.publicCity')" min-width="160">
        <template #default="{ row }">
          {{
            row.resourceId
              ? $t("websiteConfig.cities.linked")
              : $t("common.notLinked")
          }}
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
      <!-- @vue-generic {WebsiteCity} -->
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
          ? $t('city.create')
          : editable
            ? $t('city.edit')
            : $t('websiteConfig.cities.detail')
      "
      size="md"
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
        <el-form-item :label="$t('common.nameZh')" prop="nameZh">
          <el-input v-model="record.nameZh" maxlength="150" />
        </el-form-item>
        <el-form-item :label="$t('common.nameEn')" prop="nameEn">
          <el-input v-model="record.nameEn" maxlength="150" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.cities.linkCity')">
          <WebsiteResourceSelect
            v-model="record.resourceId"
            kind="city"
          />
        </el-form-item>
        <el-form-item :label="$t('tripCard.resource.photo')">
          <TripCardImagePicker
            v-model="record.imageId"
            :initial-url="record.imageId ? imageUrls[record.imageId] : undefined"
            :editable="editable && !saving && !isSubmitting"
            @uploaded="(url) => record?.imageId && (imageUrls[record.imageId] = url)"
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
import type { WebsiteCity, WebsiteConfigEditorProps } from "@/types/website";
import { tripCardService } from "@/services/trip-card.service";
import { cloneWebsiteDraft } from "@/views/website-inquiries/options";
import WebsiteResourceSelect from "@/views/website-inquiries/components/WebsiteResourceSelect.vue";
import { useWebsiteCityRules } from "../useWebsiteConfigRules";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import TripCardImagePicker from "./TripCardImagePicker.vue";

const props = defineProps<WebsiteConfigEditorProps & { rows: WebsiteCity[] }>();
const visible = ref(false);
const isNew = ref(false);
const record = ref<WebsiteCity>();
const formRef = ref<FormInstance>();
const imageUrls = reactive<Record<string, string>>({});
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const rules = useWebsiteCityRules();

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

function openEditor(city?: WebsiteCity) {
  isNew.value = !city;
  record.value = city
    ? { ...cloneWebsiteDraft(city), imageId: city.imageId ?? null }
    : {
      id: crypto.randomUUID(),
      status: "enabled",
      nameZh: "",
      nameEn: "",
      resourceId: null,
      imageId: null,
    };
  visible.value = true;
}

async function applyEdit() {
  if (!record.value || !props.editable || props.saving) return;
  await submitForm(async () => {
    if (!record.value || !props.editable || props.saving) return;
    const result = cloneWebsiteDraft(record.value);
    if (await props.saveRecord(result, isNew.value)) visible.value = false;
  });
}

defineExpose({ openCreate: () => openEditor() });
</script>
