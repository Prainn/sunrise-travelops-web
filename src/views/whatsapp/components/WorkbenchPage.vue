<template>
  <PageShell>
    <template v-if="isMobile" #actions>
      <el-button
        :aria-expanded="isFiltersOpen"
        aria-controls="whatsapp-filters"
        @click="isFiltersOpen = !isFiltersOpen"
      >
        {{ $t("common.filters") }}
        <el-icon class="ml-[4px]" aria-hidden="true">
          <ArrowUp v-if="isFiltersOpen" />
          <ArrowDown v-else />
        </el-icon>
      </el-button>
    </template>
    <InboxSplitLayout
      ref="splitLayout"
      :class="{ 'is-filters-collapsed': isMobile && !isFiltersOpen }"
      :has-info="Boolean(detail)"
      :list-collapse-label="$t('whatsapp.collapseConversations')"
      :list-expand-label="$t('whatsapp.expandConversations')"
      :info-collapse-label="$t('whatsapp.collapseCustomer')"
      :info-expand-label="$t('whatsapp.expandCustomer')"
    >
      <template #filters>
        <FilterBar id="whatsapp-filters" @reset="resetFilters">
          <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
            <el-input
              v-model="workbench.keyword.value"
              :placeholder="$t('whatsapp.keywordPlaceholder')"
              :aria-describedby="workbench.isKeywordShort.value ? 'whatsapp-keyword-hint' : undefined"
              clearable
              @keydown.enter="runOnEnter($event, workbench.applyKeyword)"
            >
              <template v-if="workbench.isKeywordShort.value" #suffix>
                <span id="whatsapp-keyword-hint" class="ml-1.5 text-xs text-[var(--el-text-color-secondary)]">
                  {{ $t("common.inboxKeywordHint") }}
                </span>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item v-if="viewOptions.length" :label="$t('whatsapp.view')">
            <el-select v-model="workbench.view.value" autocomplete="new-password">
              <el-option
                v-for="option in viewOptions"
                :key="option"
                :value="option"
                :label="$t(`whatsapp.views.${option}`)"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="$t('common.status')">
            <el-select
              :model-value="workbench.state.value ?? ''"
              autocomplete="new-password"
              clearable
              :placeholder="$t('common.all')"
              @update:model-value="workbench.state.value = $event || undefined"
            >
              <el-option value="" :label="$t('common.all')" />
              <el-option
                v-for="option in STATE_OPTIONS"
                :key="option"
                :value="option"
                :label="$t(`whatsapp.states.${option}`)"
              />
            </el-select>
          </el-form-item>
        </FilterBar>
      </template>
      <template #list>
        <ConversationList
          class="w-full h-full"
          :items="workbench.conversations.value"
          :keyword="workbench.search.value"
          :selected-id="workbench.selectedId.value"
          :loading="workbench.list.loading.value"
          :error="workbench.list.error.value"
          :has-more="workbench.list.hasMore.value"
          :busy="workbench.list.busy.value"
          :loading-more="workbench.list.loadingMore.value"
          :load-more-error="workbench.list.loadMoreError.value"
          @select="handleSelect"
          @refresh="handleManualRefresh"
          @load-more="workbench.list.loadMore"
        />
      </template>
      <template #banner>
        <el-alert
          v-if="integration && !integration.enabled"
          type="warning"
          :closable="false"
          show-icon
          :title="$t('whatsapp.integrationDisabled')"
        />
      </template>
      <SectionCard v-if="!detail" v-loading="workbench.threadLoading.value" fill>
        <FeedbackState
          v-if="workbench.threadError.value"
          type="error"
          :title="threadErrorTitle"
          :description="workbench.threadError.value.message"
        />
        <FeedbackState v-else-if="!workbench.threadLoading.value" :title="$t('whatsapp.selectConversation')" />
      </SectionCard>
      <ConversationThread
        v-else
        :key="detail.id"
        class="flex-1 min-w-0"
        :detail="detail"
        :messages="workbench.messages.value"
        :keyword="workbench.search.value"
        :pending="workbench.pending.value"
        :has-older="workbench.hasOlder.value"
        :older-loading="workbench.olderLoading.value"
        :load-older="workbench.loadOlder"
        :retrying-ids="workbench.retryingIds.value"
        :confirming-ids="confirmingIds"
        :assistant-enabled="assistant.settings.value.enabled"
        :assistant-available="assistant.settings.value.suggestionAvailable"
        :assistant-loaded="assistant.loaded.value"
        :assistant-saving="assistant.saving.value"
        :can-toggle-assistant="assistant.canSend.value"
        :suggestion="assistant.suggestion.value"
        :translations="translations"
        :can-use-vehicles="can('website:config:list')"
        @send="handleSend"
        @send-vehicle="handleSendVehicle"
        @send-images="handleSendImages"
        @send-document="handleSendDocument"
        @react="handleReact"
        @resubmit="handleResubmit"
        @discard="workbench.discardPending"
        @retry="handleRetry"
        @confirm-failed="handleConfirmFailed"
        @open-conversation="handleSelect"
        @displayed="workbench.markDisplayed"
        @access-lost="workbench.threadFailure"
        @toggle-assistant="assistant.setEnabled"
        @suggestion-check="assistant.scheduleSuggestion"
        @suggestion-clear="assistant.clearSuggestion"
        @suggestion-accept="assistant.markDraftAccepted"
      />
      <template #info>
        <ConversationInfo
          v-if="detail"
          class="w-full h-full"
          :detail="detail"
          :inquiry-code="linkedInquiry.code.value"
          :can-update-state="can('whatsapp:conversation:update')"
          :can-view-inquiry="canViewInquiry"
          :busy="actionBusy"
          :show-actions="viewAll"
          :actions="actions"
          @assign="assignVisible = true"
          @set-state="handleSetState"
          @start-consultation="handleStartConsultation"
          @create-inquiry="handleCreateInquiry"
          @link-inquiry="businessLink.open('inquiry')"
          @view-inquiry="(id) => openUserPage(router, { name: 'WebsiteInquiryList', query: { inquiryId: id } })"
          @create-ledger="(id) => openUserPage(router, { name: 'WebsiteLedger', query: { websiteInquiryId: id } })"
          @link-ledger="businessLink.open('ledger')"
          @view-ledger="(orderNo) => openUserPage(router, { name: 'WebsiteLedger', query: { keyword: orderNo } })"
          @open-conversation="handleSelect"
        >
          <template #notes>
            <CustomerNotesPanel
              :notes="customerNotes"
              :cities="cities"
              :editable="detail.state !== 'archived' && Boolean(detail.capabilities.canUpdateCustomer)"
              @save="handleSaveNotes"
              @refresh="handleRefreshNotes"
            />
          </template>
        </ConversationInfo>
      </template>
    </InboxSplitLayout>
    <AssignDialog
      v-if="detail"
      v-model="assignVisible"
      :conversation-id="detail.id"
      :version="detail.version"
      :current-owner-name="detail.ownerName"
      @changed="refreshSelected"
    />
    <WebsiteInquiryEditor
      :model-value="inquiryVisible"
      :initial-values="inquiryDraft"
      prefill-source="whatsapp"
      :assigned-owner-name="detail?.ownerName"
      business-unit="website"
      :show-business="false"
      :owners="[]"
      :cities="cities"
      :allow-assign="false"
      :saving="inquirySaving"
      :read-only="false"
      @update:model-value="handleInquiryVisibleChange"
      @save="handleInquirySave"
    />
    <InboxBusinessLinkDialog
      :context="businessLinkContext"
      :controller="businessLink"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { openUserPage } from "@/utils/user-interaction";
