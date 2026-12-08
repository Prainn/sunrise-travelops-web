<template>
  <AppDialog
    :model-value="modelValue"
    :title="$t('websiteItineraryUi.quotationTitle')"
    size="full"
    :busy="loading"
    @update:model-value="emit('update:modelValue', $event)"
    @closed="handleClosed"
  >
    <template v-if="preview">
      <el-alert
        v-for="group in issueGroups"
        :key="group.type"
        :type="group.type"
        :title="$t(group.title)"
        :closable="false"
        class="mb-3!"
      >
        <ul class="m-0 pl-4">
          <li v-for="issue in group.issues" :key="JSON.stringify([issue.code, issue.dayNumber, issue.message, issue.target])">
            <button
              v-if="canLocateIssue(issue)"
              type="button"
              :disabled="loading"
              class="p-0 border-0 bg-transparent text-inherit text-left font-inherit cursor-pointer hover:underline focus-visible:underline disabled:cursor-wait"
              @click="locateIssue(issue)"
            >
              {{ issueText(issue) }}
            </button>
            <template v-else>
              {{ issueText(issue) }}
            </template>
          </li>
        </ul>
      </el-alert>
      <el-checkbox-group
        v-if="!confirmed && warningItems.length"
        v-model="acknowledgedKeys"
        class="mb-4 flex flex-col gap-2"
      >
        <el-checkbox
          v-for="item in warningItems"
          :key="item.key"
          :value="item.key"
          class="mr-0! h-auto! items-start!"
        >
          <span class="whitespace-normal">
            {{ $t("websiteItineraryUi.acknowledgeWarningItem", { text: issueText(item.issue) }) }}
          </span>
        </el-checkbox>
      </el-checkbox-group>
      <el-radio-group v-model="language" class="mb-3" @change="handleLanguageChange">
        <el-radio-button value="en">
          {{ $t("websiteItineraryUi.englishCustomerVersion") }}
        </el-radio-button>
        <el-radio-button value="zh">
          {{ $t("websiteItineraryUi.chineseInternalVersion") }}
        </el-radio-button>
      </el-radio-group>
      <iframe
        v-if="previewUrl"
        ref="previewFrame"
        :src="previewUrl"
        :title="
          $t(
            language === 'en'
              ? 'websiteItineraryUi.englishPreview'
              : 'websiteItineraryUi.chinesePreview',
          )
        "
        class="block w-full h-[64vh] border border-solid border-[var(--card-border)] rounded-[var(--custom-radius)]"
        @load="syncShoppingRow"
      />
    </template>
    <template #footer>
      <div
        v-if="isWebsiteItinerary && preview"
        class="mr-auto flex flex-wrap items-center gap-2 max-w-full"
      >
        <el-tooltip
          v-if="availability || !availabilityLoading"
          :content="aiDisabledReason"
          :disabled="aiEligibility.canOpen || !aiDisabledReason"
          placement="top"
        >
          <!-- 禁用按钮不触发悬停事件，由外层元素承载原因提示 -->
          <span class="inline-flex">
            <el-button
              :disabled="!aiEligibility.canOpen"
              @click="handleOpenAiReview"
            >
              {{ aiReviewButtonLabel }}
            </el-button>
          </span>
        </el-tooltip>
        <el-tag
          v-if="aiEligibility.isRunning"
          size="small"
          type="warning"
        >
          {{ $t("websiteAiReview.runningBadge") }}
        </el-tag>
      </div>
      <el-checkbox
        v-if="preview && !confirmed"
        :model-value="preview.includeNoShopping ?? true"
        :disabled="loading"
        class="mr-2!"
        @change="emit('set-no-shopping', $event === true)"
      >
        {{ $t("websiteItineraryUi.noShoppingLabel") }}
      </el-checkbox>
      <el-button
        v-if="canDownload && (confirmed || canConfirm)"
        :loading="loading"
        :disabled="!preview || (!confirmed && (hasErrors || !allWarningsAcknowledged))"
        @click="emit('export-word', language, acknowledgedCodes)"
      >
        {{ $t("itinerary.exportWord") }}
      </el-button>
      <el-button :disabled="loading" @click="emit('update:modelValue', false)">
        {{ $t("common.close") }}
      </el-button>
      <el-button
        v-if="confirmed && canDownload"
        type="primary"
        :loading="loading"
        @click="emit('print', language)"
      >
        {{ $t("websiteItineraryUi.printPdf") }}
      </el-button>
      <el-button
        v-if="!confirmed && canConfirm"
        type="primary"
        :loading="loading"
        :disabled="hasErrors || !allWarningsAcknowledged"
        @click="emit('confirm', acknowledgedCodes)"
      >
        {{ $t("websiteInquiry.log.actions.quotation_confirmed") }}
      </el-button>
    </template>
  </AppDialog>
  <WebsiteAiReviewDialog
    v-if="isWebsiteItinerary"
    v-model="aiReviewDialogVisible"
    mode="coordinator"
    :itinerary-id="preview?.itineraryId"
    :review-id="aiReviewDialogTarget.reviewId"
    :auto-start="aiReviewDialogTarget.autoStart"
    :preview="preview"
    :availability="availability"
    :availability-loading="availabilityLoading"
    :availability-error="availabilityError"
    :acknowledged-keys="acknowledgedKeys"
    :confirmed="confirmed"
    :current-version="preview?.sourceVersion"
    :current-inquiry-version="preview?.inquiryVersion"
    @review-updated="handleAiReviewUpdated"
  />
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import { websiteErrorMessage } from "@/services/website.service";
import { websiteAiReviewService } from "@/services/website-ai-review.service";
import type {
  WebsiteBusinessUnit,
  WebsiteDay,
  WebsitePreview,
  WebsiteValidation,
} from "@/types/website";
import type { WebsiteAiReviewAvailability } from "@/types/website-ai-review";
import { orderById } from "@/views/inquiries/itineraries/reorder-board";
import { recordClientOperation } from "@/utils/client-operation-log";
import {
  acknowledgedWarningCodes,
  areAllWarningsAcknowledged,
  evaluateAiReviewEligibility,
  extractWarningItems,
} from "../../ai-reviews/ai-review-helpers";
import WebsiteAiReviewDialog from "../../ai-reviews/components/WebsiteAiReviewDialog.vue";
import { websitePrintBlob } from "../print";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    preview?: WebsitePreview;
    printSource?: WebsitePreview;
    days: WebsiteDay[];
    confirmed: boolean;
    canConfirm: boolean;
    canDownload: boolean;
    loading: boolean;
    businessUnit?: WebsiteBusinessUnit;
    canLocateIssue: (issue: WebsiteValidation) => boolean;
  }>(),
  {
    preview: undefined,
    printSource: undefined,
    businessUnit: "linxi",
  },
);
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  "set-no-shopping": [value: boolean];
  confirm: [codes: string[]];
  print: [language: "en" | "zh"];
  "export-word": [language: "en" | "zh", codes: string[]];
  "locate-issue": [issue: WebsiteValidation];
}>();
const language = ref<"en" | "zh">("en");
const { t } = useI18n();
const legNumbers = computed(() => new Map(props.days.flatMap(day =>
  orderById(day.legs, day.eventOrder ?? []).map((leg, index) => [leg.id, index + 1] as const),
)));
const acknowledgedKeys = ref<string[]>([]);
const previewUrl = ref("");
const previewFrame = ref<HTMLIFrameElement>();
function syncShoppingRow() {
  const row = previewFrame.value?.contentDocument?.querySelector<HTMLElement>("tr.no-shopping");
  if (row) row.hidden = props.preview?.includeNoShopping === false;
}
watch(() => props.preview?.includeNoShopping, syncShoppingRow);
let pendingIssue: WebsiteValidation | undefined;

