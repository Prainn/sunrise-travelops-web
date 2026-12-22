import coverFallback from "@/assets/images/trip-card/cover-fallback.jpg";
import cityFallback1 from "@/assets/images/trip-card/city-fallback-1.jpg";
import cityFallback2 from "@/assets/images/trip-card/city-fallback-2.jpg";
import type { GuestPersonalContent, GuestPersonalDay } from "@/types/trip-card";
import { formatGuestDate, formatGuestDateRange, formatLocalTimestamp, getGuestCopy, type GuestLang } from "./copy";

export type PosterAspect = "4:5" | "9:16";

export interface RenderedImagePage {
  dataUrl: string;
  width: number;
  height: number;
  filename: string;
}

export interface SharePosterWhitelist {
  brand: "Lynxtour";
  title: string;
  subtitle: string;
  route: string[];
  dayBadge?: string;
  attractions: string[];
  highlights: string[];
  photos: string[];
}

export interface DriverCardPayload {
  chineseName: string;
  chineseAddress: string;
  secondaryLabel?: string;
}

const BRAND_FOREST = "#163C32";
const BRAND_FOREST_DEEP = "#0E2922";
const BRAND_FOREST_SOFT = "#235345";
const BRAND_CREAM = "#FAF6F0";
const BRAND_SAND = "#F1E9DC";
const BRAND_CARD = "#FFFFFF";
const BRAND_BORDER = "#E5DAC8";
const BRAND_ORANGE = "#D9682B";
const BRAND_INK = "#1E2D28";
const BRAND_MUTED = "#5D6E68";

const FONT_SERIF = 'Georgia, "Noto Serif SC", "Songti SC", "STSong", serif';
const FONT_SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", "Noto Sans SC", sans-serif';

/**
 * 社媒分享文本脱敏：剥离具体日期、时刻、航班/车次号、电话、邮箱与链接，
 * 防止计调误填在标题或亮点里的隐私信息进入社媒海报。
 */
export function sanitizeShareText(raw: string): string {
  if (!raw) return "";
  return raw
    .replace(/\b20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}日?\b/g, "")
    .replace(/\b\d{1,2}月\d{1,2}日\b/g, "")
    .replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:,?\s+20\d{2})?\b/gi, "")
    .replace(/\b\d{1,2}:\d{2}(?:\s*(?:AM|PM))?\b/gi, "")
    .replace(/\b(?:[A-Z]{2}\d{3,4}|[GDCZTK]\d{1,4})\b/g, "")
    .replace(/(?:\+?\d[\d\s\-()]{6,}\d)/g, "")
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,，·\-–—:：]+|[\s,，·\-–—:：]+$/g, "")
    .trim();
}

/**
 * 严格独立白名单构建社媒分享海报数据：
 * 仅允许品牌、风景/景点图、脱敏标题、城市路线、日序、景点名与脱敏亮点；
 * 彻底排除酒店、集合时间地点、具体日期、班次、电话、精确地址、核验姓名、二维码与价格。
 */
export function buildSharePosterData(
  content: GuestPersonalContent,
  images: Record<string, string>,
  lang: GuestLang,
  dayIndex?: number,
): SharePosterWhitelist {
  const route = content.cities.map((c) => c.name.trim()).filter(Boolean);
  const cityPhotos = content.cities.map((c) => images[c.id]).filter((u): u is string => Boolean(u));

  if (typeof dayIndex === "number" && content.days[dayIndex]) {
    const day = content.days[dayIndex]!;
    const dayCities = day.cityIds
      .map((id) => content.cities.find((c) => c.id === id)?.name?.trim())
      .filter((n): n is string => Boolean(n));
    const visits = day.events.filter((e) => e.kind === "visit");
    const attractions = visits
      .map((e) => sanitizeShareText(e.name))
      .filter(Boolean);
    const visitPhotos = visits
      .map((e) => images[e.id])
      .filter((u): u is string => Boolean(u));
    const dayCityPhotos = day.cityIds
      .map((id) => images[id])
      .filter((u): u is string => Boolean(u));
    const highlight = sanitizeShareText(day.highlight);

    return {
      brand: "Lynxtour",
      title: sanitizeShareText(content.title) || (lang === "zh" ? "定制中国之旅" : "Private China Journey"),
      subtitle: dayCities.join(" → ") || route.join(" → "),
      route: dayCities.length ? dayCities : route,
      dayBadge: lang === "zh" ? `第 ${dayIndex + 1} 天` : `DAY ${String(dayIndex + 1).padStart(2, "0")}`,
      attractions: attractions.slice(0, 8),
      highlights: highlight ? [highlight] : [],
      photos: [...new Set([...visitPhotos, ...dayCityPhotos, ...cityPhotos])].slice(0, 3),
    };
  }

  const allVisits = content.days.flatMap((d) => d.events.filter((e) => e.kind === "visit"));
  const attractions = [...new Set(allVisits.map((e) => sanitizeShareText(e.name)).filter(Boolean))].slice(0, 8);
  const visitPhotos = allVisits.map((e) => images[e.id]).filter((u): u is string => Boolean(u));
  const summary = sanitizeShareText(content.summary);
  const highlights = [
    ...(summary ? [summary] : []),
    ...content.cities.map((c) => sanitizeShareText(c.intro)).filter(Boolean),
  ].slice(0, 3);

  return {
    brand: "Lynxtour",
    title: sanitizeShareText(content.title) || (lang === "zh" ? "定制中国之旅" : "Private China Journey"),
    subtitle: route.join(" → "),
    route,
    attractions,
    highlights,
    photos: [...new Set([...cityPhotos, ...visitPhotos])].slice(0, 3),
  };
}

