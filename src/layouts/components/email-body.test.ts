import { afterEach, describe, expect, it, vi } from "vitest";
import { copyEmailBody, formatEmailBody } from "./email-body";

describe("formatted email preview", () => {
  it("keeps section numbers across paragraphs and highlights quote labels", () => {
    const blocks = formatEmailBody("1. Quotation\r\n- Driver & car: RMB 7,500\r\n• Tickets: RMB 2,700\r\n\r\n2. Tour details");
    expect(blocks).toEqual([
      { tag: "p", line: { bold: "1. Quotation", text: "" } },
      { tag: "ul", lines: [{ bold: "Driver & car:", text: " RMB 7,500" }, { bold: "Tickets:", text: " RMB 2,700" }] },
      { tag: "p", line: { bold: "", text: "" } },
      { tag: "p", line: { bold: "2. Tour details", text: "" } },
    ]);
  });

  it("only converts ordered items whose numbers the reply editor can reproduce", () => {
    const blocks = formatEmailBody("1. Arrival\n2. Tour\n3. Dinner\n5. Departure\n\nKind regards,");
    expect(blocks[0]).toEqual({ tag: "ol", lines: ["Arrival", "Tour", "Dinner"].map(text => ({ bold: "", text })) });
    expect(blocks[1]).toEqual({ tag: "p", line: { bold: "5. Departure", text: "" } });
    expect(blocks.at(-1)).toEqual({ tag: "p", line: { bold: "", text: "Kind regards," } });
  });

  it("retains decimals, negative amounts, URLs, times and literal markup", () => {
    for (const text of ["1.5 hours", "- 5%", "- RMB 200", "https://example.com", "10:30 AM", "<img src=x>"]) {
      expect(formatEmailBody(text)).toEqual([{ tag: "p", line: { bold: "", text } }]);
    }
  });
});

describe("email clipboard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function setup() {
    const clipboard = { write: vi.fn(), writeText: vi.fn() };
    vi.stubGlobal("navigator", { clipboard });
    vi.stubGlobal("ClipboardItem", class {
      constructor(public data: Record<string, Blob>) {}
    });
    return clipboard;
  }

  it("copies both formats in a single clipboard item", async () => {
    const clipboard = setup();
    expect(await copyEmailBody("A & B", "<p>A &amp; B</p>")).toBe("languageTools.copied");
    const [item] = clipboard.write.mock.calls[0]![0];
    expect(await item.data["text/plain"].text()).toBe("A & B");
    expect(await item.data["text/html"].text()).toBe("<p>A &amp; B</p>");
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it("reports plain text when HTML is rejected and propagates a full denial", async () => {
    const clipboard = setup();
    clipboard.write.mockRejectedValue(new Error("HTML blocked"));
    expect(await copyEmailBody("Hi", "<p>Hi</p>")).toBe("languageTools.copiedPlain");
    expect(clipboard.writeText).toHaveBeenCalledWith("Hi");
    vi.stubGlobal("ClipboardItem", undefined);
    clipboard.writeText.mockRejectedValue(new Error("Denied"));
    await expect(copyEmailBody("Hi", "<p>Hi</p>")).rejects.toThrow("Denied");
  });
});
