import type { CatalogAttractionProfile, CatalogProfile } from "@/types/website-catalog";
import type { ImportCandidate, ImportResourceChange, ImportResourceGroup, ImportResourceMatch } from "@/types/website-assistant";

export const RESOURCE_GROUPS = ["cities", "places", "hotels", "attractions", "routes", "journeys", "trains"] as const;
const FIELDS = {
  cities: ["nameZh", "nameEn"],
  places: ["nameZh", "nameEn", "address", "features", "pickup", "parking", "access", "walkMinutes"],
  hotels: ["nameZh", "nameEn", "address", "price"],
  attractions: ["nameZh", "nameEn", "address", "descriptionZh", "descriptionEn"],
  routes: ["nameZh", "nameEn", "distanceKm"],
  journeys: ["nameZh", "nameEn"],
  trains: ["number", "departure", "arrival"],
} as const;
const ALIASES: Record<string, string[]> = {
  nameZh: ["中文名", "中文名称", "名称"], nameEn: ["英文名", "英文名称"],
  address: ["地址"], price: ["房价", "价格", "参考价"], walkMinutes: ["步行时间", "步行分钟"],
  descriptionZh: ["中文介绍", "中文简介"], descriptionEn: ["英文介绍", "英文简介"],
  distanceKm: ["距离", "里程"], number: ["车次", "车次号"], departure: ["发车时间"], arrival: ["到达时间"],
  pickup: ["接送"], parking: ["停车"], access: ["通行"], features: ["特色"],
};

export interface ResourceReview {
  candidates: ImportCandidate[];
  group?: ImportResourceGroup;
  targetId: string;
  original?: ImportResourceMatch;
  change?: ImportResourceChange;
  confirmed: boolean;
}

export function cloneImport<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function resourceReviews(candidates: ImportCandidate[]): ResourceReview[] {
  const rows = new Map<string, ResourceReview>();
  for (const cand of cloneImport(candidates)) {
    const match = cand.current?.length === 1 ? cand.current[0] : undefined;
    const key = match ? match.record.id : cand.id;
    const row = rows.get(key);
    if (row) {
      row.candidates.push(cand);
      continue;
    }
    const entry: ResourceReview = { candidates: [cand], targetId: "", confirmed: false };
    if (match) selectResource(entry, match);
    rows.set(key, entry);
  }
  return [...rows.values()];
}

export function selectResource(row: ResourceReview, match?: ImportResourceMatch) {
  row.confirmed = false;
  row.original = match;
  row.targetId = match?.record.id ?? "";
  row.change = undefined;
  if (!match) return;
  row.group = match.group;
  const { group, record, profile } = cloneImport(match);
  row.change = { group, action: "update", record };
  if (profile && !["places", "journeys", "trains"].includes(group)) row.change.profile = profile;
}

export function resourceName({ record }: ImportResourceMatch) {
  if ("number" in record) return record.number;
  return "nameZh" in record ? record.nameZh || record.nameEn || record.id : record.name;
}

export function resourceLocation({ record }: ImportResourceMatch) {
  return ("address" in record && record.address) || ("nameEn" in record && record.nameEn) || record.id;
}

export function attractionProfile(profile?: CatalogProfile): CatalogAttractionProfile | undefined {
  if (profile && ("tickets" in profile || "referenceTicketId" in profile || "openings" in profile)) return profile;
}

export interface ImportField {
  key: string;
  caption: string;
  value: string;
  kind: "text" | "money" | "time" | "minutes" | "distance";
  set: (value: string) => void;
}

export function importFields(item: ImportResourceMatch): ImportField[] {
  const fields: ImportField[] = [];
  type FieldKey = (typeof FIELDS)[ImportResourceGroup][number];
  const record: { id: string } & Partial<Record<FieldKey, string | number | null>> = item.record;
  for (const key of FIELDS[item.group]) {
    if (key === "address" && "resourceId" in item.record && item.record.resourceId) continue;
    fields.push({
      key, caption: "", value: String(record[key] ?? ""),
      kind: key === "price" ? "money" : key === "walkMinutes" ? "minutes" : key === "distanceKm" ? "distance"
        : key === "departure" || key === "arrival" ? "time" : "text",
      set: (value) => { record[key] = key === "walkMinutes" ? Number(value) : value; },
    });
  }
  const profile = attractionProfile(item.profile);
  if (item.group !== "attractions" || !profile) return fields;
  for (const ticket of profile.tickets ?? []) {
    if (ticket.pricing !== "fixed") continue;
    fields.push({
      key: "ticket." + ticket.id, caption: [ticket.name, ticket.audience, ticket.conditions].filter(Boolean).join(" · "),
      value: ticket.amount ?? "", kind: "money",
      set: (value) => {
        ticket.amount = value;
        if (ticket.id === profile.referenceTicketId) record.price = value;
      },
    });
  }
  for (const opening of profile.openings ?? []) {
    if (opening.closed) continue;
    for (const key of ["start", "end"] as const) {
      fields.push({
        key: key + "." + opening.id,
        caption: [opening.start + "–" + opening.end, opening.weekdays?.join("/"), opening.reason].filter(Boolean).join(" · "),
        value: opening[key] ?? "", kind: "time",
        set: (value) => { opening[key] = value; },
      });
    }
  }
  return fields;
}

export function matchingField(fields: ImportField[], name: string) {
  return fields.find((field) => field.key === name || ALIASES[field.key]?.includes(name))?.key ?? "";
}

export function normalizedValue(kind: ImportField["kind"], raw: string) {
  const value = raw.trim();
  if (kind === "money") {
    const parsed = /^(?:[¥￥]\s*)?(0|[1-9]\d{0,9})(?:\.(\d{1,2}))?\s*元?$/.exec(value);
    return parsed ? parsed[1] + "." + (parsed[2] ?? "").padEnd(2, "0") : "";
  }
  if (kind === "minutes") return /^(\d{1,4})\s*(?:分钟)?$/.exec(value)?.[1] ?? "";
  if (kind === "distance") return /^(\d+(?:\.\d+)?)\s*(?:公里|km)?$/i.exec(value)?.[1] ?? "";
  if (kind === "time") return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "";
  return value;
}
