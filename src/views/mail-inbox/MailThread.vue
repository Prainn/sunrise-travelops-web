<template>
  <div class="mail-thread flex min-h-0 min-w-0 flex-1 flex-col">
    <header class="mail-thread__header flex shrink-0 flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <h2 class="m-0 min-w-0 text-lg font-600 leading-snug">
          <InboxSearchText v-if="detail.subject" :text="detail.subject" :keyword="keyword" />
          <template v-else>
            {{ $t("mail.noSubject") }}
          </template>
        </h2>
        <el-tag
          v-if="detail.archived"
          type="info"
          size="small"
          class="shrink-0"
        >
          {{ $t("mail.archiveStatuses.archived") }}
        </el-tag>
      </div>
      <InboxMatchNavigation :index="matchIndex" :total="matchKeys.length" @select="selectMatch" />
      <div class="flex shrink-0 items-center gap-2">
        <el-tooltip
          v-if="canBlock && !blockCandidates.length"
          :content="$t('mail.block.noCandidate')"
          placement="top"
        >
          <span>
            <el-button
              size="small"
              type="danger"
              plain
              disabled
            >
              {{ $t("mail.block.action") }}
            </el-button>
          </span>
        </el-tooltip>
        <el-button
          v-else-if="canBlock"
          size="small"
          type="danger"
          plain
          :disabled="busy || archiving"
          @click="openBlockDialog"
        >
          {{ $t("mail.block.action") }}
        </el-button>
        <el-button
          v-if="detail.canArchive"
          size="small"
          :type="detail.archived ? 'primary' : 'default'"
          :plain="detail.archived"
          :loading="archiving"
          :disabled="busy || archiving"
          @click="handleToggleArchive"
        >
          {{ $t(detail.archived ? "mail.restoreThread" : "mail.archiveThread") }}
        </el-button>
      </div>
    </header>
    <div ref="reader" class="mail-thread__messages min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <article
        v-for="message in detail.messages"
        :key="message.id"
        class="mail-message"
        :class="{ 'is-expanded': isExpanded(message.id) }"
      >
        <SectionCard
          v-for="quote in message.quotedHistory"
          :id="'mail-' + quoteKey(quote)"
          :key="quoteKey(quote)"
          padding="none"
          class="mb-[10px]"
          :class="{ 'is-search-target': searchTarget === quoteKey(quote) }"
        >
          <div class="mail-message__header" :class="{ 'is-collapsed': !isQuoteExpanded(quote) }">
            <button
              type="button"
              class="mail-message__toggle"
              :aria-expanded="isQuoteExpanded(quote)"
              @click="toggleMessage(quoteKey(quote))"
            >
              <span class="mail-message__sender-row">
                <el-icon class="mail-message__chevron" :class="{ 'is-open': isQuoteExpanded(quote) }" aria-hidden="true">
                  <ArrowRight />
                </el-icon>
                <span class="mail-message__sender" :title="quote.sender"><InboxSearchText :text="quote.sender" :keyword="keyword" /></span>
              </span>
              <span v-if="!isQuoteExpanded(quote)" class="mail-message__snippet"><InboxSearchText :text="messageSnippet(quote)" :keyword="keyword" /></span>
            </button>
            <div class="mail-message__meta">
              <div class="mail-message__meta-row">
                <el-button
                  v-if="detail.canDeleteMessage"
                  link
                  type="danger"
                  size="small"
                  :disabled="busy || archiving"
                  @click="handleDelete(quote.sourceMessageId, quote.subject || quote.sender, quote.position)"
                >
                  {{ $t("common.delete") }}
                </el-button>
                <el-tag type="info" size="small">
                  {{ $t("mail.quotedMessage") }}
                </el-tag>
              </div>
              <span class="text-[12px] text-muted tabular-nums">{{ quote.sentAt }}</span>
            </div>
          </div>
          <div v-if="isQuoteExpanded(quote)" class="mail-message__body">
            <dl v-if="quote.to || quote.cc || quote.subject" class="mail-headers">
              <template v-if="quote.to">
                <dt>{{ $t("mail.to") }}</dt>
                <dd>{{ quote.to }}</dd>
              </template>
              <template v-if="quote.cc">
                <dt>{{ $t("mail.cc") }}</dt>
                <dd>{{ quote.cc }}</dd>
              </template>
              <template v-if="quote.subject">
                <dt>{{ $t("mail.subject") }}</dt>
                <dd><InboxSearchText :text="quote.subject" :keyword="keyword" /></dd>
              </template>
            </dl>
            <MailDeferredBody
              v-if="quote.bodyDeferred"
              :key="bodyKey(quoteKey(quote))"
              :keyword="keyword"
              :load="() => loadBody(quote.sourceMessageId, quote.position)"
              @ready="revealMatch(quoteKey(quote), $event)"
            />
            <div v-else class="whitespace-pre-wrap break-words" data-mail-text>
              <InboxSearchText v-if="quote.body" :text="quote.body" :keyword="keyword" />
              <template v-else>
                {{ $t("mail.noBody") }}
              </template>
            </div>
          </div>
        </SectionCard>
        <SectionCard
          :id="'mail-' + message.id"
          padding="none"
          class="mail-message__card"
          :class="{ 'mail-original': message.id === selected, 'is-search-target': searchTarget === message.id }"
        >
          <div class="mail-message__header" :class="{ 'is-collapsed': !isExpanded(message.id) }">
            <button
              type="button"
              class="mail-message__toggle"
              :aria-expanded="isExpanded(message.id)"
              @click="toggleMessage(message.id)"
            >
              <span class="mail-message__sender-row">
                <el-icon class="mail-message__chevron" :class="{ 'is-open': isExpanded(message.id) }" aria-hidden="true">
                  <ArrowRight />
                </el-icon>
                <span
                  v-if="message.attachments.length"
                  class="mail-message__clip"
                  :title="$t('mail.attachmentCount', { count: message.attachments.length })"
                >
                  <el-icon aria-hidden="true">
                    <Paperclip />
                  </el-icon>
                  <span class="sr-only">{{ $t("mail.attachmentCount", { count: message.attachments.length }) }}</span>
                </span>
                <NameAvatar :name="message.sender.name || message.sender.email" />
                <span class="mail-message__sender" :title="formatAddress(message.sender)">
                  <InboxSearchText :text="formatAddress(message.sender)" :keyword="keyword" />
                </span>
              </span>
              <span v-if="isExpanded(message.id)" class="mail-message__recipients">
                {{ $t("mail.to") }}: {{ message.recipients.map(formatAddress).join(", ") }}
              </span>
              <span v-else class="mail-message__snippet">
                <InboxSearchText :text="messageSnippet(message)" :keyword="keyword" />
              </span>
            </button>
            <div class="mail-message__meta">
              <div class="mail-message__meta-row">
                <el-button
                  v-if="detail.canDeleteMessage && (message.state === 'received' || message.state === 'sent')"
                  link
                  type="danger"
                  size="small"
                  :disabled="busy || archiving"
                  @click="handleDelete(message.id, message.subject || formatAddress(message.sender))"
                >
                  {{ $t("common.delete") }}
                </el-button>
                <el-button
                  v-if="detail.canReply && (message.state === 'received' || message.state === 'sent')
                    && (message.id === latestId || isExpanded(message.id))"
                  size="small"
                  type="primary"
                  plain
                  :disabled="busy || archiving || !message.internetId"
                  @click="handleReply(message.id)"
                >
                  <svg
                    class="mr-[4px] shrink-0"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m9 5-6 6 6 6M3 11h10c5 0 7 3 7 8" />
                  </svg>
                  {{ $t("whatsapp.reply") }}
                </el-button>
                <el-button
                  v-if="['draft', 'failed'].includes(message.state) && detail.canReply"
                  size="small"
                  :disabled="busy || archiving"
                  @click="editReply(message)"
                >
                  {{ $t("mail.editDraft") }}
                </el-button>
                <el-tag size="small">
                  {{ $t("mail.states." + message.state) }}
                </el-tag>
              </div>
              <time class="text-[12px] text-muted tabular-nums" :datetime="message.occurredAt">
                <span class="sr-only">{{ $t("mail.time") }}</span>
                {{ formatShanghaiDateTime(message.occurredAt) }}
              </time>
            </div>
          </div>
          <div v-if="isExpanded(message.id)" class="mail-message__body">
            <dl
              v-if="(message.subject && message.subject !== detail.subject) || message.cc.length"
              class="mail-headers"
            >
              <template v-if="message.subject && message.subject !== detail.subject">
                <dt>{{ $t("mail.subject") }}</dt>
                <dd><InboxSearchText :text="message.subject" :keyword="keyword" /></dd>
              </template>
              <template v-if="message.cc.length">
                <dt>{{ $t("mail.cc") }}</dt>
                <dd>{{ message.cc.map(formatAddress).join(", ") }}</dd>
              </template>
            </dl>
            <div v-if="message.attachments.length" class="mail-message__attachments">
              <div v-for="file in message.attachments" :key="file.id" class="mail-message__attachment">
                <el-button
                  link
                  type="primary"
                  :loading="downloadingIds.has(file.id)"
                  :disabled="!file.available || downloadingIds.has(file.id)"
                  @click="handleDownload(file.id)"
                >
                  <el-icon class="mr-[4px]" aria-hidden="true">
                    <Paperclip />
                  </el-icon>
                  <span>{{ file.fileName }} ({{ formatFileSize(file.sizeBytes) }})</span>
                </el-button>
                <span v-if="!file.available" class="text-[12px] text-muted">{{ $t("mail.archiving") }}</span>
              </div>
            </div>
            <MailDeferredBody
              v-if="message.bodyDeferred"
              :key="bodyKey(message.id)"
              class="my-3"
              :keyword="keyword"
              :load="() => loadBody(message.id, 'current')"
              @ready="revealMatch(message.id, $event)"
            />
            <MailFormattedBody
              v-else-if="message.replyContent?.length"
              :key="bodyKey(message.id)"
              :content="message.replyContent"
              :keyword="keyword"
              class="my-3"
              @ready="revealMatch(message.id, $event)"
            />
            <div v-else class="whitespace-pre-wrap break-words my-3" data-mail-text>
              <InboxSearchText :text="message.body" :keyword="keyword" />
            </div>
            <MailSignature v-if="message.signatureCard" :card="message.signatureCard" class="mt-[20px] mb-3" />
            <div v-else-if="message.signature" class="whitespace-pre-line mt-[20px] mb-3">
              {{ message.signature }}
            </div>
            <details
              v-if="message.hasOriginal"
              class="my-3"
              @toggle="toggleOriginal(message.id, $event)"
            >
              <summary class="w-fit cursor-pointer text-sm text-primary">
                {{ $t("mail.fullBody") }}
              </summary>
              <MailDeferredBody
                v-if="expandedOriginals.has(message.id)"
                :key="detail.version"
                class="mt-2"
                :keyword="keyword"
                :load="() => loadBody(message.id, 'original')"
              />
            </details>
            <el-alert
              v-if="message.state === 'unknown'"
              type="warning"
              :closable="false"
              :title="$t('mail.checkSent')"
            />
          </div>
        </SectionCard>
      </article>
    </div>
    <MailReply
      v-if="replyVisible && draft"
      :key="draft.id"
      v-model="replyVisible"
      :initial="draft"
      :mailbox="detail.mailbox"
      :customer-label="detail.customerName || detail.customerEmail"
      :signature="detail.signature"
      :send-blocked-reason="detail.sendBlockedReason"
      @updated="emit('refresh')"
      @deleted="emit('deleted', detail.id, detail.messages.length === 1 && detail.messages[0]?.id === draft?.id)"
    />
    <MailBlockSenderDialog
      v-if="canBlock"
      v-model="blockDialogVisible"
      :detail="detail"
      :candidates="blockCandidates"
      @blocked="handleBlocked"
      @conflict="emit('block-conflict', $event)"
      @missing="emit('archive-missing', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import NameAvatar from "@/components/NameAvatar/index.vue";
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from "vue";
import { ArrowRight, Paperclip } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import SectionCard from "@/components/SectionCard/index.vue";
import { mailService } from "@/services/mail.service";
import { websiteErrorMessage } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type {
  MailAddress,
  MailArchiveResult,
  MailBlockSenderResult,
  MailDetail,
  MailBody,
  MailBodyPart,
  MailMessage,
  MailQuotedTurn,
} from "@/types/mail";
import { formatFileSize, formatShanghaiDateTime } from "@/utils/format";
import { hasUserPermission } from "@/utils/permission";
import { recordClientOperation } from "@/utils/client-operation-log";
import { triggerSignedDownload } from "@/utils/signed-download";
import { extractBlockCandidates } from "./mail-blacklist";
import MailBlockSenderDialog from "./MailBlockSenderDialog.vue";
import InboxMatchNavigation from "@/components/InboxSearchText/InboxMatchNavigation.vue";
import InboxSearchText from "@/components/InboxSearchText/index.vue";
import MailDeferredBody from "./MailDeferredBody.vue";
import MailSignature from "./MailSignature.vue";

