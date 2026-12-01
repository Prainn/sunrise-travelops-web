import type { WebsiteAiReviewDetail, WebsiteAiReviewMaterial } from "@/types/website-ai-review";
import { formatDateTime } from "@/utils";

type Translator = (key: string, params?: Record<string, unknown>) => string;
export interface SourceText {
  t: Translator;
  te: (key: string) => boolean;
}
const prefix = "websiteAiReview.sourceRef.";
const pathPattern = /^plan(?:\.[A-Za-z][A-Za-z0-9]*(?:\[\d+(?:[-,]\d+)*\])?)+$/;
const pathInText = /\bplan(?:\.[A-Za-z][A-Za-z0-9]*(?:\[\d+(?:[-,]\d+)*\])?)+/g;

function fieldLabel(field: string, { t, te }: SourceText) {
  const key = prefix + "fields." + field;
  return te(key) ? t(key) : "";
}

function textAttachment(fileName: string, t: Translator) {
  return t("websiteAiReview.materials.attachment") + ": " + fileName;
}

function materialLabel(item: WebsiteAiReviewMaterial, { t }: SourceText) {
  const channel = t("websiteAiReview.materials." + (item.channel === "email" ? "channelEmail" : "channelWhatsapp"));
  return [channel, item.fileName ? textAttachment(item.fileName, t) : item.speaker, formatDateTime(item.at)].filter(Boolean).join(" / ");
}

export function sourceLabel(ref: string, detail: WebsiteAiReviewDetail, text: SourceText): string {
  const material = detail.materials.find(item => item.source === ref);
  if (material) return materialLabel(material, text);
  if (!pathPattern.test(ref)) return text.t(prefix + "unlocated");
  const labels = ref.slice(5).split(".").map((token, index, tokens) => {
    const [field = "", selection] = token.split("[");
    if (field === "days" && tokens[0] === "itinerary" && selection) {
      const days = selection.slice(0, -1).replace(/\d+/g, number => String(Number(number) + 1));
      return text.t(prefix + "day", { days });
    }
    if (field === "days" && tokens[0] === "itinerary") return text.t("websiteAiReview.snapshot.itineraryDays");
    if (field === "itinerary" && index === 0 && tokens[1]?.startsWith("days[")) return "";
    const label = fieldLabel(field, text) || text.t(prefix + "field");
    return selection ? label + " (" + selection.slice(0, -1).replace(/\d+/g, n => String(Number(n) + 1)) + ")" : label;
  });
  return labels.filter(Boolean).join(" / ");
}

export function readableEvidence(value: string, detail: WebsiteAiReviewDetail, text: SourceText) {
  let sentence = value.replace(pathInText, ref => sourceLabel(ref, detail, text));
  if (/(?:WhatsApp|邮件(?:引用)?)\//.test(sentence)) {
    // An attachment shares its message prefix. Resolve the longer identifiers first.
    const materials = detail.materials.filter(item => item.source && sentence.includes(item.source))
      .sort((a, b) => b.source.length - a.source.length);
    for (const item of materials) sentence = sentence.replaceAll(item.source, () => materialLabel(item, text));
  }
  return sentence;
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function snapshotText(value: unknown, text: SourceText, names: Map<string, string>): string {
  if (Array.isArray(value)) return value.map(item => snapshotText(item, text, names)).filter(Boolean).join("\n");
  if (record(value)) {
    return Object.entries(value).flatMap(([key, child]) => {
      const label = fieldLabel(key, text);
      if (!label) return [];
      const content = snapshotText(child, text, names);
      return content ? [label + ": " + content] : [];
    }).join("\n");
  }
  if (typeof value === "boolean") return text.t(prefix + (value ? "yes" : "no"));
  if (typeof value === "string") return names.get(value) ?? value;
  return typeof value === "number" ? String(value) : "";
}

/** Resolve only own fields and real array positions of the saved review. */
export function sourcePreview(ref: string, detail: WebsiteAiReviewDetail, text: SourceText) {
  const material = detail.materials.find(item => item.source === ref);
  if (material) return { material, content: [material.text, material.gap].filter(Boolean).join("\n") };
  if (!pathPattern.test(ref) || !detail.plan) return { content: "" };
  const plan = detail.plan;
  const names = new Map<string, string>();
  for (const resources of Object.values(plan.resources ?? {})) {
    for (const item of resources) {
      if (record(item) && typeof item.id === "string" && typeof item.nameZh === "string") names.set(item.id, item.nameZh);
    }
  }
  let values: unknown[] = [plan];
  const tokens = ref.slice(5).split(".");
  for (const [position, token] of tokens.entries()) {
    const [field = "", selection] = token.split("[");
    values = values.flatMap((parent): unknown[] => {
      if (!record(parent) || !Object.hasOwn(parent, field)) return [];
      const child = parent[field];
      if (!selection) return [child];
      if (!Array.isArray(child)) return [];
      const ranges = selection.slice(0, -1).split(",").map(group => group.split("-").map(Number));
      return child.flatMap((item: unknown, index: number) => {
        if (!ranges.some(([start = -1, end = start]) => index >= start && index <= end)) return [];
        if (tokens[0] === "itinerary" && position === 1 && field === "days" && tokens.length === 2) {
          return [plan.chinese?.itinerary?.[index] ?? plan.english?.itinerary?.[index] ?? item];
        }
        return [item];
      });
    });
  }
  return { content: values.map(value => snapshotText(value, text, names)).filter(Boolean).join("\n\n") };
}
