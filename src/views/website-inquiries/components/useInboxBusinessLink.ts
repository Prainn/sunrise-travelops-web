import { computed, ref, shallowRef, watch, type ComputedRef, type Ref } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { mailService } from "@/services/mail.service";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import { whatsappService } from "@/services/whatsapp.service";
import { useUserStore } from "@/stores/user";
import type { PageResult } from "@/types/common";
import type { DirectLedgerOrderStatus, DirectLedgerWorkflowStatus } from "@/types/direct-ledger";
import type { UserInfo } from "@/types/user";
import type {
  InboxBusinessCandidate,
  InboxBusinessCandidateKind,
  InboxBusinessCandidateQuery,
  InboxBusinessLinkChannel,
  InboxBusinessLinkInput,
  InboxBusinessLinkResult,
  WebsiteInquiry,
} from "@/types/website";
import { hasUserPermission } from "@/utils/permission";

export type InboxBusinessLinkStep = "select-inquiry" | "select-ledger" | "confirm";

export interface InboxBusinessLinkContext {
  channel: InboxBusinessLinkChannel;
  conversationId: string;
  version: number;
  customerLabel: string;
  customerContact: string;
  subject?: string;
  ownerId: string | null;
  ownerName: string | null;
  inquiryId: string | null;
  ledger: { id: string; orderNo: string } | null;
  canLinkInquiry: boolean;
  canLinkLedger: boolean;
  canCreateInquiry: boolean;
  assignmentLocked: boolean;
}

export interface SelectedInquirySummary {
  inquiryId: string;
  inquiryCode: string | null;
  customerName: string | null;
  contactInfo: string | null;
  ownerName: string | null;
  startDate: string | null;
  inquiryStatus: WebsiteInquiry["status"] | null;
  locksAssignment: boolean;
  fromConversation?: boolean;
  newlyCreated?: boolean;
}

export interface SelectedLedgerSummary {
  ledgerId: string;
  orderNo: string;
  ownerName: string | null;
  itinerary: string | null;
  departureDate: string | null;
  orderStatus: DirectLedgerOrderStatus | null;
  workflowStatus: DirectLedgerWorkflowStatus | null;
}

export interface InboxBusinessLinkService {
  businessLinkCandidates: (id: string, query: InboxBusinessCandidateQuery) => Promise<PageResult<InboxBusinessCandidate>>;
  linkBusiness: (id: string, input: InboxBusinessLinkInput) => Promise<InboxBusinessLinkResult>;
}

/**
 * 与后端 §27 的候选可见范围一致：独立站业务负责人及总部 mango 的完整管理员可见全站独立站业务。
 */
export function hasAllWebsiteCandidateScope(userInfo: Pick<UserInfo, "username" | "scope" | "roles">): boolean {
  if (userInfo.scope === "website" && userInfo.roles.includes("BUSINESS_MANAGER")) return true;
  return (
    userInfo.username === "mango" &&
    userInfo.scope === "headquarters" &&
    userInfo.roles.includes("ROOT") &&
    !userInfo.roles.includes("BOSS")
  );
}

/**
 * 计算候选禁选原因：优先采用服务端返回的原因；为独立台账补选询盘时额外禁止已关联其他台账的询盘。
 */
export function resolveCandidateDisabledReason(
  candidate: InboxBusinessCandidate,
  pendingLedger: SelectedLedgerSummary | null,
  conflictMessage: string,
): string | null {
  if (candidate.disabledReason) return candidate.disabledReason;
  if (pendingLedger && candidate.ledgerId && candidate.ledgerId !== pendingLedger.ledgerId) {
    return conflictMessage;
  }
  return null;
}

function userIdentityKey(userInfo: UserInfo): string {
  return [
    userInfo.userId ?? "",
    userInfo.identityId ?? "",
    userInfo.scope ?? "",
    userInfo.username ?? "",
    userInfo.roles.join(","),
    userInfo.perms.join(","),
  ].join("|");
}

function inquiryToSummary(
  inquiry: WebsiteInquiry,
  options: { locksAssignment: boolean; fromConversation?: boolean; newlyCreated?: boolean },
): SelectedInquirySummary {
  return {
    inquiryId: inquiry.id,
    inquiryCode: inquiry.code,
    customerName: inquiry.customerName,
    contactInfo: inquiry.contactInfo,
    ownerName: inquiry.owner,
    startDate: inquiry.startDate,
    inquiryStatus: inquiry.status,
    locksAssignment: options.locksAssignment,
    fromConversation: options.fromConversation,
    newlyCreated: options.newlyCreated,
  };
}

