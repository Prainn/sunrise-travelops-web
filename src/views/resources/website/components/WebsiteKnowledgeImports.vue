<template>
  <div class="website-knowledge-imports flex flex-col flex-1 min-h-0 overflow-hidden">
    <div class="imports-layout" :class="{ 'imports-layout--single': !canImport }">
      <!-- 左侧文件上传与已上传列表（收拢在 320px 侧栏内，不做 100% 宽度横幅） -->
      <SectionCard
        v-if="canImport"
        fill
        :title="$t('websiteKnowledge.imports.fileList')"
        padding="compact"
        class="imports-pane"
      >
        <template #actions>
          <TableToolbar :refreshing="filesLoading" @refresh="fetchFiles" />
        </template>

        <div class="imports-upload-box shrink-0">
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

        <div v-loading="filesLoading" class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 pr-0.5">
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
          <!-- 筛选与批量操作工具栏（默认标准尺寸，单行横向排布） -->
          <div class="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-0 border-b border-solid border-[var(--divider-color)] shrink-0">
            <div class="flex flex-wrap items-center gap-2.5">
              <el-select
                v-model="partKindFilter"
                clearable
                autocomplete="new-password"
                :placeholder="$t('websiteKnowledge.imports.allKinds')"
                class="imports-filter-select"
                @change="reloadPartsFromFirstPage"
              >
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
                autocomplete="new-password"
                :placeholder="$t('websiteKnowledge.imports.allPartStates')"
                class="imports-filter-select"
                @change="reloadPartsFromFirstPage"
              >
                <el-option
                  v-for="st in PART_STATES"
                  :key="st"
                  :value="st"
                  :label="$t(`websiteKnowledge.imports.partStates.${st}`)"
                />
              </el-select>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <el-button
                v-if="canImport"
                type="primary"
                plain
                :loading="extractMode === 'page'"
                :disabled="!canExtract || !extractablePartIds.length"
                @click="extractAllParts"
              >
                {{ $t("websiteKnowledge.imports.extractAll", { count: extractablePartIds.length }) }}
              </el-button>
              <el-button
                v-if="canImport"
                type="primary"
                :loading="extractMode === 'selected'"
                :disabled="!canExtract || !selectedPartIds.length"
                @click="extractSelectedParts"
              >
                {{ $t("websiteKnowledge.imports.extractSelected", { count: selectedPartIds.length, max: MAX_EXTRACT_PARTS }) }}
              </el-button>
              <el-button
                v-if="canImport && failedPartIds.length"
                type="warning"
                plain
                :loading="extractMode === 'failed'"
                :disabled="!canExtract"
                @click="retryFailedParts"
              >
                {{ $t("websiteKnowledge.imports.retryFailed", { count: Math.min(failedPartIds.length, MAX_EXTRACT_PARTS) }) }}
              </el-button>
              <el-button
                v-if="canConvertDraft"
                type="success"
                plain
                :disabled="!selectedPendingCandidates.length"
                @click="openMergeToDraft"
              >
                {{ $t("websiteKnowledge.imports.mergeToDraft", { count: selectedPendingCandidates.length }) }}
              </el-button>
              <el-button
                v-if="canCommitResources && selectedPendingResourceCandidates.length"
                type="primary"
                plain
                @click="openResourceBatchDialog"
              >
                {{ $t("websiteKnowledge.imports.commitResources", { count: selectedPendingResourceCandidates.length }) }}
              </el-button>
              <el-button
                v-if="canReview"
                :disabled="!selectedPendingCandidates.length"
                @click="ignoreSelectedCandidates"
              >
                {{ $t("websiteKnowledge.imports.ignoreSelected") }}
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
              class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--content-bg)] p-3.5 flex flex-col gap-2.5 shrink-0"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                  <el-checkbox
                    v-if="canImport && isPartExtractable(part)"
                    :model-value="selectedPartIds.includes(part.id)"
                    :disabled="!canExtract || (!selectedPartIds.includes(part.id) && selectedPartIds.length >= MAX_EXTRACT_PARTS)"
                    @change="(checked) => togglePartSelection(part.id, Boolean(checked))"
                  />
                  <span class="text-[13px] font-600 text-strong">
                    #{{ part.ordinal }} {{ part.location }}
                  </span>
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
                  class="rounded border border-solid border-[var(--divider-color)] p-3 text-[13px] flex flex-col gap-2"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <el-checkbox
                        v-if="canReview && cand.state === 'pending'"
                        :model-value="selectedCandidateIds.includes(cand.id)"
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
                      <strong class="text-strong">{{ cand.content.title }}</strong>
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

                  <div class="whitespace-pre-wrap break-words text-strong">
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

                  <!-- 资源候选：对照原值、当前值与建议值 -->
                  <div
                    v-if="cand.kind === 'resource' && (cand.original?.length || cand.current?.length)"
                    class="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1"
                  >
                    <div class="rounded bg-[var(--surface-muted)] p-2">
                      <div class="font-500 text-muted mb-1">
                        {{ $t("websiteKnowledge.imports.originalSnapshot", { version: cand.config_version }) }}
                      </div>
                      <pre class="m-0 max-h-28 overflow-auto text-[11px] whitespace-pre-wrap break-all font-mono">{{ formatMatchSummary(cand.original) }}</pre>
                    </div>
                    <div class="rounded bg-[var(--surface-muted)] p-2">
                      <div class="font-500 text-muted mb-1">
                        {{ $t("websiteKnowledge.imports.currentSnapshot") }}
                      </div>
                      <pre class="m-0 max-h-28 overflow-auto text-[11px] whitespace-pre-wrap break-all font-mono">{{ formatMatchSummary(cand.current) }}</pre>
                    </div>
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
            @update:page="(p) => { partsPage = p; void fetchParts(); }"
            @update:limit="(s) => { partsPageSize = s; partsPage = 1; void fetchParts(); }"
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

    <!-- 合并转知识草稿弹窗（仅存草稿，绝不自动发布） -->
    <WebsiteKnowledgeEditorDialog
      v-model="draftDialogVisible"
      :title="$t('websiteKnowledge.imports.mergeToDraftTitle')"
      :initial="draftInitial"
      :saving="deciding"
      @submit="submitMergeDraft"
    />

    <!-- 同批资源合并确认弹窗（同一资源合并为一致最终值，409 保留人工输入并重查） -->
    <AppDialog
      v-model="resourceDialogVisible"
      size="xl"
      :title="$t('websiteKnowledge.imports.commitResourcesTitle')"
      :busy="committingResources"
      append-to-body
    >
      <div class="flex flex-col gap-3">
        <el-alert
          type="info"
          :closable="false"
          :title="$t('websiteKnowledge.imports.commitResourcesNotice', { version: partsConfigVersion ?? 0 })"
        />
        <el-alert
          v-if="resourceConflictNotice"
          type="warning"
          :closable="false"
          show-icon
          :title="resourceConflictNotice"
        />

        <div
          v-for="groupEntry in resourceBatchGroups"
          :key="groupEntry.targetKey"
          class="rounded border border-solid border-[var(--divider-color)] p-3 flex flex-col gap-2 text-xs"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-strong">
              {{ groupEntry.label }} ({{ $t("websiteKnowledge.imports.mergedCandidatesCount", { count: groupEntry.candidateIds.length }) }})
            </strong>
            <div class="flex items-center gap-2">
              <el-select
                v-model="groupEntry.action"
                class="imports-dialog-select"
                autocomplete="new-password"
              >
                <el-option value="create" :label="$t('common.create')" />
                <el-option value="update" :label="$t('common.edit')" />
              </el-select>
              <el-select
                v-model="groupEntry.group"
                class="imports-dialog-select"
                autocomplete="new-password"
              >
                <el-option
                  v-for="g in RESOURCE_GROUPS"
                  :key="g"
                  :value="g"
                  :label="g"
                />
              </el-select>
            </div>
          </div>

          <div class="text-muted">
            {{ $t("websiteKnowledge.imports.recordJsonLabel") }}
          </div>
          <el-input
            v-model="groupEntry.recordJson"
            type="textarea"
            :rows="6"
            class="font-mono"
          />

          <div v-if="!['places', 'journeys', 'trains'].includes(groupEntry.group)" class="flex flex-col gap-1">
            <span class="text-muted">{{ $t("websiteKnowledge.imports.profileJsonLabel") }}</span>
            <el-input
              v-model="groupEntry.profileJson"
              type="textarea"
              :rows="3"
              class="font-mono"
            />
          </div>
        </div>
      </div>

      <template #footer>
        <el-button :disabled="committingResources" @click="resourceDialogVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button type="primary" :loading="committingResources" @click="submitResourceBatch">
          {{ $t("websiteKnowledge.imports.confirmBatchCommit") }}
        </el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import { isApiError } from "@/api/request";
