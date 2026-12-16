import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fromCents, roundMoney, sumMoney, toCents } from "@/utils/money";
import { parseMoney } from "@/utils/format";
import { buildPdfHtml } from "./pdf";
import { selectionPriceNeedsReason } from "./price-adjustments";
import { reorderItineraryDays } from "./day-order";
import {
  componentUnitPrice,
  PRICE_CATEGORIES,
  quotationCandidates,
} from "@/views/website-inquiries/itineraries/vehicle-price";
import {
  insertWebsiteEvent,
  removeWebsiteEvent,
  websiteDayEventIds,
} from "@/views/website-inquiries/itineraries/event-order";
import type { InquiryRecord } from "@/types/inquiry";
import type { ItineraryQuoteCalculation, ItineraryRecord } from "@/types/itinerary";
import type { WebsiteDay, WebsitePriceComponent } from "@/types/website";

const moneyArb = fc.integer({ min: -50_000_000, max: 50_000_000 }).map((c) => fromCents(c));
const positiveMoneyArb = fc.integer({ min: 0, max: 5_000_000 }).map((c) => fromCents(c));
const amountStrArb = fc
  .integer({ min: 0, max: 50_000_000 })
  .map((c) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`);

describe("PBT: frontend money, null-vs-zero parsing and price-adjustment parity", () => {
  it("preserves money arithmetic laws and never coerces blank/invalid strings to zero", () => {
    fc.assert(
      fc.property(moneyArb, (x) => {
        expect(toCents(-x)).toBe(-toCents(x) || 0);
        expect(roundMoney(roundMoney(x))).toBe(roundMoney(x));
      }),
      { numRuns: 150 },
    );
    fc.assert(
      fc.property(fc.array(moneyArb, { maxLength: 20 }), (xs) => {
        expect(sumMoney(xs)).toBe(sumMoney([...xs].reverse()));
      }),
      { numRuns: 100 },
    );
    fc.assert(
      fc.property(
        fc.constantFrom("", " ", "   ", "\t\n", "abc", "NaN", "Infinity", null, undefined),
        (blank) => {
          expect(parseMoney(blank)).toBeNull();
        },
      ),
      { numRuns: 30 },
    );
    expect(parseMoney("0")).toBe(0);
    expect(parseMoney(0)).toBe(0);
  });

  it("matches backend requirePriceReason semantics across all transitions", () => {
    fc.assert(
      fc.property(
        fc.option(positiveMoneyArb, { nil: null }),
        fc.option(positiveMoneyArb, { nil: undefined }),
        fc.option(positiveMoneyArb, { nil: null }),
        fc.boolean(),
        fc.boolean(),
        (actual, saved, refPrice, custom, allowRestore) => {
          const got = selectionPriceNeedsReason(
            actual,
            { referencePrice: refPrice },
            saved,
            custom,
            allowRestore,
          );
          if (actual === null) {
            expect(got).toBe(false);
            return;
          }
          const changed = saved === undefined || roundMoney(saved) !== roundMoney(actual);
          const restored = !custom && refPrice != null && roundMoney(refPrice) === roundMoney(actual);
          const expected = changed && (!restored || (saved !== undefined && !allowRestore));
          expect(got).toBe(expected);
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe("PBT: customer PDF HTML export redaction and XSS safety", () => {
  it("never leaks internal canary secrets or raw script tags into buildPdfHtml", () => {
    const canaryArb = fc
      .string({ minLength: 8, maxLength: 20 })
      .map((s) => `CANARY_${s.replace(/[^A-Za-z0-9]/g, "Q")}_INTERNAL`);

    fc.assert(
      fc.property(
        canaryArb,
        canaryArb,
        canaryArb,
        fc.boolean(),
        (secretRemark, secretReason, secretTipNote, showChildPrice) => {
          const xssTitle = '<script>alert("public title")</script>云南经典行程';
          const itinerary = {
            id: "it-1",
            inquiryId: "inq-1",
            code: "IT-001",
            title: xssTitle,
            status: "quoted",
            version: 1,
            startDate: "2026-10-01",
            paxTiers: [4],
            childRate: 80,
            childWithoutBedRate: 60,
            destinations: ["昆明"],
            dailyPlans: [
              {
                id: "d1",
                dayNumber: 1,
                date: "2026-10-01",
                departure: "昆明",
                destination: "昆明",
                overnightDestination: "昆明",
                transport: "bus",
                description: `<img src=x onerror=alert(1)> 昆明石林`,
                meals: { breakfast: false, lunch: true, dinner: false },
                items: [
                  {
                    id: "i1",
                    type: "attraction",
                    resourceId: "a1",
                    resourceName: "石林",
                    unit: "personVisit",
                    quantity: 1,
                    unitCost: 99999,
                    totalCost: 99999,
                    referencePrice: 88888,
                    adjustmentReason: secretReason,
                    remark: "",
                  },
                ],
              },
            ],
            hotelPlans: [
              {
                tier: 4,
                hotels: [
                  {
                    dayId: "d1",
                    destination: "昆明",
                    hotelId: "h1",
                    hotelName: "昆明酒店",
                    rating: 4,
                    breakfast: true,
                    unit: "roomNight",
                    unitCost: 77777,
                    referencePrice: 70000,
                    adjustmentReason: secretReason,
                  },
                ],
              },
            ],
            vehiclePlans: [],
            guidePlans: [
              {
                destination: "昆明",
                guideId: "g1",
                guideName: "导游",
                serviceDays: 1,
                dailyPrice: 66666,
                adjustmentReason: secretReason,
              },
            ],
            quote: {
              chineseTip: 55555,
              englishTip: null,
              mealOtherReason: secretTipNote,
              attractionOtherReason: secretTipNote,
              transportFees: [],
              customerNotes: "欢迎光临",
              holidayRestrictions: "",
              hotelReplacementTerms: "",
              staffRoomCosts: [],
              paxOtherCosts: [],
              options: [],
            },
          } as unknown as ItineraryRecord;

          const inquiry = {
            id: "inq-1",
            code: "INQ-1",
            isSeries: false,
            internalRemark: secretRemark,
            lostReason: secretRemark,
          } as unknown as InquiryRecord;

          const calculation = {
            pricingVersion: 2,
            dailyResourceCost: 99999,
            guideCost: 66666,
            options: [
              {
                optionId: "o1",
                hotelTier: 4,
                vehicleTier: "standard",
                hotelUnitCost: 38888,
                vehicleTotal: 0,
                staffRoomTotal: 0,
                hotelCityCosts: [],
                paxPrices: [
                  {
                    pax: 4,
                    adultUnitPrice: 2888,
                    childUnitPrice: 2310.4,
                    childWithoutBedUnitPrice: 1732.8,
                    singleSupplementUnitCost: 38888,
                    singleSupplementQuote: 400,
                    baseCostPerPerson: 12345,
                    profitPerPerson: 54321,
                    actualMarginRate: 42.5,
                  },
                ],
              },
            ],
          } as unknown as ItineraryQuoteCalculation;

          const html = buildPdfHtml(
            itinerary,
            inquiry,
            "2026-10-01 10:00",
            { calculation, quoteCode: "IT-001-V1", quoteVersion: 1 },
            showChildPrice,
          );

          expect(html).not.toContain("<script>");
          expect(html).not.toContain("<img src=x");
          expect(html).toContain("&lt;script&gt;alert(&quot;public title&quot;)&lt;/script&gt;云南经典行程");
          expect(html).not.toContain(secretRemark);
          expect(html).not.toContain(secretReason);
          expect(html).not.toContain(secretTipNote);
          expect(html).not.toContain("54321");
          expect(html).not.toContain("12345");
          expect(html).not.toContain("55555");
          expect(html).toContain("2,888.00");
        },
      ),
      { numRuns: 80 },
    );
  });
});

describe("PBT: website pricing, day reorder and event-order conservation", () => {
  it("keeps website componentUnitPrice invariant to showInPdf and trims quotationCandidates", () => {
    fc.assert(
      fc.property(
        fc.tuple(
          fc.option(amountStrArb, { nil: null }),
          fc.option(amountStrArb, { nil: null }),
          fc.option(amountStrArb, { nil: null }),
          fc.option(amountStrArb, { nil: null }),
          fc.option(amountStrArb, { nil: null }),
          fc.tuple(fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean(), fc.boolean()),
        ),
        ([a, b, c, d, e, flags]) => {
          const vals = [a, b, c, d, e];
          const rows = PRICE_CATEGORIES.map<WebsitePriceComponent>((category, idx) => ({
            category,
            unitPrice: vals[idx]!,
            showInPdf: flags[idx]!,
          }));
          expect(componentUnitPrice(rows)).toBe(
            componentUnitPrice(rows.map((r) => ({ ...r, showInPdf: !r.showInPdf }))),
          );
          expect(componentUnitPrice(rows)).toBe(componentUnitPrice([...rows].reverse()));
        },
      ),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(
        fc.array(
          fc.string({ minLength: 1, maxLength: 10 }).filter((s) => s.trim().length > 0),
          { minLength: 1, maxLength: 6 },
        ),
        (rawCodes) => {
          const day = {
            id: "d1",
            dayNumber: 1,
            overnightCityId: null,
            items: [],
            hotels: [],
            meals: [],
            services: [],
            guideLanguage: "",
            legs: rawCodes.map((code, i) => ({
              id: `l-${i}`,
              mode: "private_vehicle",
              vehicleType: `  ${code}  `,
            })),
          } as unknown as WebsiteDay;
          const result = quotationCandidates([day]);
          expect(result.vehicleTypes.every((v) => v === null || v === v.trim())).toBe(true);
          expect(new Set(result.vehicleTypes)).toEqual(new Set(rawCodes.map((c) => c.trim())));
        },
      ),
      { numRuns: 100 },
    );
  });

  it("preserves exact day IDs and contiguous dayNumbers on reorderItineraryDays", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), (count) => {
        const plan = {
          id: "p1",
          startDate: "2026-10-01",
          dailyPlans: Array.from({ length: count }, (_, i) => ({
            id: `day-${i + 1}`,
            dayNumber: i + 1,
            date: `2026-10-${String(i + 1).padStart(2, "0")}`,
            departure: "昆明",
            destination: "大理",
            overnightDestination: "大理",
            transport: "",
            description: `D${i + 1}`,
            meals: { breakfast: false, lunch: false, dinner: false },
            items: [],
          })),
          deletedDays: [],
          vehiclePlans: [],
        } as unknown as ItineraryRecord;

        const reversedIds = [...plan.dailyPlans].reverse().map((d) => d.id);
        const result = reorderItineraryDays(plan, {
          dayIds: reversedIds,
          itemIds: Object.fromEntries(reversedIds.map((id) => [id, []])),
          deletedDays: [],
        });

        expect(result.dailyPlans.map((d) => d.id)).toEqual(reversedIds);
        expect(result.dailyPlans.map((d) => d.dayNumber)).toEqual(
          Array.from({ length: count }, (_, i) => i + 1),
        );
      }),
      { numRuns: 60 },
    );
  });

  it("keeps websiteDayEventIds duplicate-free, dangling-free, and consistent after remove/insert", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 4 }),
        fc.array(fc.constantFrom("ghost-1", "ghost-2", "item-0", "leg-0", "item-0"), {
          maxLength: 8,
        }),
        (itemCount, legCount, noisyOrder) => {
          const day = {
            id: "day-1",
            dayNumber: 1,
            items: Array.from({ length: itemCount }, (_, i) => ({ id: `item-${i}` })),
            legs: Array.from({ length: legCount }, (_, i) => ({ id: `leg-${i}` })),
            hotels: [],
            meals: [],
            services: [],
            guideLanguage: "",
            eventOrder: noisyOrder,
          } as unknown as WebsiteDay;

          const liveIds = new Set([
            ...day.items.map((i) => i.id),
            ...day.legs.map((l) => l.id),
          ]);
          const normalized = websiteDayEventIds(day);
          expect(new Set(normalized).size).toBe(normalized.length);
          expect(new Set(normalized)).toEqual(liveIds);

          if (normalized.length >= 2) {
            const first = normalized[0]!;
            const last = normalized[normalized.length - 1]!;
            insertWebsiteEvent(day, first, last);
            expect(day.eventOrder!.at(-1)).toBe(first);
          }

          const toDelete = normalized[0]!;
          removeWebsiteEvent(day, toDelete);
          expect(day.eventOrder).not.toContain(toDelete);
          expect(websiteDayEventIds(day)).not.toContain(toDelete);
        },
      ),
      { numRuns: 100 },
    );
  });
});
