<template>
  <PageShell>
    <el-tabs default-value="submit" class="min-h-0 flex-1">
      <el-tab-pane name="submit" :label="$t('websiteAiReview.standalone.create')" class="h-full overflow-auto">
        <SectionCard>
          <el-form
            label-position="top"
            :model="form"
            :rules="rules"
            :show-message="false"
            :disabled="submitting"
            @submit.prevent="submit"
          >
            <el-form-item :label="$t('websiteAiReview.standalone.file')" for="review-file" prop="file">
              <div class="flex flex-wrap items-center gap-2">
                <input
                  id="review-file"
                  ref="picker"
                  class="review-file min-w-0 max-w-full cursor-pointer text-sm text-muted disabled:cursor-wait"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  :disabled="submitting"
                  aria-describedby="review-file-hint"
                  @change="selectFile"
                >
                <el-button
                  v-if="file"
                  link
                  native-type="button"
                  @click="clearFile"
                >
                  {{ $t("common.remove") }}
                </el-button>
                <p id="review-file-hint" class="m-0 w-full text-xs text-muted">
                  {{ $t("websiteAiReview.standalone.fileHint") }}
                </p>
              </div>
            </el-form-item>
            <el-form-item :label="$t('websiteAiReview.standalone.requirements')" for="review-requirements" prop="requirements">
              <el-input
                id="review-requirements"
                v-model="requirements"
                type="textarea"
                :rows="5"
                :maxlength="MAX_AI_INPUT_CHARS"
                :count-graphemes="countInputChars"
                show-word-limit
              />
            </el-form-item>
            <el-alert
              v-if="submitError"
              class="mb-3"
              type="error"
              :title="submitError"
              :closable="false"
            />
            <el-button
              type="primary"
              native-type="submit"
              :disabled="!canSubmit"
              :loading="submitting"
            >
              {{ $t("websiteAiReview.standalone.start") }}
            </el-button>
          </el-form>
        </SectionCard>
      </el-tab-pane>
      <el-tab-pane
        name="records"
        :label="$t('websiteAiReview.standalone.history')"
        class="h-full min-h-0 flex flex-col overflow-auto"
      >
        <SectionCard fill>
          <DataTable
            fill
            :data="records"
            row-key="id"
            :loading="loading"
            :error="listError"
            @retry="loadRecords(page)"
          >
            <el-table-column prop="title" :label="$t('websiteAiReview.standalone.subject')" min-width="170" />
            <el-table-column :label="$t('common.createdAt')" width="165">
              <template #default="{ row }">
                {{ formatDateTime(row.createdAt) }}
              </template>
            </el-table-column>
            <el-table-column :label="$t('common.status')" width="110">
              <template #default="{ row }">
                <el-tag size="small" :type="statusTagType(row.status)">
                  {{ $t(`websiteAiReview.statuses.${row.status}`) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column :label="$t('common.actions')" width="110" :fixed="isNarrow ? false : 'right'">
              <template #default="{ row }">
                <el-button link type="primary" @click="openReview(row.id)">
                  {{ $t("common.details") }}
                </el-button>
              </template>
            </el-table-column>
          </DataTable>
          <Pagination
            v-if="total > pageSize"
            :page="page"
            :limit="pageSize"
            :total="total"
            variant="compact"
            @update:page="loadRecords"
          />
        </SectionCard>
      </el-tab-pane>
    </el-tabs>
    <WebsiteAiReviewDialog
      v-model="visible"
      mode="standalone"
      :review-id="reviewId"
      @review-updated="loadRecords(page)"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";
import { countInputChars, MAX_AI_INPUT_CHARS } from "@/utils/ai-input";
import { MAX_DOCUMENT_BYTES } from "@/constants";
import { useI18n } from "vue-i18n";
import type { WebsiteAiReviewItem } from "@/types/website-ai-review";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import { websiteErrorMessage } from "@/services/website.service";
import DataTable from "@/components/DataTable/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { formatDateTime } from "@/utils";
import { createReviewRequestId, statusTagType } from "../ai-reviews/ai-review-helpers";
import WebsiteAiReviewDialog from "../ai-reviews/components/WebsiteAiReviewDialog.vue";

defineOptions({ name: "WebsiteAiReview" });
const { t } = useI18n();
const isNarrow = useMediaQuery("(max-width: 768px)");
const picker = ref<HTMLInputElement>();
const file = ref<File>();
const requirements = ref("");
const form = reactive({ file, requirements });
const rules = { file: [{ required: true }], requirements: [{ required: true, whitespace: true }] };
const submitting = ref(false);
const submitError = ref("");
const loading = ref(false);
const listError = ref("");
const records = ref<WebsiteAiReviewItem[]>([]);
const page = ref(1);
const pageSize = 10;
const total = ref(0);
const visible = ref(false);
const reviewId = ref<string>();
let requestId: string | undefined;
let listSeq = 0;

const canSubmit = computed(() => !submitting.value && !!file.value && requirements.value.trim().length > 0);

watch([requirements, file], () => { requestId = undefined; submitError.value = ""; }, { flush: "sync" });
watch(visible, (open) => { if (!open) void loadRecords(page.value); });
onMounted(() => { void loadRecords(1); });

function selectFile() {
  file.value = picker.value?.files?.[0];
}

function clearFile() {
  if (picker.value) picker.value.value = "";
  file.value = undefined;
}

function openReview(id: string) {
  reviewId.value = id;
  visible.value = true;
}

async function submit() {
  if (!canSubmit.value) return;
  if (file.value && file.value.size > MAX_DOCUMENT_BYTES) {
    submitError.value = t("websiteAiReview.standalone.tooLarge");
    picker.value?.focus();
    return;
  }
  submitting.value = true;
  submitError.value = "";
  try {
    requestId ??= createReviewRequestId();
    const result = await websiteAiReviewService.submitDocument(requestId, requirements.value.trim(), file.value);
    clearFile();
    requirements.value = "";
    requestId = undefined;
    openReview(result.id);
    void loadRecords(1);
  } catch (cause) {
    submitError.value = websiteErrorMessage(cause);
  } finally {
    submitting.value = false;
  }
}

async function loadRecords(nextPage: number) {
  const seq = ++listSeq;
  page.value = nextPage;
  loading.value = true;
  listError.value = "";
  try {
    const result = await websiteAiReviewService.myDocuments({ page: nextPage, pageSize });
    if (seq !== listSeq) return;
    records.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (seq !== listSeq) return;
    records.value = [];
    listError.value = websiteErrorMessage(cause);
  } finally {
    if (seq === listSeq) loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.review-file::file-selector-button {
  @apply 'mr-3 px-4 py-2 cursor-pointer rounded-[var(--control-radius)] border border-solid border-[var(--border-color)] text-strong bg-[var(--content-bg)]';
}

.review-file:not(:disabled):hover::file-selector-button {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-5);
  background-color: var(--el-color-primary-light-9);
}
</style>
