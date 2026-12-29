<template>
  <VehicleList ref="list" :editable="editable" @select="open" />
  <AppDialog
    v-model="visible"
    :title="vehicleName || $t('vehicleGallery.create')"
    :busy="busy"
    :before-close="close"
    size="lg"
    destroy-on-close
  >
    <template v-if="record">
      <el-form
        ref="formRef"
        :model="record"
        :rules="rules"
        :disabled="busy || !editable"
        label-width="auto"
        class="grid grid-cols-1 md:grid-cols-2 gap-x-4"
      >
        <el-form-item :label="$t('resource.vehicleModel')" prop="name">
          <el-input v-model.trim="record.name" maxlength="150" />
        </el-form-item>
        <el-form-item :label="$t('itinerary.vehicleServiceLevel')" prop="serviceLevel">
          <el-select v-model="record.serviceLevel" autocomplete="new-password">
            <el-option value="standard" :label="$t('resource.vehicleServiceLevels.standard')" />
            <el-option value="vip" :label="$t('resource.vehicleServiceLevels.vip')" />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('resource.seats')" prop="seats">
          <StrictInputNumber
            :model-value="record.seats"
            :disabled="busy || !editable"
            :min="1"
            :max="2147483647"
            :precision="0"
            @update:model-value="record.seats = $event ?? null"
          />
        </el-form-item>
        <el-form-item :label="$t('itinerary.priceUnit')" prop="unit">
          <el-select v-model="record.unit" autocomplete="new-password">
            <el-option
              v-for="unit in list?.units"
              :key="unit.code"
              :value="unit.code"
              :label="locale.toLowerCase().startsWith('en') ? unit.englishName : unit.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('resource.phone')" prop="phone">
          <el-input v-model.trim="record.phone" maxlength="50" />
        </el-form-item>
        <el-form-item :label="$t('common.status')" prop="status">
          <el-radio-group v-model="record.status">
            <el-radio value="enabled">
              {{ $t("common.enabled") }}
            </el-radio>
            <el-radio value="disabled">
              {{ $t("common.disabled") }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item class="md:col-span-2" :label="$t('common.remark')" prop="remark">
          <el-input v-model.trim="record.remark" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <FormSection :title="$t('vehicleGallery.photos')">
        <div v-if="editable" class="flex flex-wrap items-center gap-2 mb-3">
          <input
            ref="picker"
            type="file"
            hidden
            multiple
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            @change="upload"
          >
          <el-button :disabled="busy || record.photos.length >= 10" @click="picker?.click()">
            {{ $t("oss.upload") }}
          </el-button>
          <template v-if="progress">
            <span role="status" class="text-sm">{{ progressLabel }}</span>
            <el-progress
              class="flex-1 min-w-[160px]"
              :aria-label="progressLabel"
              :percentage="progress.percent"
              :stroke-width="8"
            />
          </template>
          <span v-else class="text-sm text-muted">{{ $t("vehicleGallery.limit") }}</span>
        </div>
        <FeedbackState v-if="!editable && !record.photos.length" :title="$t('common.noData')" />
        <div v-for="(photo, index) in record.photos" :key="photo.assetId" class="flex flex-wrap gap-3 items-start py-2">
          <el-image
            class="w-[136px] h-[98px] rounded bg-[var(--el-fill-color-light)] cursor-pointer"
            fit="contain"
            :src="photo.thumbnailUrl"
            :alt="photo.description || record.name"
            :preview-src-list="record.photos.map(item => item.originalUrl)"
            :initial-index="index"
            preview-teleported
          />
          <div class="flex-1 min-w-[180px]">
            <template v-if="editable">
              <el-input
                v-model="photo.description"
                type="textarea"
                maxlength="160"
                show-word-limit
                :aria-label="$t('vehicleGallery.caption')"
                :placeholder="$t('vehicleGallery.caption')"
                :disabled="busy"
              />
              <div v-if="photo.description.trim().split('\n').length > 3" class="text-sm text-[var(--el-color-danger)]">
                {{ $t('vehicleGallery.lines') }}
              </div>
              <el-button link :disabled="busy || !index" @click="move(index, -1)">
                {{ $t('common.moveUp') }}
              </el-button>
              <el-button link :disabled="busy || index === record.photos.length - 1" @click="move(index, 1)">
                {{ $t('common.moveDown') }}
              </el-button>
              <el-button
                link
                type="danger"
                :disabled="busy"
                @click="record.photos.splice(index, 1)"
              >
                {{ $t('common.remove') }}
              </el-button>
            </template>
            <span v-else-if="photo.description" class="whitespace-pre-wrap break-words">{{ photo.description }}</span>
          </div>
        </div>
      </FormSection>
    </template>
    <template #footer>
      <el-button :disabled="busy" @click="close">
        {{ $t(editable ? 'common.cancel' : 'common.close') }}
      </el-button>
      <el-button
        v-if="editable"
        type="primary"
        :loading="isSubmitting"
        :disabled="busy || !dirty || !valid"
        @click="save"
      >
        {{ $t('common.save') }}
      </el-button>
    </template>
  </AppDialog>
</template>
<script setup lang="ts">
import { uploadBatches } from "@/services/batch-upload";
import { computed, ref } from "vue";
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave } from "vue-router";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import { useResourceFormSubmit } from "../../useResourceFormSubmit";
import type { VehicleForm, VehicleGalleryRow } from "@/types/vehicle-gallery";
import AppDialog from "@/components/AppDialog/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import VehicleList from "@/components/VehicleGallery/VehicleList.vue";
import { useAccountSwitchGuard } from "@/composables/useAccountSwitchGuard";
import { vehicleGalleryService } from "@/services/vehicle-gallery.service";
import { websiteErrorMessage } from "@/services/website.service";

