import { describe, expect, it } from "vitest";
import en from "@/lang/package/en.json";
import zh from "@/lang/package/zh-cn.json";
import { filterCatalogOptions, getCatalogOptions, type CatalogPreset } from "./catalog-presets";
import { cleanAttractionProfile, cleanHotelProfile } from "./catalog-utils";

describe("website resource suggestions", () => {
  it("has one matching, nonempty English label for each Chinese option", () => {
    const presets = zh.websiteConfig.catalog.presets;
    const english = en.websiteConfig.catalog.presets;
    expect(Object.keys(english).sort()).toEqual(Object.keys(presets).sort());
    for (const group of Object.keys(presets) as CatalogPreset[]) {
      expect(Object.keys(english[group]).sort()).toEqual(Object.keys(presets[group]).sort());
      const rows = getCatalogOptions(group);
      expect(new Set(rows.map((item) => item.value)).size).toBe(rows.length);
      expect(new Set(rows.map((item) => item.english)).size).toBe(rows.length);
      for (const row of rows) {
        expect(row.value.trim().length).toBeGreaterThan(0);
        expect(row.value.length).toBeLessThanOrEqual(150);
        expect(row.english.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("matches either language and keeps the same seat value for fare entry and filtering", () => {
    const seats = getCatalogOptions("seats");
    expect(filterCatalogOptions(seats, "  SECOND class ")).toEqual(filterCatalogOptions(seats, "二等座"));
    expect(filterCatalogOptions(seats, "second")[0]?.value).toBe("二等座");
    expect(filterCatalogOptions(getCatalogOptions("channels"), "mini program")[0]?.value).toBe("微信小程序");
  });

  it("keeps custom options, removes repeats and never suggests aliases", () => {
    const rows = getCatalogOptions("documents", ["护照", "自定义凭证", "自定义凭证"]);
    expect(rows.filter((item) => item.value === "护照")).toHaveLength(1);
    expect(filterCatalogOptions(rows, "自定义")).toEqual([{ value: "自定义凭证", english: "", key: "" }]);
    expect(getCatalogOptions(undefined)).toEqual([]);
  });

  it("does not infer booking policies or add any unselected values to a record", () => {
    const documents = filterCatalogOptions(getCatalogOptions("documents"), "Passport").map((item) => item.value);
    const reservation = { channels: ["微信小程序", "前台代约"], documents: ["护照", "原有证件"] };
    expect(documents).toEqual(["护照"]);
    expect(cleanAttractionProfile("a", { reservation })).toEqual({ id: "a", reservation });
    expect(cleanAttractionProfile("a", { reservation: { channels: [], documents: [] } })).toEqual({ id: "a" });
    const hotel = { lodgingType: "特色小院", vehicleTypes: ["7座商务车", "自有接驳车"] };
    expect(cleanHotelProfile("h", hotel)).toEqual({ id: "h", ...hotel });
  });
});
