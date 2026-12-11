import type { ItineraryRecord } from "@/types/itinerary";
import {
  getEnabledHotelPlans,
  mixedHotelNights,
  hotelForDay,
  getIncompleteHotelPlanTiers,
  isNoAccommodationItinerary,
} from "./hotel-plans";
import { getEnabledVehiclePlans, getIncompleteVehiclePlanTiers } from "./vehicle-plans";
export type DayCountMismatch = "shorter" | "longer" | null;

interface ItinerarySelectionItem {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export function getDefaultItineraryId(records: ItinerarySelectionItem[], requestedId = "") {
  if (records.some((record) => record.id === requestedId)) return requestedId;
  const ordered = [...records].sort((left, right) =>
    (right.updatedAt || right.createdAt).localeCompare(left.updatedAt || left.createdAt),
  );
  return ordered.find((record) => record.status === "draft")?.id ?? ordered[0]?.id ?? "";
}

export function getDayCountMismatch(actualDays: number, plannedDays: number): DayCountMismatch {
  if (actualDays < plannedDays) return "shorter";
  if (actualDays > plannedDays) return "longer";
  return null;
}

export interface PdfValidationIssue {
  key: string;
  target: string;
  params?: Record<string, string | number>;
}

type ItineraryValidationInput = Pick<
  ItineraryRecord,
  "dailyPlans" | "hotelPlans" | "vehiclePlans" | "paxTiers" | "guidePlans" | "quote"
> &
  Partial<Pick<ItineraryRecord, "startDate">>;

export const START_DATE_ISSUE: PdfValidationIssue = {
  key: "itinerary.validation.startDate",
  target: "itinerary-basics",
};

/** 后端 PDF_NOT_READY 的 details.issues 为字段路径；开始日期问题映射为可定位提示。 */
export function serverStartDateIssue(details: unknown): PdfValidationIssue | null {
  const issues = (details as { issues?: unknown } | null | undefined)?.issues;
  return Array.isArray(issues) && issues.includes("startDate") ? START_DATE_ISSUE : null;
}

export function getItineraryValidationIssues(
  plan: ItineraryValidationInput,
  { requireStartDate = false, allowMixedHotels = false } = {},
): PdfValidationIssue[] {
  const issues: PdfValidationIssue[] = [];
  // 普通行程草稿可无开始日期；正式客户文件需要具体日期（系列团使用相对日序）。
  if (requireStartDate && !plan.startDate) issues.push(START_DATE_ISSUE);
  const days = plan.dailyPlans;
  const mixedHotels = allowMixedHotels ? mixedHotelNights(plan.hotelPlans) : undefined;
  if (!days.length) issues.push({ key: "itinerary.validation.noDays", target: "itinerary-daily" });
  for (const day of days) {
    const target = `day-${day.id}`;
    const params = { day: day.dayNumber };
    if (!day.description?.trim()) {
      issues.push({ key: "itinerary.validation.schedule", target, params });
    }
    if (day.overnightDestination === null)
      issues.push({ key: "itinerary.validation.overnight", target, params });
    for (const slot of ["lunch", "dinner"] as const) {
      if (
        day.meals[slot] &&
        !day.items.some((item) => item.type === "restaurant" && item.mealSlot === slot)
      ) {
        issues.push({ key: `itinerary.validation.${slot}`, target, params });
      }
    }
  }
  // 全程明确不住宿时无需酒店方案；有实际住宿时保持完整酒店要求。
  if (isNoAccommodationItinerary(plan)) {
    // 无酒店要求
  } else if (!getEnabledHotelPlans(plan).length) {
    issues.push({ key: "itinerary.pdfHotelPlanRequired", target: "itinerary-hotels" });
  } else if (mixedHotels) {
    for (const day of days) {
      if (day.overnightDestination && !hotelForDay(mixedHotels, day))
        issues.push({ key: "itinerary.validation.missingHotelNight", target: "itinerary-hotels", params: { day: day.dayNumber, city: day.overnightDestination } });
    }
  } else if (getIncompleteHotelPlanTiers(plan).length) {
    issues.push({ key: "itinerary.validation.hotels", target: "itinerary-hotels" });
  }
  if (!getEnabledVehiclePlans(plan).length || getIncompleteVehiclePlanTiers(plan).length) {
    issues.push({ key: "itinerary.validation.vehicles", target: "itinerary-vehicles" });
  }
  if (plan.guidePlans.some((guide) => !guide.serviceDays)) {
    issues.push({ key: "itinerary.guideDatesRequired", target: "itinerary-guides" });
  }
  // 冻结前三类实际价必须填齐；Draft 允许暂缺（后端同样以 PDF_NOT_READY 拒绝）。
  const missing: Array<{ name: string; target: string }> = [];
  for (const day of days)
    for (const item of day.items)
      if (item.unitCost === null)
        missing.push({ name: `D${day.dayNumber} ${item.resourceName}`, target: `day-${day.id}` });
  for (const hotelPlan of plan.hotelPlans)
    for (const hotel of hotelPlan.hotels)
      if (hotel.unitCost === null) {
        const dayNumber = days.find((day) => day.id === hotel.dayId)?.dayNumber;
        missing.push({
          name: dayNumber ? `D${dayNumber} ${hotel.hotelName}` : hotel.hotelName,
          target: "itinerary-hotels",
        });
      }
  for (const guide of plan.guidePlans)
    if (guide.dailyPrice === null)
      missing.push({ name: guide.guideName, target: "itinerary-guides" });
  for (const { name, target } of missing)
    issues.push({ key: "itinerary.validation.actualPrice", target, params: { name } });
  plan.quote.transportFees.forEach((fee, index) => {
    if (
      !fee.departureCity.trim() ||
      !fee.arrivalCity.trim() ||
      fee.departureCity === fee.arrivalCity ||
      fee.unitPrice === null ||
      !Number.isFinite(fee.unitPrice) ||
      fee.unitPrice < 0
    ) {
      issues.push({
        key: "itinerary.validation.transportFee",
        target: "quote",
        params: { index: index + 1 },
      });
    }
  });
  return issues;
}
