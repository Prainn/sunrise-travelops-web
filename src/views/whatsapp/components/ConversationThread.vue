<template>
  <SectionCard
    fill
    class="whatsapp-thread"
    padding="compact"
    body-class="flex flex-col gap-[8px] min-h-0"
  >
    <template #header>
      <div class="flex items-center flex-wrap gap-[8px] min-w-0">
        <div class="flex items-center flex-wrap gap-[8px] min-w-0">
          <h3 class="m-0 max-w-full text-[16px] truncate">
            <InboxSearchText :text="detail.title" :keyword="keyword" />
          </h3>
          <el-tag
            v-if="phoneRegionLabel"
            type="info"
            effect="plain"
            size="small"
            :title="$t('whatsapp.phoneRegion')"
          >
            {{ phoneRegionLabel }}
          </el-tag>
        </div>
        <el-tag :type="STATE_TAG_TYPES[detail.state]">
          {{ $t(`whatsapp.states.${detail.state}`) }}
        </el-tag>
        <el-tag
          v-if="hasMessagingRisk(detail.phone)"
          type="warning"
          :title="$t('whatsapp.messagingRiskHint')"
        >
          {{ $t("whatsapp.messagingRisk") }}
        </el-tag>
        <InboxMatchNavigation
          :index="navigation.index.value"
          :total="navigation.matches.value.length"
          @select="handleSelectMatch"
        />
      </div>
    </template>
    <el-alert
      v-if="access.isReadOnly"
      type="warning"
      :closable="false"
      show-icon
      :title="$t('whatsapp.archivedHint')"
    >
      <el-button
        v-if="access.currentConversationId"
        link
        type="primary"
        @click="emit('open-conversation', access.currentConversationId)"
      >
        {{ $t("whatsapp.viewCurrent") }}
      </el-button>
    </el-alert>
    <div
      ref="scrollRef"
      class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-[20px] px-[4px] pt-[4px] pb-[12px]"
      tabindex="-1"
      @scroll.passive="handleScroll"
    >
      <div v-if="navigation.hasOlder.value" class="text-center">
        <el-button
          link
          type="primary"
          :loading="olderLoading || navigation.isBusy.value"
          @click="handleLoadOlder"
        >
          {{ $t("whatsapp.loadOlder") }}
        </el-button>
      </div>
      <FeedbackState v-if="!messages.length && !pending.length" :title="$t('whatsapp.noMessage')" />
      <div
        v-for="message in visibleMessages"
        :key="message.id"
        class="whatsapp-message"
        :class="[message.direction === 'inbound' ? 'whatsapp-message--inbound' : 'whatsapp-message--outbound',
                 { 'is-search-target': message.id === navigation.matches.value[navigation.index.value]?.id }]"
        :data-message-id="message.id"
        tabindex="-1"
      >
        <div v-if="message.direction === 'outbound'" class="text-[12px] text-muted">
          {{ sourceLabel(message) }}
        </div>
        <div class="flex items-center gap-[6px] min-w-0 max-w-full" :class="message.direction === 'outbound' ? 'flex-row-reverse' : ''">
          <div class="whatsapp-message__bubble min-w-0" :class="{ 'is-reaction': message.presentation?.interaction === 'reaction', 'has-reactions': message.presentation?.reactions.length }">
            <ReplyPreview
              v-if="messageReply(message)"
              class="mb-[6px]"
              :reply="messageReply(message)!"
              jumpable
              :is-locating="quoteJump?.messageId === messageReply(message)?.id"
              @jump="handleJumpToReply"
            />
            <div v-if="message.presentation?.interaction === 'reaction'" class="text-[24px]" :title="$t('whatsapp.unlinkedReaction')">
              <span v-if="message.presentation.emoji">{{ message.presentation.emoji }}</span>
              <span v-else class="text-muted" :title="$t('whatsapp.unknownReaction')">◌</span>
            </div>
            <template v-else>
              <OssMediaPreview
                v-if="isMediaMessage(message)"
                :class="{ 'mb-[4px]': message.presentation?.text ?? message.text }"
                :resource="messageMedia(message)"
                :kind="message.kind === 'sticker' ? 'sticker' : 'image'"
              />
              <button
                v-if="messageDocument(message)"
                type="button"
                class="whatsapp-message__document"
                :aria-label="$t('whatsapp.documentPreview.open', { name: messageDocument(message)!.fileName })"
                :title="$t('whatsapp.documentPreview.open', { name: messageDocument(message)!.fileName })"
                @click="openPreview(message)"
              >
                <DocumentCard :file-name="messageDocument(message)!.fileName" :size-bytes="messageDocument(message)!.sizeBytes" />
              </button>
              <MessageText
                v-if="message.presentation?.text ?? message.text"
                :text="message.presentation?.text ?? message.text ?? ''"
                :keyword="keyword"
              />
              <VehiclePhotos
                v-if="vehiclePhotos(message).length"
                :name="message.text"
                :photos="vehiclePhotos(message)"
                carousel
              />
              <div
                v-if="translationState(message)?.expanded"
                class="whatsapp-message__translation"
                data-testid="whatsapp-message-translation"
              >
                <span
                  v-if="translationState(message)!.status === 'loading'"
                  class="text-[12px] text-muted"
                  role="status"
                >
                  {{ $t("whatsapp.translation.loading") }}
                </span>
                <div
                  v-else-if="translationState(message)!.status === 'ready'"
                  class="whitespace-pre-wrap break-words text-[13px] leading-[20px] text-[var(--el-text-color-secondary)]"
                  data-testid="whatsapp-message-translation-text"
                >
                  {{ translationState(message)!.translation }}
                </div>
                <div
                  v-else
                  class="flex flex-wrap items-center gap-[6px] text-[12px]"
                  role="alert"
                >
                  <span class="text-[var(--el-color-danger)] break-words">{{ translationState(message)!.errorMessage }}</span>
                  <el-button
                    v-if="translationState(message)!.retryable"
                    link
                    size="small"
                    type="primary"
                    @click="activeTranslations.retryTranslation(detail.id, message)"
                  >
                    {{ $t("common.retry") }}
                  </el-button>
                  <IconButton
                    link
                    size="small"
                    :icon="Close"
                    :label="$t('common.close')"
                    @click="activeTranslations.dismissError(message.id)"
                  />
                </div>
              </div>
              <div v-if="!messageDocument(message) && ['audio', 'video', 'document'].includes(message.kind) && attachmentSummary(message.attachment).length" class="text-[12px] text-muted">
                {{ attachmentSummary(message.attachment).join(" / ") }}
              </div>
              <div v-if="!messageDocument(message) && documentArchiveHint(message)" class="text-[12px] text-muted">
                {{ documentArchiveHint(message) }}
              </div>
            </template>
            <div class="flex items-center justify-end flex-wrap gap-[5px] mt-[4px] text-[12px] text-muted">
              <span v-if="message.presentation?.editedAt" :title="formatDateTime(message.presentation.editedAt)">{{ $t("whatsapp.edited") }}</span>
              <time :datetime="message.occurredAt" :title="formatDateTime(message.occurredAt)">{{ formatDateTime(message.occurredAt) }}</time>
              <span v-if="message.direction === 'outbound'" :class="message.status === 'read' ? 'text-[var(--el-color-primary)]' : message.status === 'failed' ? 'text-[var(--el-color-danger)]' : ''">
                <span v-if="['delivered', 'read'].includes(message.status)" aria-hidden="true">✓✓ </span>{{ $t(`whatsapp.statuses.${message.status}`) }}
              </span>
            </div>
            <div v-if="message.presentation?.reactions.length" class="whatsapp-message__reactions">
              <button
                v-for="reaction in message.presentation.reactions"
                :key="reaction.id"
                type="button"
                class="whatsapp-message__reaction"
                :class="reaction.direction === 'outbound' ? 'is-mine' : ''"
                :disabled="reaction.direction !== 'outbound' || !canReact(message)"
                :title="reaction.emoji ? $t(reaction.direction === 'outbound' ? 'whatsapp.removeReaction' : 'whatsapp.sources.customer') : $t('whatsapp.unknownReaction')"
                @click="handleReact(message, '')"
              >
                {{ reaction.emoji || '◌' }}
                <span v-if="['queued', 'sending'].includes(reaction.status)" class="absolute right-[-4px] bottom-[-4px] rounded-full bg-[var(--el-bg-color)] text-[12px]" :aria-label="$t('whatsapp.reactionPending')">◷</span>
              </button>
            </div>
          </div>
          <button
            v-if="canReact(message)"
            type="button"
            class="whatsapp-message__react"
            :aria-label="$t('whatsapp.react')"
            :title="$t('whatsapp.react')"
            @click="openReactionPicker(message, $event)"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M8 14.5c1 3 7 3 8 0" />
              <circle
                cx="9"
                cy="9"
                r=".8"
                fill="currentColor"
                stroke="none"
              />
              <circle
                cx="15"
                cy="9"
                r=".8"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </button>
          <button
            v-if="canReplyTo(message)"
            type="button"
            class="whatsapp-message__react"
            :aria-label="$t('whatsapp.reply')"
            :title="$t('whatsapp.reply')"
            @click="handleReply(message)"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            ><path d="m9 5-6 6 6 6M3 11h10c5 0 7 3 7 8" /></svg>
          </button>
          <button
            v-if="canTranslate(message)"
            type="button"
            class="whatsapp-message__react"
            :class="{ 'is-active': translationState(message)?.status === 'ready' && translationState(message)?.expanded }"
            :disabled="translationState(message)?.status === 'loading'"
            :aria-label="$t('whatsapp.translation.action')"
            :aria-expanded="translationState(message)?.status === 'ready' ? translationState(message)?.expanded : undefined"
            :title="$t('whatsapp.translation.action')"
            data-testid="whatsapp-translate-button"
            @click="handleTranslate(message)"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 7h10M9 4v3M6 7c0 3.8 2.4 6.6 5.5 7.5M12 7c-.6 3-2.8 5.6-5.5 7.5" />
              <path d="m13.5 20 3.2-8 3.3 8M14.8 17.2h4" />
            </svg>
          </button>
        </div>
        <div v-if="message.errorCode || canRetry(message) || canConfirmFailed(message)" class="flex items-center gap-[6px] text-[12px]">
          <span v-if="message.errorCode" class="text-muted">{{ message.errorCode }}</span>
          <el-button
            v-if="canRetry(message)"
            link
            type="primary"
            size="small"
            :loading="retryingIds.has(message.id)"
            @click="emit('retry', message)"
          >
            {{ $t("common.retry") }}
          </el-button>
          <el-button
            v-if="canConfirmFailed(message)"
            link
            type="primary"
            size="small"
            :loading="confirmingIds.has(message.id)"
            @click="emit('confirm-failed', message)"
          >
            {{ $t("whatsapp.confirmFailed") }}
          </el-button>
        </div>
      </div>
      <div
        v-for="item in pendingBubbles"
        :key="item.clientRequestId"
        class="whatsapp-message whatsapp-message--outbound"
      >
        <div class="whatsapp-message__bubble max-w-full box-border">
          <ReplyPreview
            v-if="item.replyTo"
            class="mb-[6px]"
            :reply="item.replyTo"
            jumpable
            :is-locating="quoteJump?.messageId === item.replyTo.id"
            @jump="handleJumpToReply"
          />
          <template v-if="item.vehicle">
            <MessageText :text="item.text" />
            <VehiclePhotos :name="item.vehicle.name" :photos="item.vehicle.photos" carousel />
          </template>
          <template v-else-if="item.batch">
            <div class="flex flex-wrap justify-end gap-[4px] max-w-[336px]">
              <template v-for="image in item.batch.images" :key="image.clientRequestId">
                <img
                  v-if="image.thumbnailUrl"
                  :src="image.thumbnailUrl"
                  :alt="image.name"
                  loading="lazy"
                  referrerpolicy="no-referrer"
                  class="block w-[80px] h-[80px] rounded-[6px] object-cover bg-[var(--el-fill-color)]"
                />
                <span v-else class="grid place-items-center box-border w-[80px] h-[80px] px-[4px] rounded-[6px] bg-[var(--el-fill-color)] text-[12px] text-muted text-center break-all">
                  {{ image.name }}
                </span>
              </template>
            </div>
            <MessageText v-if="item.text" class="mt-[6px]" :text="item.text" />
          </template>
          <template v-else-if="item.document">
            <DocumentCard :file-name="item.document.upload.fileName" :size-bytes="item.document.upload.sizeBytes" />
            <MessageText v-if="item.text" class="mt-[6px]" :text="item.text" />
          </template>
          <div v-else-if="item.reaction" class="text-[24px]" :title="$t(item.text ? 'whatsapp.react' : 'whatsapp.removeReaction')">
            {{ item.text || '◌' }}
          </div>
          <MessageText v-else :text="item.text" />
        </div>
        <div class="flex flex-wrap items-center gap-[6px] text-[12px]">
          <el-tag size="small" :type="item.state === 'rejected' ? 'danger' : item.state === 'uncertain' ? 'warning' : 'info'">
            {{ $t(`whatsapp.pendingStates.${item.state}`) }}
          </el-tag>
          <span v-if="item.error" class="text-muted">{{ item.error }}</span>
          <el-button
            v-if="item.state === 'uncertain'"
            link
            type="primary"
            size="small"
            @click="emit('resubmit', item.clientRequestId)"
          >
            {{ $t("whatsapp.resubmit") }}
          </el-button>
          <template v-if="item.state === 'rejected'">
            <el-button
              v-if="!item.reaction && !item.vehicle"
              link
              type="primary"
              size="small"
              @click="editAgain(item)"
            >
              {{ $t("whatsapp.editAgain") }}
            </el-button>
            <el-button link size="small" @click="emit('discard', item.clientRequestId)">
              {{ $t("whatsapp.discard") }}
            </el-button>
          </template>
        </div>
      </div>
      <div v-if="navigation.hasNewer.value" class="text-center">
        <el-button
          link
          type="primary"
          :loading="navigation.isBusy.value"
          @click="navigation.loadNewer"
        >
          {{ $t("whatsapp.loadNewer") }}
        </el-button>
      </div>
    </div>
    <el-popover
      :visible="Boolean(activeReactionMessage)"
      :virtual-ref="reactionTriggerRef"
      virtual-triggering
      placement="top"
      :width="260"
      @update:visible="(open) => { if (!open) closeReactionPicker(); }"
    >
      <div class="flex justify-between gap-[4px]" :aria-label="$t('whatsapp.react')">
        <button
          v-for="emoji in REACTION_EMOJIS"
          :key="emoji"
          type="button"
          class="grid place-items-center box-border w-[36px] h-[36px] shrink-0 p-0 border-0 bg-transparent cursor-pointer rounded-full text-[23px] leading-none hover:bg-[var(--el-fill-color)] focus-visible:outline-2 focus-visible:outline-[var(--el-color-primary)]"
          :aria-label="`${$t('whatsapp.react')} ${emoji}`"
          @click="activeReactionMessage && handleReact(activeReactionMessage, emoji)"
        >
          {{ emoji }}
        </button>
      </div>
    </el-popover>
    <div class="relative flex flex-col gap-[6px]">
      <div v-if="!isAtLatest || navigation.isHistory.value" class="absolute bottom-full mb-[20px] left-1/2 -translate-x-1/2 rounded-full shadow-[var(--overlay-shadow)]">
        <IconButton
          circle
          :icon="ArrowDown"
          :label="jumpToLatestLabel"
          @click="handleJumpToLatest"
        />
        <span
          v-if="detail.unreadCount > 0"
          aria-hidden="true"
          class="hidden md:inline-flex pointer-events-none absolute top-0 right-0 translate-x-1/2 justify-center min-w-[16px] px-[4px] rounded-full bg-danger text-white text-[11px] leading-[16px]"
        >{{ detail.unreadCount > 99 ? "99+" : detail.unreadCount }}</span>
      </div>
      <div class="text-[12px]" :class="replyHint.isWarning ? 'text-[var(--el-color-warning)]' : 'text-muted'">
        {{ replyHint.text }}
      </div>
      <template v-if="!access.isReadOnly">
        <div v-if="replyTo" class="flex items-center gap-[8px] p-[8px] surface-muted">
          <div class="flex-1 min-w-0">
            <div class="mb-[3px] text-[12px] text-muted">
              {{ $t('whatsapp.replyingTo') }}
            </div>
            <ReplyPreview :reply="replyTo" />
          </div>
          <IconButton
            text
            :icon="Close"
            :label="$t('whatsapp.cancelReply')"
            @click="replyTo = undefined"
          />
        </div>
        <MessageComposer
          ref="composerRef"
          v-model="draft"
          :disabled="!access.canCompose"
          :can-attach-image="access.canCompose"
          :image-full="imageDraft.isFull.value"
          :can-attach-document="canAttachDocument"
          :can-use-vehicles="canUseVehicles"
          :document-busy="documentDraft?.state === 'uploading'"
          :assistant-enabled="assistantEnabled"
          :assistant-available="assistantAvailable"
          :assistant-loaded="assistantLoaded"
          :assistant-saving="assistantSaving"
          :can-toggle-assistant="canToggleAssistant"
          :suggestion="suggestion"
          @send="handleSend"
          @images="handleImages"
          @document="handleDocument"
          @open-vehicle="vehicleOpen = true"
          @toggle-assistant="emit('toggle-assistant', $event)"
          @suggestion-check="handleSuggestionCheck"
          @suggestion-clear="emit('suggestion-clear')"
          @suggestion-accept="emit('suggestion-accept', detail.id)"
        >
          <template v-if="imageDraft.images.value.length || documentDraft" #attachments>
            <ImageDraftStrip
              v-if="imageDraft.images.value.length"
              :images="imageDraft.images.value"
              @remove="imageDraft.remove"
              @retry="imageDraft.retry"
            />
            <div
              v-if="documentDraft"
              class="inline-flex flex-col gap-[4px] max-w-full px-[10px] py-[8px] rounded-[8px] surface-muted"
              :aria-busy="documentDraft.state === 'uploading'"
            >
              <DocumentCard :file-name="documentDraft.fileName" :size-bytes="documentDraft.sizeBytes">
                <span v-if="documentDraft.state === 'uploading'" class="text-[12px] text-muted" role="status">
                  {{ $t("whatsapp.documentDraft.uploading") }}
                </span>
                <IconButton
                  text
                  size="small"
                  :icon="Close"
                  :label="$t('whatsapp.documentDraft.remove')"
                  @click="documentDrafts.remove(detail.id)"
                />
              </DocumentCard>
              <span v-if="documentDraft.error" class="text-[12px] text-[var(--el-color-danger)]" role="alert">
                {{ documentDraft.error }}
              </span>
            </div>
          </template>
        </MessageComposer>
        <VehiclePicker
          v-if="canUseVehicles && vehicleOpen"
          v-model="vehicleOpen"
          channel="whatsapp"
          :disabled="!access.canCompose"
          @confirm="sendVehicle"
        />
        <div class="flex justify-end">
          <el-button
            type="primary"
            :disabled="!canSubmit || confirmingSend"
            @click="handleSend"
          >
            {{ $t("whatsapp.send") }}
          </el-button>
        </div>
      </template>
    </div>
    <DocumentPreviewDialog
      v-if="previewMessage"
      v-model="previewOpen"
      :conversation-id="previewMessage.conversationId"
      :message-id="previewMessage.id"
      :document="messageDocument(previewMessage)"
    />
  </SectionCard>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { ArrowDown, Close } from "@element-plus/icons-vue";
