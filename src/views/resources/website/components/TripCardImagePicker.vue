<template>
  <div class="flex flex-col gap-2 w-full">
    <div v-if="previewUrl" class="flex flex-wrap items-start gap-3">
      <el-image
        class="w-[148px] h-[98px] rounded bg-[var(--el-fill-color-light)] cursor-pointer border border-[var(--el-border-color-lighter)] border-solid"
        fit="cover"
        :src="tripCardThumbnail(previewUrl)"
        loading="lazy"
        :preview-src-list="[previewUrl]"
        preview-teleported
      />
      <div v-if="editable" class="flex flex-wrap items-center gap-2 pt-1">
        <el-button :loading="uploading" :disabled="uploading" @click="picker?.click()">
          {{ $t("tripCard.resource.replacePhoto") }}
        </el-button>
        <el-button
          type="danger"
          plain
          :disabled="uploading"
          @click="removePhoto"
        >
          {{ $t("tripCard.resource.removePhoto") }}
        </el-button>
      </div>
    </div>
    <div v-else-if="editable" class="flex flex-wrap items-center gap-2">
      <el-button :loading="uploading" :disabled="uploading" @click="picker?.click()">
        {{ $t("tripCard.resource.uploadPhoto") }}
      </el-button>
    </div>
    <span v-else class="text-sm text-muted">
      {{ $t("tripCard.cities.noPhoto") }}
    </span>
    <div v-if="uploading" class="w-full max-w-[260px]">
      <el-progress :percentage="progress" :stroke-width="6" />
    </div>
    <p v-if="editable" class="m-0 text-xs text-muted leading-4">
      {{ $t("tripCard.resource.photoHint") }}
    </p>
    <input
      ref="picker"
      type="file"
      hidden
      accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
      @change="handleSelectFile"
    >
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import { tripCardService } from "@/services/trip-card.service";
import { websiteErrorMessage } from "@/services/website.service";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 10 * 1024 * 1024;

const props = defineProps<{
  modelValue: string | null | undefined;
  initialUrl?: string;
  editable: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: string | null];
  uploaded: [url: string];
}>();

const { t } = useI18n();
const picker = ref<HTMLInputElement>();
const uploading = ref(false);
const progress = ref(0);
const resolvedUrl = ref("");

const previewUrl = computed(() => {
  if (!props.modelValue) return "";
  return resolvedUrl.value || props.initialUrl || "";
});

watch(
  () => [props.modelValue, props.initialUrl] as const,
  async ([id, initial], _, onCleanup) => {
    let cancelled = false;
    onCleanup(() => { cancelled = true; });
    if (!id) {
      resolvedUrl.value = "";
      return;
    }
    if (initial) {
      resolvedUrl.value = initial;
      return;
    }
    try {
      const urls = await tripCardService.imageUrls([id]);
      if (!cancelled) resolvedUrl.value = urls[id] ?? "";
    } catch {
      if (!cancelled) resolvedUrl.value = "";
    }
  },
  { immediate: true },
);

async function handleSelectFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || !props.editable || uploading.value) return;
  if (!ALLOWED_TYPES.has(file.type)) {
    ElMessage.warning(t("tripCard.resource.photoInvalidType"));
    return;
  }
  if (file.size > MAX_BYTES) {
    ElMessage.warning(t("tripCard.resource.photoTooLarge"));
    return;
  }
  uploading.value = true;
  progress.value = 0;
  try {
    const result = await tripCardService.uploadImage(file, (fraction) => {
      progress.value = Math.min(100, Math.round(fraction * 100));
    });
    resolvedUrl.value = result.url;
    emit("update:modelValue", result.imageId);
    emit("uploaded", result.url);
    ElMessage.success(t("tripCard.resource.photoUploaded"));
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    uploading.value = false;
  }
}

function removePhoto() {
  resolvedUrl.value = "";
  emit("update:modelValue", null);
}
</script>
