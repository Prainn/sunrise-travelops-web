import { describe, expect, it } from "vitest";
import { renderToString } from "vue/server-renderer";
import { confirmationList, formatDeleteLabel } from "./delete-confirmation";

describe("delete confirmation", () => {
  it("identifies one row and omits repeated or empty labels", () => {
    expect(formatDeleteLabel("同名", "second")).toBe("同名 (second)");
    expect(formatDeleteLabel(" ", "account")).toBe("account");
    expect(formatDeleteLabel("account", "account")).toBe("account");
  });

  it("preserves the order and escapes labels in the list of affected items", async () => {
    const html = await renderToString(confirmationList("确认移除？", ["<示例>", "同名 (first)"]));
    expect(html).toContain("<p>确认移除？</p>");
    expect(html).toContain("<li>&lt;示例&gt;</li><li>同名 (first)</li>");
  });
});
