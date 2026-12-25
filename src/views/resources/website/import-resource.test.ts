import { describe, expect, it } from "vitest";
import type { ImportResourceMatch } from "@/types/website-assistant";
import { importFields, matchingField, normalizedValue } from "./import-resource";

describe("resource import form", () => {
  it("only changes the explicitly selected price and preserves the reference ticket", () => {
    const attraction = {
      group: "attractions",
      record: {
        id: "test", status: "enabled", cityId: "city", parentId: null, nameZh: "景区", nameEn: "Park",
        resourceId: null, kind: "attraction", chargeable: true, price: "130.00",
        descriptionZh: "", descriptionEn: "", recommendedMonths: [],
      },
      profile: {
        id: "test",
        referenceTicketId: "adult",
        tickets: [
          { id: "adult", pricing: "fixed", name: "成人", amount: "130.00" },
          { id: "other", pricing: "fixed", name: "学生", amount: "65.00" },
        ],
        openings: [{ id: "week", level: "weekly", start: "08:00", end: "16:30" }],
      },
    } satisfies ImportResourceMatch;
    const fields = importFields(attraction);
    expect(matchingField(fields, "票价")).toBe("");
    fields.find((f) => f.key === "ticket.adult")!.set(normalizedValue("money", "120 元"));
    fields.find((f) => f.key === "start.week")!.set("08:30");
    expect(attraction.profile).toMatchObject({
      referenceTicketId: "adult",
      tickets: [{ amount: "120.00" }, { amount: "65.00" }],
      openings: [{ start: "08:30", end: "16:30" }],
    });
    expect(attraction.record.price).toBe("120.00");
  });

  it("does not guess ambiguous values, invalid times or incompatible units", () => {
    expect(normalizedValue("money", "70或80元")).toBe("");
    expect(normalizedValue("money", "0.001")).toBe("");
    expect(normalizedValue("minutes", "50米")).toBe("");
    expect(normalizedValue("time", "25:00")).toBe("");
    expect(normalizedValue("distance", "12.5 km")).toBe("12.5");
    expect(normalizedValue("minutes", "30 分钟")).toBe("30");
  });
});
