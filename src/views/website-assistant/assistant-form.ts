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

export function moveServiceToTransport(day: AssistantFormDay, index: number) {
  const service = day.services[index];
  if (!service || service.description || service.show) return false;
  const events = dayTimeline(day);
  day.transport.push({
    name: service.name, fee: service.fee, order: (events.at(-1)?.item.order ?? events.length) + 1,
    from: "", to: "", mode: "other", pickup: false, dropoff: false,
  });
  day.services.splice(index, 1);
  return true;
}

export function stayProgress(days: AssistantFormDay[], plan: AssistantFormPreview["plan"]["days"]) {
  const stays = days.filter(day => !day.noStay && day.hotels.length);
  const preview = new Map(plan.map(day => [day.dayNumber, day.hotels]));
  const selected = stays.filter(day => day.hotels.every((hotel, index) => {
    if (!hotel.name.trim()) return false;
    const match = preview.get(day.number)?.[index];
    return hotel.refId || (match?.configHotelId && match.nameZh === hotel.name);
  })).length;
  return { count: stays.length, selected };
}

export function localCarCity(day: AssistantFormDay) {
  const [leg] = day.transport;
  if (!leg || day.transport.length !== 1 || day.via.length || leg.pickup || leg.dropoff ||
    leg.mode !== "private_vehicle" ||
    (day.depart && day.end && leg.from && leg.to)) return;
  const cities = new Set([day.depart, day.end, day.overnight, leg.from, leg.to].filter(Boolean));
  if (cities.size === 1) return [...cities][0];
}

export function confirmLocalCar(day: AssistantFormDay) {
  const city = localCarCity(day);
  const [leg] = day.transport;
  if (!city || !leg) return;
  day.depart ||= city;
  day.end ||= city;
  leg.from ||= city;
  leg.to ||= city;
  if (day.visits.length) moveDayEvent(day, dayTimeline(day).findIndex(event => event.type === "transport"), 0);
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