import { useResizeObserver } from "@vueuse/core";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import FeedbackState from "@/components/FeedbackState/index.vue";
import IconButton from "@/components/IconButton/index.vue";
import OssMediaPreview from "@/components/OssMediaPreview/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { websiteErrorMessage } from "@/services/website.service";
import type {
  WhatsappConversationDetail,
  WhatsappDocumentUpload,
  WhatsappMessage,
  WhatsappReply,
  WhatsappSuggestionResult,
} from "@/types/whatsapp";
import { formatDateTime } from "@/utils";
import {
  STATE_TAG_TYPES,
  attachmentSummary,
  canConfirmFailedMessage,
  canRetryMessage,
  canTranslateMessage,
  hasUnreplacedPlaceholder,
  isMediaMessage,
  messageDocument,
  messageDocumentArchive,
  messageMedia,
  messageSourceLabel,
  messageReply,
  replyFromMessage,
  replyWindowState,
  threadAccess,
  threadMessages,
  type PendingImage,
  type PendingMessage,
} from "../message-utils";

import { useWhatsappDrafts } from "../drafts";
import { hasMessagingRisk, phoneRegion } from "../phone-region";
import type { SuggestionEligibilitySnapshot } from "../useWhatsappAssistant";
import { useWhatsappTranslations, type WhatsappTranslationsController } from "../useWhatsappTranslations";
import type { VehicleGallery } from "@/types/vehicle-gallery";
import VehiclePicker from "@/components/VehicleGallery/VehiclePicker.vue";
import VehiclePhotos from "@/components/VehicleGallery/VehiclePhotos.vue";
import { useWhatsappSearchWindow } from "../useWhatsappSearchWindow";
import InboxMatchNavigation from "@/components/InboxSearchText/InboxMatchNavigation.vue";
import InboxSearchText from "@/components/InboxSearchText/index.vue";
import MessageText from "./MessageText.vue";
import ReplyPreview from "./ReplyPreview.vue";
import MessageComposer from "./MessageComposer.vue";
import ImageDraftStrip from "./ImageDraftStrip.vue";
import DocumentCard from "./DocumentCard.vue";
import DocumentPreviewDialog from "./DocumentPreviewDialog.vue";
import { MAX_DRAFT_IMAGES, useImageDraft } from "../useImageDraft";
import { isDocumentDraftExpired, validateDocumentFile } from "../document-draft";
import { useDocumentDrafts } from "../useDocumentDrafts";