/**
 * 按当前会话关联的 inquiryId 懒加载询盘编号与摘要，用于右栏编号展示和独立台账沿用已有询盘确认。
 */
export function useLinkedInquirySummary(
  inquiryId: Ref<string | null> | ComputedRef<string | null>,
  canViewInquiry: Ref<boolean> | ComputedRef<boolean>,
) {
  const user = useUserStore();
  const identity = computed(() => userIdentityKey(user.userInfo));
  const summary = shallowRef<WebsiteInquiry | null>(null);
  let generation = 0;
  let lastLoadedKey = "";
  let inFlight: { key: string; promise: Promise<WebsiteInquiry | null> } | null = null;

  function currentKey() {
    return inquiryId.value && canViewInquiry.value ? `${inquiryId.value}:${identity.value}` : "";
  }

  async function load(): Promise<WebsiteInquiry | null> {
    const id = inquiryId.value;
    const key = currentKey();
    if (!id || !key) {
      generation++;
      inFlight = null;
      lastLoadedKey = "";
      summary.value = null;
      return null;
    }
    if (inFlight && inFlight.key === key) {
      return inFlight.promise;
    }
    const current = ++generation;
    const promise = (async () => {
      try {
        const record = await websiteService.inquiry(id);
        if (current !== generation) return null;
        summary.value = record;
        lastLoadedKey = key;
        return record;
      } catch {
        if (current === generation) {
          summary.value = null;
          lastLoadedKey = "";
        }
        return null;
      } finally {
        if (current === generation) inFlight = null;
      }
    })();
    inFlight = { key, promise };
    return promise;
  }

  watch([inquiryId, canViewInquiry, identity], () => {
    const key = currentKey();
    if (!key) {
      void load();
      return;
    }
    if (inFlight?.key === key || (lastLoadedKey === key && summary.value?.id === inquiryId.value)) {
      return;
    }
    summary.value = null;
    void load();
  }, { immediate: true });

  return {
    summary,
    code: computed(() => summary.value?.code ?? null),
    reload: load,
  };
}

export interface UseInboxBusinessLinkOptions {
  context: ComputedRef<InboxBusinessLinkContext | null> | Ref<InboxBusinessLinkContext | null>;
  linkedInquiry: Ref<WebsiteInquiry | null> | ComputedRef<WebsiteInquiry | null>;
  reloadLinkedInquiry: () => Promise<WebsiteInquiry | null>;
  onRefresh: () => Promise<void> | void;
  onRequestCreateInquiry: () => Promise<boolean> | boolean | void;
  service?: InboxBusinessLinkService;
}

const DEFAULT_PAGE_SIZE = 20;

/**
 * WhatsApp 与邮件工作台共用的关联已有询盘/台账流程状态机。
 */