async function waitForFonts() {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness failure and continue with system fallback fonts.
    }
  }
}

function loadLocalImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 8000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

type ReadPhoto = (url: string) => Promise<Blob>;

// CDN 原图可供页面展示，但没有允许画布读取像素的跨域响应头。
async function loadPhoto(url: string, readPhoto: ReadPhoto) {
  if (!url) return null;
  try {
    const local = URL.createObjectURL(await readPhoto(url));
    try {
      return await loadLocalImage(local);
    } finally {
      URL.revokeObjectURL(local);
    }
  } catch {
    return null;
  }
}

async function loadPosterPhotos(urls: string[], aspect: PosterAspect, readPhoto: ReadPhoto) {
  const candidates = urls.slice(0, 3);
  if (aspect === "9:16") return Promise.all(candidates.map(url => loadPhoto(url, readPhoto)));
  // 4:5 海报只展示一张主图，前一张不可用时才读取下一张。
  for (const url of candidates) {
    const photo = await loadPhoto(url, readPhoto);
    if (photo) return [photo];
  }
  return [];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBrandFallbackArt(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const grad = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
  grad.addColorStop(0, "#1D4D40");
  grad.addColorStop(0.55, "#15382F");
  grad.addColorStop(1, "#0D241E");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Subtle warm sunrise glow
  const sun = ctx.createRadialGradient(x + w * 0.78, y + h * 0.28, 8, x + w * 0.78, y + h * 0.28, w * 0.38);
  sun.addColorStop(0, "rgba(241, 185, 46, 0.35)");
  sun.addColorStop(0.5, "rgba(217, 104, 43, 0.14)");
  sun.addColorStop(1, "rgba(217, 104, 43, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(x, y, w, h);

  // Layered misty Yunnan mountain silhouettes
  ctx.fillStyle = "rgba(255, 248, 236, 0.08)";
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.62);
  ctx.quadraticCurveTo(x + w * 0.24, y + h * 0.42, x + w * 0.52, y + h * 0.58);
  ctx.quadraticCurveTo(x + w * 0.78, y + h * 0.72, x + w, y + h * 0.48);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(12, 34, 28, 0.42)";
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + h * 0.76);
  ctx.quadraticCurveTo(x + w * 0.32, y + h * 0.58, x + w * 0.62, y + h * 0.74);
  ctx.quadraticCurveTo(x + w * 0.84, y + h * 0.84, x + w, y + h * 0.66);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 0,
) {
  ctx.save();
  if (radius > 0) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.clip();
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
  }

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    drawBrandFallbackArt(ctx, x, y, w, h);
  }
  ctx.restore();
}

/** 混合中英文自动断行，确保长地址与英文词均不会截断。 */
export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n/g, "\n").split("\n");
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push("");
      continue;
    }
    let current = "";
    const chars = Array.from(para);
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i]!;
      const test = current + ch;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        // 尽量在英文单词空格处断行
        const lastSpace = current.lastIndexOf(" ");
        if (lastSpace > 0 && /[A-Za-z0-9]/.test(ch) && /[A-Za-z0-9]/.test(current[current.length - 1] ?? "")) {
          lines.push(current.slice(0, lastSpace).trimEnd());
          current = current.slice(lastSpace + 1) + ch;
        } else {
          if (current) lines.push(current.trimEnd());
          current = ch === " " ? "" : ch;
        }
      }
    }
    if (current) lines.push(current.trimEnd());
  }
  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
): number {
  let cursor = y;
  for (const line of lines) {
    if (line) ctx.fillText(line, x, cursor);
    cursor += lineHeight;
  }
  return cursor;
}

