import JSZip from "jszip";

const MIB = 1024 * 1024;

// docx-preview 依赖 DOM。仅将已解压、按 STORE 重写的副本交给页面排版。
async function unpack(blob: Blob): Promise<Blob> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  if (Object.keys(zip.files).length > 4096 || !zip.file("word/document.xml") || !zip.file("[Content_Types].xml")) {
    throw new Error("Invalid DOCX");
  }
  return new Promise((resolve, reject) => {
    const stream = zip.generateInternalStream({ type: "uint8array", compression: "STORE", streamFiles: true });
    const parts: BlobPart[] = [];
    let total = 0;
    let size = 0;
    let name: string | null = null;
    stream.on("data", (chunk, { currentFile }) => {
      if (currentFile !== name) {
        size = 0;
        name = currentFile;
      }
      size += chunk.length;
      total += chunk.length;
      // 输出还包含本地文件头、目录和数据描述符。
      const limit = name && /\.(xml|rels)$/i.test(name) ? 10 : 32;
      if (total > 101 * MIB || size > limit * MIB + 65536) {
        stream.pause();
        reject(new Error("DOCX preview limit"));
        return;
      }
      parts.push(new Uint8Array(chunk));
    });
    stream.on("error", reject);
    stream.on("end", () => resolve(new Blob(parts, { type: blob.type })));
    stream.resume();
  });
}

self.onmessage = async ({ data }: MessageEvent<Blob>) => {
  try {
    self.postMessage(await unpack(data));
  } catch {
    self.postMessage(null);
  }
};
