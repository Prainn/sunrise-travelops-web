import type { ImportSuggestion } from "@/types/website-assistant";

// Match whole placeholders only. A qualified value such as "约 50 米，待核实" still needs review.
const PLACEHOLDER = /^(?:待(?:确认|核实|核对|核查|查证|定|补充|补|核|查|问)|需(?:要)?(?:确认|核实|核对|补充)|尚?未(?:知|明确|确定|确认|核实|提供|说明|填写|记录|提及)|暂无(?:信息|数据|资料)?|不(?:详|明|清楚|确定|适用)|无(?:信息|数据|资料)?|unknown|pending|tbd|tbc|n\/?a|null|none)$/iu;

function normalize(text: string) {
  return text.normalize("NFKC").replace(/\s+/gu, "").toLowerCase();
}

function containsValue(text: string, value: string) {
  // "150 米" does not account for a separate suggestion of "50 米".
  for (let at = text.indexOf(value); at >= 0; at = text.indexOf(value, at + 1)) {
    if (/^\d/.test(value) && /[\d.]/.test(text.charAt(at - 1))) continue;
    if (/\d$/.test(value) && /\d/.test(text.charAt(at + value.length))) continue;
    return true;
  }
  return false;
}

export function draftSuggestions(items: ImportSuggestion[], body: string, conditions: string) {
  const text = normalize(body) + "\n" + normalize(conditions);
  const results = new Map<string, string>();
  for (const item of items) {
    const value = item.value?.trim();
    if (!value) continue;
    const key = normalize(value);
    const words = key.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "");
    if (!words || PLACEHOLDER.test(words) || containsValue(text, key)) continue;
    const line = [item.target?.trim() || item.title.trim(), item.field?.trim(), value].filter(Boolean).join(" / ");
    results.set(normalize(line), line);
  }
  return [...results.values()];
}