import { recordClientOperation } from "@/utils/client-operation-log";
import { computed, onDeactivated, onMounted, onUnmounted, ref, watch } from "vue";
import { ArrowDown, ArrowUp } from "@element-plus/icons-vue";
import { useMediaQuery } from "@vueuse/core";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import FeedbackState from "@/components/FeedbackState/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import { whatsappService } from "@/services/whatsapp.service";
import { useUserStore } from "@/stores/user";
import { useWhatsappNotificationsStore } from "@/stores/whatsapp-notifications";
import { useWhatsappStreamStore } from "@/stores/whatsapp-stream";
import type { WebsiteCity, WebsiteInquiryInput } from "@/types/website";
import type {
  WhatsappAction,
  WhatsappConversationState,
  WhatsappConversationView,
  WhatsappDocumentUpload,
  WhatsappIntegrationStatus,
  WhatsappMessage,
  WhatsappReply,
  WhatsappStreamSignal,
} from "@/types/whatsapp";
import { runOnEnter } from "@/utils/keyboard";
import InboxBusinessLinkDialog from "@/views/website-inquiries/components/InboxBusinessLinkDialog.vue";
import { setAssistantExplicitSource } from "@/views/website-assistant/assistant-runtime";
import {
  useInboxBusinessLink,
  useLinkedInquirySummary,
  type InboxBusinessLinkContext,
} from "@/views/website-inquiries/components/useInboxBusinessLink";
import InboxSplitLayout from "@/views/website-inquiries/components/InboxSplitLayout.vue";
import WebsiteInquiryEditor from "@/views/website-inquiries/components/WebsiteInquiryEditor.vue";
import { linkedConversationId, type PendingImage } from "../message-utils";
import { useCustomerNotes } from "../useCustomerNotes";
import { useWhatsappAssistant } from "../useWhatsappAssistant";
import { useWhatsappTranslations } from "../useWhatsappTranslations";
import type { VehicleGallery } from "@/types/vehicle-gallery";
import { useWhatsappWorkbench, type SendFeedback } from "../useWhatsappWorkbench";
import AssignDialog from "./AssignDialog.vue";
import ConversationInfo from "./ConversationInfo.vue";
import CustomerNotesPanel from "./CustomerNotesPanel.vue";
import ConversationList from "./ConversationList.vue";
import ConversationThread from "./ConversationThread.vue";