export function useInboxBusinessLink(options: UseInboxBusinessLinkOptions) {
  const { t } = useI18n();
  const user = useUserStore();

  const visible = ref(false);
  const direction = ref<InboxBusinessCandidateKind>("inquiry");
  const step = ref<InboxBusinessLinkStep>("select-inquiry");
  const keyword = ref("");
  const page = ref(1);
  const pageSize = ref(DEFAULT_PAGE_SIZE);
  const total = ref(0);
  const candidates = shallowRef<InboxBusinessCandidate[]>([]);
  const loading = ref(false);
  const loadError = ref("");
  const submitting = ref(false);
  const lockConfirmed = ref(false);
  const selectedInquiry = ref<SelectedInquirySummary | null>(null);
  const selectedLedger = ref<SelectedLedgerSummary | null>(null);
  const pendingLedger = ref<SelectedLedgerSummary | null>(null);
  const awaitingCreatedInquiry = ref(false);

  let awaitingConversationId = "";
  let awaitingIdentity = "";
  let candidateRequestToken = 0;
  let adoptRequestToken = 0;
  const candidateSearch = useDebouncedSearch({
    search,
    onInput: () => {
      candidateRequestToken++;
      page.value = 1;
    },
  });
  watch([visible, step], candidateSearch.cancel, { flush: "sync" });

  const identity = computed(() => userIdentityKey(user.userInfo));
  const canViewLedger = computed(() => hasUserPermission(user.userInfo, "ledger:direct:list"));
  const canViewInquiry = computed(() => hasUserPermission(user.userInfo, "website:inquiry:list"));
  const allScope = computed(() => hasAllWebsiteCandidateScope(user.userInfo));
  const activeKind = computed<InboxBusinessCandidateKind>(() =>
    step.value === "select-ledger" ? "ledger" : "inquiry",
  );
  const requiresLockConfirmation = computed(() =>
    Boolean(
      selectedLedger.value ||
      selectedInquiry.value?.locksAssignment ||
      options.context.value?.assignmentLocked,
    ),
  );
  const canSubmit = computed(() =>
    Boolean(
      step.value === "confirm" &&
      !submitting.value &&
      options.context.value &&
      selectedInquiry.value?.inquiryId &&
      (!requiresLockConfirmation.value || lockConfirmed.value),
    ),
  );

  function resolveService(channel: InboxBusinessLinkChannel): InboxBusinessLinkService {
    if (options.service) return options.service;
    return channel === "mail" ? mailService : whatsappService;
  }

  function clearCandidateList() {
    candidateSearch.cancel();
    candidateRequestToken++;
    candidates.value = [];
    total.value = 0;
    loadError.value = "";
    loading.value = false;
  }

  function resetAll() {
    adoptRequestToken++;
    clearCandidateList();
    visible.value = false;
    keyword.value = "";
    page.value = 1;
    lockConfirmed.value = false;
    selectedInquiry.value = null;
    selectedLedger.value = null;
    pendingLedger.value = null;
    awaitingCreatedInquiry.value = false;
    awaitingConversationId = "";
    awaitingIdentity = "";
  }

  // 切换咨询、渠道或身份时清空前一份候选和选择，丢弃在途响应。
  watch(
    [() => options.context.value?.conversationId, () => options.context.value?.channel, identity],
    () => {
      resetAll();
    },
  );

  // 刷新后若当前操作能力已失效，收起弹窗避免继续提交过期状态。
  watch(
    [() => options.context.value?.canLinkInquiry, () => options.context.value?.canLinkLedger, canViewLedger],
    () => {
      if (!visible.value || submitting.value) return;
      const current = options.context.value;
      if (!current) {
        resetAll();
        return;
      }
      if (direction.value === "inquiry" && !current.canLinkInquiry) resetAll();
      if (direction.value === "ledger" && (!current.canLinkLedger || !canViewLedger.value)) resetAll();
    },
  );

  async function loadCandidates() {
    candidateSearch.cancel();
    const current = options.context.value;
    const kind = activeKind.value;
    if (!current) return;
    if (kind === "ledger" && !canViewLedger.value) {
      resetAll();
      return;
    }
    const token = ++candidateRequestToken;
    const currentIdentity = identity.value;
    const conversationId = current.conversationId;
    loading.value = true;
    loadError.value = "";
    try {
      const result = await resolveService(current.channel).businessLinkCandidates(conversationId, {
        kind,
        keyword: keyword.value.trim() || undefined,
        page: page.value,
        pageSize: pageSize.value,
      });
      if (
        token !== candidateRequestToken ||
        identity.value !== currentIdentity ||
        options.context.value?.conversationId !== conversationId
      ) {
        return;
      }
      candidates.value = result.list;
      total.value = result.total;
      page.value = result.page;
      pageSize.value = result.pageSize;
    } catch (cause) {
      if (
        token !== candidateRequestToken ||
        identity.value !== currentIdentity ||
        options.context.value?.conversationId !== conversationId
      ) {
        return;
      }
      candidates.value = [];
      total.value = 0;
      if (cause instanceof ApiError && cause.status === 403) {
        ElMessage.error(websiteErrorMessage(cause));
        resetAll();
        await options.onRefresh();
        return;
      }
      if (cause instanceof ApiError && cause.status === 409) {
        ElMessage.warning(websiteErrorMessage(cause));
        loadError.value = websiteErrorMessage(cause);
        await options.onRefresh();
        return;
      }
      loadError.value = websiteErrorMessage(cause);
    } finally {
      if (token === candidateRequestToken) loading.value = false;
    }
  }

  function open(kind: InboxBusinessCandidateKind) {
    const current = options.context.value;
    if (!current || submitting.value) return;
    if (kind === "inquiry" && !current.canLinkInquiry) return;
    if (kind === "ledger" && (!current.canLinkLedger || !canViewLedger.value)) return;
    resetAll();
    direction.value = kind;
    step.value = kind === "inquiry" ? "select-inquiry" : "select-ledger";
    visible.value = true;
    void loadCandidates();
  }

  function setKeyword(value: string) {
    keyword.value = value;
    candidateSearch.schedule();
  }

  function setPage(value: number) {
    page.value = value;
  }

  function setPageSize(value: number) {
    pageSize.value = value;
  }

  function setLockConfirmed(value: boolean) {
    lockConfirmed.value = value;
  }

  function search() {
    page.value = 1;
    void loadCandidates();
  }

  function paginate(next: { page: number; limit: number }) {
    page.value = next.page;
    pageSize.value = next.limit;
    void loadCandidates();
  }

  function disabledReasonOf(candidate: InboxBusinessCandidate): string | null {
    return resolveCandidateDisabledReason(
      candidate,
      step.value === "select-inquiry" ? pendingLedger.value : null,
      t("inboxBusinessLink.conflictWithPendingLedger"),
    );
  }

  async function adoptConversationInquiry(inquiryId: string, locksAssignment: boolean, newlyCreated: boolean) {
    const token = ++adoptRequestToken;
    const current = options.context.value;
    const conversationId = current?.conversationId ?? "";
    const currentIdentity = identity.value;
    const existing = options.linkedInquiry.value?.id === inquiryId
      ? options.linkedInquiry.value
      : null;
    if (existing) {
      selectedInquiry.value = inquiryToSummary(existing, {
        locksAssignment,
        fromConversation: !newlyCreated,
        newlyCreated,
      });
      return;
    }
    selectedInquiry.value = {
      inquiryId,
      inquiryCode: null,
      customerName: current?.customerLabel ?? null,
      contactInfo: current?.customerContact ?? null,
      ownerName: current?.ownerName ?? null,
      startDate: null,
      inquiryStatus: null,
      locksAssignment,
      fromConversation: !newlyCreated,
      newlyCreated,
    };
    if (!canViewInquiry.value) return;
    const fetched = await options.reloadLinkedInquiry();
    if (
      token !== adoptRequestToken ||
      !visible.value ||
      step.value !== "confirm" ||
      identity.value !== currentIdentity ||
      options.context.value?.conversationId !== conversationId
    ) {
      return;
    }
    if (fetched && fetched.id === inquiryId && selectedInquiry.value?.inquiryId === inquiryId) {
      selectedInquiry.value = inquiryToSummary(fetched, {
        locksAssignment,
        fromConversation: !newlyCreated,
        newlyCreated,
      });
    }
  }

  function selectCandidate(candidate: InboxBusinessCandidate) {
    const current = options.context.value;
    if (!current || submitting.value || disabledReasonOf(candidate)) return;
    adoptRequestToken++;

    if (step.value === "select-inquiry") {
      if (!candidate.inquiryId) return;
      selectedInquiry.value = {
        inquiryId: candidate.inquiryId,
        inquiryCode: candidate.inquiryCode,
        customerName: candidate.customerName,
        contactInfo: candidate.contactInfo,
        ownerName: candidate.ownerName,
        startDate: candidate.startDate,
        inquiryStatus: candidate.inquiryStatus,
        locksAssignment: candidate.locksAssignment,
      };
      if (pendingLedger.value) {
        selectedLedger.value = pendingLedger.value;
      } else if (canViewLedger.value && candidate.ledgerId && candidate.orderNo) {
        selectedLedger.value = {
          ledgerId: candidate.ledgerId,
          orderNo: candidate.orderNo,
          ownerName: candidate.ownerName,
          itinerary: candidate.itinerary,
          departureDate: candidate.departureDate,
          orderStatus: candidate.orderStatus,
          workflowStatus: candidate.workflowStatus,
        };
      } else {
        selectedLedger.value = null;
      }
      lockConfirmed.value = false;
      step.value = "confirm";
      return;
    }

    if (step.value === "select-ledger") {
      if (!canViewLedger.value || !candidate.ledgerId || !candidate.orderNo) return;
      const ledgerSummary: SelectedLedgerSummary = {
        ledgerId: candidate.ledgerId,
        orderNo: candidate.orderNo,
        ownerName: candidate.ownerName,
        itinerary: candidate.itinerary,
        departureDate: candidate.departureDate,
        orderStatus: candidate.orderStatus,
        workflowStatus: candidate.workflowStatus,
      };

      // 方向 2A：台账已有询盘，直接一并确认该组合。
      if (candidate.inquiryId) {
        pendingLedger.value = null;
        selectedLedger.value = ledgerSummary;
        selectedInquiry.value = {
          inquiryId: candidate.inquiryId,
          inquiryCode: candidate.inquiryCode,
          customerName: candidate.customerName,
          contactInfo: candidate.contactInfo,
          ownerName: candidate.ownerName,
          startDate: candidate.startDate,
          inquiryStatus: candidate.inquiryStatus,
          locksAssignment: true,
        };
        lockConfirmed.value = false;
        step.value = "confirm";
        return;
      }

      // 方向 2B：独立台账，优先采用本会话已有询盘。
      if (current.inquiryId) {
        pendingLedger.value = null;
        selectedLedger.value = ledgerSummary;
        lockConfirmed.value = false;
        step.value = "confirm";
        void adoptConversationInquiry(current.inquiryId, true, false);
        return;
      }

      // 方向 2C：两者均无询盘，保留已选台账，引导选择已有询盘或按现有流程新建。
      pendingLedger.value = ledgerSummary;
      selectedInquiry.value = null;
      selectedLedger.value = null;
      lockConfirmed.value = false;
      keyword.value = "";
      page.value = 1;
      clearCandidateList();
      step.value = "select-inquiry";
      void loadCandidates();
    }
  }

  function changePendingLedger() {
    if (submitting.value) return;
    pendingLedger.value = null;
    selectedInquiry.value = null;
    selectedLedger.value = null;
    lockConfirmed.value = false;
    keyword.value = "";
    page.value = 1;
    clearCandidateList();
    step.value = "select-ledger";
    void loadCandidates();
  }

  async function requestCreateInquiry() {
    const current = options.context.value;
    if (!current || !pendingLedger.value || !current.canCreateInquiry || submitting.value) return;
    awaitingCreatedInquiry.value = true;
    awaitingConversationId = current.conversationId;
    awaitingIdentity = identity.value;
    visible.value = false;
    const opened = await options.onRequestCreateInquiry();
    if (opened === false && awaitingCreatedInquiry.value) {
      const expectedIdentity = awaitingIdentity;
      awaitingCreatedInquiry.value = false;
      awaitingConversationId = "";
      awaitingIdentity = "";
      const latest = options.context.value;
      if (
        latest?.conversationId === current.conversationId &&
        identity.value === expectedIdentity &&
        latest.canLinkLedger &&
        canViewLedger.value &&
        pendingLedger.value
      ) {
        visible.value = true;
        void loadCandidates();
      } else {
        resetAll();
      }
    }
  }

  async function resumeAfterInquiryCreated(inquiryId: string, created = true) {
    if (!awaitingCreatedInquiry.value || !pendingLedger.value) return;
    const current = options.context.value;
    if (
      !current ||
      current.conversationId !== awaitingConversationId ||
      identity.value !== awaitingIdentity ||
      !current.canLinkLedger ||
      !canViewLedger.value
    ) {
      resetAll();
      return;
    }
    awaitingCreatedInquiry.value = false;
    awaitingConversationId = "";
    awaitingIdentity = "";
    selectedLedger.value = pendingLedger.value;
    lockConfirmed.value = false;
    step.value = "confirm";
    visible.value = true;
    await adoptConversationInquiry(inquiryId, true, created);
  }

  function resumeAfterInquiryCancelled() {
    if (!awaitingCreatedInquiry.value) return;
    const current = options.context.value;
    const sameTarget =
      Boolean(current) &&
      current?.conversationId === awaitingConversationId &&
      identity.value === awaitingIdentity &&
      Boolean(current?.canLinkLedger) &&
      canViewLedger.value &&
      Boolean(pendingLedger.value);
    awaitingCreatedInquiry.value = false;
    awaitingConversationId = "";
    awaitingIdentity = "";
    // 取消新建不提交待关联台账，返回补选询盘步骤由用户决定继续或取消。
    if (sameTarget) {
      step.value = "select-inquiry";
      visible.value = true;
      void loadCandidates();
    } else {
      resetAll();
    }
  }

  function backToSelection() {
    if (submitting.value) return;
    adoptRequestToken++;
    const hasConversationInquiry = Boolean(options.context.value?.inquiryId ||
      selectedInquiry.value?.newlyCreated || selectedInquiry.value?.fromConversation);
    lockConfirmed.value = false;
    selectedInquiry.value = null;
    selectedLedger.value = null;
    if (direction.value === "ledger" && (!pendingLedger.value || hasConversationInquiry)) {
      changePendingLedger();
      return;
    }
    if (!pendingLedger.value && step.value !== "select-inquiry") {
      clearCandidateList();
      keyword.value = "";
      page.value = 1;
    }
    step.value = "select-inquiry";
    void loadCandidates();
  }

  function cancel() {
    if (submitting.value) return;
    resetAll();
  }

  async function submit() {
    if (!canSubmit.value || !options.context.value || !selectedInquiry.value) return;
    const current = options.context.value;
    const currentIdentity = identity.value;
    const inquiryId = selectedInquiry.value.inquiryId;
    const ledgerId = canViewLedger.value ? selectedLedger.value?.ledgerId : undefined;
    const confirmAssignmentLock = requiresLockConfirmation.value ? lockConfirmed.value : false;

    submitting.value = true;
    try {
      const payload: InboxBusinessLinkInput = {
        inquiryId,
        ...(ledgerId ? { ledgerId } : {}),
        version: current.version,
        confirmAssignmentLock,
      };
      const result = await resolveService(current.channel).linkBusiness(current.conversationId, payload);
      if (
        identity.value !== currentIdentity ||
        options.context.value?.conversationId !== current.conversationId
      ) {
        return;
      }
      ElMessage.success(t(result.changed ? "inboxBusinessLink.linkSuccess" : "inboxBusinessLink.alreadyLinked"));
      resetAll();
      await options.onRefresh();
    } catch (cause) {
      if (
        identity.value !== currentIdentity ||
        options.context.value?.conversationId !== current.conversationId
      ) {
        return;
      }
      if (cause instanceof ApiError && cause.status === 409) {
        ElMessage.warning(t("inboxBusinessLink.conflictRefresh", { message: websiteErrorMessage(cause) }));
        await options.onRefresh();
        if (
          identity.value !== currentIdentity ||
          options.context.value?.conversationId !== current.conversationId
        ) {
          return;
        }
        const refreshed = options.context.value;
        const stillAllowed = direction.value === "inquiry"
          ? Boolean(refreshed?.canLinkInquiry)
          : Boolean(refreshed?.canLinkLedger && canViewLedger.value);
        if (!stillAllowed) {
          resetAll();
          return;
        }
        selectedInquiry.value = null;
        selectedLedger.value = null;
        pendingLedger.value = null;
        lockConfirmed.value = false;
        step.value = direction.value === "inquiry" ? "select-inquiry" : "select-ledger";
        await loadCandidates();
      } else if (cause instanceof ApiError && (cause.status === 403 || cause.status === 404)) {
        ElMessage.error(websiteErrorMessage(cause));
        resetAll();
        await options.onRefresh();
      } else {
        ElMessage.error(websiteErrorMessage(cause));
      }
    } finally {
      submitting.value = false;
    }
  }

  return {
    visible,
    direction,
    step,
    activeKind,
    keyword,
    page,
    pageSize,
    total,
    candidates,
    loading,
    loadError,
    submitting,
    lockConfirmed,
    selectedInquiry,
    selectedLedger,
    pendingLedger,
    awaitingCreatedInquiry,
    canViewLedger,
    canViewInquiry,
    allScope,
    requiresLockConfirmation,
    canSubmit,
    open,
    setKeyword,
    setPage,
    setPageSize,
    setLockConfirmed,
    search,
    paginate,
    loadCandidates,
    disabledReasonOf,
    selectCandidate,
    changePendingLedger,
    requestCreateInquiry,
    resumeAfterInquiryCreated,
    resumeAfterInquiryCancelled,
    backToSelection,
    cancel,
    submit,
  };
}

export type InboxBusinessLinkController = ReturnType<typeof useInboxBusinessLink>;