const MAX_TEXT_LENGTH = 4096;
const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

const props = withDefaults(defineProps<{
  detail: WhatsappConversationDetail;
  keyword?: string;
  messages: WhatsappMessage[];
  pending: PendingMessage[];
  hasOlder: boolean;
  olderLoading: boolean;
  loadOlder: () => Promise<boolean>;
  retryingIds: Set<string>;
  confirmingIds: Set<string>;
  assistantEnabled?: boolean;
  canUseVehicles?: boolean;
  assistantAvailable?: boolean;
  assistantLoaded?: boolean;
  assistantSaving?: boolean;
  canToggleAssistant?: boolean;
  suggestion?: WhatsappSuggestionResult | null;
  translations?: WhatsappTranslationsController;
}>(), {
  assistantEnabled: false,
  assistantAvailable: false,
  assistantLoaded: false,
  assistantSaving: false,
  canToggleAssistant: false,
  suggestion: null,
  translations: undefined,
});
const emit = defineEmits<{
  send: [text: string, replyTo?: WhatsappReply];
  "send-vehicle": [vehicle: VehicleGallery];
  "send-images": [images: Omit<PendingImage, "clientRequestId">[], text: string, replyTo?: WhatsappReply];
  "send-document": [upload: WhatsappDocumentUpload, text: string];
  react: [message: WhatsappMessage, emoji: string];
  resubmit: [clientRequestId: string];
  discard: [clientRequestId: string];
  retry: [message: WhatsappMessage];
  "confirm-failed": [message: WhatsappMessage];
  "open-conversation": [id: string];
  /** 已到达最新位置；isUserOpened 表示本次打开后的首次消息展示。 */
  displayed: [conversationId: string, isUserOpened: boolean];
  "access-lost": [cause: ApiError];
  "toggle-assistant": [enabled: boolean];
  "suggestion-check": [getSnapshot: () => SuggestionEligibilitySnapshot];
  "suggestion-clear": [];
  "suggestion-accept": [conversationId: string];
}>();