const MailFormattedBody = defineAsyncComponent(() => import("./MailFormattedBody.vue"));
const MailReply = defineAsyncComponent(() => import("./MailReply.vue"));
const props = withDefaults(defineProps<{
  detail: MailDetail;
  keyword?: string;
  selected?: string;
  ownMailboxes?: string[];
}>(), {
  selected: undefined,
  ownMailboxes: () => [],
});
const emit = defineEmits<{
  refresh: [];
  deleted: [thread: string, empty: boolean];
  archived: [result: MailArchiveResult];
  "archive-conflict": [thread: string];
  "archive-missing": [thread: string];
  blocked: [result: MailBlockSenderResult, inboundMessageIds: string[]];
  "block-conflict": [thread: string];
}>();
const { t } = useI18n();
const user = useUserStore();
const busy = ref(false);
const archiving = ref(false);
const blockDialogVisible = ref(false);
const downloadingIds = ref(new Set<string>());
const replyVisible = ref(false);
const draft = ref<MailMessage>();
const reader = ref<HTMLElement>();
const canBlock = computed(() =>
  hasUserPermission(user.userInfo, "mail:thread:list") &&
  hasUserPermission(user.userInfo, "mail:message:delete") &&
  props.detail.canDeleteMessage,
);
const blockCandidates = computed(() => extractBlockCandidates(props.detail, props.ownMailboxes));
const latestId = computed(() => {
  const messages = props.detail.messages;
  return messages.findLast(message => message.state === "received" || message.state === "sent")?.id ?? messages.at(-1)?.id;
});
const matchKeys = computed(() => {
  if (!props.keyword || props.selected) return [];
  return (props.detail.searchMatches ?? []).map(match => match.quotePosition === undefined
    ? match.sourceMessageId
    : quoteKey({ sourceMessageId: match.sourceMessageId, position: match.quotePosition }));
});
// Keep the same card selected when a poll inserts or removes an earlier result.
const activeMatch = ref(matchKeys.value[0]);
const matchIndex = computed(() => matchKeys.value.indexOf(activeMatch.value ?? ""));
const searchTarget = computed(() => matchKeys.value[matchIndex.value]);
let pendingMatch = searchTarget.value;
const revealRequest = ref(0);
const expansionOverrides = ref(new Map<string, boolean>());
const expandedOriginals = ref(new Set<string>());
const bodyRequests = new Map<string, Promise<MailBody>>();

