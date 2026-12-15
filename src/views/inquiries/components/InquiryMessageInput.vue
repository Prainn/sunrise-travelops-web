<template>
  <div class="w-full">
    <el-input
      :model-value="modelValue"
      type="textarea"
      :rows="5"
      :maxlength="200000"
      :disabled="isParsing"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <el-upload
      drag
      accept=".doc,.docx,.pdf"
      :auto-upload="false"
      :show-file-list="false"
      :disabled="isParsing"
      :on-change="importDocument"
      class="inquiry-upload mt-2"
    >
      <el-button
        link
        type="primary"
        :icon="Upload"
        :loading="isParsing"
      >
        {{ $t("inquiry.uploadDocument") }}
      </el-button>
      <template #tip>
        <div class="text-xs text-[var(--el-text-color-secondary)]">
          {{ $t("inquiry.documentHint") }}
        </div>
      </template>
    </el-upload>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import { Upload } from "@element-plus/icons-vue";
import { ElMessage, type UploadFile } from "element-plus";
import { useI18n } from "vue-i18n";
import { isApiError } from "@/api/request";
import { inquiryService } from "@/services/inquiry.service";

defineProps<{ modelValue: string }>();
const emit = defineEmits<{
  "update:modelValue": [value: string];
  parsing: [value: boolean];
}>();
const { t } = useI18n();
const isParsing = ref(false);
let isActive = true;
onBeforeUnmount(() => {
  isActive = false;
  emit("parsing", false);
});

async function importDocument(upload: UploadFile) {
  const file = upload.raw;
  if (!file || isParsing.value) return;
  if (!/\.(docx?|pdf)$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
    ElMessage.error(t("inquiry.documentHint"));
    return;
  }
  isParsing.value = true;
  emit("parsing", true);
  try {
    const { text } = await inquiryService.parseDocument(file);
    if (isActive) emit("update:modelValue", text);
  } catch (error) {
    if (isActive)
      ElMessage.error(isApiError(error) ? error.message : t("inquiry.documentParseFailed"));
  } finally {
    if (isActive) {
      isParsing.value = false;
      emit("parsing", false);
    }
  }
}
</script>

<style scoped lang="scss">
.inquiry-upload {
  @apply 'flex flex-wrap items-center gap-x-4 gap-y-1';

  :deep(.el-upload-dragger) {
    padding: 4px 10px;
    border-radius: var(--control-radius);
  }
}
</style>