const { t, locale } = useI18n();
const fallbackTranslations = props.translations ? undefined : useWhatsappTranslations();
const activeTranslations = props.translations ?? fallbackTranslations!;
const drafts = useWhatsappDrafts();
const draft = computed({
  get: () => drafts.get(props.detail.id),
  set: (text: string) => drafts.set(props.detail.id, text),
});
const replyTo = ref<WhatsappReply>();
const imageDraft = useImageDraft(() => props.detail.id);
const documentDrafts = useDocumentDrafts();
const documentDraft = computed(() => documentDrafts.get(props.detail.id));
/** 关闭后保留到下次打开，避免关闭动画中标题消失。 */
const previewMessage = ref<WhatsappMessage>();
const previewOpen = ref(false);
const vehicleOpen = ref(false);
const composerRef = ref<InstanceType<typeof MessageComposer>>();
const confirmingSend = ref(false);
const activeReactionMessage = shallowRef<WhatsappMessage>();
const reactionTriggerRef = shallowRef<HTMLElement>();
const scrollRef = ref<HTMLElement>();
const isAtLatest = ref(true);
const quoteJump = shallowRef<{ messageId: string }>();
const now = ref(Date.now());
let clock: ReturnType<typeof setInterval> | undefined;
let hasDisplayedMessages = false;
let isUnmounted = false;

