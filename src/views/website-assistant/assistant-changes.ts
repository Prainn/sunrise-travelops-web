import type { AssistantFormDay, AssistantFormFields } from "@/types/website-assistant";
import { compare, intakeRows } from "./assistant-records";

const groups = ["transport", "visits", "services", "hotels", "meals"] as const;
// Earlier intake records can contain details that are no longer editable here.
type Detail = { name?: string } & Record<string, unknown>;
const properties = [
  "name", "mode", "from", "to", "pickup", "dropoff", "fee", "show", "description",
  "slot", "room", "breakfast", "tier", "order",
] as const;

export interface FormChange {
  field: string;
  day?: number;
  index?: number;
  property?: typeof properties[number];
  item?: Detail;
  before: unknown;
  after: unknown;
  kind: "cleared" | "changed" | "added";
  attention: boolean;
}

function empty(value: unknown) {
  return value == null || value === "" || (Array.isArray(value) && !value.length);
}

// Compare current inquiry and city fields, or the saved contents of a past turn.
export function formChanges(before: AssistantFormFields | undefined, fields: AssistantFormFields, manualDays?: AssistantFormDay[]) {
  const changes: FormChange[] = [];
  if (!before) return changes;
  function add(entry: Omit<FormChange, "kind" | "attention">) {
    const { before: from, after: to } = entry;
    if (compare(from, to) || (empty(from) && empty(to))) return;
    const kind = empty(from) ? "added" : empty(to) || (from === true && to === false) ? "cleared" : "changed";
    const attention = kind === "cleared" || (kind === "changed" && (to === "other" || to === "UNKNOWN" || to === "INCLUDED"));
    changes.push({ ...entry, kind, attention });
  }
  for (const row of intakeRows({ before, fields })) {
    if (!row.changed) continue;
    const { day, field } = row;
    // A manual edit in a historical record may reorder or remove a row.
    // Compare the two lists instead of assigning its changes to a neighbour.
    if (!groups.some(group => group === field) || empty(row.after) || manualDays?.some(d => d.number === day)) {
      add({ day, field, before: row.before, after: row.after });
      continue;
    }
    const previous = (row.before ?? []) as Detail[];
    for (const [index, item] of (row.after as Detail[]).entries()) {
      const old = previous[index];
      if (!old) {
        add({ day, field, index, before: undefined, after: [item] });
        continue;
      }
      for (const property of properties) {
        add({ day, field, index, property, item, before: Reflect.get(old, property), after: Reflect.get(item, property) });
      }
    }
  }
  const priority = (row: FormChange) => row.kind === "cleared" ? 0 : row.attention ? 1 : row.kind === "added" ? 3 : 2;
  return changes.sort((a, b) => priority(a) - priority(b));
}

function changeTarget(change: FormChange, draft: AssistantFormFields, day?: AssistantFormDay) {
  if (change.day !== day?.number || change.kind === "added" || change.index !== undefined) return;
  const target = day ?? draft;
  const field = change.field;
  if (day && !Object.hasOwn(day, field)) return;
  const value: unknown = Reflect.get(target, field);
  return { target, field, value };
}

export function changeStatus(change: FormChange, draft: AssistantFormFields, day?: AssistantFormDay) {
  const current = changeTarget(change, draft, day);
  if (!current) return { state: "unavailable" } as const;
  const { value } = current;
  if (compare(value, change.after)) return { state: "available", value } as const;
  if (compare(value, change.before)) return { state: "restored", value } as const;
  return { state: "edited", value } as const;
}

export function restoreChange(change: FormChange, draft: AssistantFormFields, day?: AssistantFormDay, undo = false) {
  const current = changeTarget(change, draft, day);
  if (!current || !compare(current.value, undo ? change.before : change.after)) return false;
  const value = undo ? change.after : change.before;
  if (value === undefined) return Reflect.deleteProperty(current.target, current.field);
  return Reflect.set(current.target, current.field, JSON.parse(JSON.stringify(value)));
}

// Highlight the span between the common start and end. Keep both sides of
// the edit visible even when the letter differs only on its final line.
export function textDifference(before: string, after: string, compact: boolean) {
  const left = Array.from(before);
  const right = Array.from(after);
  let start = 0;
  let end = 0;
  const limit = Math.min(left.length, right.length);
  while (start < limit && left[start] === right[start]) start++;
  while (end < limit - start && left[left.length - end - 1] === right[right.length - end - 1]) end++;
  return [left, right].map(chars => {
    const stop = chars.length - end;
    const head = compact && start > 26 ? "…" + chars.slice(start - 26, start).join("") : chars.slice(0, start).join("");
    const tail = compact && end > 26 ? chars.slice(stop, stop + 26).join("") + "…" : chars.slice(stop).join("");
    const change = compact && stop - start > 80
      ? chars.slice(start, start + 40).join("") + "…" + chars.slice(stop - 40, stop).join("")
      : chars.slice(start, stop).join("");
    return { head, change, tail };
  });
}
