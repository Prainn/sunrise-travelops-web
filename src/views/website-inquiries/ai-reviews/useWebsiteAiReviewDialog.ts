import { computed, onScopeDispose, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import { sessionGate } from "@/utils/session-gate";
import { subscribeReviewProgress, type ReviewConnectionState } from "./review-progress-socket";
import { isApiError } from "@/api/request";
import { websiteErrorMessage } from "@/services/website.service";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import type { WebsitePreview } from "@/types/website";
import type {
  WebsiteAiReviewAvailability,
  WebsiteAiReviewDetail,
  WebsiteAiReviewItem,
} from "@/types/website-ai-review";
import {
  acknowledgedWarningCodes,
  createReviewRequestId,
  evaluateAiReviewEligibility,
} from "./ai-review-helpers";

export type WebsiteAiReviewDialogMode = "coordinator" | "management" | "standalone";

export interface UseWebsiteAiReviewDialogOptions {
  mode: () => WebsiteAiReviewDialogMode;
  itineraryId: () => string | undefined;
  preview?: () => WebsitePreview | undefined;
  availability?: () => WebsiteAiReviewAvailability | null | undefined;
  availabilityLoading?: () => boolean;
  availabilityError?: () => string;
  acknowledgedKeys?: () => readonly string[];
  confirmed?: () => boolean;
  historyPageSize?: number;
  onReviewUpdated?: (detail?: WebsiteAiReviewDetail) => void;
}

const DEFAULT_HISTORY_PAGE_SIZE = 6;
const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422]);

function isRetryableStartError(cause: unknown): boolean {
  if (isApiError(cause) && cause.status !== undefined) {
    return !NON_RETRYABLE_STATUSES.has(cause.status);
  }
  return true;
}

/**
 * 独立站 AI 审查弹窗共享状态：同时服务计调报价预览与管理端历史/进行中查看。
 */
