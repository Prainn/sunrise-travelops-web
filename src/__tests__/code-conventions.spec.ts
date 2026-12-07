import { describe, expect, it, vi } from "vitest";
import { createApp } from "vue";
import fs from "node:fs";
import path from "node:path";
import router from "../router";
import { registerRouteIcons } from "../router/route-icons";

vi.mock(import("vue-router"), async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, createWebHistory: actual.createMemoryHistory };
});

const src = path.resolve(__dirname, "..");

function messageShape(value: unknown, keys: string[], locale: string): unknown {
  if (typeof value === "string") {
    const printCaption = keys.length === 2 && keys[0] === "websitePrint"
      && (keys[1] === "guests" || keys[1] === "guestsPending");
    if (!printCaption) expect(value, `${locale}: ${keys.join(".")}`).not.toContain("·");
    const placeholders = [...value.matchAll(/\{\s*([\w$-]+)\s*\}/g)].map((match) => match[1]);
    return JSON.stringify([...new Set(placeholders)].sort());
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => messageShape(item, [...keys, String(index)], locale));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) =>
      [key, messageShape(item, [...keys, key], locale)],
    ));
  }
  throw new Error(`Invalid message at ${locale}: ${keys.join(".")}`);
}

describe("frontend conventions", () => {
  it("uses the same translation keys, value types and placeholders in both languages", () => {
    const shapes = ["zh-cn", "en"].map((locale) => {
      const messages: unknown = JSON.parse(fs.readFileSync(path.join(src, "lang/package", `${locale}.json`), "utf8"));
      return messageShape(messages, [], locale);
    });
    expect(shapes[0]).toStrictEqual(shapes[1]);
  });

  it("registers the Element Plus component for each route icon", async () => {
    const app = createApp({});
    registerRouteIcons(app);
    const icons = await import("@element-plus/icons-vue");
    const names = new Set(router.getRoutes().map((route) => route.meta.icon));
    for (const icon of names) {
      if (typeof icon !== "string" || !icon.startsWith("el-icon-")) continue;
      const name = icon.slice("el-icon-".length);
      const component = icons[name as keyof typeof icons];
      expect(component, icon).toBeDefined();
      expect(app.component(name), icon).toBe(component);
    }
  });

  it("keeps the store directory flat", () => {
    const entries = fs.readdirSync(path.join(src, "stores"), { withFileTypes: true });
    expect(entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)).toEqual([]);
  });
});
