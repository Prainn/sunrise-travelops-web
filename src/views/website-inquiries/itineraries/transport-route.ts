import type { Composer } from "vue-i18n";
import type { WebsiteRoute } from "@/types/website";

export function websiteRouteTransportDetails(route: WebsiteRoute) {
  const singleVehicle = route.mode === "private_vehicle" && route.vehicleOptions?.length === 1
    ? route.vehicleOptions[0]
    : undefined;
  return {
    vehicleType: singleVehicle?.vehicleType ?? null,
    distanceKm: route.distanceKm ?? null,
    durationMinutes: route.mode === "private_vehicle"
      ? singleVehicle?.durationMinutes ?? null
      : route.durationMinutes ?? null,
  };
}

// Match labels only for display. Keep the full transport name in the editable record.
export function transportDescription(
  t: Composer["t"],
  leg: { from: string; to: string; name: string; mode: string; pickup?: boolean; dropoff?: boolean },
) {
  const { from, to, mode } = leg;
  const name = leg.name.trim();
  if (!from || from !== to) {
    const routePrefix = from && to && [from + "至" + to, from + "到" + to, from + " → " + to]
      .find(prefix => name.startsWith(prefix + mode));
    const text = routePrefix ? name.slice(routePrefix.length) : name;
    const detail = text.toLowerCase().startsWith(mode.toLowerCase()) ? text : [mode, text].filter(Boolean).join(" / ");
    return { label: (from || "-") + " → " + (to || "-"), detail };
  }
  const local = (city: string) => t("websiteItineraryUi.localTransport", { city, mode }).trim();
  const label = local(from);
  if (!name || [mode, label, local("")].includes(name)) return { label, detail: "" };
  const tags = [leg.pickup && t("websiteItineraryUi.airportPickup"), leg.dropoff && t("websiteItineraryUi.airportDropoff")];
  let detail = name.startsWith(mode) && name.length > mode.length && !/^[a-z]/i.test(mode) ? name.slice(mode.length) : name;
  for (const tag of tags) {
    if (!tag || !detail.toLowerCase().startsWith(tag.toLowerCase())) continue;
    const rest = detail.slice(tag.length);
    if (!rest || /^[,，、。]/.test(rest)) detail = rest.replace(/^[,，、。]\s*/, "");
  }
  return { label, detail };
}
