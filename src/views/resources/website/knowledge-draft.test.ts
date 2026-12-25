import { describe, expect, it } from "vitest";
import { draftSuggestions } from "./knowledge-draft";

function item(value: string) {
  return { kind: "knowledge" as const, title: "行程", body: "内容", category: "交通", target: "酒店", field: "接驳", value, conditions: "" };
}

describe("suggestions in the knowledge editor", () => {
  it("ignores placeholder-only values and preserves qualified details", () => {
    const placeholders = ["待确认", "待核实。", "未知", "暂无信息", "未提供", "待补充", "-", "—", "N/A", "TBD", "？", "  "];
    expect(draftSuggestions(placeholders.map(item), "", "")).toEqual([]);
    expect(draftSuggestions([item("约50米，待核实"), item("0元")], "", "")).toEqual(["酒店 / 接驳 / 约50米，待核实", "酒店 / 接驳 / 0元"]);
  });

  it("checks the whole draft and conditions, without mistaking 150 for 50", () => {
    const values = ["50米", "50 米", "20元", "08:30", "停车场东门"].map(item);
    expect(draftSuggestions(values, "150米，费用20 元", "08：30 在停车场东门集合")).toHaveLength(1);
    expect(draftSuggestions(values, "步行50米，费用20元", "08:30 在停车场东门集合")).toEqual([]);
  });
});
