import { recordClientOperation } from "@/utils/client-operation-log";
import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from "vue";
import { inquiryService, itineraryInput } from "@/services/inquiry.service";
import { isApiError } from "@/api/request";
import { ApiErrorCode } from "@/api/error-code";
import type { ItineraryQuoteCalculation, ItineraryRecord } from "@/types/itinerary";
import { clonePlainData } from "@/utils";

const MAX_RETRIES = 3;

export function useItineraryQuote(
  selected: Readonly<Ref<ItineraryRecord | undefined>>,
  canPreview: () => boolean,
) {
  const calculation = ref<ItineraryQuoteCalculation | null>(null);
  const pending = ref(false);
  const error = ref<null | "retriable" | "permanent">(null);
  const errorReason = ref("");
  const retryCount = ref(0);
  const maxRetriesReached = ref(false);
  let lastId: string | undefined;

  function previewInput(plan: ItineraryRecord) {
    const input = itineraryInput(plan);
    // Keep display-only edits out of the preview payload.
    input.quote = {
      ...input.quote,
      chineseTip: null,
      englishTip: null,
      transportFees: [],
      options: input.quote.options.map((option) => ({
        ...option,
        paxPrices: option.paxPrices.map((price) => ({ ...price })),
      })),
      mealOtherReason: "",
      attractionOtherReason: "",
      paxOtherCosts: input.quote.paxOtherCosts.map((cost) => ({
        ...cost,
        guideOtherReason: "",
        staffRoomOtherReason: "",
      })),
    };
    return input;
  }

  /** Cost-relevant input only: free-text fields never retrigger the preview. */
  function costInput(plan: ItineraryRecord) {
    const input = previewInput(plan);
    return {
      ...input,
      title: "",
      dailyPlans: input.dailyPlans.map((day) => ({
        ...day,
        description: "",
        items: day.items.map((item) => ({ ...item, remark: "", adjustmentReason: null })),
      })),
      hotelPlans: input.hotelPlans.map((hotelPlan) => ({
        ...hotelPlan,
        hotels: hotelPlan.hotels.map((hotel) => ({ ...hotel, adjustmentReason: null })),
      })),
      vehiclePlans: input.vehiclePlans.map((vehiclePlan) => ({
        ...vehiclePlan,
        adjustmentReason: null,
        paxPrices: vehiclePlan.paxPrices?.map((price) => ({ ...price, adjustmentReason: "" })),
      })),
      guidePlans: input.guidePlans.map((guidePlan) => ({ ...guidePlan, adjustmentReason: null })),
      quote: {
        ...input.quote,
        customerNotes: "",
        holidayRestrictions: "",
        hotelReplacementTerms: "",
      },
    };
  }

  const stop = watch(
    [
      () => {
        const plan = selected.value;
        if (!plan || plan.version < 1) return "null";
        const preview = plan.status === "draft" && canPreview();
        return JSON.stringify({
          id: plan.id,
          status: plan.status,
          preview,
          // Draft preview depends on submitted content; GET reads a saved version.
          input: preview ? costInput(plan) : undefined,
          transportPrices: preview
            ? plan.quote.transportFees
              .filter((fee) => fee.unitPrice !== null)
              .map(({ id, type, unitPrice }) => ({ id, type, unitPrice }))
            : undefined,
          version: preview ? undefined : plan.version,
        });
      },
      () => retryCount.value,
    ] as const,
    ([serialized], previous, onCleanup) => {
      if (serialized !== previous?.[0]) {
        maxRetriesReached.value = false;
        if (retryCount.value !== 0) {
          retryCount.value = 0;
          return;
        }
      }
      const plan = selected.value;
      if (lastId !== plan?.id) calculation.value = null;
      lastId = plan?.id;
      error.value = null;
      errorReason.value = "";
      pending.value = false;
      if (serialized === "null" || !plan) return;
      const planId = plan.id;
      const isPreview = plan.status === "draft" && canPreview();
      let cancelled = false;
      const timer = setTimeout(
        async () => {
          pending.value = true;
          try {
            const current = selected.value;
            if (!current || current.id !== planId) return;
            let result: ItineraryQuoteCalculation;
            if (isPreview) {
              const input = clonePlainData(previewInput(current));
              input.quote.transportFees = itineraryInput(current).quote.transportFees;
              result = await inquiryService.previewQuote({ ...input, id: planId });
            } else {
              result = await inquiryService.quoteCalculation(planId);
            }
            if (cancelled) return;
            calculation.value = result;
          } catch (caught) {
            if (!cancelled) {
              const retriable = isApiError(caught) && (
                (caught.status === undefined && caught.code === ApiErrorCode.NETWORK_ERROR)
                || (caught.status !== undefined && caught.status >= 500 && caught.status < 600)
              );
              error.value = retriable ? "retriable" : "permanent";
              maxRetriesReached.value = retriable && retryCount.value >= MAX_RETRIES;
              errorReason.value = isApiError(caught) ? (caught.serverMessage ?? "") : "";
            }
          } finally {
            if (!cancelled) pending.value = false;
          }
        },
        // 等待用户停止连续编辑
        isPreview ? 800 : 0,
      );
      onCleanup(() => {
        cancelled = true;
        clearTimeout(timer);
      });
    },
    { immediate: true, flush: "sync" },
  );
  if (getCurrentScope()) onScopeDispose(stop);
  return {
    calculation,
    pending,
    error,
    errorReason,
    maxRetriesReached,
    retry: () => {
      if (error.value !== "retriable" || pending.value || retryCount.value >= MAX_RETRIES) return;
      recordClientOperation({ page: "InquiryItineraries", action: "retry", result: "success", recordId: selected.value?.id });
      retryCount.value++;
    },
  };
}
