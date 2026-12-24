import type { IntegrationActivity, MailRuntime } from "./integration";

export type MailAddress = { email: string; name?: string };
export type MailView = "all" | "unassigned" | "mine";
export type MailArchiveStatus = "unarchived" | "archived";
export interface MailArchiveResult {
  id: string;
  archived: boolean;
  version: number;
}
export interface MailboxOptions extends Pick<MailDetail, "signature" | "sendBlockedReason"> {
  mailboxes: string[];
  canSwitch: boolean;
}
export type MailState = "received" | "draft" | "preparing" | "sending" | "unknown" | "failed" | "sent";
export interface MailAttachment {
  id: string;
  fileName: string;
  sizeBytes: number;
  available: boolean;
}
export type MailReplyContent = {
  insert: string;
  attributes?: {
    bold?: true;
    italic?: true;
    underline?: true;
    strike?: true;
    color?: string;
    background?: string;
    list?: "ordered" | "bullet";
  };
}[];
export interface MailMessage {
  replyContent?: MailReplyContent | null;
  id: string;
  threadId: string;
  direction: "inbound" | "outbound";
  state: MailState;
  isRead: boolean;
  occurredAt: string;
  originalId: string | null;
  internetId: string | null;
  sender: MailAddress;
  recipients: MailAddress[];
  replyTo: MailAddress[];
  cc: MailAddress[];
  subject: string;
  body: string;
  signature: string | null;
  attachments: MailAttachment[];
  version: number;
}
export interface MailThread {
  searchSnippet?: string | null;
  id: string;
  mailbox: string;
  subject: string;
  customerEmail: string;
  customerName: string;
  lastAt: string;
  unreadCount: number;
  ownerId: string | null;
  ownerName: string | null;
  inquiryId: string | null;
  sourceMessageId: string | null;
  assignmentLocked?: boolean;
  archived: boolean;
  version: number;
}
export type MailBodyPart = "current" | "original" | number;
export type MailBody = Pick<MailMessage, "body" | "replyContent">;
export interface MailQuotedTurn {
  bodyDeferred?: true;
  sourceMessageId: string;
  position: number;
  sender: string;
  sentAt: string;
  to: string | null;
  cc: string | null;
  subject: string | null;
  body: string;
}
export interface MailReadingMessage extends MailMessage {
  signatureCard?: MailSignatureCard;
  bodyDeferred?: true;
  hasOriginal: boolean;
  quotedHistory: MailQuotedTurn[];
}
export interface MailSignatureCard {
  logoUrl: string;
  name: string;
  role: string;
  brand: string;
  description: string;
  contacts: { icon: "whatsapp" | "email" | "website"; iconUrl: string; label: string; href: string }[];
  footer: string;
}
export interface MailDetail extends MailThread {
  firstMatch?: { sourceMessageId: string; quotePosition?: number } | null;
  canArchive: boolean;
  canDeleteMessage: boolean;
  messages: MailReadingMessage[];
  assignments: { actor: string; previousOwner: string | null; owner: string; reason: string; at: string }[];
  canReply: boolean;
  sendBlockedReason: "send_paused" | "not_configured" | null;
  canAssign: boolean;
  assignmentBlockedReason: "permission" | "locked" | "sending" | "send_unknown" | "inquiry_permission" | "inquiry_archived" | "inquiry_lost" | "inquiry_transfer" | null;
  canCreateInquiry: boolean;
  canUpdateCustomer: boolean;
  canCreateLedger: boolean;
  canLinkInquiry?: boolean;
  canLinkLedger?: boolean;
  ledger: { id: string; orderNo: string } | null;
  signature: MailSignatureCard | null;
}
export interface MailIntegrationStatus {
  runtime: MailRuntime;
  staleAfterSeconds: number;
  mailboxes: { mailbox: string; inbox: IntegrationActivity; sent: IntegrationActivity }[];
}
export interface MailDraftInput {
  replyContent: MailReplyContent | null;
  version: number;
  to: string[];
  cc: string[];
  subject: string;
  body: string;
}

export interface MailBlockSenderInput {
  version: number;
  sender: string;
}

export interface MailBlockSenderResult {
  id: string;
  threadId: string;
  mailbox: string;
  sender: string;
}

export interface MailBlacklistItem {
  id: string;
  sender: string;
  blockedAt: string;
}

export interface MailBlacklistQuery {
  mailbox: string;
  page: number;
  pageSize: number;
}