const { t } = useI18n();
const router = useRouter();
const route = useRoute();
const routeName = route.name;
const user = useUserStore();
const notifications = useWhatsappNotificationsStore();
const stream = useWhatsappStreamStore();
const can = (permission: string) => user.userInfo.perms.includes(permission);
const viewAll = user.userInfo.formAccess?.viewAllWhatsapp === true;
const defaultView: WhatsappConversationView | undefined = viewAll ? "all" : undefined;
const workbench = useWhatsappWorkbench({ defaultView });
const customerNotes = useCustomerNotes({ service: whatsappService, page: "WhatsappInbox" });
const assistant = useWhatsappAssistant();
const translations = useWhatsappTranslations();

const STATE_OPTIONS: WhatsappConversationState[] = ["open", "closed", "archived"];
const viewOptions: WhatsappConversationView[] = viewAll ? ["all", "unassigned", "mine"] : [];
const isMobile = useMediaQuery("(width < 768px)");
const isFiltersOpen = ref(false);
const assignVisible = ref(false);
const actionBusy = ref(false);
const confirmingIds = ref(new Set<string>());
const actions = ref<WhatsappAction[]>([]);
const integration = ref<WhatsappIntegrationStatus | null>(null);
const inquiryVisible = ref(false);
const inquirySaving = ref(false);
const inquiryDraft = ref<Partial<WebsiteInquiryInput>>();
const inquiryVersion = ref(0);
const cities = ref<WebsiteCity[]>([]);
const splitLayout = ref<InstanceType<typeof InboxSplitLayout>>();
let actionsGeneration = 0;
let actionsConversationId: string | undefined;
/** 这些原因会改变资料面板或分配记录；消息、状态与已读只需工作台刷新会话。 */
const PANEL_REASONS = new Set(["notes", "inquiry", "assign", "consultation"]);
let stopSignals: (() => void) | undefined;

const detail = computed(() => workbench.detail.value);
const canViewInquiry = computed(() => can("website:inquiry:list"));
const linkedInquiry = useLinkedInquirySummary(
  computed(() => detail.value?.inquiryId ?? null),
  canViewInquiry,
);
const businessLinkContext = computed<InboxBusinessLinkContext | null>(() => {
  const current = detail.value;
  if (!current) return null;
  return {
    channel: "whatsapp",
    conversationId: current.id,
    version: current.version,
    customerLabel: current.name || current.title || current.phone || current.bsuid || "",
    customerContact: current.phone || current.bsuid || "",
    ownerId: current.ownerId,
    ownerName: current.ownerName,
    inquiryId: current.inquiryId,
    ledger: current.ledger,
    canLinkInquiry: Boolean(current.capabilities.canLinkInquiry),
    canLinkLedger: Boolean(current.capabilities.canLinkLedger),
    canCreateInquiry: Boolean(current.capabilities.canCreateInquiry),
    assignmentLocked: Boolean(current.assignmentLockedAt || current.hasFormedTours),
  };
});
const businessLink = useInboxBusinessLink({
  context: businessLinkContext,
  linkedInquiry: linkedInquiry.summary,
  reloadLinkedInquiry: linkedInquiry.reload,
  onRefresh: refreshSelected,
  onRequestCreateInquiry: handleCreateInquiry,
});
const threadErrorTitle = computed(() => {
  const kind = workbench.threadError.value?.kind;
  if (kind === "not-found") return t("whatsapp.notFound");
  if (kind === "forbidden") return t("whatsapp.forbidden");
  return t("common.loadFailed");
});

