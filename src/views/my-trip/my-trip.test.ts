import { describe, expect, it } from "vitest";
import { shouldConfirmPageUnload } from "@/utils/page-lifecycle";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import type { GuestPersonalContent } from "@/types/trip-card";
import { getGuestCopy } from "./copy";
import { readTripTokenFromHash, tripStorageKey } from "./guest-session";
import { buildSharePosterData, sanitizeShareText } from "./image-export";

function sampleGuestContent(): GuestPersonalContent {
  return {
    title: "2026-10-18 Yunnan Journey MU5801 +86 13800138000",
    summary: "Explore Kunming and Dali from Oct 18, 2026 with call 13900139000",
    help: "Call butler +86 13800138000",
    contact: "+86 13800138000",
    emergency: "+86 13900139000",
    cities: [
      { id: "c1", name: "Kunming", intro: "Spring City blossoms", seasonal: "Mild autumn", outfit: "Light jacket" },
      { id: "c2", name: "Dali", intro: "Erhai Lake & Cangshan", seasonal: "Crisp breeze", outfit: "Windbreaker" },
    ],
    days: [
      {
        date: "2026-10-18",
        cityIds: ["c1", "c2"],
        meetingTime: "08:30",
        meetingPoint: "Grand Park Hotel Lobby",
        highlight: "Arrive on G2841 at 09:15 and stroll Shilin Stone Forest",
        tips: "Keep passport ready",
        lodging: "arranged",
        hotel: { name: "Grand Park Hotel", address: "20 Honghuaqiao, Kunming" },
        events: [
          {
            id: "e1",
            kind: "transport",
            name: "High-speed rail to Dali",
            detail: "Private station pickup",
            address: "昆明南站",
            time: "08:30",
            number: "G2841",
            feeState: "INCLUDED",
            airport: "pickup",
          },
          {
            id: "e2",
            kind: "visit",
            name: "Stone Forest UNESCO Park",
            detail: "Karst limestone formations",
            address: "云南省昆明市石林彝族自治县",
            time: "10:00",
            number: "",
            feeState: "INCLUDED",
            airport: "",
          },
          {
            id: "e3",
            kind: "meal",
            name: "Lunch",
            detail: "Crossing-the-bridge noodles",
            address: "",
            time: "12:30",
            number: "",
            feeState: "SELF_PAY",
            airport: "",
          },
        ],
        forecasts: [],
      },
    ],
  };
}

describe("trip card photos", () => {
  it.each(["jpg", "webp", "png", "gif"])("displays the companion thumbnail and keeps the %s original for export", (ext) => {
    const folder = "https://media.example/dev/upload/997a4793-cb8a-4676-a985-efca407a8a45/";
    const original = folder + "original." + ext;
    const images = { e2: original };
    expect(tripCardThumbnail(images.e2)).toBe(folder + "thumbnail.webp");
    expect(buildSharePosterData(sampleGuestContent(), images, "en", 0).photos).toEqual([original]);
  });

  it("does not request a photo for a missing reference", () => {
    expect(tripCardThumbnail(undefined)).toBe("");
    expect(tripCardThumbnail("")).toBe("");
  });
});

describe("guest my-trip privacy and token handling", () => {
  it("localizes the tab title without changing the registered name", () => {
    const en = getGuestCopy("en");
    const zh = getGuestCopy("zh");
    expect(en.pageTitle()).toBe("My Journey");
    expect(zh.pageTitle()).toBe("我的旅程");
    expect(en.pageTitle("James")).toBe("James’s Journey");
    expect(zh.pageTitle("James")).toBe("James的旅程");
    expect(en.pageTitle("李明")).toBe("李明’s Journey");
    expect(zh.pageTitle("李明")).toBe("李明的旅程");
  });

  it("extracts hash tokens safely and produces isolated storage keys without raw tokens", () => {
    const tokenA = "a".repeat(40);
    const tokenB = "b".repeat(40);
    expect(readTripTokenFromHash(`#${tokenA}`)).toBe(tokenA);
    expect(readTripTokenFromHash("#   ")).toBe("");
    expect(readTripTokenFromHash("#bad token with spaces")).toBe("");

    const keyA = tripStorageKey(tokenA);
    const keyB = tripStorageKey(tokenB);
    expect(keyA).not.toBe(keyB);
    expect(keyA).not.toContain(tokenA);
  });

  it("strips dates, times, flight/train numbers, phones, and emails from share poster copy", () => {
    const cleaned = sanitizeShareText(
      "2026-10-18 08:30 MU5801 G2841 Stone Forest +86 13800138000 test@example.com",
    );
    expect(cleaned).toBe("Stone Forest");
  });

  it("builds share poster data from strict whitelist excluding hotels, meetings, dates, numbers, and contacts", () => {
    const poster = buildSharePosterData(
      sampleGuestContent(),
      { c1: "https://cdn.example/km.jpg", e2: "https://cdn.example/shilin.jpg" },
      "en",
      0,
    );
    const serialized = JSON.stringify(poster);
    expect(poster.brand).toBe("Lynxtour");
    expect(poster.dayBadge).toBe("DAY 01");
    expect(poster.attractions).toEqual(["Stone Forest UNESCO Park"]);
    expect(poster.route).toEqual(["Kunming", "Dali"]);
    expect(serialized).not.toContain("Grand Park Hotel");
    expect(serialized).not.toContain("Honghuaqiao");
    expect(serialized).not.toContain("08:30");
    expect(serialized).not.toContain("09:15");
    expect(serialized).not.toContain("2026-10-18");
    expect(serialized).not.toContain("MU5801");
    expect(serialized).not.toContain("G2841");
    expect(serialized).not.toContain("13800138000");
    expect(serialized).not.toContain("13900139000");
    expect(serialized).not.toContain("Lobby");
  });

  it("skips browser reload/leave confirmation on public guest my-trip routes", () => {
    expect(shouldConfirmPageUnload("/my-trip")).toBe(false);
    expect(shouldConfirmPageUnload("/my-trip/")).toBe(false);
    expect(shouldConfirmPageUnload("/login")).toBe(false);
    expect(shouldConfirmPageUnload("/website-inquiries/trip-cards")).toBe(true);
  });
});
