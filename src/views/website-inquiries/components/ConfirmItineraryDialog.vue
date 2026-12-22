<template>
  <AppDialog
    v-model="visible"
    :title="isAlreadyConfirmed ? $t('tripCard.confirmedDialogTitle') : $t('tripCard.confirmDialogTitle')"
    size="lg"
    :busy="submitting"
    destroy-on-close
  >
    <div v-if="inquiry" class="flex flex-col gap-4">
      <div class="surface-muted flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm">
        <div class="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span>
            <span class="text-muted">{{ $t("websiteInquiry.customerName") }}：</span>
            <strong class="text-strong">{{ inquiry.customerName }}</strong>
          </span>
          <span>
            <span class="text-muted">{{ $t("websiteInquiry.systemCode") }}：</span>
            <strong class="text-strong">{{ inquiry.code }}</strong>
          </span>
        </div>
        <el-button
          v-if="currentCard"
          type="primary"
          link
          @click="openTripCard(currentCard.id)"
        >
          {{ $t("tripCard.openCard") }}
        </el-button>
      </div>

      <el-alert
        v-if="currentCard"
        type="success"
        :closable="false"
        :title="$t('tripCard.currentConfirmedInfo', {
          title: currentCard.itineraryTitle,
          by: currentCard.confirmedBy,
          at: formatDateTime(currentCard.confirmedAt),
        })"
      />

      <p class="m-0 text-xs text-muted leading-5">
        {{ $t("tripCard.confirmDialogHint") }}
      </p>

      <el-alert
        v-if="error"
        type="error"
        :title="error"
        :closable="false"
      >
        <el-button size="small" :loading="loading" @click="loadData">
          {{ $t("common.retry") }}
        </el-button>
      </el-alert>

      <div v-loading="loading" class="min-h-[160px]">
        <el-empty
          v-if="!loading && !error && !lockedItineraries.length"
          :description="$t('tripCard.noLockedItineraries')"
        />
        <div v-else class="flex flex-col gap-3">
          <div
            v-for="item in lockedItineraries"
            :key="item.id"
            class="confirm-plan-card rounded-lg border border-solid p-3.5 transition-colors cursor-pointer"
            :class="selectedId === item.id ? 'border-[var(--el-color-primary)] bg-[var(--el-color-primary-light-9)]' : 'border-[var(--el-border-color)]'"
            @click="selectPlan(item.id)"
          >
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="flex items-start gap-2.5 min-w-0 flex-1">
                <el-radio
                  v-if="canChoose"
                  :model-value="selectedId"
                  :value="item.id"
                  :aria-label="item.title"
                  class="mt-0.5! mr-0!"
                  @click.stop
                  @change="selectPlan(item.id)"
                />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <strong class="text-[14px] text-strong break-words">{{ item.title }}</strong>
                    <el-tag size="small" type="success">
                      {{ $t("itinerary.pdfGenerated") }}
                    </el-tag>
                    <el-tag
                      v-if="item.customerConfirmed"
                      size="small"
                      type="success"
                      effect="dark"
                    >
                      {{ $t("tripCard.customerConfirmedBadge") }}
                    </el-tag>
                  </div>
                  <div class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted max-[640px]:grid-cols-1">
                    <div>
                      <span>{{ $t("tripCard.route") }}：</span>
                      <span class="text-strong">{{ formatRoute(item) || "—" }}</span>
                    </div>
                    <div>
                      <span>{{ $t("tripCard.serviceDates") }}：</span>
                      <span class="text-strong">{{ formatDates(item) }}</span>
                    </div>
                    <div>
                      <span>{{ $t("inquiry.plannedDays") }}：</span>
                      <span class="text-strong">{{ $t("websiteInquiry.dayCount", { days: item.duration }, item.duration) }}</span>
                      <span class="ml-3">{{ $t("common.pax") }}：</span>
                      <span class="text-strong">{{ item.pax ?? $t("websiteInquiry.unconfirmed") }}</span>
                    </div>
                    <div>
                      <span>{{ $t("tripCard.lockedAt") }}：</span>
                      <span class="text-strong">{{ item.quotedAt ? formatDateTime(item.quotedAt) : "—" }}</span>
                    </div>
                  </div>
                </div>
              </div>
              <el-button
                type="primary"
                link
                class="shrink-0"
                @click.stop="viewDetails(item)"
              >
                {{ $t("tripCard.viewItinerary") }}
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <el-button :disabled="submitting" @click="visible = false">
        {{ $t(canChoose ? "common.cancel" : "common.close") }}
      </el-button>
      <el-button
        v-if="canChoose"
        type="primary"
        :loading="submitting"
        :disabled="!canSubmit"
        @click="submitSelection"
      >
        {{ $t(isAlreadyConfirmed ? "tripCard.changeAdopt" : "tripCard.confirmAdopt") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import AppDialog from "@/components/AppDialog/index.vue";
import { useOpenInNewTab } from "@/composables";
import { tripCardService } from "@/services/trip-card.service";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type { TripCardDetail } from "@/types/trip-card";
import type { WebsiteCity, WebsiteInquiry, WebsiteItinerary } from "@/types/website";
import { addDays, formatDateTime } from "@/utils";
import { recordClientOperation } from "@/utils/client-operation-log";
import { serviceDateRanges } from "@/utils/service-dates";

const props = defineProps<{
  modelValue: boolean;
  inquiry: WebsiteInquiry | null;
  canConfirm: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  confirmed: [payload: { cardId: string; changed: boolean }];
}>();

const { t } = useI18n();
const openInNewTab = useOpenInNewTab();

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

const loading = ref(false);
const submitting = ref(false);
const error = ref("");
const itineraries = ref<WebsiteItinerary[]>([]);
const cities = ref<WebsiteCity[]>([]);
const currentCard = ref<TripCardDetail | null>(null);
const selectedId = ref("");

const isAlreadyConfirmed = computed(() => Boolean(props.inquiry?.tripCardId));
const isInquiryActive = computed(() =>
  Boolean(props.inquiry && !["lost", "archived"].includes(props.inquiry.status)),
);
const canChoose = computed(() => props.canConfirm && isInquiryActive.value);

const lockedItineraries = computed(() =>
  itineraries.value
    .filter((item) => item.status === "quoted")
    .sort((left, right) => {
      const a = left.quotedAt ? Date.parse(left.quotedAt) : 0;
      const b = right.quotedAt ? Date.parse(right.quotedAt) : 0;
      if (b !== a) return b - a;
      return Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
    }),
);

const currentConfirmedId = computed(() =>
  currentCard.value?.itineraryId ?? props.inquiry?.confirmedItineraryId ?? null,
);

const canSubmit = computed(() => {
  if (!canChoose.value || loading.value || submitting.value || !selectedId.value) return false;
  if (isAlreadyConfirmed.value && selectedId.value === currentConfirmedId.value) return false;
  return true;
});

const cityNameMap = computed(() =>
  new Map(cities.value.map((city) => [city.id, city.nameZh || city.nameEn])),
);

let generation = 0;

watch(
  () => [props.modelValue, props.inquiry?.id] as const,
  ([isOpen, inquiryId]) => {
    if (!isOpen || !inquiryId) return;
    void loadData();
  },
  { immediate: true },
);

async function loadData() {
  const inquiry = props.inquiry;
  if (!inquiry) return;
  const current = ++generation;
  loading.value = true;
  error.value = "";
  itineraries.value = [];
  currentCard.value = null;
  selectedId.value = "";
  try {
    const [plans, config, cardDetail] = await Promise.all([
      websiteService.itineraries(inquiry.id),
      websiteService.config(undefined, "website").catch(() => null),
      inquiry.tripCardId ? tripCardService.detail(inquiry.tripCardId).catch(() => null) : Promise.resolve(null),
    ]);
    if (current !== generation) return;
    itineraries.value = plans;
    cities.value = config?.cities ?? [];
    currentCard.value = cardDetail;
    // 首次确认即使是唯一锁定方案也要求人工点选；改选时默认高亮当前已确认方案。
    selectedId.value = inquiry.tripCardId ? (cardDetail?.itineraryId ?? inquiry.confirmedItineraryId ?? "") : "";
  } catch (cause) {
    if (current === generation) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === generation) loading.value = false;
  }
}

function selectPlan(id: string) {
  if (!canChoose.value || submitting.value) return;
  selectedId.value = id;
}

function formatRoute(item: WebsiteItinerary): string {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const day of item.days) {
    const ids = [
      day.departCityId,
      ...(day.viaCityIds ?? []),
      day.endCityId,
      ...(day.overnightCityId ? [day.overnightCityId] : []),
    ];
    for (const id of ids) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const name = cityNameMap.value.get(id);
      if (name) names.push(name);
    }
  }
  return names.join(" → ");
}

