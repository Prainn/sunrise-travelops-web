import { describe, expect, it } from "vitest";
import { reactive } from "vue";
import type { TripCardDraft } from "@/types/trip-card";
import {
  applyGeneratedContent,
  draftToPreviewContent,
  findInvalidGuestIds,
  getHotelSplitStatus,
  hasManualContentInScope,
  normalizeGuestName,
  parseIssueSection,
} from "./helpers";

function sampleDraft(): TripCardDraft {
  return {
    title: "昆明大理之旅",
    summary: "经典滇西北行程",
    help: "注意高原防晒",
    contact: "+86 13800001111",
    emergency: "+86 13900002222",
    guests: [
      { id: "g1", name: "Emily Watson" },
      { id: "g2", name: "Liam Chen" },
    ],
    cities: [
      { id: "c1", name: "昆明", intro: "春城", seasonal: "秋季凉爽", outfit: "薄外套" },
      { id: "c2", name: "大理", intro: "风花雪月", seasonal: "", outfit: "" },
    ],
    days: [
      {
        id: "d1",
        date: "2026-10-18",
        cityIds: ["c1"],
        meetingTime: "08:30",
        meetingPoint: "酒店大堂",
        highlight: "石林漫步",
        tips: "穿防滑鞋",
        lodging: "arranged",
        hotels: [
          { id: "h1", name: "昆明君乐酒店", address: "云南省昆明市五华区洪化桥20号", choice: "stay", guestIds: ["g1"] },
          { id: "h2", name: "昆明索菲特酒店", address: "云南省昆明市西山区环城南路777号", choice: "stay", guestIds: ["g2"] },
        ],
        events: [],
        forecasts: [],
      },
      {
        id: "d2",
        date: null,
        cityIds: ["c2"],
        meetingTime: "",
        meetingPoint: "",
        highlight: "",
        tips: "",
        lodging: "self",
        hotels: [],
        events: [],
        forecasts: [],
      },
    ],
  };
}

describe("trip card editor helpers", () => {
  it("normalizes guest names and flags duplicates or blanks", () => {
    expect(normalizeGuestName("  Emily   WATSON ")).toBe("emily watson");
    const invalid = findInvalidGuestIds([
      { id: "1", name: "Emily Watson" },
      { id: "2", name: "  emily   watson " },
      { id: "3", name: "   " },
      { id: "4", name: "Liam Chen" },
    ]);
    expect([...invalid].sort()).toEqual(["1", "2", "3"]);
  });

  it("tracks split-hotel guest assignment and prevents leaking another guest hotel in preview", () => {
    const draft = sampleDraft();
    const ok = getHotelSplitStatus(draft.days[0]!, draft.guests);
    expect(ok.isSplit).toBe(true);
    expect(ok.unassignedGuests).toEqual([]);
    expect(ok.duplicateGuests).toEqual([]);

    const emilyPreview = draftToPreviewContent(draft, "g1");
    const liamPreview = draftToPreviewContent(draft, "g2");
    expect(emilyPreview.days[0]?.hotel?.name).toBe("昆明君乐酒店");
    expect(liamPreview.days[0]?.hotel?.name).toBe("昆明索菲特酒店");

    draft.days[0]!.hotels[1]!.guestIds = ["g1"];
    const broken = getHotelSplitStatus(draft.days[0]!, draft.guests);
    expect(broken.unassignedGuests.map((g) => g.id)).toEqual(["g2"]);
    expect(broken.duplicateGuests.map((g) => g.id)).toEqual(["g1"]);
  });

  it("maps issue field paths to left navigation sections", () => {
    expect(parseIssueSection("title")).toBe("basics");
    expect(parseIssueSection("guests.0.name")).toBe("guests");
    expect(parseIssueSection("cities.1.intro")).toBe("overview");
    expect(parseIssueSection("days.0.hotels.1.address")).toBe("day-0");
    expect(parseIssueSection("days.2.date")).toBe("day-2");
  });

  it("detects manual content before overwrite and merges scoped AI suggestions on reactive drafts without throwing", () => {
    const draft = reactive(sampleDraft());
    expect(hasManualContentInScope(draft, { cityId: "c1" })).toBe(true);
    expect(hasManualContentInScope(draft, { dayNumber: 2 })).toBe(false);

    const merged = applyGeneratedContent(draft, {
      cities: [{ id: "c2", intro: "苍山洱海之畔", seasonal: "十月秋高气爽", outfit: "昼夜温差大备风衣" }],
      days: [],
    });
    expect(merged.title).toBe("昆明大理之旅");
    expect(merged.cities[0]?.intro).toBe("春城");
    expect(merged.cities[1]?.intro).toBe("苍山洱海之畔");
    expect(merged.guests).toEqual(draft.guests);
    expect(merged.contact).toBe(draft.contact);
  });
});