watch(() => props.detail.version, () => bodyRequests.clear());

// An already open formatted message must report fresh bounds on an explicit jump.
function bodyKey(id: string) {
  return props.detail.version + "/" + (id === searchTarget.value ? revealRequest.value : 0);
}

async function selectMatch(index: number) {
  const id = matchKeys.value[index];
  if (!id) return;
  activeMatch.value = id;
  expansionOverrides.value.delete(id);
  pendingMatch = id;
  revealRequest.value++;
  await nextTick();
  if (id !== pendingMatch || id !== searchTarget.value) return;
  scrollToMessage(id);
  revealMatch(id);
}

watch(matchKeys, (keys) => {
  if (activeMatch.value && keys.includes(activeMatch.value)) return;
  pendingMatch = undefined;
  activeMatch.value = keys[0];
  if (keys.length) void selectMatch(0);
});

function loadBody(source: string, part: MailBodyPart) {
  const key = `${source}/${part}`;
  const existing = bodyRequests.get(key);
  if (existing) return existing;
  const request = mailService.messageBody(props.detail.id, source, part).catch(error => {
    if (bodyRequests.get(key) === request) bodyRequests.delete(key);
    throw error;
  });
  bodyRequests.set(key, request);
  return request;
}

function toggleOriginal(id: string, event: Event) {
  if ((event.currentTarget as HTMLDetailsElement).open) expandedOriginals.value.add(id);
  else expandedOriginals.value.delete(id);
}