const navigation = useWhatsappSearchWindow({
  thread: props,
  reveal: revealMatch,
  unavailable: () => ElMessage.warning(t("whatsapp.matchUnavailable")),
  failed: (cause) => {
    if (cause instanceof ApiError && (cause.status === 403 || cause.status === 404)) emit("access-lost", cause);
    else ElMessage.error(websiteErrorMessage(cause));
  },
});
const canFollowLatest = computed(() => !quoteJump.value && !navigation.isBusy.value && !navigation.isHistory.value);

const phoneRegionLabel = computed(() => {
  const region = phoneRegion(props.detail.phone);
  if (!region) return "";
  if (region.regions.includes("001")) return t("whatsapp.globalPhoneRegion", { code: region.callingCode });
  if (region.regions.length !== 1) return t("whatsapp.sharedPhoneRegion", { code: region.callingCode });
  const names = new Intl.DisplayNames([locale.value], { type: "region", style: "short" });
  return `${names.of(region.regions[0]!)} ${region.callingCode}`;
});
/** 发送中的表情直接叠加到目标消息上，避免先在右侧出现一条独立的待发送气泡。 */
const visibleMessages = computed(() => {
  const items = threadMessages(navigation.items.value);
  for (const item of props.pending) {
    if (!item.reaction || item.state !== "sending") continue;
    const target = items.find((message) => message.id === item.reaction!.targetMessageId)?.presentation;
    if (!target) continue;
    target.reactions = target.reactions.filter((reaction) => reaction.direction !== "outbound");
    if (item.reaction.emoji) target.reactions.push({
      id: item.clientRequestId, seq: "0", direction: "outbound", emoji: item.reaction.emoji, source: "system", status: "sending",
    });
  }
  return items;
});
const pendingBubbles = computed(() => navigation.isHistory.value ? [] : props.pending.filter((item) => !item.reaction || item.state !== "sending" ||
  !visibleMessages.value.some((message) => message.id === item.reaction!.targetMessageId)));
const access = computed(() => threadAccess(props.detail));
/** 字段缺失按不可用处理；会话与 24 小时窗口仍由 canReply 约束。 */
const canAttachDocument = computed(() => access.value.canCompose && props.detail.capabilities.canSendDocuments === true);
/** 有图片、文档或正文即可点击；附件未就绪时点击后提示，草稿保留。 */
const canSubmit = computed(() => access.value.canCompose &&
  (imageDraft.images.value.length > 0 || !!documentDraft.value || !!draft.value.trim()) && draft.value.trim().length <= MAX_TEXT_LENGTH);
const retriedIds = computed(() => new Set(props.messages.map((message) => message.retryOf).filter(Boolean)));
const jumpToLatestLabel = computed(() => props.detail.unreadCount > 0
  ? `${t("whatsapp.jumpToLatest")} (${t("whatsapp.threadUnread", props.detail.unreadCount)})`
  : t("whatsapp.jumpToLatest"));
