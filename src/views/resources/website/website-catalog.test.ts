/* eslint vue/one-component-per-file: off -- This renderer test defines lightweight component stubs. */
import { describe, expect, it, vi } from "vitest";
import { createRenderer, defineComponent, nextTick, type Component } from "vue";
import type {
  CatalogAttractionProfile,
  CatalogEndpoint,
  CatalogHotelProfile,
  CatalogJourney,
  CatalogOpeningWindowInfo,
  CatalogTrain,
} from "@/types/website";
import {
  buildProfilePayload,
  cleanAttractionProfile,
  cleanHotelProfile,
  cleanJourneyRecord,
  cleanPlaceRecord,
  cleanTrainRecord,
  computeTrainDuration,
  formatEndpointSummary,
  formatOpeningWindowRanges,
} from "./catalog-utils";

const confirmMock = vi.hoisted(() => vi.fn());
vi.mock("element-plus", () => ({ ElMessageBox: { confirm: confirmMock }, ElMessage: { error: vi.fn() } }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock("./components/WebsiteCatalogSelect.vue", () => ({
  default: defineComponent({
    props: {
      modelValue: { type: String, default: "" },
      group: { type: String, default: "" },
      cityId: { type: String, default: "" },
    },
    emits: ["update:modelValue", "labels"],
    render() { return null; },
  }),
}));

import CatalogEndpointPicker from "./components/CatalogEndpointPicker.vue";

describe("P0.1 §31 website catalog acceptance scenarios", () => {
  it("filters journeys departing from Mengla Station strictly by origin and direction", () => {
    const menglaId = "place-mengla-station";
    const xsbnCityId = "city-xsbn";
    const journeys: CatalogJourney[] = [
      "望天树", "中科院热带植物园", "傣族园", "野象谷", "南糯山",
    ].map((target, idx) => ({
      id: `j-${idx}`,
      status: "enabled",
      nameZh: `勐腊站至${target}`,
      mode: "taxi",
      from: { cityId: xsbnCityId, kind: "place", id: menglaId },
      to: { cityId: xsbnCityId, kind: "attraction", id: `attr-${idx}` },
      distanceKm: String(25 + idx * 30),
    }));
    // Reverse journey (arriving at Mengla Station) and city-scope journey must not match fromId=menglaId.
    const reverseJourney: CatalogJourney = {
      id: "j-reverse",
      status: "enabled",
      nameZh: "望天树至勐腊站",
      mode: "taxi",
      from: { cityId: xsbnCityId, kind: "attraction", id: "attr-0" },
      to: { cityId: xsbnCityId, kind: "place", id: menglaId },
    };
    const cityOnlyJourney: CatalogJourney = {
      id: "j-city-only",
      status: "enabled",
      nameZh: "西双版纳至望天树",
      mode: "private_vehicle",
      from: { cityId: xsbnCityId, kind: "city" },
      to: { cityId: xsbnCityId, kind: "attraction", id: "attr-0" },
    };

    const all = [...journeys, reverseJourney, cityOnlyJourney];
    const matched = all.filter((j) => j.from.kind !== "city" && j.from.id === menglaId);
    expect(matched).toHaveLength(5);
    expect(matched.map((j) => j.id)).not.toContain("j-reverse");
    expect(matched.map((j) => j.id)).not.toContain("j-city-only");

    const refs = { [xsbnCityId]: "西双版纳", [menglaId]: "勐腊站" };
    expect(formatEndpointSummary(cityOnlyJourney.from, refs, "城市范围")).toBe("西双版纳 (城市范围)");
    expect(formatEndpointSummary(journeys[0]!.from, refs, "城市范围")).toBe("西双版纳 / 勐腊站");
  });

  it("keeps D87 seat fares under one train and computes 90 minutes for overnight 23:40 -> +1d 01:10", () => {
    const d87 = cleanTrainRecord({
      id: "train-d87",
      status: "enabled",
      linkId: "route-km-xsbn",
      number: " d87 ",
      type: "emu",
      fromStationId: "st-km",
      toStationId: "st-xsbn",
      departure: "08:08",
      arrival: "11:24",
      dayOffset: 0,
      service: "normal",
      fares: [
        { id: "fare-1", seat: "一等座", price: "381" },
        { id: "fare-2", seat: "二等座", price: "239" },
      ],
    });
    expect(d87.number).toBe("D87");
    expect(d87.fares).toHaveLength(2);
    expect(computeTrainDuration(d87.departure, d87.arrival, d87.dayOffset)).toBe(196);

    const overnight: CatalogTrain = cleanTrainRecord({
      id: "train-overnight",
      status: "enabled",
      linkId: "journey-rail",
      number: "y887",
      type: "other",
      fromStationId: "st-km",
      toStationId: "st-xsbn",
      departure: "23:40",
      arrival: "01:10",
      dayOffset: 1,
      service: "normal",
    });
    expect(overnight.number).toBe("Y887");
    expect(computeTrainDuration(overnight.departure, overnight.arrival, overnight.dayOffset)).toBe(90);
    expect(computeTrainDuration("23:40", "01:10", 0)).toBeLessThan(0);
  });

  it("allows switching the reference between the 55 entry ticket and 198 bundle and separates sessions & single-item closure", () => {
    const profile: CatalogAttractionProfile = cleanAttractionProfile("attr-wts", {
      referenceTicketId: "t-entry",
      tickets: [
        { id: "t-entry", name: "门票", pricing: "fixed", amount: "55" },
        { id: "t-boat", name: "游船", pricing: "fixed", amount: "40" },
        { id: "t-canopy", name: "树冠走廊", pricing: "fixed", amount: "120" },
        {
          id: "t-bundle",
          name: "三项套票",
          pricing: "fixed",
          amount: "198",
          bundle: [
            { id: "b-1", ticketId: "t-entry", quantity: 1 },
            { id: "b-2", ticketId: "t-boat", quantity: 1 },
            { id: "b-3", ticketId: "t-canopy", quantity: 1 },
          ],
        },
        { id: "t-zero", name: "已确认零元票", pricing: "fixed", amount: "0.00" },
        { id: "t-free", name: "免费免票", pricing: "free", amount: "99" },
        { id: "t-pending", name: "待核价项目", pricing: "unknown", amount: "88" },
      ],
      sessions: [
        { id: "s-1", activity: "泼水活动第一场", start: "14:00", end: "14:40" },
        { id: "s-2", activity: "泼水活动第二场", start: "15:40", end: "16:20" },
      ],
    });

    expect(profile.referenceTicketId).toBe("t-entry");
    const changed = cleanAttractionProfile(profile.id, { ...profile, referenceTicketId: "t-bundle" });
    expect(changed.referenceTicketId).toBe("t-bundle");
    expect(changed.tickets).toEqual(profile.tickets);
    expect(profile.tickets?.find((t) => t.id === "t-bundle")?.amount).toBe("198");
    expect(profile.tickets?.find((t) => t.id === "t-zero")?.amount).toBe("0.00");
    expect(profile.tickets?.find((t) => t.id === "t-free")?.amount).toBeUndefined();
    expect(profile.tickets?.find((t) => t.id === "t-pending")?.amount).toBeUndefined();
    expect(profile.sessions).toHaveLength(2);

    // Whole park stays open while single experience (canopy corridor) is closed for maintenance.
    const parkHours: CatalogOpeningWindowInfo = { id: "attr-wts", windows: [[510, 1080]], hasOpenHours: true };
    const canopyMaintenance: CatalogOpeningWindowInfo = {
      id: "attr-wts",
      targetId: "exp-canopy",
      windows: [],
      hasOpenHours: false,
    };
    expect(formatOpeningWindowRanges(parkHours, "当日闭园", "仅知关闭安排")).toBe("08:30–18:00");
    expect(formatOpeningWindowRanges(canopyMaintenance, "当日闭园", "仅知关闭安排")).toBe("当日闭园");
  });

  it("preserves explicit false values, omits unknown fields, and builds explicit clear profile {id}", () => {
    const hotelProfile: CatalogHotelProfile = cleanHotelProfile("hotel-1", {
      breakfast: true,
      rateIncludesBreakfast: false,
      parkingAvailable: false,
      directAccess: undefined,
      grade: "   ",
      aliases: [" ", "西双版纳悦椿"],
    });
    expect(hotelProfile).toEqual({
      id: "hotel-1",
      aliases: ["西双版纳悦椿"],
      breakfast: true,
      rateIncludesBreakfast: false,
      parkingAvailable: false,
    });
    expect("directAccess" in hotelProfile).toBe(false);
    expect("grade" in hotelProfile).toBe(false);

    const emptyCleaned = cleanHotelProfile("hotel-1", { aliases: [], grade: "" });
    expect(buildProfilePayload(emptyCleaned, false)).toBeUndefined();
    expect(buildProfilePayload(emptyCleaned, true)).toEqual({ id: "hotel-1" });

    const place = cleanPlaceRecord({
      id: "place-1",
      status: "enabled",
      cityId: "city-1",
      type: "gate",
      nameZh: "东门",
      nameEn: "East Gate",
      attractionId: "attr-1",
      gateDirection: "in",
      recommended: false,
    });
    expect(place.recommended).toBe(false);

    const journey = cleanJourneyRecord({
      id: "j-1",
      status: "enabled",
      nameZh: "和顺至火山公园",
      mode: "private_vehicle",
      from: { cityId: "city-tc", kind: "city" },
      to: { cityId: "city-tc", kind: "attraction", id: "attr-volcano" },
      transit: { line: "   " },
    });
    expect(journey.transit).toBeUndefined();
    expect("id" in journey.from).toBe(false);
  });

  it("confirms before clearing specific endpoint when switching city and restores on cancel", async () => {
    type HostNode = { parent?: HostNode; children: HostNode[] };
    const renderer = createRenderer<HostNode, HostNode>({
      createElement: () => ({ children: [] }),
      createText: () => ({ children: [] }),
      createComment: () => ({ children: [] }),
      setText: () => {},
      setElementText: () => {},
      patchProp: () => {},
      parentNode: (node) => node.parent ?? null,
      nextSibling: () => null,
      remove() {},
      insert(node, parent) { node.parent = parent; parent.children.push(node); },
    });

    const emitted: CatalogEndpoint[] = [];
    let citySelectEmit!: (value: string) => void;
    const app = renderer.createApp(CatalogEndpointPicker as Component, {
      modelValue: { cityId: "city-1", kind: "place", id: "place-mengla" } as CatalogEndpoint,
      businessUnit: "website",
      labels: { "place-mengla": "勐腊站" },
      "onUpdate:modelValue": (val: CatalogEndpoint) => emitted.push(val),
    });
    app.config.globalProperties.$t = (key: string) => key;
    app.component("ElSelect", { render: () => null });
    app.component("ElOption", { render: () => null });
    app.mixin({
      mounted() {
        if (this.$props && (this.$props as { group?: string }).group === "cities") {
          citySelectEmit = (val: string) => this.$emit("update:modelValue", val);
        }
      },
    });
    app.mount({ children: [] });
    await nextTick();

    // Cancel keeps current endpoint unchanged
    confirmMock.mockRejectedValueOnce("cancel");
    citySelectEmit("city-2");
    await Promise.resolve();
    await nextTick();
    expect(emitted).toHaveLength(0);

    // Confirm switches city and clears specific target on this end only
    confirmMock.mockResolvedValueOnce("confirm");
    citySelectEmit("city-2");
    await Promise.resolve();
    await nextTick();
    expect(emitted).toEqual([{ cityId: "city-2", kind: "city" }]);
    app.unmount();
  });
});
