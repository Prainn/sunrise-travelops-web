import type { GuideRecord } from "@/types/resource";
import { getDayBreakfastStatus, pruneDayHotels } from "./hotel-plans";
import type { ComputedRef, Ref } from "vue";
import type { InquiryRecord } from "@/types/inquiry";
import type {
  ItineraryDayRecord,
  ItineraryHotelPlan,
  ItineraryHotelTier,
  QuoteHotelTier,
  ItineraryQuoteOption,
  ItineraryRecord,
  ItineraryResourceItem,
  ItineraryVehiclePlan,
  ItineraryQuoteSettings,
  MealSlot,
  ItineraryEditableDayField,
} from "@/types/itinerary";
import type { HotelRecord } from "@/types/resource";
import { clonePlainData, createId, divideMoney, formatDateTime, roundMoney, sumMoney } from "@/utils";
import { itineraryDayDate, plannedEndDate } from "./duration";
import {
  createDefaultHotelPlans,
  getHotelPlan,
  HOTEL_PLAN_TIERS,
  isHotelEligibleForTier,
  mixedHotelNights,
  isNoAccommodationItinerary,
} from "./hotel-plans";
import {
  createDefaultQuoteOption,
  createDefaultQuoteSettings,
  DEFAULT_RETURN_ARRIVAL_TEXT,
  DEFAULT_RETURN_ARRIVAL_TEXT_EN,
} from "./quote-pricing";
import { reorderItineraryDays } from "./day-order";
import type { DayOrderChange, DayOrderIssue } from "./reorder-board";
import {
  cloneVehiclePlans,
  createDefaultVehiclePlans,
  getVehiclePlan,
  syncVehiclePaxTiers,
  VEHICLE_PLAN_TIERS,
} from "./vehicle-plans";

type EditableDayField = ItineraryEditableDayField;
const SERIES_ITINERARY_BASE_DATE = "2000-01-01";

interface ItineraryEditorOptions {
  inquiry: Readonly<Ref<InquiryRecord | undefined>>;
  inquiryId: ComputedRef<string>;
  selectedItinerary: ComputedRef<ItineraryRecord | undefined>;
  canCreate: () => boolean;
  canEditContent: () => boolean;
  canEditPrice: () => boolean;
  getCreator: () => string;
  findHotel: (id: string) => HotelRecord | undefined;
}

