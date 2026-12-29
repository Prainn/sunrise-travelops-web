<template>
  <section class="mb-4 rounded border border-solid border-[var(--divider-color)] p-3">
    <el-alert type="warning" :closable="false" :title="$t('websiteKnowledge.imports.replaceSource')" />
    <el-select
      v-model="selected"
      autocomplete="new-password"
      class="mt-3 w-full"
      :placeholder="$t('websiteKnowledge.imports.selectFileHint')"
      :loading="loadingFiles"
      @change="changeFile"
    >
      <el-option
        v-for="file in files"
        :key="file.id"
        :label="file.filename"
        :value="file.id"
        :disabled="file.removed"
      />
    </el-select>
    <Pagination
      v-if="fileTotal > 20"
      :page="filePage"
      :limit="20"
      :total="fileTotal"
      layout="prev, pager, next"
      @update:page="loadFiles"
    />
    <div v-loading="loading" class="max-h-64 overflow-y-auto">
      <el-checkbox-group :model-value="modelValue" :max="200" @update:model-value="updateSelection">
        <div v-for="part in parts" :key="part.id" class="py-1">
          <el-checkbox :value="part.id" :disabled="!part.body || part.state === 'skipped'">
            {{ part.location }}
          </el-checkbox>
          <div class="whitespace-pre-wrap break-words text-xs">
            {{ part.body || part.warning }}
          </div>
        </div>
      </el-checkbox-group>
    </div>
    <Pagination
      v-if="total > 20"
      :page="page"
      :limit="20"
      :total="total"
      layout="prev, pager, next"
      @update:page="loadParts"
    />
    <span role="status" class="text-xs">{{ $t("websiteKnowledge.imports.sourceCount", { count: modelValue.length }) }}</span>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    />
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import Pagination from "@/components/Pagination/index.vue";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { ImportFileRecord, ImportPart } from "@/types/website-assistant";

defineProps<{ modelValue: string[] }>();
const emit = defineEmits<{ "update:modelValue": [ids: string[]]; source: [name: string] }>();
const files = ref<ImportFileRecord[]>([]);
const filePage = ref(1);
const fileTotal = ref(0);
const selected = ref("");
const parts = ref<ImportPart[]>([]);
const page = ref(1);
const total = ref(0);
const loading = ref(false);
const loadingFiles = ref(false);
const error = ref("");
let request = 0;

onMounted(() => void loadFiles(1));

function updateSelection(ids: (string | number)[]) {
  emit("update:modelValue", ids.map(String));
}

async function loadFiles(next: number) {
  const seq = ++request;
  loadingFiles.value = true;
  loading.value = false;
  error.value = "";
  selected.value = "";
  files.value = [];
  parts.value = [];
  total.value = 0;
  updateSelection([]);
  try {
    const res = await websiteAssistantService.files({ page: next, pageSize: 20 });
    if (seq !== request) return;
    files.value = res.list;
    fileTotal.value = res.total;
    filePage.value = next;
  } catch (cause) {
    if (seq === request) error.value = websiteErrorMessage(cause);
  } finally {
    if (seq === request) loadingFiles.value = false;
  }
}

function changeFile(id: string) {
  updateSelection([]);
  emit("source", files.value.find((file) => file.id === id)?.filename ?? "");
  total.value = 0;
  void loadParts(1);
}

async function loadParts(next: number) {
  const seq = ++request;
  loading.value = true;
  error.value = "";
  parts.value = [];
  try {
    const res = await websiteAssistantService.fileParts(selected.value, { page: next, pageSize: 20 });
    if (seq !== request) return;
    parts.value = res.list;
    total.value = res.total;
    page.value = next;
  } catch (cause) {
    if (seq === request) error.value = websiteErrorMessage(cause);
  } finally {
    if (seq === request) loading.value = false;
  }
}
</script>