const props = defineProps<{ editable: boolean }>();
const MAX_VEHICLE_PHOTO_BYTES = 10 * 1024 * 1024;
const { t, locale } = useI18n();
const formRef = ref<FormInstance>();
const { isSubmitting, submitForm } = useResourceFormSubmit(formRef);
const required = (key: string) => ({ required: true, message: t("resource.fieldRequired", { field: t(key) }) });
const rules = computed<FormRules>(() => ({
  name: required("resource.vehicleModel"),
  serviceLevel: required("itinerary.vehicleServiceLevel"),
  seats: { ...required("resource.seats"), type: "integer", min: 1 },
  unit: required("itinerary.priceUnit"),
  status: required("common.status"),
}));
const list = ref<InstanceType<typeof VehicleList>>();
const canCreate = computed(() => props.editable && !!list.value && !list.value.loading && !list.value.error);
const visible = ref(false);
const vehicleName = ref("");
const progress = ref<{ current: number; total: number; percent: number; processing: boolean }>();
const progressLabel = computed(() => {
  const state = progress.value;
  if (!state) return "";
  return t(state.processing ? "vehicleGallery.processing" : "vehicleGallery.uploading", state);
});
const busy = computed(() => !!progress.value || isSubmitting.value);
const picker = ref<HTMLInputElement>();
const record = ref<VehicleForm>();
let original = "";
const dirty = computed(() => visible.value && JSON.stringify(record.value) !== original);
const valid = computed(() => record.value?.photos.every(photo => photo.description.trim().split("\n").length <= 3));
useAccountSwitchGuard({ dirty: () => dirty.value, saving: () => busy.value });
onBeforeRouteLeave(() => close());

function open(row?: VehicleGalleryRow) {
  if (row) {
    const { serviceLevel, unit, phone, remark } = row;
    if (!serviceLevel || !unit || phone === undefined || remark === undefined) return;
    record.value = { ...row, serviceLevel, unit, phone, remark, photos: row.photos.map(photo => ({ ...photo })) };
  } else {
    if (!canCreate.value) return;
    record.value = {
      id: "", version: "", code: "", name: "", serviceLevel: "standard", seats: null,
      unit: list.value?.units.some(unit => unit.code === "vehicleDay") ? "vehicleDay" : "",
      phone: "", remark: "", status: "enabled", photos: [],
    };
  }
  vehicleName.value = row?.name ?? "";
  original = JSON.stringify(record.value);
  visible.value = true;
}
async function close() {
  if (busy.value) return false;
  if (dirty.value) {
    try { await ElMessageBox.confirm(t("vehicleGallery.discard"), t("common.warning")); }
    catch { return false; }
  }
  visible.value = false;
  return true;
}
function move(index: number, delta: number) {
  const photos = record.value?.photos;
  if (photos) photos.splice(index + delta, 0, ...photos.splice(index, 1));
}
async function upload(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = "";
  const row = record.value;
  if (!row || !props.editable || busy.value || !files.length) return;
  if (files.some(file => !["image/jpeg", "image/png"].includes(file.type))) {
    ElMessage.warning(t("vehicleGallery.invalidType"));
    return;
  }
  if (row.photos.length + files.length > 10 || files.some(file => file.size > MAX_VEHICLE_PHOTO_BYTES)) {
    ElMessage.warning(t("vehicleGallery.limit"));
    return;
  }
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  let completedBytes = 0;
  try {
    let index = 0;
    for (const batch of uploadBatches(files)) {
      const bytes = batch.reduce((sum, file) => sum + file.size, 0);
      const updateProgress = (fraction: number) => {
        progress.value = {
          current: index + batch.length,
          total: files.length,
          percent: totalBytes ? Math.floor((completedBytes + bytes * fraction) * 100 / totalBytes) : 0,
          processing: fraction === 1,
        };
      };
      updateProgress(0);
      if (batch.length === 1) {
        row.photos.push(await vehicleGalleryService.upload(batch[0]!, updateProgress));
      } else {
        const results = await vehicleGalleryService.uploadBatch(batch, updateProgress);
        results.forEach((result, i) => {
          if (result.ok) row.photos.push(result.value);
          else ElMessage.error(`${batch[i]!.name}  ${result.message}`);
        });
      }
      completedBytes += bytes;
      index += batch.length;
    }
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    progress.value = undefined;
  }
}
async function save() {
  const row = record.value;
  if (!props.editable || !row || busy.value || !valid.value || !dirty.value) return;
  await submitForm(async () => {
    try {
      await vehicleGalleryService.save(row);
      visible.value = false;
      ElMessage.success(t("common.saveSuccess"));
      if (row.id) await list.value?.load();
      else list.value?.reset();
    } catch (cause) {
      ElMessage.error(websiteErrorMessage(cause));
    }
  });
}
defineExpose({ canCreate, openCreate: () => open() });
</script>