export function useItineraryEditor(options: ItineraryEditorOptions) {
  function createEmptyItinerary(): ItineraryRecord {
    return {
      id: "",
      inquiryId: options.inquiryId.value,
      code: "",
      title: "",
      titleEn: "",
      customerDisplayMode: "same",
      returnArrivalText: DEFAULT_RETURN_ARRIVAL_TEXT,
      returnArrivalTextEn: DEFAULT_RETURN_ARRIVAL_TEXT_EN,
      startDate: "",
      endDate: "",
      days: 0,
      paxTiers: [],
      childRate: 90,
      childWithoutBedRate: 90,
      version: 0,
      guidePlans: [],
      destinations: [],
      hotelPlans: createDefaultHotelPlans(),
      vehiclePlans: createDefaultVehiclePlans(),
      quote: createDefaultQuoteSettings(),
      dailyPlans: [],
      status: "draft",
      quoteGeneratedAt: "",
      creator: "",
      createdAt: "",
      updatedAt: "",
    };
  }

  function createItinerary(record: ItineraryRecord): ItineraryRecord | null {
    if (!options.canCreate() || !options.inquiry.value) return null;
    // 系列询盘没有服务天数，每份行程在新建弹窗中独立填写实际服务天数。
    const plannedDays = options.inquiry.value.plannedDays ?? record.days;
    if (!Number.isInteger(plannedDays) || plannedDays < 1 || plannedDays > 365) return null;
    // 系列行程只按日序展示；内部基准供日期字段、用车分段和重排计算使用。
    const startDate = options.inquiry.value.isSeries ? SERIES_ITINERARY_BASE_DATE : record.startDate;
    const timestamp = formatDateTime(new Date());
    const created: ItineraryRecord = {
      ...record,
      id: createId("itinerary"),
      inquiryId: options.inquiryId.value,
      creator: options.getCreator(),
      createdAt: timestamp,
      updatedAt: timestamp,
      destinations: [...record.destinations],
      guidePlans: record.guidePlans.map((plan) => ({ ...plan })),
      hotelPlans: cloneHotelPlans(record.hotelPlans),
      vehiclePlans: cloneVehiclePlans(record.vehiclePlans).map((plan) =>
        syncVehiclePaxTiers(plan, record.paxTiers),
      ),
      quote: cloneQuoteSettings(record.quote),
      startDate,
      dailyPlans: createDailyPlans(startDate, plannedDays),
      days: plannedDays,
      endDate: plannedEndDate(startDate, plannedDays),
    };
    syncQuoteOptions(created);
    return created;
  }

  function updateItineraryBasics(record: ItineraryRecord): ItineraryRecord | null {
    if (!options.canEditContent()) return null;
    const plan = options.selectedItinerary.value;
    if (!plan) return null;
    const destinationsChanged =
      plan.destinations.length !== record.destinations.length ||
      plan.destinations.some((destination, index) => destination !== record.destinations[index]);
    const breakfastChanged =
      (destinationsChanged &&
        (plan.dailyPlans.some(
          (day) => day.overnightDestination && !record.destinations.includes(day.overnightDestination),
        ) ||
        plan.hotelPlans.some((hotelPlan) =>
          hotelPlan.hotels.some((hotel) => !record.destinations.includes(hotel.destination)),
        )));
    Object.assign(plan, {
      title: record.title,
      titleEn: record.titleEn,
      customerDisplayMode: record.customerDisplayMode,
      returnArrivalText: record.returnArrivalText,
      returnArrivalTextEn: record.returnArrivalTextEn,
      startDate: record.startDate,
      paxTiers: [...record.paxTiers],
      childRate: record.childRate,
      childWithoutBedRate: record.childWithoutBedRate,
      destinations: [...record.destinations],
    });
    plan.vehiclePlans = plan.vehiclePlans.map((vehicle) => syncVehiclePaxTiers(vehicle, plan.paxTiers));
    syncPlanDates(plan);
    syncDestinations(plan, destinationsChanged);
    syncBreakfast(plan, breakfastChanged);
    syncQuoteOptions(plan);
    return plan;
  }

  function createDailyPlans(startDate: string, dayCount: number): ItineraryDayRecord[] {
    return Array.from({ length: dayCount }, (_, index) => ({
      id: createId("day"),
      dayNumber: index + 1,
      date: itineraryDayDate(startDate, index),
      departure: "",
      destination: "",
      viaDestinations: [],
      overnightDestination: null,
      meals: { breakfast: index > 0, lunch: false, dinner: false },
      transport: "",
      description: "",
      departureEn: "",
      destinationEn: "",
      transportEn: "",
      descriptionEn: "",
      items: [],
    }));
  }

  function updateDayField(index: number, field: EditableDayField, value: string | null) {
    const plan = options.selectedItinerary.value;
    if (plan && options.canEditContent()) updatePlanDayField(plan, index, field, value);
  }

  function setRouteEndpoint(day: ItineraryDayRecord, field: "departure" | "destination", city: string) {
    day[field] = city;
    if (day.viaDestinations.includes(city)) day.viaDestinations = day.viaDestinations.filter(via => via !== city);
  }

  function updatePlanDayField(plan: ItineraryRecord, index: number, field: EditableDayField, value: string | null) {
    const day = plan.dailyPlans[index];
    if (!day) return;
    const oldOvernight = day.overnightDestination;
    const isLast = index === plan.dailyPlans.length - 1;
    if (field === "overnightDestination") {
      day.overnightDestination = value;
    } else if (field === "departure" || field === "destination") {
      setRouteEndpoint(day, field, value ?? "");
      if (field === "destination" && !isLast && oldOvernight !== "")
        day.overnightDestination = value || null;
    } else {
      day[field] = value ?? "";
    }
    const next = plan.dailyPlans[index + 1];
    if (
      next &&
      day.overnightDestination !== "" &&
      day.overnightDestination !== oldOvernight &&
      (!next.departure || next.departure === oldOvernight)
    )
      setRouteEndpoint(next, "departure", day.overnightDestination ?? "");
    if (day.overnightDestination !== oldOvernight) {
      syncQuoteOptions(plan);
      syncBreakfast(plan, true);
    }
    plan.updatedAt = formatDateTime(new Date());
  }

  /** 首次编排按卡片移动整天，已选的城市和明确不住宿均随卡保留。 */
  function moveInitialDay(plan: ItineraryRecord, from: number, to: number) {
    const day = plan.dailyPlans[from];
    if (!day || !plan.dailyPlans[to] || from === to) return;
    plan.dailyPlans.splice(from, 1);
    plan.dailyPlans.splice(to, 0, day);
    syncPlanDates(plan);
    syncBreakfast(plan, true);
  }

  function updateViaDestinations(index: number, cities: string[]) {
    const plan = options.selectedItinerary.value;
    if (plan && options.canEditContent()) updatePlanViaDestinations(plan, index, cities);
  }

  function updatePlanViaDestinations(plan: ItineraryRecord, index: number, cities: string[]) {
    const day = plan.dailyPlans[index];
    if (!day) return;
    day.viaDestinations = [...new Set(cities)].filter(
      city => plan.destinations.includes(city) && city !== day.departure && city !== day.destination,
    );
    plan.updatedAt = formatDateTime(new Date());
  }

  function addResourceItem(
    dayId: string,
    item: ItineraryResourceItem,
    description: string,
  ): boolean {
    if (!options.canEditContent()) return false;
    const plan = options.selectedItinerary.value;
    const day = plan?.dailyPlans.find((record) => record.id === dayId);
    if (!plan || !day || !["attraction", "restaurant"].includes(item.type)) return false;
    const appendDescription = () => {
      const text = description.trim();
      if (!text) return;
      const existing = (day.description ?? "").trimEnd();
      day.description = existing
        ? `${existing}${/[；;]$/.test(existing) ? "" : "；"}${text}`
        : text;
    };
    const editingIndex = item.type === "attraction" ? day.items.findIndex((record) => record.id === item.id) : -1;
    if (editingIndex >= 0) {
      // 编辑已有景点：原位替换，只有更换资源时才追加资源描述。
      const previousItem = day.items[editingIndex]!;
      if (previousItem.resourceId !== item.resourceId) appendDescription();
      day.items[editingIndex] = { ...item, remark: previousItem.remark, remarkEn: previousItem.remarkEn };
      touchSelectedItinerary();
      return true;
    }
    if (item.type === "restaurant") {
      if (!item.mealSlot) return false;
      // 从当天餐食按钮确认选择时同时勾选该餐；取消弹窗不会留下空餐次。
      if (!day.meals[item.mealSlot]) day.meals[item.mealSlot] = true;
      const previous = day.items.findIndex(
        (record) => record.type === "restaurant" && record.mealSlot === item.mealSlot,
      );
      const previousItem = previous >= 0 ? day.items[previous] : undefined;
      if (previousItem) {
        if (previousItem.resourceId !== item.resourceId) appendDescription();
        day.items[previous] = {
          ...item,
          id: previousItem.id,
          remark: previousItem.remark,
          remarkEn: previousItem.remarkEn,
        };
        touchSelectedItinerary();
        return true;
      }
    }
    day.items.push(item);
    appendDescription();
    touchSelectedItinerary();
    return true;
  }

  function updateMeal(index: number, slot: MealSlot, included: boolean) {
    if (!options.canEditContent()) return;
    const day = options.selectedItinerary.value?.dailyPlans[index];
    if (!day) return;
    day.meals[slot] = included;
    if (!included) day.items = day.items.filter((item) => item.mealSlot !== slot);
    touchSelectedItinerary();
  }

  // 售价随成本差额调整被截断为 0 时记住未截断值，成本改回后能恢复原售价；
  // 手工改价或重新加载会替换价格对象，记录随之失效。
  const unclampedPrices = new WeakMap<object, number>();
  function updateQuoteSettings(changes: Partial<Omit<ItineraryQuoteSettings, "options">>) {
    if (!options.canEditPrice() || !options.selectedItinerary.value) return;
    const quote = options.selectedItinerary.value.quote;
    // 其他费用为总价，售价按各 PAX 的人均差额同步调整。
    const sharedDelta = sumMoney(
      (["mealOtherCost", "attractionOtherCost"] as const).map((key) =>
        key in changes ? roundMoney((changes[key] ?? 0) - (quote[key] ?? 0)) : 0,
      ),
    );
    if (sharedDelta || changes.paxOtherCosts) {
      for (const option of quote.options)
        for (const price of option.paxPrices) {
          if (price.adultUnitPrice == null) continue;
          const oldPaxCost = quote.paxOtherCosts.find((cost) => cost.pax === price.pax);
          const newPaxCost = changes.paxOtherCosts?.find((cost) => cost.pax === price.pax);
          const paxDelta = newPaxCost
            ? sumMoney([
              (newPaxCost.guideOtherCost ?? 0) - (oldPaxCost?.guideOtherCost ?? 0),
              (newPaxCost.staffRoomOtherCost ?? 0) - (oldPaxCost?.staffRoomOtherCost ?? 0),
            ])
            : 0;
          const nextPrice = sumMoney([
            unclampedPrices.get(price) ?? price.adultUnitPrice,
            divideMoney(sharedDelta, price.pax),
            divideMoney(paxDelta, price.pax),
          ]);
          if (nextPrice < 0) unclampedPrices.set(price, nextPrice);
          else unclampedPrices.delete(price);
          price.adultUnitPrice = Math.max(0, nextPrice);
        }
    }
    Object.assign(quote, changes);
    touchSelectedItinerary();
  }

  function removeItem(dayId: string, itemIndex: number) {
    if (!options.canEditContent()) return;
    options.selectedItinerary.value?.dailyPlans
      .find((day) => day.id === dayId)
      ?.items.splice(itemIndex, 1);
    touchSelectedItinerary();
  }

  function updateQuoteOption(optionId: string, changes: Partial<Omit<ItineraryQuoteOption, "id">>) {
    if (!options.canEditPrice()) return;
    const option = options.selectedItinerary.value?.quote.options.find(
      (record) => record.id === optionId,
    );
    if (!option) return;
    Object.assign(option, changes);
    touchSelectedItinerary();
  }

  function updateGuideSelection(guide: GuideRecord | null) {
    const plan = options.selectedItinerary.value;
    if (!options.canEditContent() || !plan) return;
    if (!guide) {
      plan.guidePlans = [];
      touchSelectedItinerary();
      return;
    }
    if (guide.status !== "enabled" || guide.dailyPrice === null) return;
    plan.guidePlans = [
      {
        destination: plan.destinations[0] ?? "",
        guideId: guide.id,
        guideName: guide.name,
        secondLanguage: guide.secondLanguage,
        shopping: guide.shopping,
        dailyPrice: guide.dailyPrice,
        referencePrice: guide.dailyPrice,
        referenceBasis: "resource_price",
        adjustmentReason: "",
        serviceDays: plan.dailyPlans.length,
      },
    ];
    touchSelectedItinerary();
  }
  function updateGuidePrice(dailyPrice: number | null) {
    if (!options.canEditContent()) return;
    const guide = options.selectedItinerary.value?.guidePlans[0];
    if (guide) {
      guide.dailyPrice = dailyPrice === null ? null : normalizeQuoteValue(dailyPrice);
      guide.adjustmentReason = "";
      touchSelectedItinerary();
    }
  }
  function updateHotelCost(tier: ItineraryHotelTier, dayId: string, price: number | null) {
    if (!options.canEditContent()) return;
    const hotel = options.selectedItinerary.value?.hotelPlans
      .find((p) => p.tier === tier)
      ?.hotels.find((h) => h.dayId === dayId);
    if (hotel) {
      hotel.unitCost = price === null ? null : normalizeQuoteValue(price);
      hotel.adjustmentReason = "";
      touchSelectedItinerary();
    }
  }

  /** 酒店按档次和住宿日选择，同城多晚可住不同酒店。 */
  function updateHotelPlanSelection(tier: ItineraryHotelTier, dayId: string, hotelId: string) {
    if (!options.canEditContent()) return;
    const plan = options.selectedItinerary.value;
    const destination = plan?.dailyPlans.find((day) => day.id === dayId)?.overnightDestination;
    if (!plan || !destination || !plan.destinations.includes(destination)) return;
    let hotelPlan = getHotelPlan(plan, tier);
    const selectionIndex = hotelPlan?.hotels.findIndex((hotel) => hotel.dayId === dayId) ?? -1;
    if (!hotelId) {
      if (hotelPlan && selectionIndex >= 0) hotelPlan.hotels.splice(selectionIndex, 1);
      syncQuoteOptions(plan);
      touchSelectedItinerary(selectionIndex >= 0);
      return;
    }
    const hotel = options.findHotel(hotelId);
    if (
      !hotel ||
      hotel.status !== "enabled" ||
      hotel.individualPrice === null ||
      hotel.city !== destination ||
      !isHotelEligibleForTier(hotel, tier)
    )
      return;
    if (!hotelPlan) {
      hotelPlan = { tier, hotels: [] };
      plan.hotelPlans.push(hotelPlan);
    }
    const selection = {
      dayId,
      destination,
      hotelId: hotel.id,
      hotelName: hotel.name,
      rating: hotel.rating,
      breakfast: hotel.breakfast,
      unit: hotel.unit,
      unitCost: hotel.individualPrice,
      referencePrice: hotel.individualPrice,
      referenceBasis: "hotel_individual",
      adjustmentReason: "",
    };
    if (selectionIndex >= 0) hotelPlan.hotels.splice(selectionIndex, 1, selection);
    else hotelPlan.hotels.push(selection);
    syncQuoteOptions(plan);
    touchSelectedItinerary(true);
  }

  function updateHotelRate(
    tier: ItineraryHotelTier,
    dayId: string,
    basis: "hotel_group" | "hotel_individual",
  ) {
    if (!options.canEditContent()) return;
    const hotel = options.selectedItinerary.value?.hotelPlans
      .find((plan) => plan.tier === tier)
      ?.hotels.find((item) => item.dayId === dayId);
    const resource = hotel && options.findHotel(hotel.hotelId);
    if (!hotel || !resource) return;
    const price = basis === "hotel_group" ? resource.groupPrice : resource.individualPrice;
    if (price == null) return;
    Object.assign(hotel, {
      unitCost: price,
      referencePrice: price,
      referenceBasis: basis,
      adjustmentReason: "",
    });
    touchSelectedItinerary();
  }

  function clearHotelPlan(tier: ItineraryHotelTier) {
    if (!options.canEditContent()) return;
    const plan = options.selectedItinerary.value;
    const hotelPlan = plan ? getHotelPlan(plan, tier) : undefined;
    if (!plan || !hotelPlan) return;
    const breakfastChanged = hotelPlan.hotels.length > 0;
    hotelPlan.hotels = [];
    syncQuoteOptions(plan);
    touchSelectedItinerary(breakfastChanged);
  }

  /** Save candidate for the vehicle dialog draft; the selected itinerary itself stays untouched. */
  function withVehiclePlans(
    plan: ItineraryRecord,
    vehiclePlans: ItineraryVehiclePlan[],
  ): ItineraryRecord | null {
    if (!options.canEditContent()) return null;
    const candidate = clonePlainData(plan);
    candidate.vehiclePlans = cloneVehiclePlans(vehiclePlans);
    syncQuoteOptions(candidate);
    return candidate;
  }

  /**
   * 应用顺序调整看板的结果，只改变草稿，仍需保存行程。
   *
   * @param change - 看板结果。
   * @returns 需核对事项；无编辑权限时返回 undefined。
   */
  function applyDayOrder(change: DayOrderChange): DayOrderIssue[] | undefined {
    const plan = options.selectedItinerary.value;
    if (!options.canEditContent() || !plan) return;
    const result = reorderItineraryDays(plan, change);
    plan.dailyPlans = result.dailyPlans;
    plan.deletedDays = result.deletedDays;
    syncPlanDates(plan);
    syncQuoteOptions(plan);
    touchSelectedItinerary(true);
    return result.issues;
  }

  function addDay() {
    const plan = options.selectedItinerary.value;
    if (!plan || !options.canEditContent() || plan.dailyPlans.length >= 365) return;
    const formerLast = plan.dailyPlans[plan.dailyPlans.length - 1];
    if (formerLast && formerLast.overnightDestination !== "")
      formerLast.overnightDestination = formerLast.destination || null;
    plan.dailyPlans.push(...createDailyPlans(plan.startDate, 1));
    syncPlanDates(plan);
    syncQuoteOptions(plan);
    touchSelectedItinerary(true);
  }

  function syncPlanDates(plan: ItineraryRecord) {
    plan.dailyPlans.forEach((day, index) => {
      day.dayNumber = index + 1;
      day.date = itineraryDayDate(plan.startDate, index);
    });
    // 日期始终按日序校正并更新时间；早餐在目的地清理后按需同步，避免重复执行。
    plan.days = plan.dailyPlans.length;
    if (plan.guidePlans[0]) plan.guidePlans[0].serviceDays = plan.days;
    plan.endDate = plannedEndDate(plan.startDate, plan.days);
    plan.updatedAt = formatDateTime(new Date());
  }

  function syncBreakfast(plan: ItineraryRecord, breakfastChanged: boolean) {
    // 仅酒店方案、住宿城市或新增日程影响早餐；其他字段更新直接退出。
    if (!breakfastChanged) return;
    const mixed = options.inquiry.value?.businessUnit === "shengxu" ? mixedHotelNights(plan.hotelPlans) : undefined;
    plan.dailyPlans.forEach((day, index) => {
      day.meals.breakfast = getDayBreakfastStatus(plan, index, mixed) === "included";
    });
  }

  function touchSelectedItinerary(breakfastChanged = false) {
    if (options.selectedItinerary.value) {
      syncBreakfast(options.selectedItinerary.value, breakfastChanged);
      options.selectedItinerary.value.updatedAt = formatDateTime(new Date());
    }
  }

  function syncDestinations(plan: ItineraryRecord, destinationsChanged: boolean) {
    // 表单会复制目的地数组；内容和顺序未变时，无需清理住宿与酒店或同步导游城市。
    if (!destinationsChanged) return;
    const destinationSet = new Set(plan.destinations);
    if (plan.guidePlans[0]) plan.guidePlans[0].destination = plan.destinations[0] ?? "";
    plan.dailyPlans.forEach((day) => {
      if (day.overnightDestination && !destinationSet.has(day.overnightDestination))
        day.overnightDestination = null;
      // 途经地只能引用当前目的地；移除前已由用户确认。
      day.viaDestinations = day.viaDestinations.filter((city) => destinationSet.has(city));
    });
    plan.hotelPlans.forEach((hotelPlan) => {
      hotelPlan.hotels = hotelPlan.hotels.filter((hotel) => destinationSet.has(hotel.destination));
    });
  }

  function syncQuoteOptions(plan: ItineraryRecord) {
    // 住宿日删除或住宿城市变化后，该日酒店不再有效。
    pruneDayHotels(plan);
    // PAX 内容和顺序未变时，保留已有费用对象。
    if (
      plan.quote.paxOtherCosts.length !== plan.paxTiers.length ||
      plan.paxTiers.some((pax, index) => plan.quote.paxOtherCosts[index]?.pax !== pax)
    ) {
      plan.quote.paxOtherCosts = plan.paxTiers.map((pax) => ({
        pax,
        guideOtherCost:
          plan.quote.paxOtherCosts.find((cost) => cost.pax === pax)?.guideOtherCost ?? null,
        guideOtherReason:
          plan.quote.paxOtherCosts.find((cost) => cost.pax === pax)?.guideOtherReason ?? "",
        staffRoomOtherCost:
          plan.quote.paxOtherCosts.find((cost) => cost.pax === pax)?.staffRoomOtherCost ?? null,
        staffRoomOtherReason:
          plan.quote.paxOtherCosts.find((cost) => cost.pax === pax)?.staffRoomOtherReason ?? "",
      }));
    }
    // 司陪房费用按目的地同步，与酒店/车型组合是否变化无关。
    if (
      plan.quote.staffRoomCosts.length !== plan.destinations.length ||
      plan.destinations.some(
        (destination, index) => plan.quote.staffRoomCosts[index]?.destination !== destination,
      )
    ) {
      plan.quote.staffRoomCosts = plan.destinations.map((destination) => ({
        destination,
        total:
          plan.quote.staffRoomCosts.find((cost) => cost.destination === destination)?.total ?? null,
      }));
    }
    let optionIndex = 0;
    // 全程明确不住宿时只按车型生成 hotelTier=null 组合，不虚构酒店档次。
    const hotelTiers: QuoteHotelTier[] = isNoAccommodationItinerary(plan)
      ? [null]
      : options.inquiry.value?.businessUnit === "shengxu" && mixedHotelNights(plan.hotelPlans)
        ? ["mixed"]
        : HOTEL_PLAN_TIERS.filter((hotelTier) => getHotelPlan(plan, hotelTier)?.hotels.length);
    // 只比较启用档位与 PAX；组合未变时不重建选项或各档售价。
    const optionsUnchanged = hotelTiers.every((hotelTier) => {
      return VEHICLE_PLAN_TIERS.every((vehicleTier) => {
        if (!getVehiclePlan(plan, vehicleTier)?.arrangements.length) return true;
        const option = plan.quote.options[optionIndex++];
        return (
          option?.hotelTier === hotelTier &&
          option.vehicleTier === vehicleTier &&
          option.paxPrices.length === plan.paxTiers.length &&
          plan.paxTiers.every((pax, index) => option.paxPrices[index]?.pax === pax)
        );
      });
    });
    if (optionsUnchanged && optionIndex === plan.quote.options.length) return;
    const existing = new Map(
      plan.quote.options.map((option) => [`${option.hotelTier}:${option.vehicleTier}`, option]),
    );
    plan.quote.options = hotelTiers.flatMap((hotelTier) => {
      // 未启用车型方案时不生成该组合。
      return VEHICLE_PLAN_TIERS.flatMap((vehicleTier) => {
        const vehiclePlan = getVehiclePlan(plan, vehicleTier);
        if (!vehiclePlan?.arrangements.length) return [];
        const key = `${hotelTier}:${vehicleTier}`;
        const option =
          existing.get(key) ??
          createDefaultQuoteOption(hotelTier, vehicleTier, createId("quote-option"));
        option.paxPrices = plan.paxTiers.map((pax) => {
          const current = option.paxPrices.find((price) => price.pax === pax);
          return {
            pax,
            adultUnitPrice: current?.adultUnitPrice ?? null,
            singleSupplementQuote: current?.singleSupplementQuote ?? null,
          };
        });
        return [option];
      });
    });
  }

  function normalizeQuoteValue(value: number) {
    if (!Number.isFinite(value)) return 0;
    return Math.max(value, 0);
  }

  function cloneQuoteSettings(quote: ItineraryRecord["quote"]): ItineraryRecord["quote"] {
    return {
      ...quote,
      paxOtherCosts: quote.paxOtherCosts.map((cost) => ({ ...cost })),
      staffRoomCosts: quote.staffRoomCosts.map((cost) => ({ ...cost })),
      transportFees: quote.transportFees.map((fee) => ({ ...fee })),
      options: quote.options.map((option) => ({
        ...option,
        paxPrices: option.paxPrices.map((price) => ({ ...price })),
      })),
    };
  }

  function cloneHotelPlans(hotelPlans: ItineraryHotelPlan[]): ItineraryHotelPlan[] {
    return hotelPlans.map((plan) => ({
      ...plan,
      hotels: plan.hotels.map((hotel) => ({ ...hotel })),
    }));
  }

  return {
    applyDayOrder,
    addDay,
    updateGuideSelection,
    updateGuidePrice,
    updateHotelCost,
    updateHotelRate,
    addResourceItem,
    clearHotelPlan,
    createEmptyItinerary,
    createItinerary,
    moveInitialDay,
    updatePlanDayField,
    updatePlanViaDestinations,
    removeItem,
    updateDayField,
    updateViaDestinations,
    updateHotelPlanSelection,
    updateItineraryBasics,
    updateQuoteOption,
    withVehiclePlans,
    updateMeal,
    updateQuoteSettings,
  };
}
