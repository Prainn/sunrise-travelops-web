import type { VehicleGallery } from "@/types/vehicle-gallery";
import { vehicleGalleryService } from "@/services/vehicle-gallery.service";

// Each page embeds one browser-rendered JPEG. The PDF contains only fixed
// drawing commands, so names and captions never become PDF syntax.
function imagePages(pages: { jpeg: Blob; height: number }[]) {
  const parts: BlobPart[] = [];
  const offsets = [0];
  let size = 0;
  function write(data: string | Blob) {
    parts.push(data);
    size += typeof data === "string" ? data.length : data.size;
  }
  function object(body: string) {
    const id = offsets.length;
    offsets.push(size);
    write(`${id} 0 obj\n${body}\n`);
  }
  write("%PDF-1.4\n");
  object("<< /Type /Catalog /Pages 2 0 R >>\nendobj");
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => (3 + i * 3) + " 0 R").join(" ")}] >>\nendobj`);
  for (const { jpeg, height } of pages) {
    const id = offsets.length;
    const h = height / 2.5;
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 ${h}] /Resources << /XObject << /Photo ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>\nendobj`);
    object(`<< /Type /XObject /Subtype /Image /Width 1500 /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream`);
    write(jpeg);
    write("\nendstream\nendobj\n");
    const commands = `q 600 0 0 ${h} 0 0 cm /Photo Do Q\n`;
    object(`<< /Length ${commands.length} >>\nstream\n${commands}endstream\nendobj`);
  }
  const xref = size;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) write(String(offset).padStart(10, "0") + " 00000 n \n");
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return parts;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const token of paragraph.split(/(\s+)/)) {
      if (ctx.measureText(line + token).width > width && line) {
        lines.push(line.trimEnd());
        line = "";
      }
      for (const char of token) {
        if (ctx.measureText(line + char).width > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * 一张照片一页，保留原图比例。逐页解码并释放位图，避免同时占用十张原图的内存。
 * @param vehicle - 计调确认的车型和有序图片集。
 * @param errorMessage - 图片无法解码或导出时的本地化提示。
 * @returns 可直接加入邮件草稿的单份 PDF。
 */
export async function vehiclePdf(vehicle: VehicleGallery, errorMessage: string) {
  const pages: { jpeg: Blob; height: number }[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = 1500;
  const ctx = canvas.getContext("2d");
  if (!ctx || !vehicle.photos.length) throw new Error(errorMessage);
  for (const photo of vehicle.photos) {
    const blob = await vehicleGalleryService.photo(vehicle.id, photo.assetId, vehicle.version);
    const image = await createImageBitmap(blob).catch(() => { throw new Error(errorMessage); });
    try {
      const scale = Math.min(1380 / image.width, 1660 / image.height);
      const width = Math.round(image.width * scale);
      const height = Math.round(image.height * scale);
      const titleFont = "600 48px sans-serif";
      const captionFont = "36px sans-serif";
      ctx.font = titleFont;
      const title = wrapText(ctx, vehicle.name, 1180);
      ctx.font = captionFont;
      const caption = photo.description ? wrapText(ctx, photo.description, 1380) : [];
      const top = 88 + title.length * 62;
      canvas.height = top + height + 60 + (caption.length ? 24 + caption.length * 50 : 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#16776c";
      ctx.fillRect(60, 42, 78, 7);
      ctx.font = "30px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${pages.length + 1} / ${vehicle.photos.length}`, 1440, 110);
      ctx.textAlign = "left";
      ctx.fillStyle = "#172e42";
      ctx.font = titleFont;
      title.forEach((line, i) => ctx.fillText(line, 60, 110 + i * 62));
      ctx.drawImage(image, (1500 - width) / 2, top, width, height);
      ctx.font = captionFont;
      caption.forEach((line, i) => ctx.fillText(line, 60, top + height + 64 + i * 50));
      const jpeg = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => result ? resolve(result) : reject(new Error(errorMessage)), "image/jpeg", 0.9);
      });
      pages.push({ jpeg, height: canvas.height });
    } finally {
      image.close();
    }
  }
  const name = vehicle.name.replace(/[\\/:*?"<>|\p{Cc}]/gu, "-").trim();
  return new File(imagePages(pages), name + ".pdf", { type: "application/pdf" });
}
