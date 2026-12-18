import { MAX_DOCUMENT_BYTES } from "@/constants";

export class PreviewLimitError extends Error {}

export function checkPreviewSize(size: number) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_DOCUMENT_BYTES) throw new PreviewLimitError();
}

/** 每次预览独占一个 Worker，取消或超时后不再保留解压任务。 */
export async function unpackDocx(blob: Blob, signal: AbortSignal): Promise<Blob> {
  signal.throwIfAborted();
  checkPreviewSize(blob.size);
  const worker = new Worker(new URL("./docx-preview-worker.ts", import.meta.url), { type: "module" });
  return new Promise<Blob>((resolve, reject) => {
    const finish = (data: Blob | null) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      worker.terminate();
      if (data) resolve(data);
      else reject(new PreviewLimitError());
    };
    const fail = () => finish(null);
    const timer = setTimeout(fail, 8000);
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<Blob | null>) => finish(data);
    try {
      worker.postMessage(blob);
    } catch {
      fail();
    }
  });
}