const isWebsiteItinerary = computed(() => props.businessUnit === "website");
const availability = ref<WebsiteAiReviewAvailability | null>(null);
const availabilityLoading = ref(false);
const availabilityError = ref("");
const aiReviewDialogVisible = ref(false);
const aiReviewDialogTarget = ref<{ reviewId?: string; autoStart: boolean }>({ autoStart: false });
let availabilitySeq = 0;

function locateIssue(issue: WebsiteValidation) {
  if (props.loading) return;
  pendingIssue = issue;
  emit("update:modelValue", false);
}
function handleClosed() {
  const issue = pendingIssue;
  pendingIssue = undefined;
  if (issue) emit("locate-issue", issue);
}
/** 同级别问题合并为一个“标题 + 列表”提示，与行程调整顺序后的核对提示保持一致。 */
const issueGroups = computed(() => {
  const issues = props.preview?.issues ?? [];
  const errors = issues.filter((issue) => issue.severity === "ERROR");
  const warnings = issues.filter((issue) => issue.severity !== "ERROR");
  return [
    { type: "error" as const, title: "websiteItineraryUi.errorIssuesTitle", issues: errors },
    { type: "warning" as const, title: "websiteItineraryUi.warningIssuesTitle", issues: warnings },
  ].filter((group) => group.issues.length);
});
function issueText(issue: WebsiteValidation) {
  const legNumber = issue.target?.kind === "event" ? legNumbers.value.get(issue.target.id) : undefined;
  const legLabel = legNumber ? ` (${t("websiteItineraryUi.numberedTransportLeg", { number: legNumber })})` : "";
  return `${issue.code}${issue.dayNumber ? ` D${issue.dayNumber}` : ""}${legLabel}${t("common.colon")}${issue.message}`;
}
const hasErrors = computed(
  () => props.preview?.issues.some((issue) => issue.severity === "ERROR") ?? true,
);
const warningItems = computed(() => extractWarningItems(props.preview?.issues));
const allWarningsAcknowledged = computed(() =>
  areAllWarningsAcknowledged(props.preview?.issues, acknowledgedKeys.value),
);
const acknowledgedCodes = computed(() =>
  acknowledgedWarningCodes(props.preview?.issues, acknowledgedKeys.value),
);

