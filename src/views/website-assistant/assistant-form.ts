import { isConsecutiveServiceDay } from "@/utils/service-dates";
import type { AssistantFormDay, AssistantFormLocation, AssistantFormPreview } from "@/types/website-assistant";

export function dayTimeline(day: AssistantFormDay) {
  return [
    ...day.transport.map((item, index) => ({ type: "transport" as const, item, index })),
    ...day.visits.map((item, index) => ({ type: "visits" as const, item, index })),
  ].sort((a, b) => (a.item.order ?? Infinity) - (b.item.order ?? Infinity));
}

export function moveDayEvent(day: AssistantFormDay, from: number, to: number) {
  const timeline = dayTimeline(day);
  if (!timeline[from] || !timeline[to]) return;
  timeline.splice(to, 0, ...timeline.splice(from, 1));
  timeline.forEach(({ item }, i) => { item.order = i + 1; });
  day.transport.sort((a, b) => a.order! - b.order!);
  day.visits.sort((a, b) => a.order! - b.order!);
}

export function groupFormIssues(preview: AssistantFormPreview) {
  const groups = new Map<string, { label: string; targets: AssistantFormLocation[] }>();
  for (const message of preview.issues) {
    const targets = preview.locations?.filter((item) => item.message === message);
    for (const target of targets?.length ? targets : [{ message, field: "note" }]) {
      const label = target.day ? message.replace(/^D\d+\s+/, "") : message;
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

export function repeatedNights(day: AssistantFormDay, days: Map<number, AssistantFormDay>, dates?: readonly string[] | null) {
  const nights: number[] = [];
  if (!day.overnight || day.noStay || !day.hotels.length) return nights;
  for (let n = day.number + 1; n <= 365; n++) {
    const next = days.get(n);
    if (!next || next.overnight !== day.overnight || next.noStay || !isConsecutiveServiceDay(dates, n)) break;
    nights.push(n);
  }
  return nights;
}
