import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_DOCUMENT_BYTES } from "@/constants";
import { checkPreviewSize, PreviewLimitError, unpackDocx } from "./docx-preview";

class PreviewWorker {
  static current: PreviewWorker;
  terminate = vi.fn();
  postMessage = vi.fn();
  onmessage?: (event: { data: Blob | null }) => void;
  constructor() {
    PreviewWorker.current = this;
  }
}

describe("DOCX preview", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("requires a finite, bounded size before preview", () => {
    for (const size of [0, NaN, -1, 3.5, MAX_DOCUMENT_BYTES + 1]) {
      expect(() => checkPreviewSize(size)).toThrow(PreviewLimitError);
    }
    expect(() => checkPreviewSize(MAX_DOCUMENT_BYTES)).not.toThrow();
  });

  it.each(["success", "invalid", "cancel", "timeout"])("releases the worker after %s", async (event) => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", PreviewWorker);
    const controller = new AbortController();
    const blob = new Blob(["document"]);
    const result = unpackDocx(blob, controller.signal);
    const worker = PreviewWorker.current;
    expect(worker.postMessage).toHaveBeenCalledWith(blob);
    if (event === "cancel") controller.abort();
    else if (event === "timeout") vi.advanceTimersByTime(8000);
    else worker.onmessage?.({ data: event === "success" ? blob : null });
    if (event === "success") await expect(result).resolves.toBe(blob);
    else await expect(result).rejects.toThrow(PreviewLimitError);
    controller.abort();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