function isExpanded(id: string) {
  return expansionOverrides.value.get(id) ?? (id === (searchTarget.value ?? latestId.value) || id === props.selected);
}

function quoteKey(quote: Pick<MailQuotedTurn, "sourceMessageId" | "position">) {
  return `${quote.sourceMessageId}-${quote.position}`;
}

function isQuoteExpanded(quote: Pick<MailQuotedTurn, "sourceMessageId" | "position">) {
  return isExpanded(quoteKey(quote));
}

async function handleToggleArchive() {
  if (!props.detail.canArchive || busy.value || archiving.value) return;
  const { id, version, archived } = props.detail;
  archiving.value = true;
  try {
    const result = await mailService.setArchived(id, { version, archived: !archived });
    ElMessage.success(t(result.archived ? "mail.threadArchived" : "mail.threadRestored"));
    emit("archived", result);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
    if (cause instanceof ApiError) {
      if (cause.status === 409) emit("archive-conflict", id);
      else if (cause.status === 404) emit("archive-missing", id);
    }
  } finally {
    archiving.value = false;
  }
}

async function handleDelete(messageId: string, label: string, quotePosition?: number) {
  if (busy.value || archiving.value) return;
  const { id: threadId, version } = props.detail;
  busy.value = true;
  try {
    await ElMessageBox.confirm(t("mail.deleteLocalConfirm", { label }), t("mail.deleteLocalTitle"), {
      type: "warning",
      confirmButtonType: "danger",
      confirmButtonText: t("common.delete"),
      cancelButtonText: t("common.cancel"),
    });
    const current = props.detail;
    if (current.id !== threadId) return;
    const { empty } = await mailService.deleteMessage(threadId, messageId, version, quotePosition);
    ElMessage.success(t("mail.deletedLocally"));
    emit("deleted", current.id, empty);
  } catch (cause) {
    if (cause !== "cancel" && cause !== "close") {
      ElMessage.error(websiteErrorMessage(cause));
      if (cause instanceof ApiError && [404, 409].includes(cause.status ?? 0)) {
        emit("refresh");
      }
    }
  } finally {
    busy.value = false;
  }
}

