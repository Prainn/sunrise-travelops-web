<template>
  <VehicleList ref="list" :editable="editable" @select="open" />
  <AppDialog
    v-model="visible"
    :title="record?.name"
    :busy="busy"
    :before-close="close"
    size="lg"
    destroy-on-close
  >
    <template v-if="record">
      <div v-if="editable" class="flex flex-wrap items-center gap-2 mb-3">
        <input
          ref="picker"
          type="file"
          hidden
          multiple
          :accept="IMAGE_ACCEPT"
          @change="upload"
        >
        <el-button :disabled="busy || record.photos.length >= 10" @click="picker?.click()">
          {{ $t("oss.upload") }}
        </el-button>
        <span class="text-sm text-muted">{{ $t("vehicleGallery.limit") }}</span>
      </div>
      <FeedbackState v-if="!record.photos.length" :title="$t('common.noData')" />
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
    </template>
    <template #footer>
      <el-button :disabled="busy" @click="close">
        {{ $t(editable ? 'common.cancel' : 'common.close') }}
      </el-button>
      <el-button
        v-if="editable"
        type="primary"
        :loading="busy"
        :disabled="!dirty || !valid"
        @click="save"
      >
        {{ $t('common.save') }}
      </el-button>
    </template>
  </AppDialog>
</template>
<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave } from "vue-router";
import type { VehicleGalleryRow } from "@/types/vehicle-gallery";
import AppDialog from "@/components/AppDialog/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import VehicleList from "@/components/VehicleGallery/VehicleList.vue";
import { useAccountSwitchGuard } from "@/composables/useAccountSwitchGuard";
import { vehicleGalleryService } from "@/services/vehicle-gallery.service";
import { websiteErrorMessage } from "@/services/website.service";
import { IMAGE_ACCEPT, validateImageFile } from "@/utils/image-file";

const props = defineProps<{ editable: boolean }>();
const { t } = useI18n();
const list = ref<InstanceType<typeof VehicleList>>();
const visible = ref(false);
const busy = ref(false);
const picker = ref<HTMLInputElement>();
const record = ref<VehicleGalleryRow>();
let original = "";
const dirty = computed(() => visible.value && JSON.stringify(record.value?.photos) !== original);
const valid = computed(() => record.value?.photos.every(photo => photo.description.trim().split("\n").length <= 3));
useAccountSwitchGuard({ dirty: () => dirty.value, saving: () => busy.value });
onBeforeRouteLeave(() => close());

function open(row: VehicleGalleryRow) {
  original = JSON.stringify(row.photos);
  record.value = { ...row, photos: row.photos.map(photo => ({ ...photo })) };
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
  if (row.photos.length + files.length > 10 || files.some(file => validateImageFile(file))) {
    ElMessage.warning(t("vehicleGallery.limit"));
    return;
  }
  busy.value = true;
  try {
    for (const file of files) row.photos.push(await vehicleGalleryService.upload(row.id, file));
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    busy.value = false;
  }
}
async function save() {
  if (!props.editable || !record.value || busy.value || !valid.value) return;
  busy.value = true;
  try {
    await vehicleGalleryService.save(record.value);
    visible.value = false;
    ElMessage.success(t("common.saveSuccess"));
    await list.value?.load();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    busy.value = false;
  }
}
</script>
