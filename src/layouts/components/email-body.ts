interface EmailLine {
  bold: string;
  text: string;
}

type EmailBlock =
  | { tag: "p"; line: EmailLine }
  | { tag: "ol" | "ul"; lines: EmailLine[] };

function formatLine(text: string): EmailLine {
  const label = text.match(/^[A-Za-z][\w &/'().,-]{0,39}:(?=\s|$)/)?.[0] ?? "";
  return { bold: label, text: text.slice(label.length) };
}

export function formatEmailBody(text: string): EmailBlock[] {
  const lines = text.split(/\r\n?|\n/);
  const blocks: EmailBlock[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const bullet = line.match(/^\s*[-*•]\s+(\S.*)$/);
    // 负数与折扣行的减号是正文，不能替换成项目符号。
    if (bullet && !/^\s*-\s+(?:[\d$€£¥]|[A-Z]{3}\s+\d)/.test(line)) {
      const previous = blocks.at(-1);
      const item = formatLine(bullet[1]!);
      if (previous?.tag === "ul") previous.lines.push(item);
      else blocks.push({ tag: "ul", lines: [item] });
      continue;
    }

    // Quill 会从 1 重新编号。只将连续的 1、2… 转成有序列表，分节标题保留原编号。
    if (blocks.at(-1)?.tag !== "ol" && /^1\.\s+\S/.test(line) && /^2\.\s+\S/.test(lines[i + 1] ?? "")) {
      const items = [formatLine(line.replace(/^1\.\s+/, ""))];
      while (i + 1 < lines.length) {
        const next = lines[i + 1]!.match(/^(\d+)\.\s+(\S.*)$/);
        if (!next || next[1] !== String(items.length + 1)) break;
        items.push(formatLine(next[2]!));
        i++;
      }
      blocks.push({ tag: "ol", lines: items });
      continue;
    }

    const heading = /^\d{1,3}[.)]\s*[A-Z]/.test(line) && line.length <= 120 && !/[.!?]$/.test(line);
    blocks.push({ tag: "p", line: heading ? { bold: line, text: "" } : formatLine(line) });
  }
  return blocks;
}

export async function copyEmailBody(text: string, html: string) {
  if (html && typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function") {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        "text/plain": new Blob([text], { type: "text/plain" }),
        "text/html": new Blob([html], { type: "text/html" }),
      })]);
      return "languageTools.copied";
    } catch {
      // 部分浏览器允许写入文本，但会拒绝 HTML。
    }
  }
  await navigator.clipboard.writeText(text);
  return "languageTools.copiedPlain";
}