function toggleMessage(id: string) {
  pendingMatch = undefined;
  expandedOriginals.value.delete(id);
  expansionOverrides.value.set(id, !isExpanded(id));
}

function formatAddress(address: MailAddress) {
  return address.name ? `${address.name} <${address.email}>` : address.email;
}

function messageSnippet({ body, bodyDeferred }: Pick<MailQuotedTurn, "body" | "bodyDeferred">) {
  if (bodyDeferred) return body || t("mail.noBody");
  const text = body.replace(/\s+/g, " ").trim();
  if (!text) return t("mail.noBody");
  const prefix = Array.from(text.slice(0, 321));
  return prefix.length > 160 ? prefix.slice(0, 160).join("").trimEnd() + "…" : text;
}

function scrollToMessage(id?: string, showPrevious = false) {
  const container = reader.value;
  const card = id && document.getElementById("mail-" + id);
  if (!container || !card) return;
  const offset = card.getBoundingClientRect().top - container.getBoundingClientRect().top;
  if (offset < 0 || offset + card.offsetHeight > container.clientHeight) {
    // Keep a few collapsed replies in view when opening the latest message.
    container.scrollTop += offset - (showPrevious ? container.clientHeight / 4 : 0);
  }
}

function revealMatch(id: string, formattedTop?: number) {
  const container = reader.value;
  if (!container || id !== pendingMatch || id !== searchTarget.value) return;
  const top = formattedTop ?? document.getElementById("mail-" + id)
    ?.querySelector("[data-mail-text] mark")?.getBoundingClientRect().top;
  if (top === undefined) return;
  pendingMatch = undefined;
  const offset = top - container.getBoundingClientRect().top;
  container.scrollTop += offset - container.clientHeight / 3;
}

onMounted(() => {
  scrollToMessage(props.selected || searchTarget.value || latestId.value, !props.selected && !searchTarget.value);
  if (searchTarget.value) revealMatch(searchTarget.value);
});

watch(() => props.detail.id, () => {
  expansionOverrides.value.clear();
  blockDialogVisible.value = false;
});