const aiEligibility = computed(() =>
  evaluateAiReviewEligibility({
    preview: props.preview,
    availability: availability.value,
    availabilityLoading: availabilityLoading.value,
    availabilityError: availabilityError.value,
    acknowledgedKeys: acknowledgedKeys.value,
    confirmed: props.confirmed,
    t,
  }),
);

const aiReviewButtonLabel = computed(() =>
  aiEligibility.value.viewOnly
    ? t("websiteAiReview.viewRecords")
    : t("websiteAiReview.title"),
);

const aiDisabledReason = computed(() => aiEligibility.value.startReasons.join(t("common.semicolon")));

async function fetchAvailability(resetExisting = false) {
  const itineraryId = props.preview?.itineraryId;
  if (!isWebsiteItinerary.value || !itineraryId) {
    availability.value = null;
    availabilityError.value = "";
    availabilityLoading.value = false;
    return;
  }
  const seq = ++availabilitySeq;
  if (resetExisting) availability.value = null;
  availabilityLoading.value = true;
  availabilityError.value = "";
  try {
    const result = await websiteAiReviewService.availability(itineraryId, props.preview?.includeNoShopping ?? true);
    if (seq !== availabilitySeq) return;
    availability.value = result;
  } catch (cause) {
    if (seq !== availabilitySeq) return;
    availabilityError.value = websiteErrorMessage(cause);
  } finally {
    if (seq === availabilitySeq) availabilityLoading.value = false;
  }
}

function handleOpenAiReview() {
  if (!isWebsiteItinerary.value || !props.preview || !aiEligibility.value.canOpen) return;
  const latest = availability.value?.latest;
  if (latest) {
    aiReviewDialogTarget.value = { reviewId: latest.id, autoStart: false };
  } else {
    aiReviewDialogTarget.value = { reviewId: undefined, autoStart: true };
  }
  aiReviewDialogVisible.value = true;
}

function handleAiReviewUpdated() {
  void fetchAvailability(false);
}

function handleLanguageChange() {
  recordClientOperation({
    page: "InquiryItineraries",
    action: "tab",
    result: "success",
    value: language.value === "en" ? "en" : "zh-cn",
  });
}

function clearUrl() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value);
  previewUrl.value = "";
}
watch(
  () => [props.modelValue, props.printSource ?? props.preview, language.value] as const,
  ([visible, currentPreview]) => {
    clearUrl();
    if (visible && currentPreview) {
      previewUrl.value = URL.createObjectURL(websitePrintBlob(currentPreview, language.value));
    }
  },
);
watch(
  [
    () => props.modelValue,
    () => props.preview?.itineraryId,
    () => props.preview?.sourceVersion,
    () => props.preview?.inquiryVersion,
    () => JSON.stringify(warningItems.value.map(item => item.key)),
  ],
  () => {
    acknowledgedKeys.value = [];
  },
);
watch(
  () => [
    props.modelValue,
    props.businessUnit,
    props.preview?.itineraryId,
    props.preview?.sourceVersion,
    props.preview?.inquiryVersion,
    props.confirmed,
    props.preview?.includeNoShopping ?? true,
  ] as const,
  ([visible, unit, itineraryId, sourceVersion, inquiryVersion, confirmed, includeNoShopping], prev) => {
    if (!visible) {
      aiReviewDialogVisible.value = false;
      return;
    }
    if (unit !== "website" || !itineraryId) {
      availability.value = null;
      availabilityError.value = "";
      return;
    }
    const onlyNoShoppingChanged = Boolean(
      prev &&
      prev[0] &&
      prev[1] === unit &&
      prev[2] === itineraryId &&
      prev[3] === sourceVersion &&
      prev[4] === inquiryVersion &&
      prev[5] === confirmed &&
      prev[6] !== includeNoShopping,
    );
    if (onlyNoShoppingChanged && availability.value) {
      availability.value = { ...availability.value, materialStatus: "unknown" };
    }
    void fetchAvailability(!onlyNoShoppingChanged);
  },
  { immediate: true },
);
onBeforeUnmount(clearUrl);
</script>
