import type { AssistantFormTask } from "@/types/website-assistant";

type Payload = NonNullable<AssistantFormTask["payload"]>;

export interface LetterSource {
  id: number;
  text: string;
  excerpts: { start: number; end: number }[];
}

export const LETTER_LIMIT = 20000;

export function letterSources(payload: Payload | null | undefined): LetterSource[] {
  if (!payload || payload.start.inquiryId) return [];
  const sources: LetterSource[] = [];
  for (const [index, text] of payload.original.entries()) {
    if (payload.start.messages[index]?.role !== "user" || !text.trim()) continue;
    const id = index + 1;
    const excerpts = (payload.letterOptions ?? []).filter(part =>
      part.id === id && part.start >= 0 && part.end <= text.length && text.slice(part.start, part.end).trim(),
    );
    sources.push({ id, text, excerpts });
  }
  return sources;
}

// Textarea offsets refer to LF line breaks. Slice the original message so
// selecting a range never changes the line endings of the customer's email.
export function sourceOffset(text: string, position: number) {
  let offset = position;
  let next = text.indexOf("\r\n");
  while (next >= 0 && next < offset) {
    offset++;
    next = text.indexOf("\r\n", next + 2);
  }
  return offset;
}

export function textareaOffset(text: string, position: number) {
  return text.slice(0, position).replaceAll("\r\n", "\n").length;
}

export function locateLetter(text: string, current: string) {
  if (!current) return;
  const start = text.indexOf(current);
  if (start < 0 || text.lastIndexOf(current) !== start) return;
  return { start, end: start + current.length };
}

export function letterPreview(text: string, limit = 84) {
  const chars = Array.from(text);
  if (chars.length <= limit) return text;
  return chars.slice(0, limit / 2).join("") + "…" + chars.slice(-limit / 2).join("");
}
