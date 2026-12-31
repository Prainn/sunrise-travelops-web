import { computed, markRaw, ref, shallowRef, watch, toRaw } from "vue";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute } from "vue-router";
import { useAccountSwitchGuard } from "@/composables/useAccountSwitchGuard";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  websiteErrorMessage,
  websiteService,
  websiteItineraryInput,
} from "@/services/website.service";
import type {
  WebsiteConfig,
  WebsiteDay,
  WebsiteInquiry,
  WebsiteItinerary,
  WebsiteItineraryInput,
  WebsitePreview,
  WebsiteQuotation,
  WebsiteValidation,
} from "@/types/website";
import { cloneWebsiteDraft, emptyDay, emptyItinerary } from "../options";
import { sameServiceDates, serviceDayDate } from "@/utils/service-dates";
import { printWebsiteQuotation } from "./print";
import { recordClientOperation } from "@/utils/client-operation-log";
import { removeWebsiteEvent } from "./event-order";
import { alignAirportTransfers } from "./airport-transfers";
import { websiteAttractionPriceReference } from "./attraction-price";
import { applyReschedule, type RescheduleTargets } from "./reschedule";
import { downloadWordDocument } from "@/views/inquiries/itineraries/download-word";

const immutableWebsiteConfigCache = new Map<string, WebsiteConfig>();
function getCachedWebsiteConfig(businessUnit: string, version: number): WebsiteConfig | undefined {
  const key = `${businessUnit}:${version}`;
  const hit = immutableWebsiteConfigCache.get(key);
  if (hit) {
    immutableWebsiteConfigCache.delete(key);
    immutableWebsiteConfigCache.set(key, hit);
  }
  return hit;
}
function setCachedWebsiteConfig(businessUnit: string, config: WebsiteConfig): WebsiteConfig {
  const frozen = markRaw(config);
  const key = `${businessUnit}:${config.version}`;
  immutableWebsiteConfigCache.set(key, frozen);
  if (immutableWebsiteConfigCache.size > 12) {
    const oldest = immutableWebsiteConfigCache.keys().next().value;
    if (oldest !== undefined) immutableWebsiteConfigCache.delete(oldest);
  }
  return frozen;
}

