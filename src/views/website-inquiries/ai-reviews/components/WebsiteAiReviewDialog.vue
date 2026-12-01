<template>
  <AppDialog
    :model-value="modelValue"
    :title="dialogTitle"
    size="xl"
    :busy="state.starting.value"
    @update:model-value="handleVisibleChange"
  >
    <div class="ai-review-dialog flex flex-col gap-4">
      <div
        v-if="props.mode === 'coordinator' && props.availability"
        class="flex flex-wrap items-center justify-between gap-3 rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] bg-[var(--surface-muted)] px-4 py-3"
      >
        <div class="min-w-0 flex-1 flex flex-col gap-1">
          <span
            v-if="materialStatusAlert"
            class="text-sm font-500"
            :class="materialStatusClass"
          >
            {{ materialStatusAlert }}
          </span>
          <span
            v-if="versionMismatch"
            class="text-xs text-[var(--el-color-warning)]"
          >
            {{ $t("websiteAiReview.versions.mismatchNotice") }}
          </span>
          <span
            v-if="!state.eligibility.value.canStart && state.eligibility.value.startReasons.length"
            class="text-xs text-muted"
          >
            {{ state.eligibility.value.startReasons.join("；") }}
          </span>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <el-button
            v-if="state.hasRetryableStart.value"
            type="warning"
            :loading="state.starting.value"
            :disabled="!state.eligibility.value.canStart"
            @click="handleRetryStart"
          >
            {{ $t("websiteAiReview.retryStart") }}
          </el-button>
          <el-button
            type="primary"
            :loading="state.starting.value"
            :disabled="!state.eligibility.value.canStart"
            @click="handleRerun"
          >
            {{ $t("websiteAiReview.rerun") }}
          </el-button>
        </div>
      </div>

      <el-alert
        v-if="state.startError.value"
        :title="state.startError.value"
        type="error"
        :closable="false"
      />

      <el-alert
        v-if="state.detailError.value"
        :title="state.detailError.value"
        type="error"
        :closable="false"
      />

      <el-button
        v-if="state.detailError.value && state.activeReviewId.value"
        :loading="state.detailLoading.value"
        @click="state.fetchDetail(state.activeReviewId.value)"
      >
        {{ $t("websiteAiReview.progress.readAgain") }}
      </el-button>
      <div v-if="state.connection.value !== 'idle'" role="status" class="flex items-center gap-2 text-sm">
        {{ $t(`websiteAiReview.progress.connection.${state.connection.value}`) }}
        <el-button
          v-if="state.connection.value === 'offline'"
          link
          type="primary"
          @click="state.connectProgress()"
        >
          {{ $t("websiteAiReview.progress.reconnect") }}
        </el-button>
      </div>

      <section
        v-if="state.historyTotal.value > 0 || state.historyLoading.value"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-3"
      >
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 class="m-0 text-sm font-600 text-strong">
            {{ $t("websiteAiReview.history.title") }}
          </h3>
          <span class="text-xs text-muted">
            {{ $t("websiteAiReview.history.total", { total: state.historyTotal.value }) }}
          </span>
        </div>
        <el-alert
          v-if="state.historyError.value"
          :title="state.historyError.value"
          type="error"
          :closable="false"
          class="mb-2!"
        />
        <div v-else-if="state.history.value.length" class="flex flex-col gap-2">
          <div class="flex flex-wrap gap-2">
            <button
              v-for="item in state.history.value"
              :key="item.id"
              type="button"
              class="ai-review-dialog__round"
              :class="{ 'is-active': item.id === state.activeReviewId.value }"
              :aria-pressed="item.id === state.activeReviewId.value"
              @click="handleSelectRound(item.id)"
            >
              <span class="text-xs font-600 text-strong">
                {{ formatDateTime(item.createdAt) }}
              </span>
              <span class="text-xs text-muted">
                {{ $t("websiteAiReview.history.roundLabel", { version: item.version, inquiryVersion: item.inquiryVersion }) }}
              </span>
              <el-tag size="small" :type="statusTagType(item.status)">
                {{ $t(`websiteAiReview.statuses.${item.status}`) }}
              </el-tag>
            </button>
          </div>
          <Pagination
            v-if="state.historyTotal.value > state.historyPageSize.value"
            variant="compact"
            :page="state.historyPage.value"
            :limit="state.historyPageSize.value"
            :total="state.historyTotal.value"
            @update:page="handleHistoryPageChange"
          />
        </div>
      </section>

      <div
        v-if="state.starting.value && !detail"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-6 text-center text-sm text-muted"
        role="status"
      >
        {{ $t("websiteAiReview.starting") }}
      </div>

      <div
        v-else-if="state.detailLoading.value && !detail"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-6 text-center text-sm text-muted"
        role="status"
      >
        {{ $t("websiteAiReview.loading") }}
      </div>

      <template v-else-if="detail">
        <section class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-4">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-base font-600 text-strong">{{ detail.inquiryCode }}</span>
              <span class="text-sm text-strong">{{ detail.title }}</span>
              <el-tag :type="statusTagType(detail.status)">
                {{ $t(`websiteAiReview.statuses.${detail.status}`) }}
              </el-tag>
            </div>
            <div class="flex flex-wrap items-center gap-3 text-xs text-muted">
              <span>
                {{
                  $t("websiteAiReview.versions.reviewed", {
                    version: detail.version,
                    inquiryVersion: detail.inquiryVersion,
                  })
                }}
              </span>
              <span
                v-if="props.currentVersion != null && props.currentInquiryVersion != null"
                :class="versionMismatch ? 'text-[var(--el-color-warning)] font-600' : ''"
              >
                {{
                  $t("websiteAiReview.versions.current", {
                    version: props.currentVersion,
                    inquiryVersion: props.currentInquiryVersion,
                  })
                }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-x-4 gap-y-2 text-sm max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.meta.owner") }}：</span>
              <span>{{ detail.ownerName || "—" }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.meta.actor") }}：</span>
              <span>{{ detail.actorName || "—" }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.meta.model") }}：</span>
              <span>{{ detail.model }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.meta.promptVersion") }}：</span>
              <span>v{{ detail.promptVersion }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.meta.time") }}：</span>
              <span>{{ formatDateTime(detail.createdAt) }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.meta.updatedAt") }}：</span>
              <span>{{ formatDateTime(detail.updatedAt) }}</span>
            </div>
          </div>
        </section>

        <section
          class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-4"
          aria-live="polite"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 class="m-0 text-sm font-600 text-strong">
              {{ $t("websiteAiReview.progress.title") }}
            </h3>
            <span
              v-if="detail.status === 'failed'"
              class="text-xs text-[var(--el-color-danger)]"
            >
              {{ $t("websiteAiReview.progress.interruptedHint") }}
            </span>
          </div>

          <ol class="m-0 p-0 list-none flex flex-col gap-2">
            <li
              v-for="(step, index) in detail.steps"
              :key="`${index}-${step.title}`"
              class="flex flex-col gap-1 rounded-[var(--control-radius)] border border-solid border-[var(--divider-color)] px-3 py-2"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span
                    v-if="detail.status === 'running' && step.state === 'running'"
                    class="ai-review-dialog__spinner"
                    aria-hidden="true"
                  />
                  <span class="text-sm font-500 text-strong">{{ step.title }}</span>
                </div>
                <el-tag size="small" :type="stepTagType(step.state)">
                  {{ $t(`websiteAiReview.stepStates.${step.state}`) }}
                </el-tag>
              </div>
              <p v-if="step.note" class="m-0 text-xs text-muted">
                {{ step.note }}
              </p>
              <p v-else-if="index === 3 && detail.status === 'running' && step.state === 'running'" class="m-0 text-xs text-muted">
                {{ $t("websiteAiReview.progress.reviewing") }}
              </p>
              <div v-if="index === 1 && step.images" class="flex flex-wrap items-center gap-3 text-xs">
                <span class="font-500 text-strong">
                  {{ formatImageProgress(step.images, t) }}
                </span>
                <span class="text-muted">
                  {{ formatImageCounts(step.images, t) }}
                </span>
              </div>
              <p
                v-else-if="formatMaterialStepFallback(step, index, detail.status === 'running', t)"
                class="m-0 text-xs text-muted"
              >
                {{ formatMaterialStepFallback(step, index, detail.status === "running", t) }}
              </p>
            </li>
          </ol>
        </section>

        <el-alert
          v-if="detail.status === 'failed'"
          type="error"
          :closable="false"
          :title="$t('websiteAiReview.failure.title')"
        >
          <div class="flex flex-col gap-1 text-sm">
            <div>
              <strong>{{ $t("websiteAiReview.failure.reason") }}：</strong>
              <span>{{ detail.failure || $t("websiteAiReview.unknown") }}</span>
            </div>
            <div>
              <strong>{{ $t("websiteAiReview.failure.stage") }}：</strong>
              <span>{{ failedStageTitle || $t("websiteAiReview.failure.unknownStage") }}</span>
            </div>
          </div>
        </el-alert>

        <template v-if="detail.report">
          <section class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-4 flex flex-col gap-3">
            <div>
              <h3 class="m-0 mb-1 text-sm font-600 text-strong">
                {{ $t("websiteAiReview.report.summary") }}
              </h3>
              <p class="m-0 text-sm whitespace-pre-wrap">
                {{ detail.report.summary }}
              </p>
            </div>
            <div>
              <h3 class="m-0 mb-1 text-sm font-600 text-strong">
                {{ $t("websiteAiReview.report.coverage") }}
              </h3>
              <p class="m-0 text-sm whitespace-pre-wrap">
                {{ detail.report.coverage }}
              </p>
            </div>
          </section>

          <section class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-4">
            <h3 class="m-0 mb-2 text-sm font-600 text-strong">
              {{ $t("websiteAiReview.report.acknowledgedWarnings") }}
            </h3>
            <ul v-if="warningPairs.length" class="m-0 p-0 list-none flex flex-col gap-2">
              <li
                v-for="pair in warningPairs"
                :key="pair.key"
                class="rounded-[var(--control-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3 py-2 text-sm"
              >
                <div class="font-500 text-strong">
                  {{ pair.label }}
                </div>
                <div class="mt-1 text-muted whitespace-pre-wrap">
                  <strong>{{ $t("websiteAiReview.report.aiNote") }}：</strong>
                  {{ pair.note || $t("websiteAiReview.unknown") }}
                </div>
              </li>
            </ul>
            <p v-else class="m-0 text-sm text-muted">
              {{ $t("websiteAiReview.report.noWarnings") }}
            </p>
          </section>

          <section class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-4 flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="m-0 text-sm font-600 text-strong">
                {{ $t("websiteAiReview.report.findingsTitle") }}
              </h3>
              <div class="flex flex-wrap gap-2">
                <el-button
                  v-for="section in severitySections"
                  :key="section.level"
                  size="small"
                  :type="section.buttonType"
                  plain
                  @click="jumpToSeverity(section.level)"
                >
                  {{
                    $t("websiteAiReview.report.jumpTo", {
                      level: $t(`websiteAiReview.report.severity.${section.level}`),
                      count: section.items.length,
                    })
                  }}
                </el-button>
              </div>
            </div>

            <div
              v-for="section in severitySections"
              :key="section.level"
              :ref="(el) => setSeveritySectionRef(section.level, el)"
              class="flex flex-col gap-2"
            >
              <div class="flex items-center gap-2">
                <h4 class="m-0 text-sm font-600 text-strong">
                  {{ $t(`websiteAiReview.report.severity.${section.level}`) }}
                </h4>
                <el-tag size="small" :type="section.tagType">
                  {{ section.items.length }}
                </el-tag>
              </div>
              <div v-if="section.items.length" class="flex flex-col gap-2">
                <details
                  v-for="(finding, index) in section.items"
                  :key="`${section.level}-${index}-${finding.title}`"
                  class="ai-review-dialog__disclosure"
                  :open="section.level === 'severe'"
                >
                  <summary class="ai-review-dialog__summary">
                    <span>{{ finding.title }}</span>
                  </summary>
                  <div class="ai-review-dialog__details-body flex flex-col gap-2 text-sm">
                    <div>
                      <strong class="text-strong">{{ $t("websiteAiReview.report.evidence") }}：</strong>
                      <span class="whitespace-pre-wrap">{{ readableEvidence(finding.evidence, detail, i18n) }}</span>
                    </div>
                    <div>
                      <strong class="text-strong">{{ $t("websiteAiReview.report.impact") }}：</strong>
                      <span class="whitespace-pre-wrap">{{ finding.impact }}</span>
                    </div>
                    <div>
                      <strong class="text-strong">{{ $t("websiteAiReview.report.action") }}：</strong>
                      <span class="whitespace-pre-wrap">{{ finding.action }}</span>
                    </div>
                    <WebsiteAiReviewSources
                      v-if="finding.sources.length"
                      :key="detail.id"
                      :sources="finding.sources"
                      :detail="detail"
                      :can-open="canOpenMaterialSource"
                      @open="openMaterialSource"
                    />
                  </div>
                </details>
              </div>
              <p v-else class="m-0 text-sm text-muted">
                {{ $t("websiteAiReview.noneFound") }}
              </p>
            </div>
          </section>
        </template>

        <section class="rounded-[var(--custom-radius)] border border-solid border-[var(--card-border)] p-4">
          <h3 class="m-0 mb-2 text-sm font-600 text-strong">
            {{ $t("websiteAiReview.usage.title") }}
          </h3>
          <div class="grid grid-cols-3 gap-x-4 gap-y-2 text-sm max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.usage.total") }}：</span>
              <span>{{ formatUsageNumber(detail.usage?.total, t) }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.usage.input") }}：</span>
              <span>{{ formatUsageNumber(detail.usage?.input, t) }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.usage.output") }}：</span>
              <span>{{ formatUsageNumber(detail.usage?.output, t) }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.usage.cacheHit") }}：</span>
              <span>{{ formatUsageNumber(detail.usage?.cacheHit, t) }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.usage.cacheMiss") }}：</span>
              <span>{{ formatUsageNumber(detail.usage?.cacheMiss, t) }}</span>
            </div>
            <div>
              <span class="text-muted">{{ $t("websiteAiReview.usage.cost") }}：</span>
              <span>{{ formatUsageCost(detail.usage, t) }}</span>
            </div>
            <div v-if="detail.usage?.rateBasis" class="col-span-full text-xs text-muted">
              {{ $t("websiteAiReview.usage.rateBasis") }}：{{ detail.usage.rateBasis }}
            </div>
            <div v-else-if="!detail.usage" class="col-span-full text-xs text-muted">
              {{ $t("websiteAiReview.usage.unavailable") }}
            </div>
          </div>
        </section>

        <details class="ai-review-dialog__disclosure">
          <summary class="ai-review-dialog__summary">
            <span>{{ $t("websiteAiReview.materials.title") }}</span>
            <span class="text-xs text-muted">
              {{
                $t("websiteAiReview.materials.count", {
                  total: detail.materials.length,
                  gaps: gapMaterials.length,
                })
              }}
            </span>
          </summary>
          <div class="ai-review-dialog__details-body flex flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span v-if="!detail.materials.length" class="text-sm text-muted">
                {{ $t("websiteAiReview.materials.empty") }}
              </span>
              <span v-else-if="!gapMaterials.length" class="text-sm text-muted">
                {{ $t("websiteAiReview.materials.noGaps") }}
              </span>
              <div v-if="materialThreads.length" class="flex flex-wrap items-center gap-2">
                <el-button
                  v-for="thread in materialThreads"
                  :key="`${thread.channel}:${thread.threadId}`"
                  type="primary"
                  plain
                  size="small"
                  @click="openMaterialSource(thread)"
                >
                  {{
                    materialThreads.length === 1
                      ? $t("websiteAiReview.materials.openSource")
                      : $t("websiteAiReview.materials.openChannelSource", {
                        channel:
                          thread.channel === "email"
                            ? $t("websiteAiReview.materials.channelEmail")
                            : $t("websiteAiReview.materials.channelWhatsapp"),
                      })
                  }}
                </el-button>
              </div>
            </div>
            <ul v-if="gapMaterials.length" class="m-0 p-0 list-none flex flex-col gap-2">
              <li
                v-for="(material, index) in gapMaterials"
                :key="`${material.source}-${index}`"
                class="rounded-[var(--control-radius)] border border-solid border-[var(--divider-color)] p-3 text-sm"
              >
                <div class="mb-1 flex flex-wrap items-center gap-2">
                  <el-tag size="small" effect="plain">
                    {{
                      material.channel === "email"
                        ? $t("websiteAiReview.materials.channelEmail")
                        : $t("websiteAiReview.materials.channelWhatsapp")
                    }}
                  </el-tag>
                  <span class="font-500 text-strong">{{ material.speaker }}</span>
                  <span class="text-xs text-muted">{{ formatDateTime(material.at) }}</span>
                  <el-tag
                    v-if="material.fileName"
                    size="small"
                    type="info"
                    effect="plain"
                  >
                    {{ $t("websiteAiReview.materials.attachment") }}：{{ material.fileName }}
                  </el-tag>
                  <el-tag size="small" type="warning">
                    {{ $t("websiteAiReview.materials.gapLabel") }}
                  </el-tag>
                </div>
                <p class="m-0 text-xs text-[var(--el-color-warning)]">
                  {{ material.gap }}
                </p>
              </li>
            </ul>
          </div>
        </details>

        <details v-if="props.mode === 'management'" class="ai-review-dialog__disclosure">
          <summary class="ai-review-dialog__summary">
            <span>{{ $t("websiteAiReview.snapshot.title") }}</span>
          </summary>
          <div class="ai-review-dialog__details-body">
            <WebsiteAiReviewSnapshot :plan="detail.plan" />
          </div>
        </details>

        <details v-if="detail.prompt" class="ai-review-dialog__disclosure">
          <summary class="ai-review-dialog__summary">
            <span>
              {{ $t("websiteAiReview.promptSnapshot.title", { version: detail.promptVersion }) }}
            </span>
          </summary>
          <div class="ai-review-dialog__details-body">
            <pre class="m-0 max-h-[360px] overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-xs font-mono">{{ detail.prompt }}</pre>
          </div>
        </details>
      </template>
    </div>

    <template #footer>
      <span v-if="props.mode === 'coordinator'" class="mr-auto text-xs text-muted">
        {{ $t("websiteAiReview.voluntaryHint") }}
      </span>
      <el-button :disabled="state.starting.value" @click="handleVisibleChange(false)">
        {{ $t("common.close") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import { useOpenInNewTab } from "@/composables";
import { useUserStore } from "@/stores/user";
import type { WebsitePreview } from "@/types/website";
import type {
  WebsiteAiReviewAvailability,
  WebsiteAiReviewDetail,
  WebsiteAiReviewMaterial,
  WebsiteAiReviewSeverity,
  WebsiteAiReviewStatus,
  WebsiteAiReviewStepState,
} from "@/types/website-ai-review";
import { formatDateTime } from "@/utils";
import {
  formatImageCounts,
  formatImageProgress,
  formatMaterialStepFallback,
  formatUsageCost,
  formatUsageNumber,
} from "../ai-review-helpers";
import {
  useWebsiteAiReviewDialog,
  type WebsiteAiReviewDialogMode,
} from "../useWebsiteAiReviewDialog";
import { readableEvidence } from "../review-source";
import WebsiteAiReviewSources from "./WebsiteAiReviewSources.vue";
import WebsiteAiReviewSnapshot from "./WebsiteAiReviewSnapshot.vue";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    mode: WebsiteAiReviewDialogMode;
    itineraryId?: string;
    reviewId?: string;
    autoStart?: boolean;
    preview?: WebsitePreview;
    availability?: WebsiteAiReviewAvailability | null;
    availabilityLoading?: boolean;
    availabilityError?: string;
    acknowledgedKeys?: string[];
    confirmed?: boolean;
    currentVersion?: number;
    currentInquiryVersion?: number;
  }>(),
  {
    itineraryId: undefined,
    reviewId: undefined,
    autoStart: false,
    preview: undefined,
    availability: null,
    availabilityLoading: false,
    availabilityError: "",
    acknowledgedKeys: () => [],
    confirmed: false,
    currentVersion: undefined,
    currentInquiryVersion: undefined,
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  "review-updated": [detail?: WebsiteAiReviewDetail];
}>();

const i18n = useI18n();
const { t } = i18n;
const userStore = useUserStore();
const openInNewTab = useOpenInNewTab();

const severitySectionRefs = new Map<WebsiteAiReviewSeverity, HTMLElement>();

const state = useWebsiteAiReviewDialog({
  mode: () => props.mode,
  itineraryId: () => props.itineraryId,
  preview: () => props.preview,
  availability: () => props.availability,
  availabilityLoading: () => props.availabilityLoading,
  availabilityError: () => props.availabilityError,
  acknowledgedKeys: () => props.acknowledgedKeys,
  confirmed: () => props.confirmed,
  onReviewUpdated: (updated) => emit("review-updated", updated),
});

const detail = state.detail;

const dialogTitle = computed(() =>
  detail.value
    ? `${t("websiteAiReview.title")} - ${detail.value.inquiryCode}`
    : t("websiteAiReview.title"),
);

const versionMismatch = computed(() => {
  if (!detail.value || props.currentVersion == null || props.currentInquiryVersion == null) {
    return false;
  }
  return (
    detail.value.version !== props.currentVersion ||
    detail.value.inquiryVersion !== props.currentInquiryVersion
  );
});

const materialStatusAlert = computed(() => {
  const status = props.availability?.materialStatus;
  if (!status || !props.availability?.latest) return "";
  return t(`websiteAiReview.materialStatus.${status}`);
});

const materialStatusClass = computed(() => {
  const status = props.availability?.materialStatus;
  if (status === "changed") return "text-[var(--el-color-warning)]";
  if (status === "unchanged") return "text-[var(--el-color-success)]";
  return "text-muted";
});

const failedStageTitle = computed(
  () => detail.value?.steps.find((step) => step.state === "failed")?.title ?? "",
);

const warningPairs = computed(() => {
  const warnings = detail.value?.warnings ?? [];
  const notes = detail.value?.report?.warningNotes ?? [];
  return warnings.map((warning, index) => ({
    key: `${index}-${warning.code}-${warning.dayNumber ?? ""}`,
    label: `${warning.code}${warning.dayNumber ? ` D${warning.dayNumber}` : ""}：${warning.message}`,
    note: notes[index] ?? "",
  }));
});

const severitySections = computed(() => {
  const report = detail.value?.report;
  if (!report) return [];
  return [
    {
      level: "severe" as const,
      items: report.severe,
      tagType: "danger" as const,
      buttonType: "danger" as const,
    },
    {
      level: "medium" as const,
      items: report.medium,
      tagType: "warning" as const,
      buttonType: "warning" as const,
    },
    {
      level: "minor" as const,
      items: report.minor,
      tagType: "info" as const,
      buttonType: "info" as const,
    },
  ];
});

const gapMaterials = computed(
  () => detail.value?.materials.filter((item) => Boolean(item.gap)) ?? [],
);

const materialThreads = computed(() => {
  const seen = new Map<string, WebsiteAiReviewMaterial>();
  for (const item of detail.value?.materials ?? []) {
    const key = `${item.channel}:${item.threadId}`;
    if (!seen.has(key) && canOpenMaterialSource(item)) {
      seen.set(key, item);
    }
  }
  return [...seen.values()];
});

function statusTagType(status: WebsiteAiReviewStatus) {
  if (status === "completed") return "success";
  if (status === "failed") return "danger";
  return "warning";
}

function stepTagType(stepState: WebsiteAiReviewStepState) {
  if (stepState === "done") return "success";
  if (stepState === "failed") return "danger";
  if (stepState === "running") return "warning";
  return "info";
}

function setSeveritySectionRef(level: WebsiteAiReviewSeverity, el: unknown) {
  if (typeof HTMLElement !== "undefined" && el instanceof HTMLElement) {
    severitySectionRefs.set(level, el);
  } else {
    severitySectionRefs.delete(level);
  }
}

function jumpToSeverity(level: WebsiteAiReviewSeverity) {
  severitySectionRefs.get(level)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

function canOpenMaterialSource(material: WebsiteAiReviewMaterial): boolean {
  const routes = userStore.userInfo.allowedRoutes ?? [];
  if (material.channel === "email") return routes.includes("MailInbox");
  return routes.includes("WhatsappInbox");
}

function openMaterialSource(material: WebsiteAiReviewMaterial) {
  if (!canOpenMaterialSource(material)) return;
  if (material.channel === "email") {
    openInNewTab({
      name: "MailInbox",
      query: { thread: material.threadId, message: material.messageId },
    });
    return;
  }
  openInNewTab({
    name: "WhatsappInbox",
    query: { conversationId: material.threadId },
  });
}

function handleVisibleChange(visible: boolean) {
  emit("update:modelValue", visible);
  if (!visible) state.close();
}

function handleSelectRound(id: string) {
  void state.selectRound(id);
}

function handleHistoryPageChange(page: number) {
  void state.changeHistoryPage(page);
}

function handleRerun() {
  void state.startReview({ isRerun: true });
}

function handleRetryStart() {
  void state.startReview({ isRerun: Boolean(props.availability?.latest), isRetry: true });
}

watch(
  () => [props.modelValue, props.reviewId, props.itineraryId, props.mode] as const,
  ([visible, reviewId], prev) => {
    const wasVisible = prev?.[0] ?? false;
    if (!visible) {
      if (wasVisible) state.close();
      return;
    }
    if (!wasVisible) {
      void state.open({ reviewId, autoStart: props.autoStart });
      return;
    }
    if ((reviewId && reviewId !== state.activeReviewId.value) || prev?.[2] !== props.itineraryId || prev?.[3] !== props.mode) {
      void state.open({ reviewId, autoStart: false });
    }
  },
  { immediate: true },
);
</script>

<style scoped lang="scss">
.ai-review-dialog__round {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  min-block-size: 32px;
  padding: 6px 10px;
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: var(--content-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--control-radius);

  &:hover {
    background: var(--surface-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }

  &.is-active {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary);
  }
}

.ai-review-dialog__disclosure {
  border: 1px solid var(--divider-color);
  border-radius: var(--control-radius);
  background: var(--content-bg);
}

.ai-review-dialog__summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 10px 12px;
  font-size: 14px;
  font-weight: 500;
  list-style: none;
  cursor: pointer;

  &::-webkit-details-marker {
    display: none;
  }

  &::before {
    content: "▸";
    display: inline-block;
    flex-shrink: 0;
    transition: rotate 0.15s;
  }

  details[open] > &::before {
    rotate: 90deg;
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }
}

.ai-review-dialog__details-body {
  padding: 0 12px 12px;
  border-top: 1px solid var(--divider-color);
  padding-top: 10px;
}

.ai-review-dialog__spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  border: 2px solid var(--el-color-warning);
  border-right-color: transparent;
  border-radius: 50%;
  animation: ai-review-spin 0.8s linear infinite;
}

@keyframes ai-review-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ai-review-dialog__spinner {
    animation: none;
  }

  .ai-review-dialog__summary::before {
    transition: none;
  }
}
</style>