/** 生成「给司机看」高对比度中文大字卡图片。 */
export async function renderDriverCardImage(payload: DriverCardPayload): Promise<RenderedImagePage> {
  await waitForFonts();
  const width = 1080;
  const pad = 72;
  const contentWidth = width - pad * 2;

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d")!;

  mctx.font = `700 58px ${FONT_SANS}`;
  const nameLines = wrapCanvasText(mctx, payload.chineseName, contentWidth - 80);

  mctx.font = `600 42px ${FONT_SANS}`;
  const addressLines = wrapCanvasText(mctx, payload.chineseAddress, contentWidth - 80);

  const cardHeight = 96 + nameLines.length * 76 + 56 + addressLines.length * 60 + 88;
  const height = Math.max(1280, 320 + cardHeight + 170);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = BRAND_FOREST_DEEP;
  ctx.fillRect(0, 0, width, height);

  // Header brand
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.font = `600 24px ${FONT_SANS}`;
  ctx.fillText("LYNXTOUR  SHOW DRIVER CARD", pad, 92);

  ctx.fillStyle = "#F4C26B";
  ctx.font = `700 44px ${FONT_SANS}`;
  ctx.fillText("师傅您好，请送我去这里：", pad, 178);

  if (payload.secondaryLabel) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.76)";
    ctx.font = `500 26px ${FONT_SANS}`;
    ctx.fillText(payload.secondaryLabel, pad, 232);
  }

  // Main high-contrast white address card
  const cardTop = 278;
  drawRoundedRect(ctx, pad, cardTop, contentWidth, cardHeight, 32);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();

  let cursorY = cardTop + 98;
  ctx.fillStyle = "#111A17";
  ctx.font = `700 58px ${FONT_SANS}`;
  cursorY = drawLines(ctx, nameLines, pad + 40, cursorY, 76);

  // Divider
  ctx.fillStyle = BRAND_ORANGE;
  ctx.fillRect(pad + 40, cursorY - 22, 120, 6);
  cursorY += 38;

  ctx.fillStyle = "#1E2D28";
  ctx.font = `600 42px ${FONT_SANS}`;
  drawLines(ctx, addressLines, pad + 40, cursorY, 60);

  // Footer note
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.font = `500 24px ${FONT_SANS}`;
  ctx.fillText(`Lynxtour · ${formatLocalTimestamp(new Date(), "zh")}`, pad, height - 64);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width,
    height,
    filename: "lynxtour-driver-card.png",
  };
}

interface DrawBlock {
  height: number;
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, w: number) => void;
}

/**
 * 渲染客人自用行程图（总览或单日），保留中文住宿与生成时间，
 * 内容过长时自动分页，绝不截断地址。
 */