import AppDialog from "@/components/AppDialog/index.vue";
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
  ImportResourceChange,
  ImportResourceGroup,
  ImportResourceMatch,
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
const RESOURCE_GROUPS: readonly ImportResourceGroup[] = [
  "cities",
  "attractions",
  "hotels",
  "routes",
  "journeys",
  "places",
  "trains",
];

const { t } = useI18n();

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

interface ResourceBatchGroup {
  targetKey: string;
  label: string;
  candidateIds: string[];
  action: "create" | "update";
  group: ImportResourceGroup;
  recordJson: string;
  profileJson: string;
  originalReferenceTicketId?: unknown;
}

const resourceDialogVisible = ref(false);
const resourceBatchGroups = ref<ResourceBatchGroup[]>([]);
const resourceConflictNotice = ref("");
const committingResources = ref(false);

const allCandidatesOnPage = computed(() =>
  parts.value.flatMap((part) => part.candidates),
);

const selectedPendingCandidates = computed(() => {
  const chosen = new Set(selectedCandidateIds.value);
  return allCandidatesOnPage.value.filter((c) => chosen.has(c.id) && c.state === "pending");
});

const selectedPendingResourceCandidates = computed(() =>
  selectedPendingCandidates.value.filter((c) => c.kind === "resource"),
);