const replyHint = computed(() => {
  if (props.detail.state === "archived") return { text: t("whatsapp.archivedHint"), isWarning: true };
  if (props.detail.state === "closed") return { text: t("whatsapp.closedHint"), isWarning: true };
  const window = replyWindowState(props.detail.replyWindowExpiresAt, now.value);
  if (window.kind === "none") return { text: t("whatsapp.window.none"), isWarning: true };
  if (window.kind === "expired") return { text: t("whatsapp.window.expired"), isWarning: true };
  if (props.detail.sendBlockedReason === "send_paused") return { text: t("integration.sendPaused"), isWarning: true };
  if (props.detail.sendBlockedReason) return { text: t(`whatsapp.sendBlockedReasons.${props.detail.sendBlockedReason}`), isWarning: true };
  const minutes = Math.floor(window.remainingMs / 60_000);
  const remaining = t("whatsapp.window.duration", { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
  if (!props.detail.capabilities.canReply) return { text: t("whatsapp.cannotReply"), isWarning: true };
  return { text: t("whatsapp.window.open", { time: remaining }), isWarning: false };
});

watch(
  visibleMessages,
  (list) => {
    activeTranslations.syncMessages(list);
  },
  { immediate: true },
);

watch(() => props.keyword, (term) => {
  quoteJump.value = undefined;
  if (!term) void nextTick(scrollToBottom);
});

watch(
  [() => props.messages, () => props.pending],
  async () => {
    const shouldFollow = canFollowLatest.value && isScrolledToBottom();
    await nextTick();
    if (shouldFollow && canFollowLatest.value) scrollToBottom();
    else handleScroll();
  },
  { immediate: true },
);

useResizeObserver(scrollRef, () => {
  if (isAtLatest.value && canFollowLatest.value) scrollToBottom();
  else handleScroll();
});

onMounted(() => {
  clock = setInterval(() => (now.value = Date.now()), 30_000);
});
onBeforeUnmount(() => {
  isUnmounted = true;
  clearInterval(clock);
});

function isScrolledToBottom() {
  const el = scrollRef.value;
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight <= 2;
}
function reportLatestDisplayed() {
  if (!props.messages.length || !canFollowLatest.value) return;
  emit("displayed", props.detail.id, !hasDisplayedMessages);
  hasDisplayedMessages = true;
}
function handleScroll() {
  if (!scrollRef.value) return;
  const wasAtLatest = isAtLatest.value;
  isAtLatest.value = isScrolledToBottom();
  if (!wasAtLatest && isAtLatest.value && !quoteJump.value) reportLatestDisplayed();
}
function scrollToBottom() {
  const el = scrollRef.value;
  if (!el) return;
  el.scrollTop = el.scrollHeight;
  isAtLatest.value = true;
  reportLatestDisplayed();
}
function handleSelectMatch(index: number) {
  quoteJump.value = undefined;
  void navigation.select(index);
}
function revealMatch(id: string) {
  const scroller = scrollRef.value;
  const message = findMessageElement(id);
  if (!scroller || !message) return false;
  quoteJump.value = undefined;
  const target = message.querySelector(".whatsapp-text mark") ?? message;
  const rect = target.getBoundingClientRect();
  scroller.scrollTop += rect.top - scroller.getBoundingClientRect().top - Math.max(0, (scroller.clientHeight - rect.height) / 2);
  handleScroll();
  if (isAtLatest.value && !navigation.isHistory.value) void nextTick(reportLatestDisplayed);
  return true;
}
async function handleJumpToLatest() {
  quoteJump.value = undefined;
  navigation.resetWindow();
  await nextTick();
  scrollToBottom();
  scrollRef.value?.focus({ preventScroll: true });
}
function findMessageElement(id: string) {
  return scrollRef.value?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
}
async function handleJumpToReply(messageId: string) {
  const jump = { messageId };
  quoteJump.value = jump;
  try {
    let target = findMessageElement(messageId);
    while (!target && navigation.hasOlder.value) {
      const loaded = await navigation.loadOlder();
      await nextTick();
      if (quoteJump.value !== jump || !scrollRef.value) return;
      target = findMessageElement(messageId);
      if (!loaded) break;
    }
    const scroller = scrollRef.value;
    if (!scroller) return;
    if (!target) {
      ElMessage.warning(t("whatsapp.quotedMessageUnavailable"));
      return;
    }
    const targetRect = target.getBoundingClientRect();
    const targetTop = scroller.scrollTop + targetRect.top - scroller.getBoundingClientRect().top;
    scroller.scrollTop = targetTop - Math.max(0, (scroller.clientHeight - targetRect.height) / 2);
    target.focus({ preventScroll: true });
  } catch (cause) {
    if (quoteJump.value === jump && scrollRef.value) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (quoteJump.value === jump) {
      quoteJump.value = undefined;
      handleScroll();
    }
  }
}
async function handleLoadOlder() {
  try {
    await navigation.loadOlder();
  } catch (cause) {
    if (scrollRef.value) ElMessage.error(websiteErrorMessage(cause));
  }
}
function sourceLabel(message: WhatsappMessage) {
  return messageSourceLabel(message, t);
}
function canReact(message: WhatsappMessage) {
  return access.value.canCompose && replyWindowState(props.detail.replyWindowExpiresAt, now.value).kind === "open" &&
    message.direction === "inbound" && !!message.providerId && !message.presentation?.interaction;
}
function canReplyTo(message: WhatsappMessage) {
  return access.value.canCompose && replyWindowState(props.detail.replyWindowExpiresAt, now.value).kind === "open" &&
    !!message.providerId && !message.presentation?.interaction && !["reaction", "edit"].includes(message.kind);
}
function canTranslate(message: WhatsappMessage) {
  return canTranslateMessage(message);
}
function translationState(message: WhatsappMessage) {
  return activeTranslations.getState(message);
}
function handleTranslate(message: WhatsappMessage) {
  activeTranslations.toggleOrTranslate(props.detail.id, message);
}
const suggestionContext = computed(() => props.messages
  .filter((m) => m.kind === "text" && !m.presentation?.hidden)
  .slice(-20)
  .map((m) => `${m.id}:${m.presentation?.editedAt ?? ""}`)
  .join(","));
watch(suggestionContext, () => emit("suggestion-clear"));

function handleSuggestionCheck(trigger: "focus" | "input") {
  emit("suggestion-check", () => {
    const state = composerRef.value?.getComposerState();
    return {
      conversationId: props.detail.id,
      context: suggestionContext.value,
      trigger,
      draft: state?.draft ?? "",
      canReply: access.value.canCompose,
      isFocused: Boolean(state?.isFocused),
      isCaretAtEnd: Boolean(state?.isCaretAtEnd),
      isComposing: Boolean(state?.isComposing),
    };
  });
}
async function handleReply(message: WhatsappMessage) {
  if (!canReplyTo(message)) return;
  replyTo.value = replyFromMessage(message);
  await nextTick();
  composerRef.value?.focus();
}
function openReactionPicker(message: WhatsappMessage, event: MouseEvent) {
  const trigger = event.currentTarget as HTMLElement | null;
  if (activeReactionMessage.value?.id === message.id && reactionTriggerRef.value === trigger) {
    closeReactionPicker();
    return;
  }
  reactionTriggerRef.value = trigger ?? undefined;
  activeReactionMessage.value = message;
}
function closeReactionPicker() {
  activeReactionMessage.value = undefined;
  reactionTriggerRef.value = undefined;
}
function handleReact(message: WhatsappMessage, emoji: string) {
  closeReactionPicker();
  emit("react", message, emoji);
}
function canRetry(message: WhatsappMessage) {
  return canRetryMessage(message, retriedIds.value, props.detail.capabilities.canReply);
}
function canConfirmFailed(message: WhatsappMessage) {
  return canConfirmFailedMessage(message, props.detail.capabilities.canConfirmFailed, now.value);
}
function handleImages(files: File[]) {
  // 文件与图片不能混在一次发送中，先保留已有草稿。
  if (documentDraft.value) {
    ElMessage.warning(t("whatsapp.documentDraft.mixed"));
    return;
  }
  const result = imageDraft.add(files);
  if (result.invalid.includes("type")) ElMessage.warning(t("whatsapp.imageDraft.invalidType"));
  if (result.invalid.includes("size")) ElMessage.warning(t("whatsapp.imageDraft.tooLarge"));
  if (result.overflow) ElMessage.warning(t("whatsapp.imageDraft.tooMany", { max: MAX_DRAFT_IMAGES }));
}
/** 选择单个文档后立即上传，不自动发送；已有图片草稿时提示先处理。 */
function handleDocument(file: File) {
  if (!canAttachDocument.value) return;
  if (imageDraft.images.value.length) {
    ElMessage.warning(t("whatsapp.documentDraft.mixed"));
    return;
  }
  const error = validateDocumentFile(file);
  if (error) {
    ElMessage.warning(t(error === "type" ? "whatsapp.documentDraft.invalidType" : "whatsapp.documentDraft.tooLarge"));
    return;
  }
  void documentDrafts.upload(props.detail.id, file);
}
/**
 * 校验文档草稿当前能否提交；文档不支持原生引用，未就绪或已到期时保留草稿和正文并提示。
 *
 * @returns 可发送时返回上传记录，否则返回 undefined。
 */
function readyDocumentUpload(): WhatsappDocumentUpload | undefined {
  const document = documentDraft.value!;
  if (replyTo.value) {
    ElMessage.warning(t("whatsapp.documentDraft.noReply"));
    return undefined;
  }
  if (document.state === "expired" || (document.upload && isDocumentDraftExpired(document.upload))) {
    documentDrafts.expire(props.detail.id, document.fileName, document.sizeBytes);
    ElMessage.warning(t("whatsapp.documentDraft.expired"));
    return undefined;
  }
  if (document.state !== "ready" || !document.upload) {
    ElMessage.warning(t(document.state === "uploading" ? "whatsapp.documentDraft.uploading" : "whatsapp.documentDraft.notReady"));
    return undefined;
  }
  return document.upload;
}
function vehiclePhotos(message: WhatsappMessage) {
  if (message.source !== "system" || message.kind !== "carousel") return [];
  return (message.attachment?.vehicle as VehicleGallery | undefined)?.photos ?? [];
}
function sendVehicle(vehicle: VehicleGallery) {
  if (!access.value.canCompose || !props.canUseVehicles) return;
  emit("send-vehicle", vehicle);
  navigation.resetWindow();
  void nextTick(scrollToBottom);
}
/** 有图片时整组按选图顺序发送，正文作为末尾独立文字；附件未就绪时保留草稿并提示。 */
async function handleSend() {
  if (!canSubmit.value || confirmingSend.value) return;
  emit("suggestion-clear");
  const text = draft.value.trim();
  if (documentDraft.value && !readyDocumentUpload()) return;
  if (!documentDraft.value && imageDraft.images.value.length && !imageDraft.isReady.value) {
    ElMessage.warning(t("whatsapp.imageDraft.notReady"));
    return;
  }
  if (hasUnreplacedPlaceholder(text)) {
    confirmingSend.value = true;
    try {
      await ElMessageBox.confirm(
        t("whatsapp.placeholderSendConfirm"),
        t("common.warning"),
        {
          type: "warning",
          confirmButtonText: t("whatsapp.sendAnyway"),
          cancelButtonText: t("whatsapp.backToEdit"),
        },
      );
    } catch {
      void nextTick(() => {
        if (!isUnmounted) composerRef.value?.focus();
      });
      return;
    } finally {
      confirmingSend.value = false;
    }
    // 确认期间会话可能已卸载、正文变化或回复窗口关闭，重检后再发。
    if (isUnmounted || !canSubmit.value || draft.value.trim() !== text) return;
  }
  if (documentDraft.value) {
    const upload = readyDocumentUpload();
    if (!upload) return;
    emit("send-document", upload, text);
    documentDrafts.remove(props.detail.id);
  } else if (imageDraft.images.value.length) {
    if (!imageDraft.isReady.value) {
      ElMessage.warning(t("whatsapp.imageDraft.notReady"));
      return;
    }
    emit("send-images", imageDraft.images.value.map((image) => ({
      mediaAssetId: image.asset!.id,
      name: image.asset!.name,
      mimeType: image.asset!.mimeType,
      thumbnailUrl: image.asset!.previewable ? image.asset!.thumbnailUrl : null,
      file: image.file,
    })), text, replyTo.value);
    imageDraft.clear();
  } else {
    emit("send", text, replyTo.value);
  }
  draft.value = "";
  replyTo.value = undefined;
  quoteJump.value = undefined;
  navigation.resetWindow();
  // 发送记录由父组件同步加入待发送列表，渲染后滚到最新一条。
  void nextTick(scrollToBottom);
}

/** 资源已过期时恢复文字和本地图片并要求重新上传；不删除服务端资源，清理由服务端执行。 */
function editAgain(item: PendingMessage) {
  draft.value = item.text;
  replyTo.value = item.replyTo;
  if (item.batch) imageDraft.restore(item.batch.images.map((image) => ({
    file: image.file,
    expired: !!item.isExpired,
    asset: { id: image.mediaAssetId, name: image.name, mimeType: image.mimeType, thumbnailUrl: image.thumbnailUrl, previewable: !!image.thumbnailUrl },
  })));
  if (item.document) {
    const { upload } = item.document;
    // 服务端文件已清理或本地到期时只保留文件名，提示重新上传，不再提交旧文件。
    if (item.isExpired || isDocumentDraftExpired(upload)) documentDrafts.expire(props.detail.id, upload.fileName, upload.sizeBytes);
    else documentDrafts.restore(props.detail.id, upload);
  }
  emit("discard", item.clientRequestId);
}

function openPreview(message: WhatsappMessage) {
  previewMessage.value = message;
  previewOpen.value = true;
}

/** 客户入站文档尚未归档或无法归档时的说明；归档成功或无状态时不显示。 */
function documentArchiveHint(message: WhatsappMessage): string {
  const state = messageDocumentArchive(message);
  if (state === "pending" || state === "processing") return t("whatsapp.documentPreview.archiving");
  if (state === "failed") return t("whatsapp.documentPreview.archiveFailed");
  return "";
}
</script>

<style scoped lang="scss">
.whatsapp-thread > :deep(.section-card__header) {
  flex-shrink: 0;
}

.whatsapp-message {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 78%;

  &:focus-visible {
    @apply rounded-[14px] outline-2 outline-offset-2 outline-[var(--el-color-primary)];
  }

  &--inbound {
    align-self: flex-start;
  }

  &--outbound {
    align-self: flex-end;
    align-items: flex-end;
  }

  &__bubble {
    position: relative;
    padding: 8px 12px;
    border-radius: 14px;
    background: var(--el-fill-color-light);
  }

  &__bubble.is-reaction {
    padding: 4px 10px;
  }

  &__bubble.has-reactions {
    margin-bottom: 18px;
  }

  &.is-search-target &__bubble {
    outline: 2px solid var(--el-color-primary-light-5);
  }

  // 参照 WhatsApp：表情以小胶囊压在气泡底边，客户消息靠左、企业消息靠右。
  &__reactions {
    @apply absolute bottom-[-22px] flex items-center gap-[2px] px-[6px] h-[28px] rounded-full bg-[var(--el-bg-color)] shadow-[0_1px_3px_rgba(0,0,0,0.16)] border-solid border-[2px] border-[var(--el-bg-color)];
  }

  &--inbound &__reactions {
    left: 10px;
  }

  &--outbound &__reactions {
    right: 10px;
  }

  &__reaction {
    @apply relative grid place-items-center p-0 border-0 bg-transparent text-[16px] leading-none text-strong;

    &.is-mine:not(:disabled) {
      cursor: pointer;
    }
  }

  &__react {
    @apply grid place-items-center box-border w-[32px] h-[32px] min-w-[32px] shrink-0 p-0 rounded-full border-solid border-[1px] border-[var(--el-border-color)] bg-[var(--el-bg-color)] text-muted cursor-pointer hover:text-[var(--el-color-primary)] focus-visible:outline-2 focus-visible:outline-[var(--el-color-primary)];
    opacity: 0;

    &.is-active {
      border-color: var(--el-color-primary);
      color: var(--el-color-primary);
    }

    &:disabled {
      cursor: progress;
      opacity: .6;
    }
  }
  &:hover &__react, &:focus-within &__react { opacity: 1; }
  @media (hover: none) { &__react { opacity: 1; } }

  &__translation {
    @apply mt-[6px] pt-[6px] border-0 border-t border-solid border-[var(--divider-color)];
  }

  &--outbound &__bubble {
    background: var(--el-color-primary-light-9);
  }

  &__document {
    @apply block max-w-full p-0 border-0 bg-transparent text-left cursor-pointer rounded-[6px] focus-visible:outline-2 focus-visible:outline-[var(--el-color-primary)];

    &:disabled { cursor: progress; opacity: .7; }
  }
}
</style>