export function useWebsiteWorkspace() {
  const route = useRoute();
  const { t } = useI18n();
  const inquiry = ref<WebsiteInquiry>();
  const plans = ref<WebsiteItinerary[]>([]);
  const plan = ref<WebsiteItinerary>();
  const config = shallowRef<WebsiteConfig>();
  const currentConfig = shallowRef<WebsiteConfig>();
  const loading = ref(false);
  const saving = ref(false);
  const error = ref("");
  const baseline = ref("");
  const preview = ref<WebsitePreview>();
  const draftPreview = ref<WebsitePreview>();
  const previewVisible = ref(false);
  const quotation = ref<WebsiteQuotation>();
  const skeletonId = ref("");
  let generation = 0;
  const editable = computed(() => plan.value?.canEditItinerary === true);
  const canCreate = computed(() => inquiry.value?.canCreateItinerary === true);
  const canConfirm = computed(() => plan.value?.canConfirmItinerary === true);
  const canDownload = computed(() => plan.value?.canDownloadItinerary === true);
  /** 自选模式的行程日不能超过服务日数量。 */
  const maxDays = computed(() => plan.value?.serviceDates?.length ?? 365);
  /** 询盘改期后草稿仍按原日期编排，须由计调核对并应用。 */
  const datesMismatch = computed(() => {
    const dates = plan.value?.serviceDates ?? null;
    const target = inquiry.value?.serviceDates ?? null;
    return Boolean(plan.value && inquiry.value && (dates || target) && !sameServiceDates(dates, target));
  });
  const pendingChanges = computed(() => {
    if (!plan.value || !baseline.value || !dirty.value) return [];
    const { days, ...other } = websiteItineraryInput(plan.value);
    const { days: savedDays, ...saved } = JSON.parse(baseline.value) as WebsiteItineraryInput;
    const savedById = new Map(savedDays.map(day => [day.id, day]));
    const changes: string[] = [];
    const changed = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
    if (changed(saved, other) || days.length !== savedDays.length) changes.push(t("itineraryWorkspace.transfer.planDetails"));
    for (const day of days) {
      const previous = savedById.get(day.id);
      if (!previous) {
        changes.push("D" + day.dayNumber);
        continue;
      }
      const { overnightCityId, hotels, internalRemark, ...rest } = day;
      const { overnightCityId: oldCity, hotels: oldHotels, internalRemark: oldRemark, ...before } = previous;
      if (internalRemark !== oldRemark) changes.push("D" + day.dayNumber + " " + t("websiteItineraryUi.dayInternalRemark"));
      if (overnightCityId !== oldCity) {
        changes.push("D" + day.dayNumber + " " + t("websitePrint.overnightColumn"));
      }
      if (changed(hotels, oldHotels)) {
        const withoutRoom = (hotel: WebsiteDay["hotels"][number]) => ({ ...hotel, roomType: "" });
        const field = changed(hotels.map(withoutRoom), oldHotels.map(withoutRoom))
          ? "itinerary.hotelPlans" : "websiteItineraryUi.roomType";
        changes.push("D" + day.dayNumber + " " + t(field));
      }
      if (changed(rest, before)) changes.push("D" + day.dayNumber + " " + t("itineraryWorkspace.transfer.dayDetails"));
    }
    return changes;
  });
  const dirty = computed(() =>
    Boolean(plan.value && JSON.stringify(websiteItineraryInput(plan.value)) !== baseline.value),
  );
  /** 按绑定版本配置与当前活动日即时重算，草稿增删、恢复、转手填或切换配置后不沿用旧响应。 */
  const attractionPriceReference = computed(() => {
    const record = plan.value;
    if (!record || !config.value || config.value.version !== record.configVersion) return undefined;
    return websiteAttractionPriceReference(record.days, config.value);
  });
  useAccountSwitchGuard({ dirty: () => dirty.value, saving: () => saving.value });
  function showError(cause: unknown) {
    ElMessage.error(websiteErrorMessage(cause));
  }
  async function allowDiscard() {
    if (!dirty.value) return true;
    try {
      await ElMessageBox.confirm(
        t("websiteWorkspace.discardWarning"),
        t("websiteWorkspace.unsavedChangesTitle"),
        {
          confirmButtonText: t("websiteWorkspace.discardAndContinue"),
          cancelButtonText: t("websiteWorkspace.keepEditing"),
          type: "warning",
        },
      );
      return true;
    } catch {
      return false;
    }
  }
  async function setPlan(record: WebsiteItinerary, currentGeneration = generation) {
    const versionConfig =
      record.configVersion === currentConfig.value?.version
        ? currentConfig.value
        : (getCachedWebsiteConfig(record.businessUnit, record.configVersion) ??
          setCachedWebsiteConfig(
            record.businessUnit,
            await websiteService.config(record.configVersion, record.businessUnit),
          ));
    if (currentGeneration !== generation) return;
    config.value = versionConfig;
    plan.value = cloneWebsiteDraft(record);
    baseline.value = JSON.stringify(websiteItineraryInput(record));
    preview.value = undefined;
    draftPreview.value = undefined;
    quotation.value = undefined;
    skeletonId.value = "";
  }
  async function load() {
    const current = ++generation;
    loading.value = true;
    error.value = "";
    plan.value = undefined;
    plans.value = [];
    baseline.value = "";
    preview.value = undefined;
    draftPreview.value = undefined;
    try {
      const id = String(route.params.inquiryId);
      const record = await websiteService.inquiry(id);
      const [records, latestConfig] = await Promise.all([
        websiteService.itineraries(id),
        websiteService.config(undefined, record.businessUnit),
      ]);
      if (current !== generation) return;
      inquiry.value = record;
      plans.value = records;
      const cachedLatest = setCachedWebsiteConfig(record.businessUnit, latestConfig);
      currentConfig.value = cachedLatest;
      config.value = cachedLatest;
      const requested = String(route.query.itineraryId ?? "");
      const selected =
        records.find((item) => item.id === requested) ??
        records.find((item) => item.status === "draft") ??
        records[0];
      if (selected) await setPlan(selected, current);
    } catch (cause) {
      if (current === generation) error.value = websiteErrorMessage(cause);
    } finally {
      if (current === generation) loading.value = false;
    }
  }
  async function selectPlan(id: string) {
    if (saving.value || !(await allowDiscard())) return;
    const record = plans.value.find((item) => item.id === id);
    if (!record) return;
    loading.value = true;
    const current = ++generation;
    try {
      await setPlan(record, current);
    } catch (cause) {
      showError(cause);
    } finally {
      if (current === generation) loading.value = false;
    }
  }
  async function storeResult(record: WebsiteItinerary, refreshInquiry = false) {
    const index = plans.value.findIndex((item) => item.id === record.id);
    if (index >= 0) plans.value.splice(index, 1, record);
    else plans.value.unshift(record);
    await setPlan(record);
    if (refreshInquiry && inquiry.value)
      inquiry.value = await websiteService.inquiry(inquiry.value.id);
  }
  function save() {
    return persistDraft(plan.value);
  }
  async function persistDraft(candidate: WebsiteItinerary | undefined) {
    if (!candidate || !editable.value || saving.value) return false;
    saving.value = true;
    let saved: WebsiteItinerary;
    try {
      saved = await websiteService.saveItinerary(candidate);
    } catch (cause) {
      showError(cause);
      saving.value = false;
      return false;
    }
    try {
      ElMessage.success(t("websiteWorkspace.draftSaved"));
      try {
        await storeResult(saved);
      } catch (cause) {
        // 保存已成功：用返回的新版本更新当前草稿，避免再次保存时版本冲突。
        plan.value = cloneWebsiteDraft(saved);
        baseline.value = JSON.stringify(websiteItineraryInput(saved));
        showError(cause);
      }
      return true;
    } finally {
      saving.value = false;
    }
  }
  async function create() {
    if (!inquiry.value || !canCreate.value || saving.value || !(await allowDiscard())) return;
    let title: string;
    try {
      const result = await ElMessageBox.prompt(
        t("websiteWorkspace.newTitlePrompt"),
        t("websiteWorkspace.newItineraryTitle"),
        {
          inputValue: t("websiteWorkspace.defaultTitle", { name: inquiry.value.customerName }),
          inputValidator: (value) => Boolean(value?.trim()) || t("websiteWorkspace.titleRequired"),
          confirmButtonText: t("common.create"),
          cancelButtonText: t("common.cancel"),
        },
      );
      title = result.value;
    } catch {
      return;
    }
    saving.value = true;
    try {
      const latest = await websiteService.config(undefined, inquiry.value!.businessUnit);
      currentConfig.value = latest;
      await storeResult(
        await websiteService.createItinerary(inquiry.value.id, {
          ...emptyItinerary(inquiry.value, latest.version, title),
          inquiryVersion: inquiry.value.version,
        }),
        true,
      );
      ElMessage.success(t("websiteWorkspace.draftCreated"));
    } catch (cause) {
      showError(cause);
    } finally {
      saving.value = false;
    }
  }
  async function copy() {
    if (!plan.value || !canCreate.value || saving.value || !(await allowDiscard())) return;
    saving.value = true;
    try {
      await storeResult(
        await websiteService.copyItinerary(plan.value.id, plan.value.version),
        true,
      );
      ElMessage.success(t("websiteWorkspace.draftCopied"));
    } catch (cause) {
      showError(cause);
    } finally {
      saving.value = false;
    }
  }
  async function reset() {
    if (!plan.value || !(await allowDiscard())) return;
    const record = plans.value.find((item) => item.id === plan.value?.id);
    if (record) await setPlan(record);
  }
  async function useCurrentConfig() {
    if (!plan.value || !editable.value || saving.value) return;
    try {
      const latest = await websiteService.config(undefined, inquiry.value!.businessUnit);
      currentConfig.value = latest;
      config.value = latest;
      plan.value.configVersion = latest.version;
      preview.value = undefined;
      draftPreview.value = undefined;
      ElMessage.info(t("websiteWorkspace.configSwitched"));
    } catch (cause) {
      showError(cause);
    }
  }
  async function generate() {
    if (!plan.value || !editable.value || !skeletonId.value || saving.value) return;
    if (dirty.value) {
      ElMessage.warning(t("websiteWorkspace.saveBeforeGenerate"));
      return;
    }
    try {
      await ElMessageBox.confirm(
        t("websiteWorkspace.generateWarning"),
        t("websiteWorkspace.generateTitle"),
        {
          confirmButtonText: t("websiteWorkspace.generate"),
          cancelButtonText: t("common.cancel"),
          type: "warning",
        },
      );
    } catch {
      return;
    }
    saving.value = true;
    try {
      await storeResult(
        await websiteService.generateItinerary(plan.value.id, plan.value.version, skeletonId.value),
      );
    } catch (cause) {
      showError(cause);
    } finally {
      saving.value = false;
    }
  }
  function previewIssueLocation(issue: WebsiteValidation) {
    if (!plan.value || !config.value || saving.value) return;
    const kind = issue.target?.kind;
    if (issue.dayNumber !== undefined) {
      const day = plan.value.days.find(day => day.dayNumber === issue.dayNumber);
      if (!day) return;
      return kind === "prices" ? { kind } : { kind: "day" as const, id: day.id, target: issue.target };
    }
    if (kind === "prices") return { kind };
    if (kind === "reorder") return { kind };
    if (!editable.value) return;
    if (kind === "basics") return { kind };
    if (kind === "reschedule" && datesMismatch.value && !plan.value.reorderDraft) return { kind };
  }
  async function openPreview() {
    if (!plan.value || saving.value) return;
    if (dirty.value) {
      ElMessage.warning(t("websiteWorkspace.saveBeforePreview"));
      return;
    }
    saving.value = true;
    try {
      if (plan.value.status === "quoted") {
        quotation.value = await websiteService.quotation(plan.value.id);
        preview.value = quotation.value;
      } else {
        const includeNoShopping = preview.value?.itineraryId === plan.value.id
          ? preview.value.includeNoShopping
          : undefined;
        draftPreview.value = await websiteService.preview(plan.value.id);
        preview.value = draftPreview.value;
        if (includeNoShopping === false) setNoShopping(false);
      }
      previewVisible.value = true;
      recordClientOperation({ page: "InquiryItineraries", action: "preview", result: "success", recordId: plan.value.id, value: "pdf" });
    } catch (cause) {
      recordClientOperation({ page: "InquiryItineraries", action: "preview", result: "failure", recordId: plan.value?.id, value: "pdf" });
      showError(cause);
    } finally {
      saving.value = false;
    }
  }
  function setNoShopping(includeNoShopping: boolean) {
    const source = draftPreview.value;
    if (!source || plan.value?.status !== "draft" || plan.value.id !== source.itineraryId) return;
    preview.value = includeNoShopping ? source : {
      ...source,
      includeNoShopping: false,
      issues: source.issues.filter(issue => issue.templateCode !== "no-shopping"),
      english: { ...source.english, noShopping: undefined },
      chinese: { ...source.chinese, noShopping: undefined },
    };
  }
  async function confirm(codes: string[]): Promise<boolean> {
    if (!preview.value || !plan.value || !inquiry.value || !canConfirm.value || saving.value || dirty.value) return false;
    const confirmedPlan = plan.value;
    const confirmedInquiry = inquiry.value;
    saving.value = true;
    try {
      const confirmed = await websiteService.confirm(preview.value, codes);
      // 保存冻结结果后再刷新详情；刷新失败不能重新开放草稿或丢失导出入口。
      const frozen = { status: "quoted" as const, canEditItinerary: false, canConfirmItinerary: false };
      Object.assign(confirmedPlan, frozen);
      confirmedInquiry.status = "quoted";
      const listedPlan = plans.value.find((item) => item.id === confirmedPlan.id);
      if (listedPlan) Object.assign(listedPlan, frozen);
      quotation.value = confirmed;
      preview.value = confirmed;
      const results = await Promise.allSettled([
        websiteService.itinerary(confirmedPlan.id).then((record) => {
          Object.assign(confirmedPlan, record);
          if (listedPlan) Object.assign(listedPlan, record);
          baseline.value = JSON.stringify(websiteItineraryInput(record));
        }),
        websiteService.inquiry(confirmedInquiry.id).then((record) => Object.assign(confirmedInquiry, record)),
      ]);
      if (results.some((result) => result.status === "rejected"))
        ElMessage.warning(t("itinerary.confirmedRefreshFailed"));
      ElMessage.success(t("websiteWorkspace.quotationConfirmed"));
      return true;
    } catch (cause) {
      showError(cause);
      return false;
    } finally {
      saving.value = false;
    }
  }
  async function print(language: "en" | "zh") {
    if (!quotation.value || !canDownload.value || saving.value) return;
    saving.value = true;
    try {
      await websiteService.recordDownload(quotation.value.itineraryId);
      await printWebsiteQuotation(quotation.value, language);
      recordClientOperation({
        page: "InquiryItineraries",
        action: "print",
        result: "unknown",
        recordId: quotation.value.itineraryId,
        value: "pdf",
      });
    } catch (cause) {
      recordClientOperation({
        page: "InquiryItineraries",
        action: "print",
        result: "failure",
        recordId: quotation.value.itineraryId,
        value: "pdf",
      });
      showError(cause);
    } finally {
      saving.value = false;
    }
  }
  async function exportWord(language: "en" | "zh", codes: string[]) {
    if (!plan.value || !preview.value || !canDownload.value || saving.value) return;
    if (plan.value.status === "draft") {
      if (!canConfirm.value || dirty.value || preview.value.issues.some(issue => issue.severity === "ERROR")) return;
      const warnings = [...new Set(preview.value.issues.filter(issue => issue.severity === "WARNING").map(issue => issue.code))];
      if (warnings.length !== codes.length || warnings.some(code => !codes.includes(code))) return;
      saving.value = true;
      try {
        await ElMessageBox.confirm(t("itinerary.confirmFreezeWord"), t("itinerary.exportWord"), {
          confirmButtonText: t("common.confirm"), cancelButtonText: t("common.cancel"), type: "warning",
        });
      } catch {
        recordClientOperation({
          page: "InquiryItineraries",
          action: "cancel",
          result: "cancelled",
          recordId: plan.value.id,
        });
        return;
      } finally {
        saving.value = false;
      }
      if (!(await confirm(codes))) return;
    }
    if (!quotation.value || !canDownload.value) return;
    saving.value = true;
    try {
      const { generateWebsiteWordDocument } = await import("./docx");
      const file = await generateWebsiteWordDocument(quotation.value, language);
      await websiteService.recordDownload(quotation.value.itineraryId);
      downloadWordDocument(file);
      recordClientOperation({
        page: "InquiryItineraries",
        action: "download",
        result: "unknown",
        recordId: quotation.value.itineraryId,
        value: "word",
      });
    } catch (cause) {
      recordClientOperation({
        page: "InquiryItineraries",
        action: "download",
        result: "failure",
        recordId: quotation.value.itineraryId,
        value: "word",
      });
      showError(cause);
    } finally {
      saving.value = false;
    }
  }
  async function removeItem(dayId: string, itemId: string, name: string) {
    const record = plan.value;
    const day = record?.days.find(item => item.id === dayId);
    if (!record || !day || !editable.value || saving.value) return;
    const hasPendingCopy = () => record.reorderDraft?.copies.some(copy => copy.sourceId === itemId || copy.parentId === itemId);
    if (hasPendingCopy()) {
      ElMessage.warning(t("websiteItineraryUi.applyBoardBeforeDelete"));
      return;
    }
    try {
      await ElMessageBox.confirm(t("websiteItineraryUi.deleteItemConfirm", { name }), t("common.delete"), {
        type: "warning",
        confirmButtonType: "danger",
        confirmButtonText: t("common.delete"),
        cancelButtonText: t("common.cancel"),
      });
    } catch {
      recordClientOperation({
        page: "InquiryItineraries",
        action: "cancel",
        result: "cancelled",
        recordId: record.id,
      });
      return;
    }
    if (plan.value !== record || !editable.value || saving.value || !record.days.includes(day) || hasPendingCopy()) return;
    removeWebsiteEvent(day, itemId);
    preview.value = undefined;
    draftPreview.value = undefined;
  }
  /** 应用询盘的服务日期：相同日期沿用原行程日，移除日按计调选择改排或回收，随后保存草稿。 */
  async function reschedule(targets: RescheduleTargets) {
    const record = plan.value;
    if (!record || !inquiry.value || record.reorderDraft || !datesMismatch.value) return false;
    const calendar = applyReschedule(record, inquiry.value.serviceDates ?? null, targets, inquiry.value);
    return persistDraft({ ...record, ...calendar });
  }
  function addDay() {
    const record = plan.value;
    if (!record || !editable.value || saving.value || record.days.length >= maxDays.value) return;
    if (record.serviceDates) {
      const used = new Set(record.days.map(day => day.dayNumber));
      const index = record.serviceDates.findIndex((_, i) => !used.has(i + 1));
      if (index >= 0) {
        record.days.push(emptyDay(index + 1));
        record.days.sort((a, b) => a.dayNumber - b.dayNumber);
      }
    } else {
      record.days.push(emptyDay(record.days.length + 1));
      renumber();
    }
  }
  async function removeDay(index: number) {
    const record = plan.value;
    const day = record?.days[index];
    if (!record || !day || !editable.value || saving.value || (!record.serviceDates && record.days.length <= 1)) return;
    try {
      await ElMessageBox.confirm(t("itineraryWorkspace.deleteDayConfirm", { day: index + 1 }), t("itineraryWorkspace.deleteDay"), {
        type: "warning", confirmButtonText: t("common.confirm"), cancelButtonText: t("common.cancel"),
      });
    } catch { return; }
    if (plan.value !== record || !editable.value || saving.value || record.days[index]?.id !== day.id) return;
    (record.deletedDays ??= []).push({ day: structuredClone(toRaw(day)), originalDate: serviceDayDate(record, day.dayNumber) });
    // 自选日历固定：删除日原位补空白日，其他行程日仍在原服务日。
    if (record.serviceDates) record.days.splice(index, 1, emptyDay(day.dayNumber));
    else {
      record.days.splice(index, 1);
      renumber();
    }
  }
  function moveDay(index: number, direction: number) {
    const item = plan.value?.days.splice(index, 1)[0];
    if (item) plan.value?.days.splice(index + direction, 0, item);
    renumber();
  }
  function renumber() {
    if (plan.value?.serviceDates) plan.value.duration = plan.value.serviceDates.length;
    else if (plan.value?.days.length) plan.value.duration = plan.value.days.length;
    plan.value?.days.forEach((day, index) => {
      day.dayNumber = index + 1;
    });
    if (plan.value) plan.value.days = alignAirportTransfers(plan.value.days, plan.value.duration);
  }
  watch(
    () => route.params.inquiryId,
    () => void load(),
    { immediate: true },
  );
  onBeforeRouteLeave(() => allowDiscard());
  onBeforeRouteUpdate((to, from) =>
    to.params.inquiryId !== from.params.inquiryId || to.query.module !== from.query.module
      ? allowDiscard()
      : true,
  );
  return {
    inquiry,
    plans,
    plan,
    config,
    currentConfig,
    attractionPriceReference,
    loading,
    saving,
    error,
    dirty,
    pendingChanges,
    editable,
    canCreate,
    canConfirm,
    canDownload,
    maxDays,
    datesMismatch,
    preview,
    previewVisible,
    draftPreview,
    quotation,
    skeletonId,
    save,
    create,
    copy,
    reset,
    selectPlan,
    useCurrentConfig,
    generate,
    openPreview,
    setNoShopping,
    previewIssueLocation,
    confirm,
    print,
    exportWord,
    addDay,
    reschedule,
    removeItem,
    removeDay,
    moveDay,
  };
}
