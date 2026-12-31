import type { AssistantFormDay, AssistantFormStartPayload, AssistantFormLocation, AssistantFormPreview } from "@/types/website-assistant";

export function cityFields({ number, depart, via, end, overnight }: AssistantFormDay): AssistantFormDay {
  return { number, depart, via: [...via], end, overnight };
}

export function emptyDay(number: number): AssistantFormDay {
  return { number, depart: "", via: [], end: "", overnight: "" };
}

export function cityRoute({ depart, via, end }: AssistantFormDay, blank: string) {
  if (!depart && !via.some(Boolean) && !end) return "";
  if (depart === end && !via.length) return depart;
  return [depart, ...via, end].map(name => name || blank).join(" → ");
}

export function groupFormIssues(preview: AssistantFormPreview) {
  const groups = new Map<string, { label: string; targets: AssistantFormLocation[] }>();
  for (const message of preview.issues) {
    const targets = preview.locations?.filter((item) => item.message === message);
    for (const target of targets?.length ? targets : [{ message, field: "note" }]) {
      const prefix = "D" + target.day + " ";
      const label = target.day && message.startsWith(prefix) ? message.slice(prefix.length) : message;
      const key = target.field + ":" + label;
      const group = groups.get(key) ?? { label, targets: [] as AssistantFormLocation[] };
      if (!group.targets.some((t) => t.day === target.day && t.index === target.index)) {
        group.targets.push(target);
      }
      groups.set(key, group);
    }
  }
  return [...groups.values()];
}

export function acquisitionSourceLocked(start: Pick<AssistantFormStartPayload, "guided" | "source">, tracked?: string) {
  return !!start.source && (!start.guided || !!tracked?.trim());
}