export async function renderPersonalTripImages(options: {
  lang: GuestLang;
  content: GuestPersonalContent;
  zhContent: GuestPersonalContent;
  images: Record<string, string>;
  readPhoto: ReadPhoto;
  dayIndex?: number;
}): Promise<RenderedImagePage[]> {
  await waitForFonts();
  const { lang, content, zhContent, images, dayIndex } = options;
  const copy = getGuestCopy(lang);
  const width = 1080;
  const pad = 64;
  const cardW = width - pad * 2;
  const maxPageHeight = 2280;
  const generatedStamp = `${copy.generatedAtLabel}: ${formatLocalTimestamp(new Date(), lang)}`;

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d")!;
  const blocks: DrawBlock[] = [];

  const CITY_FALLBACKS = [cityFallback2, cityFallback1, coverFallback];
  const isDay = typeof dayIndex === "number" && content.days[dayIndex];
  const dayHeroFallback = (() => {
    if (!isDay) return coverFallback;
    const orderedCityIds = [...content.days[dayIndex]!.cityIds].reverse();
    const targetCityId = orderedCityIds[0];
    const cityIdx = targetCityId ? content.cities.findIndex((c) => c.id === targetCityId) : -1;
    const idx = cityIdx >= 0 ? cityIdx : dayIndex;
    return CITY_FALLBACKS[idx % CITY_FALLBACKS.length] ?? coverFallback;
  })();
  const heroPhotoUrl = isDay
    ? ([...content.days[dayIndex]!.cityIds].reverse().map((id) => images[id]).find(Boolean)
      ?? (content.days[dayIndex]!.events.find((e) => e.kind === "visit" && images[e.id])
        ? images[content.days[dayIndex]!.events.find((e) => e.kind === "visit" && images[e.id])!.id]!
        : ""))
    : content.cities.map((c) => images[c.id]).find(Boolean) ?? "";
  const heroImg = (await loadPhoto(heroPhotoUrl, options.readPhoto)) ?? (await loadLocalImage(dayHeroFallback));

  const pushCardBlock = (
    title: string,
    accentColor: string,
    sections: Array<{ label?: string; text: string; strong?: boolean; highlight?: boolean }>,
  ) => {
    const innerW = cardW - 72;
    const measured: Array<{ label?: string; lines: string[]; strong?: boolean; highlight?: boolean }> = [];
    let bodyH = 44 + 48; // top pad + title
    for (const sec of sections) {
      if (!sec.text.trim()) continue;
      if (sec.label) bodyH += 34;
      mctx.font = sec.strong ? `700 32px ${FONT_SANS}` : `500 28px ${FONT_SANS}`;
      const lines = wrapCanvasText(mctx, sec.text, innerW);
      measured.push({ label: sec.label, lines, strong: sec.strong, highlight: sec.highlight });
      bodyH += lines.length * (sec.strong ? 44 : 40) + 22;
    }
    bodyH += 24;

    blocks.push({
      height: bodyH,
      draw: (ctx, x, y, w) => {
        drawRoundedRect(ctx, x, y, w, bodyH, 24);
        ctx.fillStyle = BRAND_CARD;
        ctx.fill();
        ctx.strokeStyle = BRAND_BORDER;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Top accent bar
        ctx.fillStyle = accentColor;
        drawRoundedRect(ctx, x + 36, y + 32, 10, 32, 5);
        ctx.fill();

        ctx.fillStyle = BRAND_FOREST;
        ctx.font = `700 32px ${FONT_SANS}`;
        ctx.fillText(title, x + 60, y + 58);

        let cy = y + 108;
        for (const item of measured) {
          if (item.label) {
            ctx.fillStyle = item.highlight ? BRAND_ORANGE : BRAND_MUTED;
            ctx.font = `600 24px ${FONT_SANS}`;
            ctx.fillText(item.label, x + 36, cy);
            cy += 34;
          }
          ctx.fillStyle = item.highlight ? BRAND_ORANGE : BRAND_INK;
          ctx.font = item.strong ? `700 32px ${FONT_SANS}` : `500 28px ${FONT_SANS}`;
          cy = drawLines(ctx, item.lines, x + 36, cy, item.strong ? 44 : 40) + 18;
        }
      },
    });
  };

  if (isDay) {
    const day = content.days[dayIndex]!;
    const zhDay = zhContent.days[dayIndex];
    const dayCities = day.cityIds
      .map((id) => content.cities.find((c) => c.id === id)?.name)
      .filter(Boolean)
      .join(" → ");

    if (day.meetingTime || day.meetingPoint) {
      pushCardBlock(copy.nextMeeting, BRAND_ORANGE, [
        ...(day.meetingTime ? [{ label: copy.meetingTime, text: day.meetingTime, strong: true, highlight: true }] : []),
        ...(day.meetingPoint ? [{ label: copy.meetingPoint, text: day.meetingPoint, strong: true }] : []),
      ]);
    }

    if (day.highlight) {
      pushCardBlock(copy.todaysHighlight, BRAND_FOREST, [{ text: day.highlight }]);
    }

    if (day.forecasts.length) {
      pushCardBlock(
        copy.verifiedForecast,
        BRAND_FOREST_SOFT,
        day.forecasts.map((f) => {
          const cName = content.cities.find((c) => c.id === f.cityId)?.name ?? "";
          return {
            label: `${cName}${day.date ? ` · ${formatGuestDate(day.date, lang)}` : ""}`,
            text: `${f.text}${f.updatedAt ? ` (${copy.forecastUpdated}: ${formatLocalTimestamp(f.updatedAt, lang)})` : ""}`,
          };
        }),
      );
    }

    if (day.events.length) {
      for (const evt of day.events) {
        const zhEvt = zhDay?.events.find((item) => item.id === evt.id);
        const badges = [
          copy.eventKinds[evt.kind] ?? evt.kind,
          copy.feeStates[evt.feeState] ?? evt.feeState,
          ...(evt.number ? [evt.number] : []),
          ...(evt.airport === "pickup" ? [copy.airportPickup] : []),
          ...(evt.airport === "dropoff" ? [copy.airportDropoff] : []),
          ...(evt.airport === "both" ? [copy.airportPickup, copy.airportDropoff] : []),
        ].join("  |  ");
        const sections: Array<{ label?: string; text: string; strong?: boolean }> = [
          { label: badges, text: evt.time ? `${evt.time}  ${evt.name}` : evt.name, strong: true },
        ];
        if (evt.detail) sections.push({ text: evt.detail });
        if (zhEvt?.address) {
          sections.push({
            label: lang === "zh" ? "中文地址" : "Chinese Address (Show Driver)",
            text: zhEvt.address,
          });
        }
        pushCardBlock(copy.eventKinds[evt.kind] ?? copy.scheduleTitle, BRAND_FOREST, sections);
      }
    }

    // Tonight's hotel — ALWAYS include Chinese hotel name and full Chinese address for driver!
    if (day.lodging === "arranged" && day.hotel) {
      const zhHotel = zhDay?.hotel;
      const hotelSections: Array<{ label?: string; text: string; strong?: boolean }> = [
        { text: day.hotel.name, strong: true },
      ];
      if (day.hotel.address && day.hotel.address !== zhHotel?.address) {
        hotelSections.push({ text: day.hotel.address });
      }
      if (zhHotel?.name) {
        hotelSections.push({
          label: lang === "zh" ? "中文酒店名与详细地址（给司机看）" : "Chinese Hotel Name & Address (Show Driver)",
          text: `${zhHotel.name}\n${zhHotel.address}`,
          strong: true,
        });
      }
      pushCardBlock(copy.tonightStay, BRAND_ORANGE, hotelSections);
    } else if (day.lodging === "self") {
      pushCardBlock(copy.tonightStay, BRAND_MUTED, [{ text: copy.selfLodging }]);
    }

    if (day.tips) {
      pushCardBlock(copy.tipsTitle, BRAND_FOREST_SOFT, [{ text: day.tips }]);
    }

    // Header title metadata for Day
    const subtitle = `${copy.dayLabel(dayIndex + 1)}  ·  ${formatGuestDate(day.date, lang, true)}${dayCities ? `  ·  ${dayCities}` : ""}`;
    return paginateAndRender({
      width,
      pad,
      cardW,
      maxPageHeight,
      heroImg,
      title: content.title,
      subtitle,
      generatedStamp,
      blocks,
      copy,
      filenamePrefix: `lynxtour-day-${dayIndex + 1}-${lang}`,
    });
  }

  // Overview Mode
  const arrangedNights = content.days.filter((d) => d.lodging === "arranged" || d.lodging === "self").length;
  const routeLine = content.cities.map((c) => c.name).join(" → ");
  if (content.summary) {
    pushCardBlock(copy.tabs.overview, BRAND_FOREST, [
      { label: routeLine, text: content.summary },
    ]);
  }

  for (const city of content.cities) {
    const visitDates = content.days
      .filter((d) => d.cityIds.includes(city.id) && d.date)
      .map((d) => formatGuestDate(d.date, lang));
    const uniqueDates = [...new Set(visitDates)].join(", ");
    const verified = content.days
      .map((d) => {
        const f = d.forecasts.find((item) => item.cityId === city.id);
        return f ? { date: d.date, forecast: f } : null;
      })
      .filter((x): x is { date: string | null; forecast: GuestPersonalDay["forecasts"][number] } => Boolean(x));

    const sections: Array<{ label?: string; text: string; strong?: boolean }> = [];
    if (city.intro) sections.push({ label: uniqueDates || undefined, text: city.intro });
    if (verified.length) {
      for (const v of verified) {
        sections.push({
          label: `${copy.verifiedForecast}${v.date ? ` (${formatGuestDate(v.date, lang)})` : ""}`,
          text: v.forecast.text,
        });
      }
    } else if (city.seasonal) {
      sections.push({ label: copy.seasonalReference, text: city.seasonal });
    }
    if (city.outfit) sections.push({ label: copy.outfitAdvice, text: city.outfit });
    pushCardBlock(city.name, BRAND_FOREST_SOFT, sections);
  }

  // Personal hotel summary across trip (Chinese name & address preserved!)
  const hotelLines: Array<{ label?: string; text: string; strong?: boolean }> = [];
  content.days.forEach((d, idx) => {
    const zhHotel = zhContent.days[idx]?.hotel;
    if (d.lodging === "arranged" && (d.hotel || zhHotel)) {
      const dateStr = formatGuestDate(d.date, lang);
      const zhName = zhHotel?.name || d.hotel?.name || "";
      const zhAddr = zhHotel?.address || d.hotel?.address || "";
      hotelLines.push({
        label: `${copy.dayLabel(idx + 1)} (${dateStr})`,
        text: `${zhName}\n${zhAddr}`,
        strong: true,
      });
    }
  });
  if (hotelLines.length) {
    pushCardBlock(
      lang === "zh" ? "个人入住酒店（中文司机资料）" : "Your Hotels (Chinese Driver Info)",
      BRAND_ORANGE,
      hotelLines,
    );
  }

  if (content.contact || content.emergency) {
    pushCardBlock(copy.helpTitle, BRAND_FOREST, [
      ...(content.contact ? [{ label: copy.onTripContact, text: content.contact }] : []),
      ...(content.emergency ? [{ label: copy.emergencyContact, text: content.emergency, strong: true }] : []),
    ]);
  }

  const subtitle = `${formatGuestDateRange(content.days.map((d) => d.date), lang)}  ·  ${copy.serviceDays(content.days.length)}  ·  ${copy.nights(arrangedNights)}`;
  return paginateAndRender({
    width,
    pad,
    cardW,
    maxPageHeight,
    heroImg,
    title: content.title,
    subtitle,
    generatedStamp,
    blocks,
    copy,
    filenamePrefix: `lynxtour-overview-${lang}`,
  });
}

