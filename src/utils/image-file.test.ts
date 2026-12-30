import { describe, expect, it } from "vitest";
import { validateImageFile } from "./image-file";

describe("validateImageFile", () => {
  it("允许恰好 10 MiB 的图片，超过 1 字节即拒绝", () => {
    const limit = 10 * 1024 * 1024;
    const image = new File([new Uint8Array(limit)], "photo.png", { type: "image/png" });
    expect(validateImageFile(image)).toBeNull();
    expect(validateImageFile(new File([image, "x"], image.name, { type: image.type }))).toBe("size");
    expect(validateImageFile(new File(["x"], "icon.svg", { type: "image/svg+xml" }))).toBe("type");
  });
});