function openBlockDialog() {
  if (!canBlock.value || !blockCandidates.value.length) return;
  blockDialogVisible.value = true;
}

function handleBlocked(result: MailBlockSenderResult, inboundMessageIds: string[]) {
  replyVisible.value = false;
  draft.value = undefined;
  emit("blocked", result, inboundMessageIds);
}

watch(() => props.selected, (id) => {
  pendingMatch = undefined;
  if (id) expansionOverrides.value.delete(id);
  scrollToMessage(id);
}, { flush: "post" });

async function handleDownload(file: string) {
  if (downloadingIds.value.has(file)) return;
  downloadingIds.value = new Set(downloadingIds.value).add(file);
  try {
    const { url } = await mailService.download(props.detail.id, file);
    triggerSignedDownload(url);
    recordClientOperation({ page: "MailInbox", action: "download", result: "unknown", recordId: file });
  } catch (error) {
    recordClientOperation({ page: "MailInbox", action: "download", result: "failure", recordId: file });
    ElMessage.error(websiteErrorMessage(error));
  }
  finally {
    const next = new Set(downloadingIds.value);
    next.delete(file);
    downloadingIds.value = next;
  }
}

function editReply(message: MailMessage) {
  draft.value = message;
  replyVisible.value = true;
}

async function handleReply(source: string) {
  if (busy.value || archiving.value) return;
  busy.value = true;
  try {
    const message = await mailService.openDraft(props.detail.id, source);
    if (["draft", "failed"].includes(message.state)) editReply(message);
    else { ElMessage.info(t("mail.checkSent")); emit("refresh"); }
  } catch (error) { ElMessage.error(websiteErrorMessage(error)); }
  finally { busy.value = false; }
}
</script>

<style scoped lang="scss">
.is-search-target {
  outline: 2px solid var(--el-color-primary-light-5);
  outline-offset: -2px;
}

.mail-thread {
  overflow-wrap: anywhere;
}

.mail-thread__header {
  padding: var(--section-padding);
  border-block-end: 1px solid var(--divider-color);
}

.mail-thread__messages {
  padding: var(--section-padding);
}

.mail-message {
  margin-block-end: 10px;

  &.is-expanded {
    margin-block-end: 14px;
  }

  &:last-child {
    margin-block-end: 0;
  }
}

.mail-original {
  outline: 2px solid var(--el-color-primary);
}

.mail-message__header {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: flex-start;
  justify-content: space-between;
  padding: 12px var(--section-padding);
  border-block-end: 1px solid var(--divider-color);

  &.is-collapsed {
    position: relative;
    flex-wrap: nowrap;
    align-items: center;
    padding: 10px 14px;
    border: 0;
    border-radius: var(--card-radius);

    &:hover {
      background: var(--surface-hover);
    }

    .mail-message__toggle {
      flex-basis: 0;

      &::after {
        position: absolute;
        inset: 0;
        content: "";
      }
    }

    .el-button {
      position: relative;
    }
  }
}

.mail-message__toggle {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 0;
  color: inherit;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 4px;

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }
}

.mail-message__sender-row {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}

.mail-message__chevron {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  transition: rotate 0.2s;

  &.is-open {
    rotate: 90deg;
  }
}

.mail-message__sender {
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  color: var(--el-text-color-primary);
  white-space: nowrap;
}

.mail-message__snippet {
  overflow: hidden;
  text-overflow: ellipsis;
  padding-inline-start: 19px;
  font-size: 13px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.mail-message__recipients {
  padding-inline-start: 19px;
  font-size: 12px;
  line-height: 18px;
  color: var(--el-text-color-secondary);
  overflow-wrap: anywhere;
}

.mail-message__meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
  margin-inline-start: auto;
}

.mail-message__meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  justify-content: flex-end;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}

.mail-message__clip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  color: var(--el-text-color-secondary);
}

.mail-message__body {
  padding: var(--section-padding);
}

.mail-message__attachments {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-block-end: 12px;
}

.mail-message__attachment {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 4px 10px;
  background: var(--surface-muted);
  border: 1px solid var(--card-border);
  border-radius: var(--control-radius);
}

.mail-headers {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 14px;
  margin: 0 0 12px;
  font-size: 13px;

  dt {
    color: var(--el-text-color-secondary);
  }

  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mail-message__chevron {
    transition: none;
  }
}
</style>