function paginateAndRender(params: {
  width: number;
  pad: number;
  cardW: number;
  maxPageHeight: number;
  heroImg: HTMLImageElement | null;
  title: string;
  subtitle: string;
  generatedStamp: string;
  blocks: DrawBlock[];
  copy: ReturnType<typeof getGuestCopy>;
  filenamePrefix: string;
}): RenderedImagePage[] {
  const { width, pad, cardW, maxPageHeight, heroImg, title, subtitle, generatedStamp, blocks, copy, filenamePrefix } = params;
  const heroHeight = 420;
  const miniHeaderHeight = 140;
  const footerHeight = 96;
  const gap = 28;

  const pages: DrawBlock[][] = [];
  let current: DrawBlock[] = [];
  let currentHeight = heroHeight + gap;

  for (const block of blocks) {
    const limit = maxPageHeight - footerHeight;
    if (current.length > 0 && currentHeight + block.height + gap > limit) {
      pages.push(current);
      current = [block];
      currentHeight = miniHeaderHeight + gap + block.height + gap;
    } else {
      current.push(block);
      currentHeight += block.height + gap;
    }
  }
  if (current.length || !pages.length) pages.push(current);

  const rendered: RenderedImagePage[] = [];
  pages.forEach((pageBlocks, pageIdx) => {
    const isFirst = pageIdx === 0;
    const headerH = isFirst ? heroHeight : miniHeaderHeight;
    const blocksTotal = pageBlocks.reduce((sum, b) => sum + b.height + gap, 0);
    const canvasHeight = Math.max(960, headerH + gap + blocksTotal + footerHeight);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = canvasHeight;
    const ctx = canvas.getContext("2d")!;

    ctx.fillStyle = BRAND_CREAM;
    ctx.fillRect(0, 0, width, canvasHeight);

    if (isFirst) {
      drawCoverImage(ctx, heroImg, 0, 0, width, heroHeight, 0);
      const scrim = ctx.createLinearGradient(0, 0, 0, heroHeight);
      scrim.addColorStop(0, "rgba(14, 41, 34, 0.08)");
      scrim.addColorStop(0.45, "rgba(14, 41, 34, 0.28)");
      scrim.addColorStop(1, "rgba(14, 41, 34, 0.86)");
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, width, heroHeight);

      ctx.fillStyle = "#F4C26B";
      ctx.font = `700 24px ${FONT_SANS}`;
      ctx.fillText("LYNXTOUR", pad, 76);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 46px ${FONT_SERIF}`;
      const titleLines = wrapCanvasText(ctx, title, cardW).slice(0, 3);
      const titleBottom = drawLines(ctx, titleLines, pad, 190, 60);

      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.font = `500 26px ${FONT_SANS}`;
      const subLines = wrapCanvasText(ctx, subtitle, cardW).slice(0, 2);
      drawLines(ctx, subLines, pad, Math.max(titleBottom + 16, 316), 36);
    } else {
      ctx.fillStyle = BRAND_FOREST;
      ctx.fillRect(0, 0, width, miniHeaderHeight);
      ctx.fillStyle = "#F4C26B";
      ctx.font = `700 22px ${FONT_SANS}`;
      ctx.fillText("LYNXTOUR", pad, 56);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 32px ${FONT_SERIF}`;
      const shortTitle = title.length > 34 ? `${title.slice(0, 34)}…` : title;
      ctx.fillText(shortTitle, pad, 106);
    }

    let cy = headerH + gap;
    for (const block of pageBlocks) {
      block.draw(ctx, pad, cy, cardW);
      cy += block.height + gap;
    }

    // Footer with generation time & pagination
    ctx.fillStyle = BRAND_MUTED;
    ctx.font = `500 22px ${FONT_SANS}`;
    ctx.fillText(generatedStamp, pad, canvasHeight - 40);
    if (pages.length > 1) {
      const pageLabel = copy.pageCounter(pageIdx + 1, pages.length);
      const labelW = ctx.measureText(pageLabel).width;
      ctx.fillText(pageLabel, width - pad - labelW, canvasHeight - 40);
    }

    rendered.push({
      dataUrl: canvas.toDataURL("image/png"),
      width,
      height: canvasHeight,
      filename: pages.length > 1 ? `${filenamePrefix}-p${pageIdx + 1}.png` : `${filenamePrefix}.png`,
    });
  });

  return rendered;
}

