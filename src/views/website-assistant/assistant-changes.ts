import type { AssistantFormDay, AssistantFormFields } from "@/types/website-assistant";
import { compare, intakeRows } from "./assistant-records";

const groups = ["transport", "visits", "services", "hotels", "meals"] as const;
type Group = typeof groups[number];
type Detail = { name: string; order?: number; slot?: string };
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
  attention: boolean;
}

function empty(value: unknown) {
  return value == null || value === "" || (Array.isArray(value) && !value.length);
}

// The server merges corrections into the current rows, appends additions,
// and returns an empty list for a clear. Compare to the submitted draft,
// which already includes any simultaneous edits by the planner.
export function formChanges(before: AssistantFormFields | undefined, fields: AssistantFormFields) {
  const changes: FormChange[] = [];
  if (!before) return changes;
  for (const row of intakeRows({ before, fields })) {
    if (!row.changed || empty(row.before)) continue;
    const { day, field } = row;
    const group = groups.find(group => group === field);
    if (!group || empty(row.after)) {
      changes.push({ day, field, before: row.before, after: row.after, attention: empty(row.after) || row.after === false });
      continue;
    }
    const next = row.after as Detail[];
    for (const [index, old] of (row.before as Detail[]).entries()) {
      const item = next[index];
      if (!item) continue;
      for (const property of properties) {
        const from: unknown = Reflect.get(old, property);
        const to: unknown = Reflect.get(item, property);
        if (empty(from) || compare(from, to)) continue;
        const attention = empty(to) || to === false || to === "other" || to === "UNKNOWN" || to === "INCLUDED";
        changes.push({ day, field, index, property, item, before: from, after: to, attention });
      }
    }
  }
  return changes.sort((a, b) => Number(b.attention) - Number(a.attention));
}

// A later hand edit, removal or reorder can invalidate a displayed change.
// Only restore the displayed field on the original row, never a whole day.
function changeTarget(change: FormChange, draft: AssistantFormFields, day?: AssistantFormDay) {
  if (change.day !== day?.number) return;
  let target: object = day ?? draft;
  let field = change.field;
  if (change.property && day && change.index !== undefined) {
    const item: Detail | undefined = day[change.field as Group][change.index];
    if (!item || !change.item) return;
    for (const key of ["name", "order", "slot"] as const) {
      if (key !== change.property && item[key] !== change.item[key]) return;
    }
    target = item;
    field = change.property;
  }
  const value: unknown = Reflect.get(target, field);
  return { target, field, value };
}

export function changeStatus(change: FormChange, draft: AssistantFormFields, day?: AssistantFormDay) {
  const current = changeTarget(change, draft, day);
  if (current && compare(current.value, change.after)) return "available";
  if (current && compare(current.value, change.before)) return "restored";
  return "edited";
}

export function restoreChange(change: FormChange, draft: AssistantFormFields, day?: AssistantFormDay) {
  const current = changeTarget(change, draft, day);
  if (!current || !compare(current.value, change.after)) return false;
  const value: unknown = JSON.parse(JSON.stringify(change.before));
  return Reflect.set(current.target, current.field, value);
}