watch(() => detail.value?.id, () => {
  // 切换会话时关闭基于旧会话的弹窗并清除回复预测，避免把操作提交到错误的咨询。
  assistant.clearSuggestion();
  assignVisible.value = false;
  inquiryVisible.value = false;
  void loadActions();
});

// 切换会话或会话版本前进（建询盘、状态变化等）时读取客户资料；未保存输入不被覆盖。
watch(() => [detail.value?.id, detail.value?.version] as const, ([id, version]) => {
  customerNotes.select(id ?? "", version ?? 0);
});

// 当前会话写入地址参数，刷新页面后恢复；页面缓存于其他标签时不改写别的路由。
watch(workbench.selectedId, (id) => {
  if (route.name !== routeName || (route.query.conversationId ?? "") === id) return;
  const query = { ...route.query, conversationId: id || undefined };
  void router.replace({ query });
});

// 飞书链接可能打开已挂载或缓存中的工作台：按地址中的新会话定位；与当前选中一致时不重复请求。
watch(() => route.query.conversationId, (queryId) => {
  const id = linkedConversationId(route.name === routeName, queryId, workbench.selectedId.value);
  if (id) void workbench.selectConversation(id);
});

onMounted(() => {
  stopSignals = stream.subscribe(handlePanelSignal);
  workbench.start();
  void assistant.loadSettings();
  const initialId = route.query.conversationId;
  if (typeof initialId === "string" && initialId) void workbench.selectConversation(initialId);
  void loadIntegration();
  void loadCities();
});

onUnmounted(() => stopSignals?.());

