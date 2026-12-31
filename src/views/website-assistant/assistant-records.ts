import type { AssistantRecordDetail } from "@/types/website-assistant";

type Source = Record<string, unknown>;

export interface IntakeRow {
  field: string;
  day?: number;
  before: unknown;
  reply: unknown;
  after: unknown;
  changed: boolean;
}

function object(value: unknown): Source {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Source : {};
}

function rawObject(reply?: string): Source {
  try {
    return reply ? object(JSON.parse(reply)) : {};
  } catch {
    // The unparsed reply remains readable even when the provider cut it short.
    return {};
  }
}

export function fieldPath(path: (number | string)[]) {
  return path.reduce<string>((label, key) => {
    if (typeof key === "number") return label + "[" + key + "]";
    return label ? label + "." + key : key;
  }, "") || "$";
}

export function invalidValues(detail: AssistantRecordDetail) {
  const raw = rawObject(detail.rawReply);
  return (detail.invalidFields ?? []).map(({ path, code }) => {
    const value = path.reduce<unknown>((item, key) => {
      if (!item || typeof item !== "object" || !Object.hasOwn(item, key)) return undefined;
      return (item as Source)[key];
    }, raw);
    return { path: fieldPath(path), value, code };
  });
}

export function compare(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) =>
    Object.hasOwn(b, key) && compare((a as Source)[key], (b as Source)[key]),
  );
}

function present(value: unknown) {
  return value != null && value !== "" && (!Array.isArray(value) || value.length > 0);
}

// This view reads the reply independently of the form decoder. Never assign
// model values to a different day by their array position or expand ranges.
export function intakeRows(detail: Pick<AssistantRecordDetail, "before" | "fields" | "rawReply">): IntakeRow[] {
  if (!detail.fields) return [];
  const raw = rawObject(detail.rawReply);
  const result: IntakeRow[] = [];
  function group(before: Source, replies: Source[], after: Source, fields: string[], day?: number) {
    for (const field of fields) {
      const key = modelKeys[field] ?? field;
      const values = replies.filter((item) => Object.hasOwn(item, key)).map((item) => item[key]);
      const reply = values.length > 1 ? values : values[0];
      const keep = day ? ["guide", "transport"] : ["pax", "contactChannel", "originalMessage"];
      if (!keep.includes(field) && !values.length && !present(before[field]) && !present(after[field])) continue;
      result.push({ field, day, before: before[field], reply, after: after[field], changed: !compare(before[field], after[field]) });
    }
  }
  const modelKeys: Record<string, string> = { originalMessage: "letters", depart: "departCity", end: "endCity" };
  const before = detail.before ?? {};
  group(object(before), [raw], object(detail.fields), [
    "customerName", "pax", "country", "contactChannel", "contactInfo", "originalMessage", "requirements",
    "acquisitionSource", "title", "startDate", "serviceDates", "plannedDays", "destinations", "hotelStars",
  ]);
  const oldDays = new Map(before.days?.map((day) => [day.number, object(day)]));
  const newDays = new Map(detail.fields.days?.map((day) => [day.number, object(day)]));
  const replies = new Map<number, Source[]>();
  if (Array.isArray(raw.days)) {
    for (const day of raw.days.map(object)) {
      if (typeof day.number !== "number" || !Number.isInteger(day.number) || day.number < 1) continue;
      const rows = replies.get(day.number) ?? [];
      rows.push(day);
      replies.set(day.number, rows);
    }
  }
  const numbers = new Set([...oldDays.keys(), ...newDays.keys(), ...replies.keys()]);
  for (const day of [...numbers].sort((a, b) => a - b)) {
    group(oldDays.get(day) ?? {}, replies.get(day) ?? [], newDays.get(day) ?? {}, [
      "city", "through", "depart", "via", "end", "guide", "transport", "internal", "overnight",
      "noStay", "visits", "hotels", "meals", "services",
    ], day);
  }
  return result;
}

export function recordValue(value: unknown) {
  if (value === undefined) return "—";
  if (typeof value === "string") return value || '""';
  return JSON.stringify(value);
}