/**
 * 渲染社媒分享海报（严格 1080×1350 或 1080×1920，仅使用独立白名单数据）。
 */
export async function renderSharePosterImage(
  data: SharePosterWhitelist,
  aspect: PosterAspect,
  lang: GuestLang,
  readPhoto: ReadPhoto,
): Promise<RenderedImagePage> {
  await waitForFonts();
  const width = 1080;
  const height = aspect === "4:5" ? 1350 : 1920;
  const pad = 72;
  const innerW = width - pad * 2;

  const loadedPhotos = await loadPosterPhotos(data.photos, aspect, readPhoto);
  const primaryPhoto = loadedPhotos.find(Boolean) ?? (await loadLocalImage(coverFallback));
  const secondaryPhotos = loadedPhotos.filter((img): img is HTMLImageElement => Boolean(img) && img !== primaryPhoto);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // Background warm ivory canvas
  ctx.fillStyle = BRAND_CREAM;
  ctx.fillRect(0, 0, width, height);

  // Top photographic hero
  const heroH = aspect === "4:5" ? 680 : 1020;
  drawCoverImage(ctx, primaryPhoto, 0, 0, width, heroH, 0);

  const scrim = ctx.createLinearGradient(0, 0, 0, heroH);
  scrim.addColorStop(0, "rgba(14, 41, 34, 0.06)");
  scrim.addColorStop(0.5, "rgba(14, 41, 34, 0.16)");
  scrim.addColorStop(1, "rgba(14, 41, 34, 0.84)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, heroH);

  // Brand lockup top-left
  drawRoundedRect(ctx, pad, 56, 210, 52, 26);
  ctx.fillStyle = "rgba(14, 41, 34, 0.72)";
  ctx.fill();
  ctx.fillStyle = "#F4C26B";
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText("LYNXTOUR", pad + 34, 90);

  // Optional Day badge top-right
  if (data.dayBadge) {
    ctx.font = `700 24px ${FONT_SANS}`;
    const badgeW = Math.max(150, ctx.measureText(data.dayBadge).width + 56);
    drawRoundedRect(ctx, width - pad - badgeW, 56, badgeW, 52, 26);
    ctx.fillStyle = BRAND_ORANGE;
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    const textW = ctx.measureText(data.dayBadge).width;
    ctx.fillText(data.dayBadge, width - pad - badgeW + (badgeW - textW) / 2, 90);
  }

  // Hero Title & Route overlay at bottom of photo
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${aspect === "4:5" ? 54 : 62}px ${FONT_SERIF}`;
  const titleLines = wrapCanvasText(ctx, data.title, innerW).slice(0, 3);
  const titleLineH = aspect === "4:5" ? 68 : 78;
  const titleStartY = heroH - 96 - (titleLines.length - 1) * titleLineH;
  drawLines(ctx, titleLines, pad, titleStartY, titleLineH);

  if (data.subtitle) {
    ctx.fillStyle = "#F6D9A8";
    ctx.font = `600 28px ${FONT_SANS}`;
    const subLines = wrapCanvasText(ctx, data.subtitle, innerW).slice(0, 1);
    drawLines(ctx, subLines, pad, heroH - 42, 36);
  }

  // Lower editorial content area
  let cy = heroH + 52;

  // Optional secondary photo strip on 9:16 when extra photos exist
  if (aspect === "9:16" && secondaryPhotos.length > 0) {
    const thumbCount = Math.min(2, secondaryPhotos.length);
    const thumbGap = 24;
    const thumbW = thumbCount === 2 ? (innerW - thumbGap) / 2 : innerW;
    const thumbH = 220;
    for (let i = 0; i < thumbCount; i++) {
      drawCoverImage(ctx, secondaryPhotos[i]!, pad + i * (thumbW + thumbGap), cy, thumbW, thumbH, 20);
    }
    cy += thumbH + 40;
  }

  // Highlights editorial quote
  if (data.highlights.length) {
    ctx.fillStyle = BRAND_ORANGE;
    drawRoundedRect(ctx, pad, cy, 8, 36, 4);
    ctx.fill();

    ctx.fillStyle = BRAND_FOREST;
    ctx.font = `700 26px ${FONT_SANS}`;
    ctx.fillText(lang === "zh" ? "旅程亮点" : "JOURNEY HIGHLIGHTS", pad + 24, cy + 27);
    cy += 64;

    ctx.fillStyle = BRAND_INK;
    ctx.font = `500 30px ${FONT_SANS}`;
    const highlightLines = wrapCanvasText(ctx, data.highlights[0]!, innerW).slice(0, aspect === "4:5" ? 3 : 5);
    cy = drawLines(ctx, highlightLines, pad, cy, 44) + 28;
  }

  // Featured Attractions chips
  if (data.attractions.length) {
    ctx.fillStyle = BRAND_FOREST;
    ctx.font = `700 26px ${FONT_SANS}`;
    ctx.fillText(lang === "zh" ? "精选风物" : "PLACES ALONG THE WAY", pad, cy);
    cy += 38;

    let chipX = pad;
    const chipH = 54;
    const chipGap = 16;
    ctx.font = `600 24px ${FONT_SANS}`;
    for (const spot of data.attractions) {
      const label = spot.length > 26 ? `${spot.slice(0, 26)}…` : spot;
      const chipW = Math.min(innerW, ctx.measureText(label).width + 44);
      if (chipX + chipW > width - pad) {
        chipX = pad;
        cy += chipH + 14;
      }
      if (cy + chipH > height - 130) break;
      drawRoundedRect(ctx, chipX, cy, chipW, chipH, 27);
      ctx.fillStyle = BRAND_SAND;
      ctx.fill();
      ctx.strokeStyle = BRAND_BORDER;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = BRAND_FOREST;
      ctx.fillText(label, chipX + 22, cy + 35);
      chipX += chipW + chipGap;
    }
  }

  // Bottom brand signature band
  ctx.fillStyle = BRAND_FOREST;
  ctx.fillRect(0, height - 96, width, 96);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 28px ${FONT_SERIF}`;
  ctx.fillText("Lynxtour", pad, height - 38);
  const tagline = lang === "zh" ? "定制私享中国之旅 · lynxtour.cn" : "Private China Journeys · lynxtour.cn";
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.font = `500 24px ${FONT_SANS}`;
  const tagW = ctx.measureText(tagline).width;
  ctx.fillText(tagline, width - pad - tagW, height - 38);

  return {
    dataUrl: canvas.toDataURL("image/png"),
    width,
    height,
    filename: `lynxtour-share-${aspect.replace(":", "x")}-${lang}.png`,
  };
}

/** 触发下载或移动端原生分享保存图片。 */
export async function saveRenderedImage(page: RenderedImagePage): Promise<boolean> {
  try {
    const res = await fetch(page.dataUrl);
    const blob = await res.blob();
    const file = new File([blob], page.filename, { type: "image/png" });
    if (
      typeof navigator !== "undefined"
      && typeof navigator.canShare === "function"
      && navigator.canShare({ files: [file] })
    ) {
      await navigator.share({ files: [file], title: "Lynxtour Trip Card" });
      return true;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = page.filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

export async function copyTextReliable(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}
