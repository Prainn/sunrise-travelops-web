import { describe, expect, it } from "vitest";
import type { Composer } from "vue-i18n";
import { transportDescription } from "./transport-route";

const translate = ((key: string, args: { city: string; mode: string }) => {
  if (key.endsWith(".localTransport")) return args.city + "市内" + args.mode;
  return key.endsWith(".airportPickup") ? "接机" : "送机";
}) as Composer["t"];

describe("交通段标题与接送机标签", () => {
  const city = { from: "昆明", to: "昆明", mode: "专车" };
  it.each([
    ["专车接机，航班11:45抵达", true, false, "航班11:45抵达"],
    ["专车送机，航班18:40起飞", false, true, "航班18:40起飞"],
    ["专车接机", true, false, ""],
    ["专车接机", false, false, "接机"],
    ["专车接机后去市区", true, false, "接机后去市区"],
    ["专车接站，送往翠湖公园", false, false, "接站，送往翠湖公园"],
    ["昆明市内专车", false, false, ""],
  ] as const)("保留 %s 中未由独立标签表示的信息", (name, pickup, dropoff, detail) => {
    const row = { ...city, name, pickup, dropoff };
    expect(transportDescription(translate, row)).toEqual({ label: "昆明市内专车", detail });
    expect(row.name).toBe(name);
  });
  it("跨城不重复城市，保留席别和特殊路线说明", () => {
    const leg = { from: "大理", to: "昆明", mode: "高铁", name: "大理至昆明高铁二等座" };
    expect(transportDescription(translate, leg)).toEqual({ label: "大理 → 昆明", detail: "高铁二等座" });
    expect(transportDescription(translate, { ...leg, name: "大理至昆明站，涉及换乘" }).detail)
      .toBe("高铁 / 大理至昆明站，涉及换乘");
  });
});