export function useWebsiteAiReviewDialog(options: UseWebsiteAiReviewDialogOptions) {
  const { t } = useI18n();
  const connection = ref<ReviewConnectionState>("idle");

  const isOpen = ref(false);
  const activeReviewId = ref<string | null>(null);
  const detail = ref<WebsiteAiReviewDetail | null>(null);
  const detailLoading = ref(false);
  const detailError = ref("");

  const history = ref<WebsiteAiReviewItem[]>([]);
  const historyTotal = ref(0);
  const historyPage = ref(1);
  const historyPageSize = ref(options.historyPageSize ?? DEFAULT_HISTORY_PAGE_SIZE);
  const historyLoading = ref(false);
  const historyError = ref("");

  const starting = ref(false);
  const startError = ref("");
  const pendingRequestId = ref<string | null>(null);
  const pendingRequestVersionKey = ref("");

  let unsubscribe: (() => void) | undefined;
  let viewGeneration = 0;
  let awaitingResult = false;
  let detailSeq = 0;
  let historySeq = 0;

  const currentVersionKey = computed(() => {
    const id = options.itineraryId();
    const preview = options.preview?.();
    if (!id || !preview) return "";
    return `${id}:${preview.sourceVersion}:${preview.inquiryVersion}:${preview.includeNoShopping ?? true}`;
  });

  const isViewingRunning = computed(() => detail.value?.status === "running");

  const hasRetryableStart = computed(
    () =>
      Boolean(
        pendingRequestId.value &&
        pendingRequestVersionKey.value === currentVersionKey.value &&
        startError.value,
      ),
  );

  const eligibility = computed(() =>
    evaluateAiReviewEligibility({
      preview: options.preview?.(),
      availability: options.availability?.(),
      availabilityLoading: options.availabilityLoading?.() ?? false,
      availabilityError: options.availabilityError?.() ?? "",
      acknowledgedKeys: options.acknowledgedKeys?.() ?? [],
      confirmed: options.confirmed?.() ?? false,
      isRunning: isViewingRunning.value,
      t,
    }),
  );

  function stopProgress() {
    unsubscribe?.();
    unsubscribe = undefined;
    connection.value = "idle";
  }

  function connectProgress() {
    stopProgress();
    const reviewId = activeReviewId.value;
    if (!reviewId || !isOpen.value || detail.value?.status !== "running") return;
    const mode = options.mode();
    unsubscribe = subscribeReviewProgress(reviewId, mode === "coordinator" ? "itinerary" : mode, frame => {
      if (detail.value?.id !== reviewId || !isOpen.value) return;
      detail.value = { ...detail.value, status: frame.status, steps: frame.steps };
      if (frame.status !== "running") {
        awaitingResult = true;
        void fetchDetail(reviewId, true);
      }
    }, state => {
      connection.value = state;
      if (state === "denied" || state === "auth") {
        detail.value = null;
        ++historySeq;
        historyLoading.value = false;
        history.value = [];
        historyTotal.value = 0;
      }
    });
  }

  async function fetchHistory(page = historyPage.value) {
    const id = options.itineraryId();
    if (!id) {
      history.value = [];
      historyTotal.value = 0;
      return;
    }
    const seq = ++historySeq;
    historyPage.value = page;
    historyLoading.value = true;
    historyError.value = "";
    try {
      const result =
        options.mode() === "management"
          ? await websiteAiReviewService.list({
            itineraryId: id,
            page,
            pageSize: historyPageSize.value,
          })
          : await websiteAiReviewService.history(id, {
            page,
            pageSize: historyPageSize.value,
          });
      if (seq !== historySeq) return;
      history.value = result.list;
      historyTotal.value = result.total;
    } catch (cause) {
      if (seq !== historySeq) return;
      historyError.value = websiteErrorMessage(cause);
    } finally {
      if (seq === historySeq) historyLoading.value = false;
    }
  }

  async function fetchDetail(reviewId: string, silent = false) {
    const seq = ++detailSeq;
    activeReviewId.value = reviewId;
    if (!silent) {
      detailLoading.value = true;
      detailError.value = "";
    }
    try {
      const result =
        options.mode() === "management"
          ? await websiteAiReviewService.managementDetail(reviewId)
          : options.mode() === "standalone"
            ? await websiteAiReviewService.documentDetail(reviewId)
            : await websiteAiReviewService.itineraryDetail(reviewId);
      if (seq !== detailSeq || activeReviewId.value !== reviewId) return;
      detail.value = result;
      detailError.value = "";

      if (result.status === "running" && isOpen.value) {
        connectProgress();
      } else {
        stopProgress();
        if (awaitingResult) {
          awaitingResult = false;
          void fetchHistory(historyPage.value);
          options.onReviewUpdated?.(result);
        }
      }
    } catch (cause) {
      if (seq !== detailSeq || activeReviewId.value !== reviewId) return;
      stopProgress();
      if (isApiError(cause) && [401, 403, 404].includes(cause.status ?? 0)) detail.value = null;
      detailError.value = websiteErrorMessage(cause);
    } finally {
      if (seq === detailSeq) detailLoading.value = false;
    }
  }

  async function open(params: { reviewId?: string; autoStart?: boolean } = {}) {
    const generation = ++viewGeneration;
    awaitingResult = false;
    detailSeq++;
    detailLoading.value = false;
    starting.value = false;
    activeReviewId.value = null;
    detail.value = null;
    history.value = [];
    historyTotal.value = 0;
    isOpen.value = true;
    stopProgress();
    detailError.value = "";
    startError.value = "";

    const historyPromise = fetchHistory(1);

    if (params.reviewId) {
      await fetchDetail(params.reviewId);
      await historyPromise;
      return;
    }

    if (options.mode() === "coordinator" && params.autoStart) {
      detail.value = null;
      activeReviewId.value = null;
      await startReview({ isRerun: false });
      await historyPromise;
      return;
    }

    await historyPromise;
    if (!isOpen.value || generation !== viewGeneration) return;
    const first = history.value[0];
    if (first) {
      await fetchDetail(first.id);
    }
  }

  function close() {
    ++viewGeneration;
    ++detailSeq;
    ++historySeq;
    detailLoading.value = false;
    historyLoading.value = false;
    awaitingResult = false;
    starting.value = false;
    isOpen.value = false;
    activeReviewId.value = null;
    detail.value = null;
    history.value = [];
    historyTotal.value = 0;
    stopProgress();
  }

  async function selectRound(reviewId: string) {
    if (!reviewId || starting.value) return;
    ++viewGeneration;
    starting.value = false;
    awaitingResult = false;
    detail.value = null;
    stopProgress();
    startError.value = "";
    await fetchDetail(reviewId);
  }

  async function changeHistoryPage(page: number) {
    await fetchHistory(page);
  }

  async function startReview(params: { isRerun?: boolean; isRetry?: boolean } = {}) {
    if (options.mode() !== "coordinator") return false;
    if (starting.value) return false;

    const id = options.itineraryId();
    const preview = options.preview?.();
    const availability = options.availability?.();
    if (!id || !preview) return false;

    const generation = viewGeneration;
    const gate = eligibility.value;
    if (gate.isRunning) {
      const runningId = detail.value?.status === "running" ? detail.value.id : availability?.latest?.id;
      if (runningId && activeReviewId.value !== runningId) await fetchDetail(runningId);
      return false;
    }

    if (!gate.canStart) {
      const message = gate.startReasons[0] || t("websiteAiReview.reasons.unavailable");
      ElMessage.warning(message);
      return false;
    }

    if (params.isRerun && !params.isRetry && availability?.materialStatus === "unchanged") {
      try {
        await ElMessageBox.confirm(
          t("websiteAiReview.rerunCostConfirmMessage"),
          t("websiteAiReview.rerunCostConfirmTitle"),
          {
            confirmButtonText: t("websiteAiReview.rerunCostConfirmAction"),
            cancelButtonText: t("common.cancel"),
            type: "warning",
          },
        );
      } catch {
        return false;
      }
    }

    if (generation !== viewGeneration) return false;
    const versionKey = currentVersionKey.value;
    const reusePending =
      Boolean(pendingRequestId.value) && pendingRequestVersionKey.value === versionKey;
    const requestId = reusePending ? pendingRequestId.value! : createReviewRequestId();
    pendingRequestId.value = requestId;
    pendingRequestVersionKey.value = versionKey;

    starting.value = true;
    startError.value = "";
    stopProgress();

    try {
      const warnings = acknowledgedWarningCodes(
        preview.issues,
        options.acknowledgedKeys?.() ?? [],
      );
      const created = await websiteAiReviewService.start(id, {
        version: preview.sourceVersion,
        inquiryVersion: preview.inquiryVersion,
        includeNoShopping: preview.includeNoShopping ?? true,
        acknowledgedWarnings: warnings,
        requestId,
      });
      if (generation !== viewGeneration) return false;
      pendingRequestId.value = null;
      pendingRequestVersionKey.value = "";
      startError.value = "";
      awaitingResult = true;
      options.onReviewUpdated?.();
      await Promise.all([fetchDetail(created.id), fetchHistory(1)]);
      return true;
    } catch (cause) {
      if (generation !== viewGeneration) return false;
      startError.value = websiteErrorMessage(cause);
      if (!isRetryableStartError(cause)) {
        pendingRequestId.value = null;
        pendingRequestVersionKey.value = "";
        options.onReviewUpdated?.();
      }
      return false;
    } finally {
      if (generation === viewGeneration) starting.value = false;
    }
  }

  watch(currentVersionKey, (next, prev) => {
    if (next !== prev) {
      pendingRequestId.value = null;
      pendingRequestVersionKey.value = "";
      startError.value = "";
    }
  });

  function clearIdentity() {
    close();
    pendingRequestId.value = null;
    pendingRequestVersionKey.value = "";
  }
  let known = sessionGate.getKnown();
  const offKnown = sessionGate.onKnownChange(next => {
    if (!next || (known && (known.sessionId !== next.sessionId || known.version !== next.version))) clearIdentity();
    known = next;
  });
  const offRetire = sessionGate.onRetire(clearIdentity);
  onScopeDispose(() => { offKnown(); offRetire(); close(); });

  return {
    isOpen,
    activeReviewId,
    detail,
    detailLoading,
    detailError,
    history,
    historyTotal,
    historyPage,
    historyPageSize,
    historyLoading,
    historyError,
    starting,
    startError,
    pendingRequestId,
    hasRetryableStart,
    isViewingRunning,
    eligibility,
    open,
    close,
    fetchDetail,
    fetchHistory,
    selectRound,
    changeHistoryPage,
    startReview,
    connection,
    connectProgress,
  };
}