const extractMode = computed(() => activeExtract.value?.fileId === selectedFileId.value ? activeExtract.value.mode : null);
const canExtract = computed(() =>
  canImport.value && !!selectedFileId.value && !partsLoading.value && !partsError.value
  && !uploading.value && !activeExtract.value,
);
const extractablePartIds = computed(() => parts.value.filter(isPartExtractable).map((part) => part.id));
const failedPartIds = computed(() =>
  parts.value.filter((p) => p.state === "failed" && p.body).map((p) => p.id),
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

function formatMatchSummary(matches?: ImportResourceMatch[]): string {
  if (!matches?.length) return "-";
  return JSON.stringify(matches, null, 2);
}

async function fetchLimits() {
  try {
    limits.value = await websiteAssistantService.limits();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

async function fetchFiles() {
  if (!canImport.value) return;
  filesLoading.value = true;
  try {
    const res = await websiteAssistantService.files({ page: filesPage.value, pageSize: filesPageSize.value });
    files.value = res.list;
    filesTotal.value = res.total;
    if (!selectedFileId.value && res.list.length) {
      selectedFileId.value = res.list[0]!.id;
      await fetchParts();
    }
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    filesLoading.value = false;
  }
}

async function fetchParts() {
  if (!selectedFileId.value) return;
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
    if (request !== partsRequest) return;
    parts.value = res.list;
    partsTotal.value = res.total;
    partsConfigVersion.value = res.configVersion;
    selectedPartIds.value = selectedPartIds.value.filter((id) =>
      res.list.some((p) => p.id === id && isPartExtractable(p)),
    );
    selectedCandidateIds.value = selectedCandidateIds.value.filter((id) =>
      res.list.some((p) => p.candidates.some((c) => c.id === id && c.state === "pending")),
    );
  } catch (cause) {
    if (request === partsRequest) partsError.value = websiteErrorMessage(cause);
  } finally {
    if (request === partsRequest) partsLoading.value = false;
  }
}

function reloadPartsFromFirstPage() {
  partsPage.value = 1;
  void fetchParts();
}

function selectFile(fileId: string) {
  if (fileId === selectedFileId.value) return;
  selectedFileId.value = fileId;
  partsPage.value = 1;
  selectedPartIds.value = [];
  selectedCandidateIds.value = [];
  extractSummary.value = null;
  void fetchParts();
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
    extractSummary.value = null;
    selectedFileId.value = res.id;
    partsPage.value = 1;
    await fetchFiles();
    await fetchParts();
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
    if (selectedFileId.value === file.id) await fetchParts();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}

function togglePartSelection(partId: string, checked: boolean) {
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

function toggleCandidateSelection(candidateId: string, checked: boolean) {
  if (checked) {
    if (!selectedCandidateIds.value.includes(candidateId)) {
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
    if (fileId === selectedFileId.value) {
      extractSummary.value = counts;
      selectedPartIds.value = [];
    }
  } catch (cause) {
    if (isUnmounted) return;
    ElMessage.error(websiteErrorMessage(cause));
    if (fileId === selectedFileId.value && batches > 1) {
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
  void runExtract("page", extractablePartIds.value);
}

function extractSelectedParts() {
  void runExtract("selected", selectedPartIds.value);
}

function retryFailedParts() {
  void runExtract("failed", failedPartIds.value.slice(0, MAX_EXTRACT_PARTS));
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
  if (!selectedFileId.value || !selectedPendingCandidates.value.length || deciding.value) return;
  deciding.value = true;
  try {
    await websiteAssistantService.decideCandidates(selectedFileId.value, {
      action: "ignore",
      items: selectedPendingCandidates.value.map((c) => ({ id: c.id, version: c.version })),
    });
    selectedCandidateIds.value = [];
    ElMessage.success(t("common.saveSuccess"));
    await fetchParts();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    deciding.value = false;
  }
}

function openMergeToDraft() {
  const chosen = selectedPendingCandidates.value;
  if (!chosen.length) return;
  const currentFile = files.value.find((f) => f.id === selectedFileId.value);
  draftInitial.value = {
    title: chosen[0]!.content.title,
    category: chosen[0]!.content.category || t("websiteKnowledge.imports.defaultCategory"),
    source: currentFile?.filename || t("websiteKnowledge.imports.importedSource"),
    body: chosen.map((c) => c.content.body).join("\n\n"),
    conditions: chosen
      .map((c) => c.content.conditions)
      .filter(Boolean)
      .join("；"),
    keywords: [],
    resources: [],
    months: [],
    parts: [...new Set(chosen.map((c) => c.part_id))],
  };
  draftDialogVisible.value = true;
}

async function submitMergeDraft(article: KnowledgeArticle) {
  if (!selectedFileId.value || !selectedPendingCandidates.value.length || deciding.value) return;
  deciding.value = true;
  try {
    await websiteAssistantService.decideCandidates(selectedFileId.value, {
      action: "draft",
      items: selectedPendingCandidates.value.map((c) => ({ id: c.id, version: c.version })),
      content: article,
    });
    draftDialogVisible.value = false;
    selectedCandidateIds.value = [];
    ElMessage.success(t("websiteKnowledge.imports.draftCreatedNotice"));
    await fetchParts();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    deciding.value = false;
  }
}

function openResourceBatchDialog() {
  const chosen = selectedPendingResourceCandidates.value;
  if (!chosen.length) return;
  resourceConflictNotice.value = "";
  const grouped = new Map<string, ResourceBatchGroup>();

  for (const cand of chosen) {
    const match = cand.current?.length === 1 ? cand.current[0] : undefined;
    const targetKey = match
      ? `${match.group}:${match.record.id}`
      : `new:${cand.content.target || cand.id}`;

    const existing = grouped.get(targetKey);
    if (existing) {
      existing.candidateIds.push(cand.id);
      continue;
    }

    const record = match
      ? (JSON.parse(JSON.stringify(match.record)) as Record<string, unknown> & { id: string })
      : {
        id: crypto.randomUUID(),
        nameZh: cand.content.target || cand.content.title,
        nameEn: "",
        status: "disabled",
        evidence: { pending: true },
      };
    const profile = match?.profile
      ? (JSON.parse(JSON.stringify(match.profile)) as Record<string, unknown>)
      : undefined;
    const originalReferenceTicketId =
      match?.group === "attractions" && profile ? profile.referenceTicketId : undefined;

    grouped.set(targetKey, {
      targetKey,
      label: cand.content.target || cand.content.title,
      candidateIds: [cand.id],
      action: match ? "update" : "create",
      group: match?.group ?? "places",
      recordJson: JSON.stringify(record, null, 2),
      profileJson: profile ? JSON.stringify(profile, null, 2) : "",
      originalReferenceTicketId,
    });
  }

  resourceBatchGroups.value = [...grouped.values()];
  resourceDialogVisible.value = true;
}

async function submitResourceBatch() {
  if (!selectedFileId.value || partsConfigVersion.value === undefined || committingResources.value) {
    return;
  }

  const candidateMap = new Map(allCandidatesOnPage.value.map((c) => [c.id, c]));
  const items: { id: string; version: number; change: ImportResourceChange }[] = [];

  for (const grp of resourceBatchGroups.value) {
    let record: Record<string, unknown> & { id: string };
    let profile: Record<string, unknown> | undefined;
    try {
      const parsed = JSON.parse(grp.recordJson) as Record<string, unknown>;
      if (!parsed || typeof parsed !== "object" || typeof parsed.id !== "string") {
        throw new Error("missing id");
      }
      record = parsed as Record<string, unknown> & { id: string };
      if (grp.profileJson.trim() && !["places", "journeys", "trains"].includes(grp.group)) {
        profile = JSON.parse(grp.profileJson) as Record<string, unknown>;
      }
    } catch {
      ElMessage.warning(t("websiteKnowledge.imports.invalidJsonInBatch", { label: grp.label }));
      return;
    }

    // 禁止自动启用未核实的新资源，也禁止改选行程参考票种。
    const ev = (profile?.evidence ?? record.evidence) as { pending?: boolean; checkedOn?: string } | undefined;
    if (grp.action === "create" && record.status === "enabled" && (ev?.pending || !ev?.checkedOn)) {
      ElMessage.warning(t("websiteKnowledge.imports.unverifiedMustStayDisabled", { label: grp.label }));
      return;
    }
    if (
      grp.action === "update" &&
      grp.group === "attractions" &&
      profile &&
      profile.referenceTicketId !== grp.originalReferenceTicketId
    ) {
      ElMessage.warning(t("websiteKnowledge.imports.cannotChangeReferenceTicket", { label: grp.label }));
      return;
    }

    const change: ImportResourceChange = {
      action: grp.action,
      group: grp.group,
      record,
      ...(profile ? { profile } : {}),
    };

    // 同一资源的多个候选使用完全一致的最终值，同批一次提交。
    for (const cid of grp.candidateIds) {
      const cand = candidateMap.get(cid);
      if (!cand) continue;
      items.push({
        id: cand.id,
        version: cand.version,
        change,
      });
    }
  }

  if (!items.length) return;
  committingResources.value = true;
  resourceConflictNotice.value = "";
  try {
    await websiteAssistantService.commitResources(selectedFileId.value, {
      configVersion: partsConfigVersion.value,
      items,
    });
    resourceDialogVisible.value = false;
    selectedCandidateIds.value = [];
    ElMessage.success(t("websiteKnowledge.imports.resourcesCommitted"));
    await fetchParts();
    emit("resources-committed");
  } catch (cause) {
    if (isApiError(cause) && (cause.status === 409 || cause.code === "CONFLICT")) {
      // 409 冲突后保留人工输入并重查最新版本与候选，由审核人复核后再确认。
      resourceConflictNotice.value = t("websiteKnowledge.imports.resourceConflictPreserved");
      await fetchParts();
    }
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    committingResources.value = false;
  }
}

// 用户可能在另一个窗口审核或发布，返回时只刷新当前页，不打断正在编辑的内容。
function refreshLinkedKnowledge() {
  if (partsLoading.value || activeExtract.value || deciding.value || committingResources.value) return;
  if (replaceVisible.value || draftDialogVisible.value || resourceDialogVisible.value) return;
  if (parts.value.some((part) => part.candidates.some((c) => c.state === "drafted"))) void fetchParts();
}

onBeforeUnmount(() => {
  if (typeof window !== "undefined") window.removeEventListener("focus", refreshLinkedKnowledge);
  isUnmounted = true;
});

onMounted(() => {
  if (typeof window !== "undefined") window.addEventListener("focus", refreshLinkedKnowledge);
  void fetchLimits();
  if (canImport.value) void fetchFiles();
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

  &--single {
    grid-template-columns: minmax(0, 1fr);
  }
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

.imports-filter-select {
  width: 152px;
}

.imports-dialog-select {
  width: 136px;
}

@media (max-width: 1199px) {
  .imports-layout {
    grid-template-rows: minmax(220px, auto) minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    overflow-y: auto;
  }
}
</style>
