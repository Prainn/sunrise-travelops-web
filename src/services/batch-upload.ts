// Leave multipart headers room below the gateway's 3 MiB request limit.
// A larger item keeps its original single-file route and per-file limits.
const MAX_BATCH_BYTES = 2560 * 1024;

export function uploadBatches(files: File[]) {
  const batches: File[][] = [];
  let bytes = 0;
  for (const file of files) {
    let batch = batches.at(-1);
    if (!batch || batch.length === 10 || bytes + file.size > MAX_BATCH_BYTES) {
      batch = [];
      batches.push(batch);
      bytes = 0;
    }
    batch.push(file);
    bytes += file.size;
  }
  return batches;
}

export function batchForm(files: File[]) {
  const data = new FormData();
  for (const file of files) data.append("files", file, file.name);
  return data;
}

export type UploadResult<T> = { ok: true; value: T } | { ok: false; message: string };
