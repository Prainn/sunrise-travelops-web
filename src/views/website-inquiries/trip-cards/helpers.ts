import { clonePlainData } from "@/utils";
import type {
  GuestPersonalContent,
  TripCardDay,
  TripCardDraft,
  TripCardGenerateResult,
  TripCardGuest,
  TripCardStatus,
} from "@/types/trip-card";

export const TRIP_CARD_STATUSES: TripCardStatus[] = [
  "waiting",
  "draft",
  "published",
  "revoked",
  "expired",
];

export const TRIP_CARD_STATUS_TAG_TYPES: Record<TripCardStatus, "info" | "warning" | "success" | "danger"> = {
  waiting: "warning",
  draft: "info",
  published: "success",
  revoked: "danger",
  expired: "info",
};

export function normalizeGuestName(name: string): string {
  return name.trim().toLowerCase().split(/\s+/u).join(" ");
}

export function findInvalidGuestIds(guests: TripCardGuest[]): Set<string> {
  const counts = new Map<string, number>();
  for (const g of guests) {
    const norm = normalizeGuestName(g.name);
    if (norm) counts.set(norm, (counts.get(norm) ?? 0) + 1);
  }
  const invalid = new Set<string>();
  for (const g of guests) {
    const norm = normalizeGuestName(g.name);
    if (!norm || (counts.get(norm) ?? 0) > 1) invalid.add(g.id);
  }
  return invalid;
}

export interface HotelSplitStatus {
  stayCount: number;
  isSplit: boolean;
  unassignedGuests: TripCardGuest[];
  duplicateGuests: TripCardGuest[];
}

export function getHotelSplitStatus(day: TripCardDay, guests: TripCardGuest[]): HotelSplitStatus {
  if (day.lodging !== "arranged") {
    return { stayCount: 0, isSplit: false, unassignedGuests: [], duplicateGuests: [] };
  }
  const stays = day.hotels.filter((h) => h.choice === "stay");
  if (stays.length <= 1) {
    return { stayCount: stays.length, isSplit: false, unassignedGuests: [], duplicateGuests: [] };
  }
  const unassignedGuests: TripCardGuest[] = [];
  const duplicateGuests: TripCardGuest[] = [];
  for (const g of guests) {
    const count = stays.filter((h) => h.guestIds.includes(g.id)).length;
    if (count === 0) unassignedGuests.push(g);
    else if (count > 1) duplicateGuests.push(g);
  }
  return {
    stayCount: stays.length,
    isSplit: true,
    unassignedGuests,
    duplicateGuests,
  };
}

/** 将后台中文草稿转为客人端预览数据结构，支持分住时切换预览客人。 */
export function draftToPreviewContent(draft: TripCardDraft, guestId?: string): GuestPersonalContent {
  const fallbackGuestId = guestId || draft.guests[0]?.id || "";
  return {
    title: draft.title,
    summary: draft.summary,
    help: draft.help,
    contact: draft.contact,
    emergency: draft.emergency,
    cities: draft.cities,
    days: draft.days.map((d) => {
      const stays = d.lodging === "arranged" ? d.hotels.filter((h) => h.choice === "stay") : [];
      const hotel = stays.length === 1
        ? stays[0]
        : stays.find((h) => h.guestIds.includes(fallbackGuestId)) ?? stays[0];
      return {
        date: d.date,
        cityIds: d.cityIds,
        meetingTime: d.meetingTime,
        meetingPoint: d.meetingPoint,
        highlight: d.highlight,
        tips: d.tips,
        lodging: d.lodging,
        events: d.events,
        forecasts: d.forecasts,
        hotel: hotel ? { name: hotel.name, address: hotel.address } : null,
      };
    }),
  };
}

export type EditorSectionKey = "basics" | "guests" | "overview" | `day-${number}`;

/** 根据后端 issues[].field 解析左侧导航分区。 */
export function parseIssueSection(field: string): EditorSectionKey {
  if (field === "guests" || field.startsWith("guests.")) return "guests";
  if (field === "cities" || field.startsWith("cities.")) return "overview";
  const dayMatch = field.match(/^days\.(\d+)(?:\.|$)/);
  if (dayMatch) return `day-${Number(dayMatch[1])}`;
  return "basics";
}

/** 检查对应范围的 AI 生成是否会覆盖人工已填写的中文内容。 */
export function hasManualContentInScope(
  draft: TripCardDraft,
  scope: { cityId?: string; dayNumber?: number },
): boolean {
  if (scope.cityId) {
    const city = draft.cities.find((c) => c.id === scope.cityId);
    return Boolean(city && (city.intro.trim() || city.seasonal.trim() || city.outfit.trim()));
  }
  if (scope.dayNumber) {
    const day = draft.days[scope.dayNumber - 1];
    return Boolean(day && (day.highlight.trim() || day.tips.trim()));
  }
  return Boolean(
    draft.title.trim()
    || draft.summary.trim()
    || draft.cities.some((c) => c.intro.trim() || c.seasonal.trim() || c.outfit.trim())
    || draft.days.some((d) => d.highlight.trim() || d.tips.trim()),
  );
}

/** 将 AI 中文建议合并回草稿，严格保留未被生成的字段与所有人工结构数据。 */
export function applyGeneratedContent(
  draft: TripCardDraft,
  generated: TripCardGenerateResult,
): TripCardDraft {
  const next = clonePlainData(draft);
  if (typeof generated.title === "string") next.title = generated.title;
  if (typeof generated.summary === "string") next.summary = generated.summary;
  for (const item of generated.cities) {
    const target = next.cities.find((c) => c.id === item.id);
    if (target) {
      target.intro = item.intro;
      target.seasonal = item.seasonal;
      target.outfit = item.outfit;
    }
  }
  for (const item of generated.days) {
    const target = next.days[item.dayNumber - 1];
    if (target) {
      target.highlight = item.highlight;
      target.tips = item.tips;
    }
  }
  return next;
}
