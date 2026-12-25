import { describe, expect, it } from "vitest";
import { batchForm, uploadBatches } from "./batch-upload";

describe("multipart batches", () => {
  it("groups ten files in order and starts a new batch on count or size limits", () => {
    const small = Array.from({ length: 11 }, (_, i) => new File(["x"], i + ".png"));
    const large = new File([new Uint8Array(3 * 1024 * 1024)], "large.pdf");
    const all = [...small, large, ...small.slice(0, 2)];
    const batches = uploadBatches(all);
    expect(batches.map((batch) => batch.length)).toEqual([10, 1, 1, 2]);
    expect(batches.flat()).toEqual(all);
    expect(batchForm(batches[0]!).getAll("files").map((item) => (item as File).name))
      .toEqual(small.slice(0, 10).map((file) => file.name));
  });
});
