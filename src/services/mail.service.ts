import { batchForm } from "./batch-upload";
import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type {
  MailArchiveResult,
  MailArchiveStatus,
  MailBlacklistItem,
  MailBlacklistQuery,
  MailBlockSenderInput,
  MailBlockSenderResult,
  MailboxOptions,
  MailBody,
  MailBodyPart,
  MailDetail,
  MailDraftInput,
  MailIntegrationStatus,
  MailMessage,
  MailThread,
  MailView,
} from "@/types/mail";
import type { MailRuntime, MailRuntimeInput } from "@/types/integration";
import type {
  InboxBusinessCandidate,
  InboxBusinessCandidateQuery,
  InboxBusinessLinkInput,
  InboxBusinessLinkResult,
  InboxCustomerNotes,
  InboxCustomerNotesInput,
  WebsiteInquiryInput,
} from "@/types/website";
import type { WebsiteOwnerOption } from "./website.service";
import { whatsappInquiryInput } from "./whatsapp.service";

const threadUrl = (id: string) => `/mail/threads/${encodeURIComponent(id)}`;
const draftUrl = (id: string, draft: string) => `${threadUrl(id)}/drafts/${encodeURIComponent(draft)}`;
const action = { userAction: true };
const noStore = { cache: "no-store" as const };
export const mailService = {
  integration() { return request.get<MailIntegrationStatus>("/mail/integration", noStore); },
  updateRuntime(input: MailRuntimeInput) {
    return request.put<MailRuntime>("/mail/integration/runtime", input, action);
  },
  summary() { return request.get<{ unreadCount: number }>("/mail/summary", noStore); },
  mailboxes() { return request.get<MailboxOptions>("/mail/mailboxes"); },
  list(query: {
    page: number;
    pageSize: number;
    keyword?: string;
    view?: MailView;
    mailbox?: string;
    archiveStatus?: MailArchiveStatus;
  }) {
    return request.get<PageResult<MailThread>>("/mail/threads", { params: query, ...noStore });
  },
  detail(id: string, keyword?: string) {
    return request.get<MailDetail>(threadUrl(id), { ...noStore, params: { keyword } });
  },
  messageBody(id: string, source: string, part: MailBodyPart) {
    const params = typeof part === "number" ? { part: "quote", quotePosition: part } : { part };
    return request.get<MailBody>(`${threadUrl(id)}/messages/${encodeURIComponent(source)}/body`, { params, ...noStore });
  },
  setArchived(id: string, input: { version: number; archived: boolean }) {
    return request.put<MailArchiveResult>(`${threadUrl(id)}/archive`, input, action);
  },
  read(id: string, messageIds: string[]) { return request.post(`${threadUrl(id)}/read`, { messageIds }); },
  owners() { return request.get<WebsiteOwnerOption[]>("/mail/owners"); },
  assign(id: string, input: { version: number; ownerId: string; reason: string }) {
    return request.post<MailThread>(`${threadUrl(id)}/assign`, input, action);
  },
  customerNotes(id: string, source: string) {
    return request.get<InboxCustomerNotes>(`${threadUrl(id)}/messages/${encodeURIComponent(source)}/customer-notes`, { cache: "no-store" });
  },
  saveCustomerNotes(id: string, source: string, notes: InboxCustomerNotesInput) {
    const { version, customerName, countryItemId, plannedDays, startDate, pax, destinations, requirements, internalRemark } = notes;
    const input = { version, customerName, countryItemId, plannedDays, startDate, pax, destinations, requirements, internalRemark };
    return request.put<InboxCustomerNotes>(`${threadUrl(id)}/messages/${encodeURIComponent(source)}/customer-notes`, input, action);
  },
  inquiry(id: string, source: string, input: WebsiteInquiryInput, version: number) {
    return request.post<{ inquiryId: string; created: boolean }>(
      `${threadUrl(id)}/messages/${encodeURIComponent(source)}/inquiry`, whatsappInquiryInput(input, version), action,
    );
  },
  businessLinkCandidates(id: string, query: InboxBusinessCandidateQuery) {
    return request.get<PageResult<InboxBusinessCandidate>>(`${threadUrl(id)}/business-links/candidates`, {
      params: {
        kind: query.kind,
        page: query.page,
        pageSize: query.pageSize,
        keyword: query.keyword?.trim() || undefined,
      },
      ...noStore,
    });
  },
  linkBusiness(id: string, input: InboxBusinessLinkInput) {
    return request.put<InboxBusinessLinkResult>(`${threadUrl(id)}/business-links`, input, action);
  },
  openDraft(id: string, source: string) {
    return request.post<MailMessage>(`${threadUrl(id)}/messages/${encodeURIComponent(source)}/reply`, undefined, action);
  },
  compose(input: Omit<MailDraftInput, "version"> & { mailbox: string }) {
    return request.post<MailMessage>("/mail/drafts", input, action);
  },
  save(id: string, draft: string, input: MailDraftInput) {
    return request.put<MailMessage>(draftUrl(id, draft), input, action);
  },
  deleteMessage(id: string, message: string, version: number, quotePosition?: number) {
    return request.delete<{ threadId: string; empty: boolean }>(
      `${threadUrl(id)}/messages/${encodeURIComponent(message)}`, { body: { version, quotePosition }, ...action },
    );
  },
  blockSender(id: string, source: string, input: MailBlockSenderInput) {
    return request.post<MailBlockSenderResult>(
      `${threadUrl(id)}/messages/${encodeURIComponent(source)}/block`,
      input,
      action,
    );
  },
  blacklist(query: MailBlacklistQuery) {
    return request.get<PageResult<MailBlacklistItem>>("/mail/blacklist", { params: { ...query }, ...noStore });
  },
  removeBlacklist(id: string) {
    return request.delete<{ id: string }>(`/mail/blacklist/${encodeURIComponent(id)}`, action);
  },
  deleteDraft(id: string, draft: string, version: number) {
    return request.delete<{ id: string }>(draftUrl(id, draft), { body: { version }, ...action });
  },
  attachVehicle(id: string, draft: string, input: { version: number; vehicleId: string; vehicleVersion: string }) {
    return request.post<MailMessage>(`${draftUrl(id, draft)}/vehicle-pdf`, input, { ...action, timeoutMs: LONG_REQUEST_TIMEOUT_MS });
  },
  attachBatch(id: string, draft: string, files: File[]) {
    return request.post<MailMessage>(`${draftUrl(id, draft)}/attachments/batch`, batchForm(files), {
      ...action, timeoutMs: LONG_REQUEST_TIMEOUT_MS,
    });
  },
  attach(id: string, draft: string, file: File) {
    const data = new FormData();
    data.append("file", file, file.name);
    return request.post<MailMessage>(`${draftUrl(id, draft)}/attachments`, data, { ...action, timeoutMs: LONG_REQUEST_TIMEOUT_MS });
  },
  remove(id: string, draft: string, file: string) {
    return request.delete<MailMessage>(`${draftUrl(id, draft)}/attachments/${encodeURIComponent(file)}`, action);
  },
  send(id: string, draft: string, version: number, asNew = false) {
    return request.post<MailMessage>(`${draftUrl(id, draft)}/send`, { version, asNew }, { ...action, timeoutMs: LONG_REQUEST_TIMEOUT_MS });
  },
  download(id: string, file: string) {
    return request.get<{ url: string }>(`${threadUrl(id)}/attachments/${encodeURIComponent(file)}/download`, action);
  },
  imagePreview(id: string, file: string, size: "thumbnail" | "large", signal: AbortSignal) {
    return request.getBlob(`${threadUrl(id)}/attachments/${encodeURIComponent(file)}/image-preview`, {
      params: { size }, cache: "no-store", timeoutMs: LONG_REQUEST_TIMEOUT_MS, signal, userAction: size === "large",
    });
  },
};
