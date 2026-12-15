import { describe, expect, it } from "vitest";
import type { MenuGroup } from "@/types/menu-permissions";
import { getMenuGroups, setMenuSelection } from "./menu-selection";

function group(key: string, menuKeys: string[]): MenuGroup {
  return {
    key, title: key, routeName: key,
    children: menuKeys.map(menuKey => ({
      key: key + menuKey, title: menuKey, routeName: key + menuKey, menuKey, scopes: [], permissions: [],
    })),
  };
}

const groups = [
  group("general", ["inquiries", "summary"]),
  group("website", ["inquiries", "mail"]),
  group("restricted", ["reviews"]),
];
const allowed = new Set(["inquiries", "summary", "city"]);

describe("role menu selection", () => {
  it("shares an inquiry grant across groups and skips unavailable pages for select all", () => {
    const selected = setMenuSelection(new Set(["city"]), allowed, ["inquiries", "mail"], true);
    expect([...selected]).toEqual(["city", "inquiries"]);
    expect(getMenuGroups(groups, allowed, selected)).toMatchObject([
      { selected: 1, partial: true, all: false },
      { selected: 1, partial: false, all: true, keys: ["inquiries"] },
      { selected: 0, partial: false, all: false, keys: [] },
    ]);
  });

  it("does not duplicate shared grants or clear unrelated selections", () => {
    const saved = new Set(["inquiries", "city"]);
    const all = setMenuSelection(saved, allowed, ["inquiries", "summary"], true);
    expect([...all]).toEqual(["inquiries", "city", "summary"]);
    const remaining = setMenuSelection(all, allowed, ["inquiries"], false);
    expect([...remaining]).toEqual(["city", "summary"]);
    expect([...saved]).toEqual(["inquiries", "city"]);
    expect(getMenuGroups(groups, allowed, remaining)[1]?.selected).toBe(0);
  });
});
