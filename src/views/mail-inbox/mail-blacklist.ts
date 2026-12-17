import type { MailDetail, MailReadingMessage } from "@/types/mail";

function normalizeEmail(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/**
 * 提取会话中可拉黑的外部实收来信，按收件时间倒序排列（默认选第一项即最近一封）。
 * 仅读取实际来信的 sender.email，排除本方邮箱、Reply-To、抄送及历史引用。
 *
 * @param detail - 邮件会话详情。
 * @param ownMailboxes - 当前系统已知本方接入邮箱列表。
 * @returns 可选外部来信数组（最新在前）。
 */
export function extractBlockCandidates(
  detail: Pick<MailDetail, "mailbox" | "messages">,
  ownMailboxes: readonly string[] = [],
): MailReadingMessage[] {
  const excluded = new Set<string>();
  const currentMailbox = normalizeEmail(detail.mailbox);
  if (currentMailbox) excluded.add(currentMailbox);
  for (const address of ownMailboxes) {
    const normalized = normalizeEmail(address);
    if (normalized) excluded.add(normalized);
  }

  const eligible = detail.messages
    .map((message, index) => ({ message, index }))
    .filter(({ message }) => {
      if (message.direction !== "inbound" || message.state !== "received") return false;
      const senderEmail = normalizeEmail(message.sender?.email);
      return Boolean(senderEmail) && !excluded.has(senderEmail);
    });

  eligible.sort((left, right) => {
    const diff = Date.parse(right.message.occurredAt) - Date.parse(left.message.occurredAt);
    return diff || right.index - left.index;
  });

  return eligible.map((item) => item.message);
}

/** 判断候选中是否存在多位不同的外部发件地址。 */
export function hasMultipleBlockSenders(candidates: readonly Pick<MailReadingMessage, "sender">[]): boolean {
  const unique = new Set<string>();
  for (const message of candidates) {
    const email = normalizeEmail(message.sender?.email);
    if (email) unique.add(email);
    if (unique.size > 1) return true;
  }
  return false;
}
