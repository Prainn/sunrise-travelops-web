<template>
  <AppDialog
    v-model="visible"
    :title="$t('websiteCustomer.manageSourcesTitle')"
    size="lg"
    :busy="submitting"
    destroy-on-close
  >
    <div v-if="customer" class="customer-sources flex flex-col gap-[12px]">
      <div class="rounded-[8px] border border-solid border-[var(--card-border)] bg-[var(--surface-muted)] px-[12px] py-[10px]">
        <div class="flex flex-wrap items-center justify-between gap-[8px]">
          <div class="flex flex-wrap items-center gap-x-[16px] gap-y-[4px] text-[13px]">
            <span class="font-600 text-strong">
              {{ customerDisplayName(customer.name, $t("websiteCustomer.unnamed")) }}
            </span>
            <span v-if="customer.countryName" class="text-muted">
              {{ customer.countryName }}
            </span>
          </div>
          <el-button
            size="small"
            :disabled="submitting"
            @click="handleManualRefresh"
          >
            {{ $t("common.refresh") }}
          </el-button>
        </div>
      </div>

      <el-alert
        v-if="conflictMessage"
        type="warning"
        :closable="false"
        show-icon
        :title="conflictMessage"
        :description="$t('websiteCustomer.conflictRefreshHint')"
      />

      <div class="flex flex-col gap-[8px]">
        <div class="text-[13px] font-600 text-strong">
          {{ $t("websiteCustomer.currentSources") }}
        </div>
        <div
          v-if="currentSources.length"
          class="flex flex-wrap items-center gap-[8px]"
        >
          <div
            v-for="entry in indexedSources"
            :key="entry.key"
            class="inline-flex items-center gap-[6px] rounded-[6px] border border-solid border-[var(--card-border)] bg-[var(--content-bg)] px-[8px] py-[4px] text-[13px]"
          >
            <el-tag
              size="small"
              :type="entry.source.channel === 'whatsapp' ? 'success' : 'primary'"
              effect="plain"
            >
              {{ entry.label }}
            </el-tag>
            <template v-if="entry.source.canOpen && entry.source.id">
              <el-button
                v-if="entry.route"
                link
                type="primary"
                size="small"
                @click="openSource(entry.source)"
              >
                {{ $t("websiteCustomer.openSource") }}
              </el-button>
              <el-button
                v-if="entry.source.channel === 'mail' && canManageMail"
                link
                type="danger"
                size="small"
                :loading="pendingSourceKey === `mail:${entry.source.id}`"
                :disabled="submitting"
                @click="handleToggleMailSource(entry.source.id, false)"
              >
                {{ $t("websiteCustomer.unlinkSource") }}
              </el-button>
              <el-button
                v-if="entry.source.channel === 'whatsapp' && canManageWhatsapp"
                link
                type="danger"
                size="small"
                :loading="pendingSourceKey === `whatsapp:${entry.source.id}`"
                :disabled="submitting"
                @click="handleToggleWhatsappSource(entry.source.id, false)"
              >
                {{ $t("websiteCustomer.unlinkSource") }}
              </el-button>
            </template>
            <span v-else class="text-[12px] text-muted">
              {{ $t("websiteCustomer.sourceReadOnly") }}
            </span>
          </div>
        </div>
        <div v-else class="text-[13px] text-muted">
          {{ $t("websiteCustomer.noSources") }}
        </div>
      </div>

      <el-tabs v-show="canManageMail || canManageWhatsapp" v-model="activeChannel">
        <el-tab-pane
          v-if="canListMail"
          name="mail"
          :label="$t('websiteCustomer.channels.mail')"
        >
          <div class="flex flex-col gap-[10px]">
            <el-form
              inline
              class="flex flex-wrap items-center gap-[8px]"
              @submit.prevent
            >
              <el-form-item
                v-if="mailboxes.canSwitch && mailboxes.mailboxes.length > 1"
                :label="$t('mail.account')"
                class="mb-0!"
              >
                <el-select
                  v-model="mailState.mailbox"
                  autocomplete="new-password"
                  class="w-[220px]"
                  @change="searchMailThreads"
                >
                  <el-option
                    v-for="address in mailboxes.mailboxes"
                    :key="address"
                    :value="address"
                    :label="address"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('common.keywords')" class="mb-0! flex-1 min-w-[220px]">
                <el-input
                  v-model="mailState.keyword"
                  clearable
                  :placeholder="$t('mail.searchHint')"
                  @update:model-value="mailSearch.schedule"
                  @keydown.enter="runOnEnter($event, searchMailThreads)"
                  @clear="searchMailThreads"
                />
              </el-form-item>
            </el-form>

            <DataTable
              :data="mailState.threads"
              row-key="id"
              size="small"
              :height="200"
              :loading="mailState.loading"
              :error="mailState.error"
              :filtered="Boolean(mailState.keyword.trim())"
              @retry="loadMailThreads"
            >
              <el-table-column :label="$t('mail.subject')" min-width="200" show-overflow-tooltip>
                <template #default="{ row }">
                  {{ row.subject || $t("mail.noSubject") }}
                </template>
              </el-table-column>
              <el-table-column :label="$t('mail.from')" min-width="180" show-overflow-tooltip>
                <template #default="{ row }">
                  <div class="flex flex-col">
                    <span>{{ row.customerName || row.customerEmail || CUSTOMER_EMPTY_CELL }}</span>
                    <span
                      v-if="row.customerName && row.customerEmail && row.customerName !== row.customerEmail"
                      class="text-[12px] text-muted"
                    >
                      {{ row.customerEmail }}
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column :label="$t('whatsapp.owner')" min-width="100">
                <template #default="{ row }">
                  {{ formatCustomerText(row.ownerName) }}
                </template>
              </el-table-column>
              <el-table-column :label="$t('common.time')" width="148">
                <template #default="{ row }">
                  {{ formatCustomerDateTime(row.lastAt) }}
                </template>
              </el-table-column>
              <el-table-column
                :label="$t('common.actions')"
                width="96"
                align="center"
                fixed="right"
              >
                <template #default="{ row }">
                  <el-button
                    link
                    type="primary"
                    size="small"
                    :disabled="mailDetailLoading && selectedThreadId === row.id"
                    @click="selectMailThread(row.id)"
                  >
                    {{
                      selectedThreadId === row.id
                        ? $t("websiteCustomer.selectedThread")
                        : $t("websiteCustomer.selectThread")
                    }}
                  </el-button>
                </template>
              </el-table-column>
            </DataTable>

            <Pagination
              v-if="mailState.total > 0"
              v-model:page="mailState.page"
              v-model:limit="mailState.pageSize"
              variant="compact"
              :page-sizes="[10, 20]"
              :total="mailState.total"
              @pagination="loadMailThreads"
            />

            <div class="rounded-[8px] border border-solid border-[var(--card-border)] p-[10px]">
              <div class="mb-[8px] text-[13px] font-600 text-strong">
                {{ $t("websiteCustomer.mailMessages") }}
              </div>
              <div v-if="!selectedThreadId" class="text-[13px] text-muted">
                {{ $t("websiteCustomer.selectThreadHint") }}
              </div>
              <DataTable
                v-else
                :data="inboundMailMessages"
                row-key="id"
                size="small"
                :height="190"
                :loading="mailDetailLoading"
                :error="mailDetailError"
                :empty-text="$t('websiteCustomer.noInboundMessages')"
                @retry="selectMailThread(selectedThreadId)"
              >
                <el-table-column :label="$t('mail.from')" min-width="160" show-overflow-tooltip>
                  <template #default="{ row }">
                    {{ row.sender.name || row.sender.email || CUSTOMER_EMPTY_CELL }}
                  </template>
                </el-table-column>
                <el-table-column :label="$t('mail.subject')" min-width="200" show-overflow-tooltip>
                  <template #default="{ row }">
                    <div class="flex flex-col">
                      <span>{{ row.subject || $t("mail.noSubject") }}</span>
                      <span
                        v-if="mailBodyPreview(row.authoredBody ?? row.body)"
                        class="text-[12px] text-muted truncate"
                      >
                        {{ mailBodyPreview(row.authoredBody ?? row.body) }}
                      </span>
                    </div>
                  </template>
                </el-table-column>
                <el-table-column :label="$t('common.time')" width="148">
                  <template #default="{ row }">
                    {{ formatCustomerDateTime(row.occurredAt) }}
                  </template>
                </el-table-column>
                <el-table-column
                  :label="$t('common.actions')"
                  width="110"
                  align="center"
                  fixed="right"
                >
                  <template #default="{ row }">
                    <template v-if="linkedMailIds.has(row.id)">
                      <el-button
                        v-if="canManageMail"
                        link
                        type="danger"
                        size="small"
                        :loading="pendingSourceKey === `mail:${row.id}`"
                        :disabled="submitting"
                        @click="handleToggleMailSource(row.id, false)"
                      >
                        {{ $t("websiteCustomer.unlinkSource") }}
                      </el-button>
                    </template>
                    <el-button
                      v-else-if="canManageMail"
                      link
                      type="primary"
                      size="small"
                      :loading="pendingSourceKey === `mail:${row.id}`"
                      :disabled="submitting"
                      @click="handleToggleMailSource(row.id, true)"
                    >
                      {{ $t("websiteCustomer.linkSource") }}
                    </el-button>
                  </template>
                </el-table-column>
              </DataTable>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane
          v-if="canListWhatsapp"
          name="whatsapp"
          :label="$t('websiteCustomer.channels.whatsapp')"
        >
          <div class="flex flex-col gap-[10px]">
            <el-form
              inline
              class="flex flex-wrap items-center gap-[8px]"
              @submit.prevent
            >
              <el-form-item :label="$t('common.keywords')" class="mb-0! flex-1 min-w-[220px]">
                <el-input
                  v-model="whatsappState.keyword"
                  clearable
                  :placeholder="$t('websiteCustomer.whatsappSearchPlaceholder')"
                  @update:model-value="whatsappSearch.schedule"
                  @keydown.enter="runOnEnter($event, searchWhatsapp)"
                  @clear="searchWhatsapp"
                />
              </el-form-item>
            </el-form>

            <DataTable
              :data="whatsappState.list"
              row-key="id"
              size="small"
              :height="280"
              :loading="whatsappState.loading"
              :error="whatsappState.error"
              :filtered="Boolean(whatsappState.keyword.trim())"
              @retry="loadWhatsappConversations"
            >
              <el-table-column :label="$t('websiteCustomer.whatsappContact')" min-width="180" show-overflow-tooltip>
                <template #default="{ row }">
                  <div class="flex flex-col">
                    <span>{{ row.name || row.title || CUSTOMER_EMPTY_CELL }}</span>
                    <span v-if="row.phone" class="text-[12px] text-muted">
                      {{ row.phone }}
                    </span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column :label="$t('websiteCustomer.lastMessage')" min-width="180" show-overflow-tooltip>
                <template #default="{ row }">
                  {{ formatCustomerText(row.lastMessageText) }}
                </template>
              </el-table-column>
              <el-table-column :label="$t('common.status')" width="96">
                <template #default="{ row }">
                  <el-tag size="small" :type="row.state === 'open' ? 'success' : 'info'">
                    {{ $t(`whatsapp.states.${row.state}`) }}
                  </el-tag>
                </template>
              </el-table-column>
              <el-table-column :label="$t('whatsapp.owner')" min-width="100">
                <template #default="{ row }">
                  {{ formatCustomerText(row.ownerName) }}
                </template>
              </el-table-column>
              <el-table-column :label="$t('common.time')" width="148">
                <template #default="{ row }">
                  {{ formatCustomerDateTime(row.lastMessageAt || row.lastInboundAt || row.updatedAt) }}
                </template>
              </el-table-column>
              <el-table-column
                :label="$t('common.actions')"
                width="110"
                align="center"
                fixed="right"
              >
                <template #default="{ row }">
                  <template v-if="linkedWhatsappIds.has(row.id)">
                    <el-button
                      v-if="canManageWhatsapp"
                      link
                      type="danger"
                      size="small"
                      :loading="pendingSourceKey === `whatsapp:${row.id}`"
                      :disabled="submitting"
                      @click="handleToggleWhatsappSource(row.id, false)"
                    >
                      {{ $t("websiteCustomer.unlinkSource") }}
                    </el-button>
                  </template>
                  <el-button
                    v-else-if="canManageWhatsapp"
                    link
                    type="primary"
                    size="small"
                    :loading="pendingSourceKey === `whatsapp:${row.id}`"
                    :disabled="submitting"
                    @click="handleToggleWhatsappSource(row.id, true)"
                  >
                    {{ $t("websiteCustomer.linkSource") }}
                  </el-button>
                </template>
              </el-table-column>
            </DataTable>

            <Pagination
              v-if="whatsappState.total > 0"
              v-model:page="whatsappState.page"
              v-model:limit="whatsappState.pageSize"
              variant="compact"
              :page-sizes="[10, 20]"
              :total="whatsappState.total"
              @pagination="loadWhatsappConversations"
            />
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <template #footer>
      <el-button :disabled="submitting" @click="visible = false">
        {{ $t("common.close") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { useOpenInNewTab } from "@/composables";
import { mailService } from "@/services/mail.service";
import { websiteCustomerService } from "@/services/website-customer.service";
import { whatsappService } from "@/services/whatsapp.service";
import { useUserStore } from "@/stores/user";
import type { MailboxOptions, MailDetail, MailThread } from "@/types/mail";
import type {
  WebsiteCustomerItem,
  WebsiteCustomerSource,
  WebsiteCustomerSourceChannel,
} from "@/types/website-customer";
import type { WhatsappConversationItem } from "@/types/whatsapp";
import { runOnEnter } from "@/utils";
import { hasUserPermission } from "@/utils/permission";
import {
  CUSTOMER_EMPTY_CELL,
  customerDisplayName,
  customerErrorMessage,
  customerSourceRoute,
  formatCustomerDateTime,
  formatCustomerText,
  groupCustomerSources,
  isCustomerConflictError,
  mailBodyPreview,
} from "../customer-helpers";

const props = defineProps<{
  modelValue: boolean;
  customer: WebsiteCustomerItem | null;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  updated: [];
}>();

const { t } = useI18n();
const user = useUserStore();
const openInNewTab = useOpenInNewTab();

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

const canListMail = computed(() => hasUserPermission(user.userInfo, "mail:thread:list"));
const canListWhatsapp = computed(() => hasUserPermission(user.userInfo, "whatsapp:conversation:list"));
const canManageMail = computed(
  () =>
    Boolean(props.customer?.canEdit) &&
    hasUserPermission(user.userInfo, "website:customer:update") &&
    canListMail.value,
);
const canManageWhatsapp = computed(
  () =>
    Boolean(props.customer?.canEdit) &&
    hasUserPermission(user.userInfo, "website:customer:update") &&
    canListWhatsapp.value,
);

const activeChannel = ref<WebsiteCustomerSourceChannel>("mail");
const currentVersion = ref(1);
const currentSources = ref<WebsiteCustomerSource[]>([]);
const pendingSourceKey = ref("");
const submitting = computed(() => Boolean(pendingSourceKey.value));
const conflictMessage = ref("");

const mailboxes = reactive<MailboxOptions>({ mailboxes: [], canSwitch: false });
const mailState = reactive({
  mailbox: "",
  keyword: "",
  page: 1,
  pageSize: 10,
  total: 0,
  loading: false,
  error: "",
  threads: [] as MailThread[],
  loaded: false,
});
const selectedThreadId = ref("");
const mailDetail = ref<MailDetail | null>(null);
const mailDetailLoading = ref(false);
const mailDetailError = ref("");

const whatsappState = reactive({
  keyword: "",
  page: 1,
  pageSize: 10,
  total: 0,
  loading: false,
  error: "",
  list: [] as WhatsappConversationItem[],
  loaded: false,
});

let mailListGeneration = 0;
let mailDetailGeneration = 0;
let whatsappGeneration = 0;
const mailSearch = useDebouncedSearch({
  search: searchMailThreads,
  active: () => visible.value && activeChannel.value === "mail",
  onInput: () => {
    mailListGeneration++;
    mailState.page = 1;
  },
});
const whatsappSearch = useDebouncedSearch({
  search: searchWhatsapp,
  active: () => visible.value && activeChannel.value === "whatsapp",
  onInput: () => {
    whatsappGeneration++;
    whatsappState.page = 1;
  },
});

const linkedMailIds = computed(
  () =>
    new Set(
      currentSources.value
        .filter((item) => item.channel === "mail" && item.id)
        .map((item) => item.id as string),
    ),
);
const linkedWhatsappIds = computed(
  () =>
    new Set(
      currentSources.value
        .filter((item) => item.channel === "whatsapp" && item.id)
        .map((item) => item.id as string),
    ),
);

const inboundMailMessages = computed(() =>
  (mailDetail.value?.messages ?? []).filter((message) => message.direction === "inbound"),
);

const indexedSources = computed(() => {
  const grouped = groupCustomerSources(currentSources.value);
  const channelEntries = (channel: WebsiteCustomerSourceChannel, items: WebsiteCustomerSource[]) =>
    items.map((source, index) => ({
      key: `${channel}-${source.id ?? "hidden"}-${index}`,
      source,
      route: customerSourceRoute(source, user.userInfo.allowedRoutes),
      label:
        items.length > 1
          ? t("websiteCustomer.sourceItemLabel", {
            channel: t(`websiteCustomer.channels.${channel}`),
            index: index + 1,
          })
          : t(`websiteCustomer.channels.${channel}`),
    }));
  return [
    ...channelEntries("mail", grouped.mail),
    ...channelEntries("whatsapp", grouped.whatsapp),
  ];
});

function syncFromCustomer(customer: WebsiteCustomerItem | null) {
  if (!customer) {
    currentSources.value = [];
    return;
  }
  currentVersion.value = customer.version;
  currentSources.value = customer.sources.map((item) => ({ ...item }));
}

function openSource(source: WebsiteCustomerSource) {
  const target = customerSourceRoute(source, user.userInfo.allowedRoutes);
  if (target) openInNewTab(target);
}

function handleManualRefresh() {
  conflictMessage.value = "";
  emit("updated");
}

async function initMailTab() {
  if (!canManageMail.value) return;
  try {
    const options = await mailService.mailboxes();
    mailboxes.mailboxes = options.mailboxes;
    mailboxes.canSwitch = options.canSwitch;
    if (options.canSwitch && options.mailboxes.length && !options.mailboxes.includes(mailState.mailbox)) {
      mailState.mailbox = options.mailboxes[0] ?? "";
    }
  } catch (error) {
    mailState.error = customerErrorMessage(error);
    return;
  }
  await loadMailThreads();
}

async function loadMailThreads() {
  mailSearch.cancel();
  if (!canManageMail.value) return;
  const generation = ++mailListGeneration;
  mailState.loading = true;
  mailState.error = "";
  try {
    const result = await mailService.list({
      page: mailState.page,
      pageSize: mailState.pageSize,
      keyword: mailState.keyword.trim() || undefined,
      mailbox: mailboxes.canSwitch && mailState.mailbox ? mailState.mailbox : undefined,
    });
    if (generation !== mailListGeneration) return;
    mailState.threads = result.list;
    mailState.total = result.total;
    mailState.loaded = true;
  } catch (error) {
    if (generation !== mailListGeneration) return;
    mailState.error = customerErrorMessage(error);
  } finally {
    if (generation === mailListGeneration) mailState.loading = false;
  }
}

function searchMailThreads() {
  mailState.page = 1;
  void loadMailThreads();
}

/** 仅读取邮件线程详情以便选取单封来信，不触发已读或发送等写操作。 */
async function selectMailThread(threadId: string) {
  if (!canManageMail.value || !threadId) return;
  selectedThreadId.value = threadId;
  const generation = ++mailDetailGeneration;
  mailDetailLoading.value = true;
  mailDetailError.value = "";
  mailDetail.value = null;
  try {
    const detail = await mailService.detail(threadId);
    if (generation !== mailDetailGeneration) return;
    mailDetail.value = detail;
  } catch (error) {
    if (generation !== mailDetailGeneration) return;
    mailDetailError.value = customerErrorMessage(error);
  } finally {
    if (generation === mailDetailGeneration) mailDetailLoading.value = false;
  }
}

async function loadWhatsappConversations() {
  whatsappSearch.cancel();
  if (!canManageWhatsapp.value) return;
  const generation = ++whatsappGeneration;
  whatsappState.loading = true;
  whatsappState.error = "";
  try {
    const result = await whatsappService.conversations({
      page: whatsappState.page,
      pageSize: whatsappState.pageSize,
      keyword: whatsappState.keyword.trim() || undefined,
    });
    if (generation !== whatsappGeneration) return;
    whatsappState.list = result.list;
    whatsappState.total = result.total;
    whatsappState.loaded = true;
  } catch (error) {
    if (generation !== whatsappGeneration) return;
    whatsappState.error = customerErrorMessage(error);
  } finally {
    if (generation === whatsappGeneration) whatsappState.loading = false;
  }
}

function searchWhatsapp() {
  whatsappState.page = 1;
  void loadWhatsappConversations();
}

async function handleToggleMailSource(messageId: string, included: boolean) {
  const customer = props.customer;
  if (!customer || !canManageMail.value || submitting.value) return;
  pendingSourceKey.value = `mail:${messageId}`;
  try {
    const result = await websiteCustomerService.updateMailSource(customer.id, messageId, {
      included,
      version: currentVersion.value,
    });
    currentVersion.value = result.version;
    conflictMessage.value = "";
    if (included) {
      if (!linkedMailIds.value.has(messageId)) {
        currentSources.value = [
          ...currentSources.value,
          {
            channel: "mail",
            id: messageId,
            threadId: mailDetail.value?.id ?? selectedThreadId.value ?? null,
            canOpen: true,
          },
        ];
      }
    } else {
      currentSources.value = currentSources.value.filter(
        (item) => !(item.channel === "mail" && item.id === messageId),
      );
    }
    ElMessage.success(t(included ? "websiteCustomer.linkSuccess" : "websiteCustomer.unlinkSuccess"));
    emit("updated");
  } catch (error) {
    const message = customerErrorMessage(error);
    if (isCustomerConflictError(error)) conflictMessage.value = message;
    ElMessage.error(message);
  } finally {
    pendingSourceKey.value = "";
  }
}

async function handleToggleWhatsappSource(conversationId: string, included: boolean) {
  const customer = props.customer;
  if (!customer || !canManageWhatsapp.value || submitting.value) return;
  pendingSourceKey.value = `whatsapp:${conversationId}`;
  try {
    const result = await websiteCustomerService.updateWhatsappSource(customer.id, conversationId, {
      included,
      version: currentVersion.value,
    });
    currentVersion.value = result.version;
    conflictMessage.value = "";
    if (included) {
      if (!linkedWhatsappIds.value.has(conversationId)) {
        currentSources.value = [
          ...currentSources.value,
          {
            channel: "whatsapp",
            id: conversationId,
            threadId: null,
            canOpen: true,
          },
        ];
      }
    } else {
      currentSources.value = currentSources.value.filter(
        (item) => !(item.channel === "whatsapp" && item.id === conversationId),
      );
    }
    ElMessage.success(t(included ? "websiteCustomer.linkSuccess" : "websiteCustomer.unlinkSuccess"));
    emit("updated");
  } catch (error) {
    const message = customerErrorMessage(error);
    if (isCustomerConflictError(error)) conflictMessage.value = message;
    ElMessage.error(message);
  } finally {
    pendingSourceKey.value = "";
  }
}

watch(
  () => props.customer,
  (customer) => {
    if (!visible.value) return;
    syncFromCustomer(customer);
  },
);

watch(activeChannel, (channel) => {
  if (!visible.value) return;
  if (channel === "mail" && !mailState.loaded && canManageMail.value) {
    void initMailTab();
  } else if (channel === "whatsapp" && !whatsappState.loaded && canManageWhatsapp.value) {
    void loadWhatsappConversations();
  }
});

watch(
  visible,
  (opened) => {
    mailSearch.cancel();
    whatsappSearch.cancel();
    if (!opened) return;
    syncFromCustomer(props.customer);
    conflictMessage.value = "";
    mailState.keyword = "";
    mailState.page = 1;
    mailState.threads = [];
    mailState.total = 0;
    mailState.error = "";
    mailState.loaded = false;
    selectedThreadId.value = "";
    mailDetail.value = null;
    mailDetailError.value = "";
    whatsappState.keyword = "";
    whatsappState.page = 1;
    whatsappState.list = [];
    whatsappState.total = 0;
    whatsappState.error = "";
    whatsappState.loaded = false;
    activeChannel.value = canManageMail.value ? "mail" : "whatsapp";
    if (activeChannel.value === "mail" && canManageMail.value) {
      void initMailTab();
    } else if (canManageWhatsapp.value) {
      void loadWhatsappConversations();
    }
  },
  { immediate: true },
);
</script>