/** 已挂载的客户资料与分配记录随失效提示刷新；资料读取会跳过未保存输入与版本冲突，不覆盖草稿。 */
function handlePanelSignal(signal: WhatsappStreamSignal) {
  const id = detail.value?.id;
  if (!id) return;
  if (signal.type === "conversation" && (signal.conversationId !== id || !signal.reasons.some((reason) => PANEL_REASONS.has(reason)))) return;
  if (signal.type === "summary") return;
  void customerNotes.load(id);
  void loadActions();
}
/** 用户明确刷新：断流或被连接限额替换的标签页再尝试连接一次。 */
function handleManualRefresh() {
  stream.retry();
  workbench.refreshNow();
}
async function loadIntegration() {
  if (!can("whatsapp:integration:manage")) return;
  try {
    integration.value = await whatsappService.integration();
  } catch {
    integration.value = null;
  }
}
/** 目的地选项取独立站配置中的启用城市；读取失败时已选城市仍保留 ID。 */
async function loadCities() {
  try {
    const config = await websiteService.config(undefined, "website");
    cities.value = config.cities.filter((city) => city.status === "enabled");
  } catch {
    cities.value = [];
  }
}
async function handleSaveNotes() {
  const result = await customerNotes.save();
  if (!result) return;
  if (result.kind === "saved") {
    ElMessage.success(t("common.saveSuccess"));
    workbench.applyCustomerNotes(result.notes);
    void loadActions();
  } else if (result.kind === "conflict") {
    // 保留用户输入，由用户确认后再刷新，不自动覆盖或重试。
    ElMessage.warning(t("whatsapp.versionConflictKeepInput", { message: result.message }));
  } else {
    ElMessage.error(result.message);
  }
}
async function handleRefreshNotes() {
  const id = customerNotes.conversationId.value;
  if (!id) return;
  if (customerNotes.dirty.value || customerNotes.entry.value?.conflict) {
    try {
      await ElMessageBox.confirm(t("whatsapp.customerNotesRefreshConfirm"), t("common.warning"), { type: "warning" });
    } catch {
      recordClientOperation({ page: "WhatsappInbox", action: "cancel", result: "cancelled", recordId: id });
      return;
    }
  }
  await customerNotes.load(id, true);
  if (id === detail.value?.id) await workbench.reloadSelected();
}
async function loadActions() {
  const id = detail.value?.id;
  const current = ++actionsGeneration;
  // 同一会话的后台刷新保留现有记录，避免失效提示造成闪烁。
  if (id !== actionsConversationId) actions.value = [];
  actionsConversationId = id;
  if (!id || !viewAll) return;
  try {
    const result = await whatsappService.actions(id, { page: 1, pageSize: 100 });
    if (current === actionsGeneration) actions.value = result.list;
  } catch {
    if (current === actionsGeneration) actions.value = [];
  }
}
function resetFilters() {
  workbench.keyword.value = "";
  workbench.state.value = undefined;
  workbench.view.value = defaultView;
}
function handleSelect(id: string) {
  recordClientOperation({ page: "WhatsappInbox", action: "select", result: "success", recordId: id });
  splitLayout.value?.closeOverlayList();
  void workbench.selectConversation(id);
}
async function refreshSelected() {
  await workbench.reloadSelected();
  workbench.refreshNow();
  void loadActions();
  await linkedInquiry.reload();
}
function notifySend(feedback: SendFeedback | undefined) {
  if (!feedback || feedback.kind === "queued") return;
  if (feedback.kind === "uncertain") ElMessage.warning(t("whatsapp.uncertainHint"));
  else if (feedback.message) ElMessage.error(feedback.message);
}
async function handleSend(text: string, replyTo?: WhatsappReply) {
  assistant.clearSuggestion();
  if (detail.value?.id) assistant.clearConversationDedup(detail.value.id);
  notifySend(await workbench.sendText(text, replyTo));
}
async function handleSendVehicle(vehicle: VehicleGallery) {
  notifySend(await workbench.sendVehicle(vehicle));
}
async function handleSendImages(images: Omit<PendingImage, "clientRequestId">[], text: string, replyTo?: WhatsappReply) {
  notifySend(await workbench.sendImages(images, text, replyTo));
}
async function handleSendDocument(upload: WhatsappDocumentUpload, text: string) {
  notifySend(await workbench.sendDocument(upload, text));
}
async function handleReact(message: WhatsappMessage, emoji: string) {
  notifySend(await workbench.sendReaction(message, emoji));
}
async function handleResubmit(clientRequestId: string) {
  notifySend(await workbench.resubmitPending(clientRequestId));
}
async function handleRetry(message: WhatsappMessage) {
  try {
    await ElMessageBox.confirm(t("whatsapp.retryConfirm"), t("common.warning"), { type: "warning" });
  } catch {
    recordClientOperation({ page: "WhatsappInbox", action: "cancel", result: "cancelled", recordId: message.id });
    return;
  }
  const feedback = await workbench.retryMessage(message);
  if (feedback.kind === "uncertain") ElMessage.warning(t("whatsapp.retryUncertain"));
  else if (feedback.kind === "rejected" && feedback.message) ElMessage.error(feedback.message);
}
async function handleConfirmFailed(message: WhatsappMessage) {
  if (confirmingIds.value.has(message.id)) return;
  try {
    await ElMessageBox.confirm(t("whatsapp.confirmFailedConfirm"), t("common.warning"), { type: "warning" });
  } catch {
    recordClientOperation({ page: "WhatsappInbox", action: "cancel", result: "cancelled", recordId: message.id });
    return;
  }
  confirmingIds.value = new Set(confirmingIds.value).add(message.id);
  try {
    await whatsappService.confirmFailed(message.conversationId, message.id);
    ElMessage.success(t("whatsapp.confirmFailedSuccess"));
    await refreshSelected();
  } catch (cause) {
    handleActionError(cause);
  } finally {
    const next = new Set(confirmingIds.value);
    next.delete(message.id);
    confirmingIds.value = next;
  }
}
/** 409 表示会话已更新或状态不允许，刷新后由用户重新决定。 */
function handleActionError(cause: unknown) {
  if (cause instanceof ApiError && cause.status === 409) {
    ElMessage.warning(t("whatsapp.versionConflict", { message: websiteErrorMessage(cause) }));
    void refreshSelected();
  } else if (cause instanceof ApiError && cause.status === 404) {
    ElMessage.error(websiteErrorMessage(cause));
    void refreshSelected();
  } else {
    ElMessage.error(websiteErrorMessage(cause));
  }
}
async function handleSetState(state: "open" | "closed") {
  const current = detail.value;
  if (!current || actionBusy.value) return;
  actionBusy.value = true;
  try {
    await whatsappService.setState(current.id, current.version, state);
    void notifications.refresh();
    ElMessage.success(t("whatsapp.stateUpdated"));
    await refreshSelected();
  } catch (cause) {
    handleActionError(cause);
  } finally {
    actionBusy.value = false;
  }
}
async function handleStartConsultation() {
  const current = detail.value;
  if (!current || actionBusy.value) return;
  try {
    await ElMessageBox.confirm(t("whatsapp.startConsultationConfirm"), t("whatsapp.startConsultation"), { type: "warning" });
  } catch {
    recordClientOperation({ page: "WhatsappInbox", action: "cancel", result: "cancelled", recordId: current.id });
    return;
  }
  actionBusy.value = true;
  try {
    const result = await whatsappService.startConsultation(current.id, current.version);
    if (result.canView) {
      ElMessage.success(t("whatsapp.consultationStarted"));
      await workbench.selectConversation(result.id);
    } else {
      // 计调创建的新咨询须等待主管分配，不请求无权详情。
      ElMessage.success(t("whatsapp.consultationWaiting"));
      await workbench.selectConversation("");
    }
    workbench.refreshNow();
  } catch (cause) {
    handleActionError(cause);
  } finally {
    actionBusy.value = false;
  }
}
async function handleCreateInquiry(): Promise<boolean> {
  const current = detail.value;
  if (!current || actionBusy.value) return false;
  actionBusy.value = true;
  try {
    const [prefill, config] = await Promise.all([
      whatsappService.inquiryPrefill(current.id),
      websiteService.config(undefined, "website"),
    ]);
    if (current.id !== detail.value?.id) return false;
    if (prefill.inquiryId) {
      ElMessage.info(t("whatsapp.inquiryExisting"));
      await refreshSelected();
      return false;
    }
    inquiryVersion.value = prefill.version;
    // 未填国家或天数保持空白，由询盘表单必填校验拦截。
    inquiryDraft.value = {
      ...prefill.input,
      countryItemId: prefill.input.countryItemId ?? "",
      plannedDays: prefill.input.plannedDays ?? undefined,
    };
    cities.value = config.cities.filter((city) => city.status === "enabled");
    inquiryVisible.value = true;
    return true;
  } catch (cause) {
    handleActionError(cause);
    return false;
  } finally {
    actionBusy.value = false;
  }
}
function handleInquiryVisibleChange(opened: boolean) {
  inquiryVisible.value = opened;
  if (!opened) businessLink.resumeAfterInquiryCancelled();
}
async function handleInquirySave(input: WebsiteInquiryInput) {
  const current = detail.value;
  if (!current || inquirySaving.value) return;
  inquirySaving.value = true;
  try {
    const result = await whatsappService.createInquiry(current.id, input, inquiryVersion.value);
    ElMessage.success(t(result.created ? "whatsapp.inquiryCreated" : "whatsapp.inquiryExisting"));
    inquiryVisible.value = false;
    await refreshSelected();
    await businessLink.resumeAfterInquiryCreated(result.inquiryId, result.created);
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 409) {
      // 保留表单，读取最新版本后由用户确认再提交。
      ElMessage.warning(t("whatsapp.versionConflict", { message: websiteErrorMessage(cause) }));
      try {
        const prefill = await whatsappService.inquiryPrefill(current.id);
        inquiryVersion.value = prefill.version;
        if (prefill.inquiryId) inquiryVisible.value = false;
      } catch {
        inquiryVisible.value = false;
      }
      await refreshSelected();
      if (!inquiryVisible.value) businessLink.resumeAfterInquiryCancelled();
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
  } finally {
    inquirySaving.value = false;
  }
}

watch(
  detail,
  (current) => {
    if (current) {
      setAssistantExplicitSource({
        channel: "whatsapp",
        id: current.id,
        version: current.version,
        label: current.name || current.phone || current.id,
      });
    } else {
      setAssistantExplicitSource(null);
    }
  },
  { immediate: true },
);

onDeactivated(() => setAssistantExplicitSource(null));
onUnmounted(() => setAssistantExplicitSource(null));
</script>

<style scoped lang="scss">
.is-filters-collapsed > :deep(.section-card__header) {
  display: none;
}
</style>