function formatDates(item: WebsiteItinerary): string {
  if (item.serviceDates?.length) {
    return serviceDateRanges(item.serviceDates).join(t("websiteInquiry.listSeparator"));
  }
  if (item.startDate) {
    const endDate = addDays(item.startDate, Math.max(0, item.duration - 1));
    return item.duration > 1 ? `${item.startDate} ~ ${endDate}` : item.startDate;
  }
  return t("websiteInquiry.unconfirmed");
}

function viewDetails(item: WebsiteItinerary) {
  if (!props.inquiry) return;
  openInNewTab({
    name: "InquiryItineraries",
    params: { inquiryId: props.inquiry.id },
    query: { module: "website", itineraryId: item.id },
  });
}

function openTripCard(cardId: string) {
  visible.value = false;
  openInNewTab({
    name: "WebsiteTripCards",
    query: { cardId },
  });
}

async function submitSelection() {
  const inquiry = props.inquiry;
  if (!inquiry || !canChoose.value || submitting.value) return;
  if (!selectedId.value) {
    ElMessage.warning(t("tripCard.selectRequired"));
    return;
  }
  const previousCardId = inquiry.tripCardId ?? null;
  const target = lockedItineraries.value.find((item) => item.id === selectedId.value);
  if (!target) return;

  if (previousCardId) {
    if (selectedId.value === currentConfirmedId.value) return;
    const oldTitle =
      currentCard.value?.itineraryTitle
      ?? lockedItineraries.value.find((item) => item.id === currentConfirmedId.value)?.title
      ?? "";
    try {
      await ElMessageBox.confirm(
        t("tripCard.changeConfirmMessage", { oldTitle, newTitle: target.title }),
        t("tripCard.changeConfirmTitle"),
        {
          type: "warning",
          confirmButtonText: t("common.confirm"),
          cancelButtonText: t("common.cancel"),
        },
      );
    } catch {
      recordClientOperation({ page: "WebsiteInquiryList", action: "cancel", value: "trip-replace", result: "cancelled", recordId: previousCardId });
      return;
    }
  }

  submitting.value = true;
  try {
    const result = await tripCardService.select(inquiry.id, selectedId.value, previousCardId);
    ElMessage.success(t(previousCardId ? "tripCard.changeSuccess" : "tripCard.adoptSuccess"));
    visible.value = false;
    emit("confirmed", { cardId: result.id, changed: Boolean(previousCardId) });
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    submitting.value = false;
  }
}
</script>
