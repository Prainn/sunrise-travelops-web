<template>
  <div class="website-knowledge-imports flex flex-col flex-1 min-h-0 overflow-hidden">
    <div class="imports-layout">
      <!-- 左侧文件上传与已上传列表（收拢在 320px 侧栏内，不做 100% 宽度横幅） -->
      <SectionCard
        fill
        :title="$t('websiteKnowledge.imports.fileList')"
        padding="compact"
        class="imports-pane"
      >
        <template #actions>
          <TableToolbar :refreshing="filesLoading" @refresh="refreshFiles" />
        </template>

        <div v-if="canImport" class="imports-upload-box shrink-0">
          <input
            ref="fileInputRef"
            type="file"
            class="hidden"
            :accept="limits?.suffixes.join(',')"
            @change="handleFileSelected"
          />
          <el-button
            type="primary"
            class="w-full"
            :loading="uploading"
            :disabled="!limits"
            @click="triggerFileSelect"
          >
            {{ $t("websiteKnowledge.imports.uploadButton") }}
          </el-button>
          <p v-if="limits" class="m-0 text-xs leading-5 text-muted tabular-nums">
            {{
              $t("websiteKnowledge.imports.limitsDesc", {
                suffixes: limits.suffixes.join(" / "),
                size: formatFileSize(limits.bytes),
                rows: limits.rows.toLocaleString("en-US"),
              })
            }}
          </p>
          <p v-else class="m-0 text-xs text-muted">
            {{ $t("websiteKnowledge.imports.loadingLimits") }}
          </p>
        </div>

        <div v-if="canList" v-loading="filesLoading" class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-0.5">
          <div v-if="!files.length && !filesLoading" class="py-8 text-center text-sm text-muted">
            {{ $t("common.noData") }}
          </div>
          <div
            v-for="file in files"
            :key="file.id"
            class="rounded-[var(--custom-radius)] border border-solid p-3 text-sm flex flex-col gap-1.5 cursor-pointer transition-colors"
            :class="file.id === selectedFileId ? 'border-[var(--el-color-primary)] bg-[var(--el-color-primary-light-9)]' : 'border-[var(--divider-color)] bg-[var(--content-bg)] hover:bg-[var(--surface-hover)]'"
            @click="selectFile(file.id)"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="font-500 text-strong break-all leading-5">{{ file.filename }}</span>
              <el-tag v-if="file.removed" size="small" type="info">
                {{ $t("websiteKnowledge.imports.removedBadge") }}
              </el-tag>
            </div>
            <div class="text-xs text-muted tabular-nums">
              {{ formatDateTime(file.created_at) }}
            </div>
            <div class="flex flex-wrap items-center gap-3 pt-0.5">
              <el-button
                v-if="canDownload && !file.removed"
                link
                type="primary"
                @click.stop="downloadFile(file)"
              >
                {{ $t("websiteKnowledge.imports.downloadOriginal") }}
              </el-button>
              <el-button
                v-if="canRemoveFile && !file.removed"
                link
                type="danger"
                @click.stop="removeFile(file)"
              >
                {{ $t("websiteKnowledge.imports.removeOriginal") }}
              </el-button>
            </div>
          </div>
        </div>
        <Pagination
          v-if="filesTotal > filesPageSize"
          :page="filesPage"
          :limit="filesPageSize"
          :total="filesTotal"
          @update:page="(p) => { filesPage = p; void fetchFiles(); }"
          @update:limit="(s) => { filesPageSize = s; filesPage = 1; void fetchFiles(); }"
        />
      </SectionCard>

      <!-- 右侧来源片段与候选审核 -->
      <SectionCard
        fill
        :title="$t('websiteKnowledge.imports.partsAndCandidates')"
        padding="compact"
        class="imports-pane"
      >
        <template v-if="selectedFileId && partsConfigVersion !== undefined" #actions>
          <span class="text-xs text-muted tabular-nums">
            {{ $t("websiteKnowledge.imports.configVersion", { version: partsConfigVersion }) }}
          </span>
        </template>

        <div v-if="!selectedFileId" class="py-12 text-center text-sm text-muted">
          {{ $t("websiteKnowledge.imports.selectFileHint") }}
        </div>
        <template v-else>
          <!-- 片段与候选分别计数。每项操作只处理适用的勾选项。 -->
          <div class="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-0 border-b border-solid border-[var(--divider-color)] shrink-0">
            <div class="flex flex-wrap items-center gap-2.5">
              <el-select
                v-model="partKindFilter"
                clearable
                value-on-clear=""
                autocomplete="new-password"
                :placeholder="$t('websiteKnowledge.imports.allKinds')"
                class="imports-filter-select"
                @change="reloadPartsFromFirstPage"
              >
                <el-option value="" :label="$t('websiteKnowledge.imports.allKinds')" />
                <el-option
                  v-for="k in CANDIDATE_KINDS"
                  :key="k"
                  :value="k"
                  :label="$t(`websiteKnowledge.imports.kinds.${k}`)"
                />
              </el-select>
              <el-select
                v-model="partStateFilter"
                clearable
                value-on-clear=""
                autocomplete="new-password"
                :placeholder="$t('websiteKnowledge.imports.allPartStates')"
                class="imports-filter-select"
                @change="reloadPartsFromFirstPage"
              >
                <el-option value="" :label="$t('websiteKnowledge.imports.allPartStates')" />
                <el-option
                  v-for="st in PART_STATES"
                  :key="st"
                  :value="st"
                  :label="$t(`websiteKnowledge.imports.partStates.${st}`)"
                />
              </el-select>
              <el-button
                v-if="canReview && pendingCount"
                type="primary"
                plain
                :disabled="!canAct"
                @click="togglePageCandidates"
              >
                {{ pageSelectionLabel }}
              </el-button>
            </div>

            <div class="import-actions flex flex-wrap items-center gap-2" role="group" :aria-label="$t('websiteKnowledge.imports.actionsLabel')">
              <div role="status" class="flex flex-wrap items-center gap-2 text-[13px] tabular-nums">
                <span v-if="selectedPartIds.length" class="text-strong">
                  {{ $t("websiteKnowledge.imports.partsSelected", { count: selectedPartIds.length, max: MAX_EXTRACT_PARTS }) }}
                </span>
                <span v-if="selectedPendingCandidates.length" class="text-strong">
                  {{ $t("websiteKnowledge.imports.candidatesSelected", { count: selectedPendingCandidates.length, max: MAX_CANDIDATES }) }}
                </span>
                <span v-if="!hasSelection && canReview && pendingCount && !partsLoading && !partsError" class="text-muted">
                  {{ $t("websiteKnowledge.imports.pendingOnPage", { count: pendingCount }) }}
                </span>
              </div>
              <el-button
                v-if="hasSelection && (!isPageSelectionFull || selectedPartIds.length)"
                link
                type="primary"
                :disabled="!canAct"
                @click="clearSelection"
              >
                {{ $t("websiteKnowledge.imports.clearSelection") }}
              </el-button>
              <el-button
                v-if="canImport && !hasSelection && extractablePartIds.length > retryPartIds.length"
                type="primary"
                plain
                :loading="extractMode === 'page'"
                :disabled="!canExtract"
                @click="extractAllParts"
              >
                {{ $t("websiteKnowledge.imports.extractAll", { count: extractablePartIds.length }) }}
              </el-button>
              <el-button
                v-if="canImport && !hasSelection && retryPartIds.length"
                type="warning"
                plain
                :loading="extractMode === 'failed'"
                :disabled="!canExtract"
                @click="retryFailedParts"
              >
                {{ $t("websiteKnowledge.imports.retryFailed", { count: retryPartIds.length }) }}
              </el-button>
              <el-button
                v-if="canImport && selectedPartIds.length"
                type="primary"
                :loading="extractMode === 'selected'"
                :disabled="!canExtract"
                @click="extractSelectedParts"
              >
                {{ $t("websiteKnowledge.imports.extractSelected", { count: selectedPartIds.length }) }}
              </el-button>
              <el-button
                v-if="canConvertDraft && draftCandidates.length"
                type="success"
                :disabled="!canAct"
                @click="openSeparateDrafts"
              >
                {{ draftCandidates.length > 1
                  ? $t("websiteKnowledge.imports.separateDrafts", { count: draftCandidates.length })
                  : $t("websiteKnowledge.imports.toDraftSelected", { count: draftCandidates.length }) }}
              </el-button>
              <el-button
                v-if="canConvertDraft && draftCandidates.length > 1"
                :disabled="!canAct"
                @click="openMergeToDraft"
              >
                {{ $t("websiteKnowledge.imports.mergeToDraft", { count: draftCandidates.length }) }}
              </el-button>
              <el-button
                v-if="canCommitResources && selectedPendingResourceCandidates.length"
                type="primary"
                :disabled="!canAct || partsConfigVersion === undefined"
                @click="openResourceBatchDialog"
              >
                {{ $t("websiteKnowledge.imports.commitResources", { count: selectedPendingResourceCandidates.length }) }}
              </el-button>
              <el-button
                v-if="canReview && selectedPendingCandidates.length"
                :disabled="!canAct"
                @click="ignoreSelectedCandidates"
              >
                {{ $t("websiteKnowledge.imports.ignoreSelected", { count: selectedPendingCandidates.length }) }}
              </el-button>
            </div>
          </div>

          <div
            v-if="extractMode && extractProgress"
            role="status"
            class="shrink-0 text-sm text-muted tabular-nums"
          >
            {{ $t("websiteKnowledge.imports.extractProgress", extractProgress) }}
          </div>
          <el-alert
            v-else-if="extractSummary"
            :type="extractSummary.remaining || extractSummary.failed ? 'warning' : 'success'"
            closable
            class="shrink-0"
            :title="$t(extractSummary.remaining ? 'websiteKnowledge.imports.extractInterrupted' : 'websiteKnowledge.imports.extractSummary', extractSummary)"
            @close="extractSummary = null"
          />

          <div v-loading="partsLoading" class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-1">
            <div v-if="partsError" class="text-sm text-[var(--el-color-danger)]">
              {{ partsError }}
            </div>
            <div v-else-if="!parts.length && !partsLoading" class="py-8 text-center text-sm text-muted">
              {{ $t("common.noData") }}
            </div>

            <div
              v-for="part in parts"
              :key="part.id"
              :class="{ 'is-selected': selectedPartIds.includes(part.id) }"
              class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--content-bg)] p-3.5 flex flex-col gap-2.5 shrink-0"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <el-checkbox
                    v-if="canImport && isPartExtractable(part)"
                    :id="selectionPrefix + '-part-' + part.id"
                    :model-value="selectedPartIds.includes(part.id)"
                    :disabled="!canExtract || (!selectedPartIds.includes(part.id) && selectedPartIds.length >= MAX_EXTRACT_PARTS)"
                    class="imports-checkbox"
                    @change="(checked) => togglePartSelection(part.id, Boolean(checked))"
                  />
                  <component
                    :is="canImport && isPartExtractable(part) ? 'label' : 'span'"
                    :for="canImport && isPartExtractable(part) ? selectionPrefix + '-part-' + part.id : undefined"
                    class="selection-title text-[13px] font-600 text-strong"
                  >
                    #{{ part.ordinal }} {{ part.location }}
                  </component>
                  <el-tag size="small" :type="partStateTagType(part.state)">
                    {{ $t(`websiteKnowledge.imports.partStates.${part.state}`) }}
                  </el-tag>
                </div>
                <span v-if="part.warning" class="text-xs text-[var(--el-color-warning-dark-2)]">
                  {{ part.warning }}
                </span>
              </div>

              <div class="rounded bg-[var(--surface-muted)] px-3 py-2.5 text-[13px] leading-6 whitespace-pre-wrap break-words text-strong">
                {{ part.body ?? $t("websiteKnowledge.imports.bodyRemoved") }}
              </div>

              <!-- 候选列表 -->
              <div v-if="part.candidates.length" class="flex flex-col gap-2 pl-3 border-0 border-l-2 border-solid border-[var(--el-color-primary-light-7)]">
                <div
                  v-for="cand in part.candidates"
                  :key="cand.id"
                  :class="{ 'is-selected': selectedCandidateIds.includes(cand.id) }"
                  class="rounded border border-solid border-[var(--divider-color)] p-3 text-[13px] flex flex-col gap-2"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <el-checkbox
                        v-if="canReview && cand.state === 'pending'"
                        :id="selectionPrefix + '-candidate-' + cand.id"
                        :model-value="selectedCandidateIds.includes(cand.id)"
                        :disabled="!canAct || (selectedCandidateIds.length >= MAX_CANDIDATES && !selectedCandidateIds.includes(cand.id))"
                        class="imports-checkbox"
                        @change="(checked) => toggleCandidateSelection(cand.id, Boolean(checked))"
                      />
                      <el-tag v-if="cand.state === 'pending'" size="small" :type="kindTagType(cand.kind)">
                        {{ $t(`websiteKnowledge.imports.kinds.${cand.kind}`) }}
                      </el-tag>
                      <el-tag v-else-if="cand.knowledgeState && cand.knowledgeState !== 'draft'" size="small" :type="linkedTagType(cand.knowledgeState)">
                        {{ $t(`websiteKnowledge.states.${cand.knowledgeState}`) }}
                      </el-tag>
                      <el-tag v-else size="small" :type="cand.state === 'ignored' ? 'info' : cand.state === 'drafted' ? 'primary' : 'success'">
                        {{ $t(`websiteKnowledge.imports.candidateStates.${cand.state}`) }}
                      </el-tag>
                      <label
                        v-if="canReview && cand.state === 'pending'"
                        :for="selectionPrefix + '-candidate-' + cand.id"
                        class="selection-title text-strong font-600"
                      >
                        {{ cand.content.title }}
                      </label>
                      <strong v-else class="text-strong">{{ cand.content.title }}</strong>
                    </div>

                    <div v-if="canReview && cand.state === 'pending'" class="flex items-center gap-2">
                      <el-button
                        link
                        type="primary"
                        @click="openReplaceDialog(cand, part.body)"
                      >
                        {{ $t("common.edit") }}
                      </el-button>
                      <el-button
                        link
                        type="info"
                        @click="ignoreSingleCandidate(cand)"
                      >
                        {{ $t("websiteKnowledge.imports.ignore") }}
                      </el-button>
                    </div>
                  </div>

                  <blockquote
                    v-if="cand.content.evidence"
                    class="m-0 border-l-2 border-[var(--el-border-color)] pl-2 whitespace-pre-wrap break-words"
                  >
                    <span class="block text-xs text-muted">{{ $t("websiteKnowledge.imports.evidence") }}</span>
                    {{ cand.content.evidence }}
                  </blockquote>
                  <div v-if="cand.content.body !== cand.content.evidence" class="whitespace-pre-wrap break-words text-strong">
                    {{ cand.content.body }}
                  </div>

                  <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                    <span v-if="cand.state === 'pending' && cand.comparison" class="text-strong">
                      {{ $t(`websiteKnowledge.imports.comparisons.${cand.comparison}`) }}
                    </span>
                    <span v-if="cand.content.target">{{ $t("websiteKnowledge.imports.target") }}: {{ cand.content.target }}</span>
                    <span v-if="cand.content.field">{{ $t("websiteKnowledge.imports.field") }}: {{ cand.content.field }}</span>
                    <span v-if="cand.content.value">{{ $t("websiteKnowledge.imports.suggestedValue") }}: {{ cand.content.value }}</span>
                    <span v-if="cand.content.conditions">{{ $t("websiteKnowledge.fields.conditions") }}: {{ cand.content.conditions }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Pagination
            v-if="partsTotal > 0"
            :page="partsPage"
            :limit="partsPageSize"
            :total="partsTotal"
            @update:page="(p) => { partsPage = p; clearSelection(); void fetchParts(); }"
            @update:limit="(s) => { partsPageSize = s; reloadPartsFromFirstPage(); }"
          />
        </template>
      </SectionCard>
    </div>

    <WebsiteCandidateDialog
      v-model="replaceVisible"
      :initial="replaceTarget?.content"
      :source="replaceSource"
      :kinds="CANDIDATE_KINDS"
      :saving="deciding"
      @submit="submitReplace"
    />

    <!-- 每次只保存当前预览的草稿 -->
    <WebsiteKnowledgeEditorDialog
      v-model="draftDialogVisible"
      :title="draftTitle"
      :initial="draftInitial"
      :suggestions="draftItems.map((item) => item.content)"
      :save-label="draftSaveLabel"
      :saving="deciding"
      @submit="submitDraft"
    >
      <el-alert
        v-if="draftItems.length > 1"
        type="warning"
        :title="$t('websiteKnowledge.imports.mergeWarning', { count: draftItems.length })"
        :closable="false"
      />
      <el-alert
        v-if="deduplicated"
        type="info"
        :title="$t('websiteKnowledge.imports.deduplicated')"
        :closable="false"
      />
    </WebsiteKnowledgeEditorDialog>

    <KnowledgeResourceBatch
      v-if="resourceDialogVisible && partsConfigVersion !== undefined"
      :file-id="selectedFileId"
      :version="partsConfigVersion"
      :candidates="selectedPendingResourceCandidates"
      :reload="fetchParts"
      @close="resourceDialogVisible = false"
      @saved="resourcesSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import KnowledgeResourceBatch from "./KnowledgeResourceBatch.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import type {
  ImportCandidate,
  ImportCandidateKind,
  ImportFileRecord,
  ImportLimits,
  ImportPart,
  ImportPartState,
  ImportSuggestion,
  KnowledgeArticle,
} from "@/types/website-assistant";
import { formatDateTime } from "@/utils";
import { hasPerm } from "@/utils/auth";
import { formatFileSize } from "@/utils/format";
import { knowledgeStateTagType, MAX_EXTRACT_PARTS } from "@/views/website-assistant/assistant-helpers";
import WebsiteCandidateDialog from "./WebsiteCandidateDialog.vue";
import WebsiteKnowledgeEditorDialog from "./WebsiteKnowledgeEditorDialog.vue";

defineOptions({ name: "WebsiteKnowledgeImports" });

const emit = defineEmits<{
  (event: "resources-committed"): void;
}>();

const CANDIDATE_KINDS: readonly ImportCandidateKind[] = [
  "resource",
  "knowledge",
  "question",
  "archive",
];
const PART_STATES: readonly ImportPartState[] = ["new", "failed", "done", "skipped"];
const MAX_CANDIDATES = 100;

const { t } = useI18n();

const canList = computed(() => hasPerm("website:knowledge:list"));
const canImport = computed(() => hasPerm("website:knowledge:import"));
const canReview = computed(() => hasPerm("website:knowledge:review"));
const canEdit = computed(() => hasPerm("website:knowledge:edit"));
const canDisable = computed(() => hasPerm("website:knowledge:disable"));
const canDownload = computed(() => hasPerm("website:knowledge:download"));
const canConfigUpdate = computed(() => hasPerm("website:config:update"));

const canRemoveFile = computed(() => canImport.value && canDisable.value);
const canConvertDraft = computed(() => canReview.value && canEdit.value);
const canCommitResources = computed(() => canReview.value && canConfigUpdate.value);

const fileInputRef = ref<HTMLInputElement | null>(null);
const limits = ref<ImportLimits | null>(null);
const uploading = ref(false);

const files = ref<ImportFileRecord[]>([]);
const filesTotal = ref(0);
const filesPage = ref(1);
const filesPageSize = ref(20);
const filesLoading = ref(false);
const selectedFileId = ref("");

const parts = ref<ImportPart[]>([]);
const partsTotal = ref(0);
const partsPage = ref(1);
const partsPageSize = ref(20);
const partsLoading = ref(false);
const partsError = ref("");
const partsConfigVersion = ref<number | undefined>(undefined);
const partKindFilter = ref<"" | ImportCandidateKind>("");
const partStateFilter = ref<"" | ImportPartState>("");

const selectionPrefix = useId();
const selectedPartIds = ref<string[]>([]);
const selectedCandidateIds = ref<string[]>([]);
type ExtractMode = "page" | "selected" | "failed";
const activeExtract = ref<{ mode: ExtractMode; fileId: string } | null>(null);
const extractProgress = ref<{ batch: number; batches: number; processed: number; total: number } | null>(null);
let partsRequest = 0;
let isUnmounted = false;
const extractSummary = ref<{ done: number; skipped: number; failed: number; remaining?: number } | null>(null);
const deciding = ref(false);

const replaceVisible = ref(false);
const replaceTarget = ref<ImportCandidate | null>(null);
const replaceSource = ref<string | null>(null);

const draftDialogVisible = ref(false);
const draftInitial = ref<Partial<KnowledgeArticle> | null>(null);

const draftGroups = ref<ImportCandidate[][]>([]);
const draftIndex = ref(0);
const draftFileId = ref("");
const draftItems = computed(() => draftGroups.value[draftIndex.value] ?? []);
const deduplicated = ref(false);
const draftTitle = computed(() => {
  if (draftItems.value.length > 1) return t("websiteKnowledge.imports.mergeToDraftTitle");
  if (draftGroups.value.length > 1) {
    return t("websiteKnowledge.imports.reviewDraft", { current: draftIndex.value + 1, total: draftGroups.value.length });
  }
  return t("websiteKnowledge.imports.toDraft");
});
const draftSaveLabel = computed(() => {
  if (draftItems.value.length > 1) return t("websiteKnowledge.imports.saveMerged");
  return draftIndex.value + 1 < draftGroups.value.length ? t("websiteKnowledge.imports.saveNext") : t("common.save");
});
const resourceDialogVisible = ref(false);
let filesRequest = 0;

const pendingOnPage = computed(() =>
  parts.value.flatMap((part) => part.candidates.filter((candidate) => candidate.state === "pending")),
);

const selectedPendingCandidates = computed(() => {
  const chosen = new Set(selectedCandidateIds.value);
  return pendingOnPage.value.filter((c) => chosen.has(c.id));
});

const pendingCount = computed(() => pendingOnPage.value.length);
const isPageSelectionFull = computed(() =>
  pendingCount.value > 0 && selectedPendingCandidates.value.length === Math.min(pendingCount.value, MAX_CANDIDATES),
);
const pageSelectionLabel = computed(() => {
  if (isPageSelectionFull.value) return t("websiteKnowledge.imports.deselectPage");
  if (pendingCount.value > MAX_CANDIDATES) return t("websiteKnowledge.imports.selectUpTo", { max: MAX_CANDIDATES });
  return t("websiteKnowledge.imports.selectPage");
});
const hasSelection = computed(() => selectedPartIds.value.length > 0 || selectedPendingCandidates.value.length > 0);

const selectedPendingResourceCandidates = computed(() =>
  selectedPendingCandidates.value.filter((c) => c.kind === "resource"),
);

const draftCandidates = computed(() => selectedPendingCandidates.value.filter((row) =>
  row.kind === "knowledge" || row.kind === "question",
));
const canAct = computed(() => !partsLoading.value && !partsError.value && !filesLoading.value
  && !uploading.value && !deciding.value && !activeExtract.value);
const extractMode = computed(() => activeExtract.value?.fileId === selectedFileId.value ? activeExtract.value.mode : null);
const canExtract = computed(() => canImport.value && !!selectedFileId.value && canAct.value);
const extractablePartIds = computed(() => parts.value.filter(isPartExtractable).map((part) => part.id));
const retryPartIds = computed(() =>
  parts.value.filter((p) => p.state === "failed" && p.body).slice(0, MAX_EXTRACT_PARTS).map((p) => p.id),
);

function isPartExtractable(part: ImportPart): boolean {
  return Boolean(part.body && (part.state === "new" || part.state === "failed"));
}

function partStateTagType(state: ImportPartState) {
  if (state === "done") return "success";
  if (state === "failed") return "danger";
  if (state === "skipped") return "warning";
  return "info";
}

function kindTagType(kind: ImportCandidateKind) {
  if (kind === "resource" || kind === "knowledge") return "primary";
  if (kind === "question") return "warning";
  return "info";
}

function linkedTagType(state: NonNullable<ImportCandidate["knowledgeState"]>) {
  if (state === "submitted") return "warning";
  if (state === "returned") return "danger";
  if (state === "disabled") return "info";
  return knowledgeStateTagType(state);
}

async function fetchLimits() {
  try {
    limits.value = await websiteAssistantService.limits();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

function refreshFiles() {
  if (!activeExtract.value && !uploading.value && !deciding.value && !filesLoading.value) void fetchFiles();
}

async function fetchFiles(uploadedId?: string) {
  if (!canList.value) return;
  const request = ++filesRequest;
  filesLoading.value = true;
  try {
    let page = uploadedId ? 1 : filesPage.value;
    const pageSize = filesPageSize.value;
    let res = await websiteAssistantService.files({ page, pageSize });
    // A duplicate upload can refer to an older file outside the first page.
    while (uploadedId && request === filesRequest && !res.list.some((file) => file.id === uploadedId)
      && page * pageSize < res.total) {
      res = await websiteAssistantService.files({ page: ++page, pageSize });
    }
    if (request !== filesRequest) return;
    filesPage.value = page;
    files.value = res.list;
    filesTotal.value = res.total;
    const id = res.list.find((file) => file.id === (uploadedId ?? selectedFileId.value))?.id ?? res.list[0]?.id ?? "";
    if (uploadedId || id !== selectedFileId.value) resetFile(id);
    await fetchParts();
  } catch (cause) {
    if (request === filesRequest) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (request === filesRequest) filesLoading.value = false;
  }
}

async function fetchParts(): Promise<boolean> {
  if (!selectedFileId.value) return false;
  const request = ++partsRequest;
  partsLoading.value = true;
  partsError.value = "";
  try {
    const res = await websiteAssistantService.fileParts(selectedFileId.value, {
      page: partsPage.value,
      pageSize: partsPageSize.value,
      kind: partKindFilter.value || undefined,
      state: partStateFilter.value || undefined,
    });
    if (request !== partsRequest) return false;
    parts.value = res.list;
    partsTotal.value = res.total;
    partsConfigVersion.value = res.configVersion;
    selectedPartIds.value = selectedPartIds.value.filter((id) =>
      res.list.some((p) => p.id === id && isPartExtractable(p)),
    );
    selectedCandidateIds.value = selectedCandidateIds.value.filter((id) =>
      res.list.some((p) => p.candidates.some((c) => c.id === id && c.state === "pending")),
    );
    return true;
  } catch (cause) {
    if (request === partsRequest) partsError.value = websiteErrorMessage(cause);
    return false;
  } finally {
    if (request === partsRequest) partsLoading.value = false;
  }
}

function clearSelection() {
  selectedPartIds.value = [];
  selectedCandidateIds.value = [];
}

let extractView = 0;
watch([selectedFileId, partsPage, partsPageSize, partKindFilter, partStateFilter], () => {
  extractView++;
  extractSummary.value = null;
}, { flush: "sync" });

function reloadPartsFromFirstPage() {
  clearSelection();
  partsPage.value = 1;
  void fetchParts();
}

function selectFile(fileId: string) {
  if (filesLoading.value || fileId === selectedFileId.value) return;
  resetFile(fileId);
  void fetchParts();
}

function resetFile(fileId: string) {
  ++partsRequest;
  partsLoading.value = false;
  partsError.value = "";
  parts.value = [];
  partsTotal.value = 0;
  partsConfigVersion.value = undefined;
  partKindFilter.value = "";
  partStateFilter.value = "";
  selectedFileId.value = fileId;
  partsPage.value = 1;
  clearSelection();
  extractSummary.value = null;
}

function triggerFileSelect() {
  if (!canImport.value || !limits.value) return;
  fileInputRef.value?.click();
}

async function handleFileSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || !limits.value) return;

  const dotIdx = file.name.lastIndexOf(".");
  const suffix = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
  if (!limits.value.suffixes.includes(suffix)) {
    ElMessage.warning(
      t("websiteKnowledge.imports.invalidSuffix", { suffixes: limits.value.suffixes.join(" / ") }),
    );
    return;
  }
  if (file.size <= 0 || file.size > limits.value.bytes) {
    ElMessage.warning(
      t("websiteKnowledge.imports.invalidSize", { size: formatFileSize(limits.value.bytes) }),
    );
    return;
  }

  uploading.value = true;
  try {
    const res = await websiteAssistantService.uploadFile(file);
    ElMessage.success(
      res.duplicate ? t("websiteKnowledge.imports.duplicateUploaded") : t("websiteKnowledge.imports.uploaded"),
    );
    await fetchFiles(res.id);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    uploading.value = false;
  }
}

async function downloadFile(file: ImportFileRecord) {
  if (!canDownload.value) return;
  try {
    const blob = await websiteAssistantService.downloadFile(file.id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.filename || "original";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

async function removeFile(file: ImportFileRecord) {
  if (!canRemoveFile.value) return;
  try {
    await ElMessageBox.confirm(
      t("websiteKnowledge.imports.removeConfirm", { name: file.filename }),
      t("common.tip"),
      { type: "warning", confirmButtonType: "danger", confirmButtonText: t("common.delete") },
    );
  } catch {
    return;
  }
  try {
    await websiteAssistantService.removeFile(file.id);
    ElMessage.success(t("common.deleteSuccess"));
    await fetchFiles();

  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

function togglePartSelection(partId: string, checked: boolean) {
  if (!canExtract.value) return;
  if (checked) {
    if (selectedPartIds.value.length >= MAX_EXTRACT_PARTS) {
      ElMessage.warning(t("websiteKnowledge.imports.maxExtractParts", { max: MAX_EXTRACT_PARTS }));
      return;
    }
    if (!selectedPartIds.value.includes(partId)) {
      selectedPartIds.value = [...selectedPartIds.value, partId];
    }
  } else {
    selectedPartIds.value = selectedPartIds.value.filter((id) => id !== partId);
  }
}

function togglePageCandidates() {
  if (!canReview.value || !canAct.value) return;
  if (isPageSelectionFull.value) {
    selectedCandidateIds.value = [];
    return;
  }
  const chosen = new Set(selectedCandidateIds.value);
  for (const candidate of pendingOnPage.value) {
    if (chosen.size >= MAX_CANDIDATES) break;
    chosen.add(candidate.id);
  }
  selectedCandidateIds.value = [...chosen];
}

function toggleCandidateSelection(candidateId: string, checked: boolean) {
  if (!canReview.value || !canAct.value) return;
  if (checked) {
    if (selectedCandidateIds.value.length < MAX_CANDIDATES && !selectedCandidateIds.value.includes(candidateId)) {
      selectedCandidateIds.value = [...selectedCandidateIds.value, candidateId];
    }
  } else {
    selectedCandidateIds.value = selectedCandidateIds.value.filter((id) => id !== candidateId);
  }
}

async function runExtract(mode: ExtractMode, partIds: string[]) {
  if (!canExtract.value || !partIds.length) return;
  // 只处理点击时的片段。按状态筛选时，提取完成会让后面的片段补进当前页。
  const fileId = selectedFileId.value;
  const view = extractView;
  const ids = [...partIds];
  const batches = Math.ceil(ids.length / MAX_EXTRACT_PARTS);
  const counts = { done: 0, skipped: 0, failed: 0 };
  activeExtract.value = { mode, fileId };
  extractSummary.value = null;
  try {
    for (let i = 0; i < batches; i++) {
      if (isUnmounted || !canImport.value) return;
      const start = i * MAX_EXTRACT_PARTS;
      if (batches > 1) {
        extractProgress.value = { batch: i + 1, batches, processed: start, total: ids.length };
      }
      const res = await websiteAssistantService.extractParts(fileId, ids.slice(start, start + MAX_EXTRACT_PARTS));
      for (const { state } of res.results) {
        if (state === "done" || state === "skipped" || state === "failed") counts[state]++;
      }
    }
    if (view === extractView) {
      extractSummary.value = counts;
      selectedPartIds.value = [];
    }
  } catch (cause) {
    if (isUnmounted) return;
    ElMessage.error(websiteErrorMessage(cause));
    if (view === extractView && batches > 1) {
      extractSummary.value = {
        ...counts, remaining: ids.length - counts.done - counts.skipped - counts.failed,
      };
    }
  } finally {
    extractProgress.value = null;
    if (!isUnmounted && fileId === selectedFileId.value) await fetchParts();
    activeExtract.value = null;
  }
}

function extractAllParts() {
  if (hasSelection.value) return;
  void runExtract("page", extractablePartIds.value);
}

function extractSelectedParts() {
  void runExtract("selected", selectedPartIds.value);
}

function retryFailedParts() {
  if (hasSelection.value) return;
  void runExtract("failed", retryPartIds.value);
}

function openReplaceDialog(cand: ImportCandidate, source: string | null) {
  replaceTarget.value = cand;
  replaceSource.value = source;
  replaceVisible.value = true;
}

async function submitReplace(values: ImportSuggestion[]) {
  if (!selectedFileId.value || !replaceTarget.value || deciding.value) return;
  deciding.value = true;
  try {
    await websiteAssistantService.decideCandidates(selectedFileId.value, {
      action: "replace",
      items: [{ id: replaceTarget.value.id, version: replaceTarget.value.version }],
      values,
    });
    replaceVisible.value = false;
    ElMessage.success(t("common.saveSuccess"));
    await fetchParts();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    deciding.value = false;
  }
}

async function ignoreSingleCandidate(cand: ImportCandidate) {
  if (!selectedFileId.value || deciding.value) return;
  deciding.value = true;
  try {
    await websiteAssistantService.decideCandidates(selectedFileId.value, {
      action: "ignore",
      items: [{ id: cand.id, version: cand.version }],
    });
    ElMessage.success(t("common.saveSuccess"));
    await fetchParts();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    deciding.value = false;
  }
}

async function ignoreSelectedCandidates() {
  const fileId = selectedFileId.value;
  const chosen = selectedPendingCandidates.value;
  if (!canReview.value || !canAct.value || !fileId || !chosen.length) return;
  const summary = CANDIDATE_KINDS.flatMap((kind) => {
    const count = chosen.filter((row) => row.kind === kind).length;
    return count ? [t(`websiteKnowledge.imports.kinds.${kind}`) + " × " + count] : [];
  }).join(", ");
  const items = chosen.map(({ id, version }) => ({ id, version }));
  deciding.value = true;
  try {
    try {
      await ElMessageBox.confirm(
        t("websiteKnowledge.imports.confirmIgnore", { summary }),
        t("websiteKnowledge.imports.ignoreSelected", { count: items.length }),
        { type: "warning", confirmButtonText: t("websiteKnowledge.imports.ignore"), cancelButtonText: t("common.cancel") },
      );
    } catch {
      return;
    }
    if (isUnmounted || fileId !== selectedFileId.value || !canReview.value) return;
    await websiteAssistantService.decideCandidates(fileId, { action: "ignore", items });
    if (isUnmounted || fileId !== selectedFileId.value) return;
    selectedCandidateIds.value = [];
    ElMessage.success(t("common.saveSuccess"));
    await fetchParts();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    deciding.value = false;
  }
}

function openResourceBatchDialog() {
  if (!canCommitResources.value || !canAct.value || !selectedPendingResourceCandidates.value.length || partsConfigVersion.value === undefined) return;
  resourceDialogVisible.value = true;
}

function openSeparateDrafts() {
  startDraftReview(draftCandidates.value.map((item) => [item]));
}

function openMergeToDraft() {
  if (draftCandidates.value.length > 1) startDraftReview([draftCandidates.value]);
}

function startDraftReview(groups: ImportCandidate[][]) {
  if (!canConvertDraft.value || !canAct.value || !groups.length) return;
  draftFileId.value = selectedFileId.value;
  draftGroups.value = groups;
  draftIndex.value = 0;
  showDraft();
}

function showDraft() {
  const chosen = draftItems.value;
  const currentFile = files.value.find((file) => file.id === draftFileId.value);
  if (!currentFile || !chosen.length || selectedFileId.value !== draftFileId.value) {
    draftDialogVisible.value = false;
    return;
  }
  const bodies = [...new Set(chosen.map((row) => row.content.body.trim()))];
  const conditions = [...new Set(chosen.map((row) => (row.content.conditions || "").trim()).filter(Boolean))];
  deduplicated.value = bodies.length < chosen.length;
  draftInitial.value = {
    title: chosen[0]!.content.title,
    category: chosen[0]!.content.category || t("websiteKnowledge.imports.defaultCategory"),
    source: currentFile.filename,
    body: bodies.join("\n\n"),
    conditions: conditions.join("；"),
    keywords: [],
    resources: [],
    months: [],
    parts: [...new Set(chosen.map((c) => c.part_id))],
  };
  draftDialogVisible.value = true;
}

async function submitDraft(article: KnowledgeArticle) {
  if (!draftDialogVisible.value || deciding.value || !canConvertDraft.value || !draftItems.value.length
    || draftFileId.value !== selectedFileId.value) return;
  // Use the reviewed IDs and versions, even when another window has changed a candidate.
  const items = draftItems.value.map(({ id, version }) => ({ id, version }));
  deciding.value = true;
  try {
    await websiteAssistantService.decideCandidates(draftFileId.value, { action: "draft", items, content: article });
    if (isUnmounted || selectedFileId.value !== draftFileId.value) return;
    const drafted = new Set(items.map((row) => row.id));
    selectedCandidateIds.value = selectedCandidateIds.value.filter((id) => !drafted.has(id));
    ElMessage.success(t("websiteKnowledge.imports.draftCreatedNotice"));
    const more = draftIndex.value + 1 < draftGroups.value.length;
    if (!more) draftDialogVisible.value = false;
    const refreshed = await fetchParts();
    if (!more || isUnmounted || !draftDialogVisible.value) return;
    const next = draftGroups.value[draftIndex.value + 1]![0]!;
    if (!refreshed || !draftCandidates.value.some((c) => c.id === next.id && c.version === next.version)) {
      draftDialogVisible.value = false;
      ElMessage.warning(t("websiteKnowledge.imports.reviewInterrupted"));
      return;
    }
    draftIndex.value++;
    showDraft();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    deciding.value = false;
  }
}

async function resourcesSaved() {
  resourceDialogVisible.value = false;
  selectedCandidateIds.value = selectedCandidateIds.value.filter((id) =>
    !selectedPendingResourceCandidates.value.some((row) => row.id === id),
  );
  await fetchParts();
  emit("resources-committed");
}

// 用户可能在另一个窗口审核或发布，返回时只刷新当前页，不打断正在编辑的内容。
function refreshLinkedKnowledge() {
  if (partsLoading.value || activeExtract.value || deciding.value) return;
  if (replaceVisible.value || draftDialogVisible.value || resourceDialogVisible.value) return;
  if (parts.value.some((part) => part.candidates.some((c) => c.state === "drafted"))) void fetchParts();
}

onBeforeUnmount(() => {
  if (typeof window !== "undefined") window.removeEventListener("focus", refreshLinkedKnowledge);
  isUnmounted = true;
});

onMounted(() => {
  if (typeof window !== "undefined") window.addEventListener("focus", refreshLinkedKnowledge);
  if (canImport.value) void fetchLimits();
  void fetchFiles();
});
</script>

<style scoped lang="scss">
.imports-layout {
  display: grid;
  flex: 1 1 0;
  grid-template-rows: minmax(0, 1fr);
  grid-template-columns: 320px minmax(0, 1fr);
  gap: var(--page-gap);
  min-height: 0;
  overflow: hidden;
}

.imports-pane {
  height: 100%;
  min-height: 0;
  overflow: hidden;
}

.imports-upload-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: var(--surface-muted);
  border: 1px dashed var(--border-color);
  border-radius: var(--custom-radius);
}

.import-actions {
  .el-button + .el-button {
    margin-left: 0;
  }
}

.imports-checkbox {
  margin-right: 0;
}

label.selection-title {
  cursor: pointer;
}

.imports-pane .is-selected {
  background-color: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary-light-5);
}

.imports-filter-select {
  width: 152px;
}

@media (max-width: 1199px) {
  .imports-layout {
    grid-template-rows: minmax(220px, auto) minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }
}
</style>
