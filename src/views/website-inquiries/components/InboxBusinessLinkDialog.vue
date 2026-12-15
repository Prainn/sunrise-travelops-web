<template>
  <AppDialog
    :model-value="controller.visible.value"
    :title="dialogTitle"
    :size="controller.step.value === 'confirm' ? 'lg' : 'xl'"
    :busy="controller.submitting.value"
    destroy-on-close
    @update:model-value="handleVisibleChange"
  >
    <template #header="{ titleId }">
      <div class="flex items-center justify-between gap-3 flex-wrap">
        <h2 :id="titleId" class="m-0 text-[19px] text-strong">
          {{ dialogTitle }}
        </h2>
        <div class="flex items-center gap-3 text-sm text-muted">
          <span :class="{ 'text-primary': controller.step.value !== 'confirm' }">
            1 {{ $t("inboxBusinessLink.selectStep") }}
          </span>
          <el-icon><ArrowRight /></el-icon>
          <span :class="{ 'text-primary': controller.step.value === 'confirm' }">
            2 {{ $t("inboxBusinessLink.confirmStep") }}
          </span>
        </div>
      </div>
    </template>
    <div v-if="context" class="inbox-business-link flex flex-col gap-4">
      <div class="inbox-business-link__context rounded-xl surface-muted p-4">
        <div class="flex flex-wrap items-center gap-x-[16px] gap-y-[6px] text-[13px]">
          <div class="flex items-center gap-[6px]">
            <span class="text-muted">{{ $t("inboxBusinessLink.channel") }}</span>
            <el-tag size="small" effect="plain">
              {{ $t(`inboxBusinessLink.channels.${context.channel}`) }}
            </el-tag>
          </div>
          <div class="flex items-center gap-[6px]">
            <span class="text-muted">{{ $t("websiteInquiry.customer") }}</span>
            <span class="font-600 text-strong">{{ context.customerLabel || $t("common.notSet") }}</span>
            <span v-if="showDistinctContact" class="text-muted">{{ context.customerContact }}</span>
          </div>
          <div class="flex items-center gap-[6px]">
            <span class="text-muted">{{ $t("whatsapp.owner") }}</span>
            <span class="font-600 text-strong">{{ context.ownerName || $t("whatsapp.views.unassigned") }}</span>
          </div>
        </div>
      </div>

      <template v-if="controller.step.value !== 'confirm'">
        <div
          v-if="controller.pendingLedger.value && controller.canViewLedger.value"
          class="rounded-[8px] border border-solid border-[var(--el-color-primary-light-5)] bg-[var(--el-color-primary-light-9)] px-[12px] py-[10px]"
        >
          <div class="flex flex-wrap items-center justify-between gap-[8px]">
            <div class="flex flex-wrap items-center gap-x-[12px] gap-y-[4px] text-[13px]">
              <span class="font-600 text-strong">{{ $t("inboxBusinessLink.pendingLedgerTitle") }}</span>
              <span class="font-600">{{ controller.pendingLedger.value.orderNo }}</span>
              <span v-if="controller.pendingLedger.value.ownerName" class="text-muted">
                {{ controller.pendingLedger.value.ownerName }}
              </span>
              <span v-if="controller.pendingLedger.value.departureDate" class="text-muted">
                {{ controller.pendingLedger.value.departureDate }}
              </span>
              <span v-if="controller.pendingLedger.value.itinerary" class="text-muted">
                {{ controller.pendingLedger.value.itinerary }}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-[8px]">
              <el-button
                v-if="context.canCreateInquiry"
                type="primary"
                size="small"
                @click="controller.requestCreateInquiry()"
              >
                {{ $t("inboxBusinessLink.createInquiryForLedger") }}
              </el-button>
              <el-button size="small" @click="controller.changePendingLedger()">
                {{ $t("inboxBusinessLink.changeLedger") }}
              </el-button>
            </div>
          </div>
        </div>

        <el-form label-position="top" @submit.prevent>
          <el-form-item :label="$t('common.keywords')" class="mb-[4px]!">
            <el-input
              :model-value="controller.keyword.value"
              clearable
              :placeholder="searchPlaceholder"
              @update:model-value="controller.setKeyword"
              @keydown.enter="runOnEnter($event, controller.search)"
              @clear="controller.search()"
            >
              <template #append>
                <el-button
                  :icon="Search"
                  :aria-label="$t('common.search')"
                  @click="controller.search()"
                />
              </template>
            </el-input>
          </el-form-item>
        </el-form>

        <div class="flex flex-wrap items-center justify-between gap-[8px] text-[12px] text-muted" aria-live="polite">
          <span>{{ $t("inboxBusinessLink.manualCheckHint") }}</span>
          <div class="flex flex-wrap items-center gap-[12px]">
            <span>{{ scopeText }}</span>
            <span class="font-600 text-strong">{{ $t("inboxBusinessLink.totalCount", { total: controller.total.value }) }}</span>
          </div>
        </div>

        <DataTable
          :data="controller.candidates.value"
          row-key="id"
          size="small"
          :loading="controller.loading.value"
          :height="320"
          :filtered="Boolean(controller.keyword.value.trim())"
          :error="controller.loadError.value"
          @retry="controller.loadCandidates()"
        >
          <template v-if="controller.step.value === 'select-inquiry'">
            <el-table-column :label="$t('websiteInquiry.systemCode')" min-width="150">
              <template #default="{ row }">
                <div class="flex flex-col gap-[2px]">
                  <span class="font-600 text-strong">{{ row.inquiryCode || row.id }}</span>
                  <span
                    v-if="controller.canViewLedger.value && row.orderNo"
                    class="text-[12px] text-muted"
                  >
                    {{ $t("inboxBusinessLink.pairedLedger") }}: {{ row.orderNo }}
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column :label="$t('websiteInquiry.customer')" min-width="160">
              <template #default="{ row }">
                <div class="flex flex-col gap-[2px]">
                  <span>{{ row.customerName || $t("common.notSet") }}</span>
                  <span v-if="row.contactInfo" class="text-[12px] text-muted break-all">
                    {{ row.contactInfo }}
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column :label="$t('ledger.direct.creator')" prop="ownerName" min-width="100" />
            <el-table-column :label="$t('inboxBusinessLink.travelDate')" min-width="110">
              <template #default="{ row }">
                {{ row.startDate || $t("common.notSet") }}
              </template>
            </el-table-column>
            <el-table-column :label="$t('common.status')" min-width="150">
              <template #default="{ row }">
                <div class="flex flex-col items-start gap-[4px]">
                  <el-tag
                    v-if="row.inquiryStatus"
                    size="small"
                    :type="INQUIRY_STATUS_TAG_TYPES[row.inquiryStatus as WebsiteInquiry['status']]"
                  >
                    {{ $t(`inquiry.statuses.${row.inquiryStatus}`) }}
                  </el-tag>
                  <span v-if="disabledReason(row as InboxBusinessCandidate)" class="text-[12px] text-[var(--el-color-danger)]">
                    {{ disabledReason(row as InboxBusinessCandidate) }}
                  </span>
                </div>
              </template>
            </el-table-column>
          </template>

          <template v-else>
            <el-table-column :label="$t('ledger.direct.orderNo')" min-width="150">
              <template #default="{ row }">
                <div class="flex flex-col gap-[2px]">
                  <span class="font-600 text-strong">{{ row.orderNo || row.id }}</span>
                  <span v-if="row.inquiryCode" class="text-[12px] text-muted">
                    {{ $t("inboxBusinessLink.pairedInquiry") }}: {{ row.inquiryCode }}
                  </span>
                  <span v-else class="text-[12px] text-muted">
                    {{ $t("inboxBusinessLink.standaloneLedger") }}
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column :label="$t('websiteInquiry.customer')" min-width="180">
              <template #default="{ row }">
                <div class="flex flex-col gap-[2px]">
                  <template v-if="row.inquiryId">
                    <span>{{ row.customerName || $t("common.notSet") }}</span>
                    <span v-if="row.contactInfo" class="text-[12px] text-muted break-all">
                      {{ row.contactInfo }}
                    </span>
                  </template>
                  <span v-if="row.itinerary" class="text-[12px] text-muted">
                    {{ row.itinerary }}
                  </span>
                  <span v-else-if="!row.inquiryId" class="text-[12px] text-muted">
                    {{ $t("common.notSet") }}
                  </span>
                </div>
              </template>
            </el-table-column>
            <el-table-column :label="$t('ledger.direct.creator')" prop="ownerName" min-width="100" />
            <el-table-column :label="$t('ledger.direct.departureDate')" min-width="110">
              <template #default="{ row }">
                {{ row.departureDate || row.startDate || $t("common.notSet") }}
              </template>
            </el-table-column>
            <el-table-column :label="$t('common.status')" min-width="160">
              <template #default="{ row }">
                <div class="flex flex-col items-start gap-[4px]">
                  <div class="flex flex-wrap items-center gap-[4px]">
                    <el-tag
                      v-if="row.orderStatus"
                      size="small"
                      :type="row.orderStatus === 'converted' ? 'success' : 'info'"
                    >
                      {{ $t(`ledger.direct.orderStatuses.${row.orderStatus}`) }}
                    </el-tag>
                    <el-tag
                      v-if="row.workflowStatus"
                      size="small"
                      :type="workflowTagType(row.workflowStatus)"
                    >
                      {{ $t(`ledger.direct.workflowStatuses.${row.workflowStatus}`) }}
                    </el-tag>
                  </div>
                  <span v-if="disabledReason(row as InboxBusinessCandidate)" class="text-[12px] text-[var(--el-color-danger)]">
                    {{ disabledReason(row as InboxBusinessCandidate) }}
                  </span>
                </div>
              </template>
            </el-table-column>
          </template>

          <el-table-column
            :label="$t('common.actions')"
            width="84"
            align="center"
            fixed="right"
          >
            <template #default="{ row }">
              <el-button
                type="primary"
                link
                size="small"
                :disabled="Boolean(disabledReason(row as InboxBusinessCandidate))"
                @click="controller.selectCandidate(row as InboxBusinessCandidate)"
              >
                {{ $t("inboxBusinessLink.selectAction") }}
              </el-button>
            </template>
          </el-table-column>
        </DataTable>

        <Pagination
          v-if="controller.total.value > 0"
          :page="controller.page.value"
          :limit="controller.pageSize.value"
          variant="compact"
          :page-sizes="[10, 20, 50]"
          :total="controller.total.value"
          @update:page="controller.setPage"
          @update:limit="controller.setPageSize"
          @pagination="controller.paginate"
        />
      </template>

      <template v-else-if="controller.selectedInquiry.value">
        <el-alert
          v-if="controller.selectedInquiry.value.newlyCreated"
          type="success"
          :closable="false"
          show-icon
          :title="$t('inboxBusinessLink.createdInquiryNotice')"
        />
        <el-alert
          v-else-if="controller.selectedInquiry.value.fromConversation"
          type="info"
          :closable="false"
          show-icon
          :title="$t('inboxBusinessLink.adoptedConversationInquiry')"
        />

        <el-descriptions class="inbox-link-summary" :column="1" border>
          <el-descriptions-item :label="$t('inboxBusinessLink.currentConsultation')">
            <div class="flex flex-wrap items-center gap-x-[12px] gap-y-[4px]">
              <el-tag size="small" effect="plain">
                {{ $t(`inboxBusinessLink.channels.${context.channel}`) }}
              </el-tag>
              <span>{{ context.customerLabel || $t("common.notSet") }}</span>
              <span v-if="showDistinctContact" class="text-muted">{{ context.customerContact }}</span>
              <span class="text-muted">
                {{ $t("whatsapp.owner") }}: {{ context.ownerName || $t("whatsapp.views.unassigned") }}
              </span>
            </div>
          </el-descriptions-item>

          <el-descriptions-item :label="$t('inboxBusinessLink.targetInquiry')">
            <div class="flex flex-wrap items-center gap-x-[12px] gap-y-[4px]">
              <span class="font-600 text-strong">
                {{ controller.selectedInquiry.value.inquiryCode || controller.selectedInquiry.value.inquiryId }}
              </span>
              <span v-if="controller.selectedInquiry.value.customerName">
                {{ controller.selectedInquiry.value.customerName }}
              </span>
              <span v-if="controller.selectedInquiry.value.ownerName" class="text-muted">
                {{ $t("ledger.direct.creator") }}: {{ controller.selectedInquiry.value.ownerName }}
              </span>
              <span v-if="controller.selectedInquiry.value.startDate" class="text-muted">
                {{ controller.selectedInquiry.value.startDate }}
              </span>
              <el-tag
                v-if="controller.selectedInquiry.value.inquiryStatus"
                size="small"
                :type="INQUIRY_STATUS_TAG_TYPES[controller.selectedInquiry.value.inquiryStatus]"
              >
                {{ $t(`inquiry.statuses.${controller.selectedInquiry.value.inquiryStatus}`) }}
              </el-tag>
            </div>
          </el-descriptions-item>

          <el-descriptions-item
            v-if="controller.canViewLedger.value"
            :label="$t('inboxBusinessLink.targetLedger')"
          >
            <div v-if="controller.selectedLedger.value" class="flex flex-wrap items-center gap-x-[12px] gap-y-[4px]">
              <span class="font-600 text-strong">{{ controller.selectedLedger.value.orderNo }}</span>
              <span v-if="controller.selectedLedger.value.ownerName" class="text-muted">
                {{ $t("ledger.direct.creator") }}: {{ controller.selectedLedger.value.ownerName }}
              </span>
              <span v-if="controller.selectedLedger.value.departureDate" class="text-muted">
                {{ controller.selectedLedger.value.departureDate }}
              </span>
              <span v-if="controller.selectedLedger.value.itinerary" class="text-muted">
                {{ controller.selectedLedger.value.itinerary }}
              </span>
              <el-tag
                v-if="controller.selectedLedger.value.orderStatus"
                size="small"
                :type="controller.selectedLedger.value.orderStatus === 'converted' ? 'success' : 'info'"
              >
                {{ $t(`ledger.direct.orderStatuses.${controller.selectedLedger.value.orderStatus}`) }}
              </el-tag>
              <el-tag
                v-if="controller.selectedLedger.value.workflowStatus"
                size="small"
                :type="workflowTagType(controller.selectedLedger.value.workflowStatus)"
              >
                {{ $t(`ledger.direct.workflowStatuses.${controller.selectedLedger.value.workflowStatus}`) }}
              </el-tag>
            </div>
            <span v-else class="text-muted">{{ $t("inboxBusinessLink.noTargetLedger") }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <template v-if="controller.requiresLockConfirmation.value">
          <el-alert
            type="warning"
            :closable="false"
            show-icon
            :title="$t('inboxBusinessLink.assignmentLockWarning')"
          />
          <el-checkbox
            class="inbox-link-lock"
            :model-value="controller.lockConfirmed.value"
            :disabled="controller.submitting.value"
            @update:model-value="controller.setLockConfirmed(Boolean($event))"
          >
            {{ $t("inboxBusinessLink.assignmentLockConfirmLabel") }}
          </el-checkbox>
        </template>
      </template>
    </div>

    <template #footer>
      <el-button :disabled="controller.submitting.value" @click="controller.cancel()">
        {{ $t("common.cancel") }}
      </el-button>
      <template v-if="controller.step.value === 'confirm'">
        <el-button :disabled="controller.submitting.value" @click="controller.backToSelection()">
          {{ $t("inboxBusinessLink.backToSelect") }}
        </el-button>
        <el-button
          type="primary"
          :loading="controller.submitting.value"
          :disabled="!controller.canSubmit.value"
          @click="controller.submit()"
        >
          {{ $t("inboxBusinessLink.confirmSubmit") }}
        </el-button>
      </template>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { ArrowRight, Search } from "@element-plus/icons-vue";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import type { DirectLedgerWorkflowStatus } from "@/types/direct-ledger";
import type { InboxBusinessCandidate, WebsiteInquiry } from "@/types/website";
import { runOnEnter } from "@/utils";
import { INQUIRY_STATUS_TAG_TYPES } from "@/views/inquiries/options";
import type { InboxBusinessLinkContext, InboxBusinessLinkController } from "./useInboxBusinessLink";

const props = defineProps<{
  context: InboxBusinessLinkContext | null;
  controller: InboxBusinessLinkController;
}>();

const { t } = useI18n();

const dialogTitle = computed(() => {
  if (props.controller.step.value === "confirm") return t("inboxBusinessLink.confirmTitle");
  if (props.controller.step.value === "select-ledger") return t("inboxBusinessLink.selectLedgerTitle");
  if (props.controller.pendingLedger.value) return t("inboxBusinessLink.pairInquiryTitle");
  return t("inboxBusinessLink.selectInquiryTitle");
});

const searchPlaceholder = computed(() => {
  if (props.controller.step.value === "select-ledger") return t("inboxBusinessLink.ledgerSearchPlaceholder");
  return props.controller.canViewLedger.value
    ? t("inboxBusinessLink.inquirySearchPlaceholder")
    : t("inboxBusinessLink.inquirySearchPlaceholderNoLedger");
});

const scopeText = computed(() =>
  t(props.controller.allScope.value ? "inboxBusinessLink.scopeAll" : "inboxBusinessLink.scopeOwn"),
);

const showDistinctContact = computed(() => {
  const ctx = props.context;
  return Boolean(ctx?.customerContact && ctx.customerContact !== ctx.customerLabel);
});

function disabledReason(row: InboxBusinessCandidate): string | null {
  return props.controller.disabledReasonOf(row);
}

function workflowTagType(status: DirectLedgerWorkflowStatus): "success" | "warning" | "info" {
  if (status === "operated") return "success";
  if (status === "pending_confirmation") return "warning";
  return "info";
}

function handleVisibleChange(opened: boolean) {
  if (!opened) props.controller.cancel();
}
</script>

<style scoped lang="scss">
.inbox-link-summary {
  overflow-wrap: anywhere;

  :deep(.el-descriptions__label) { width: 24%; }
  :deep(.el-descriptions__body) {
    border-radius: var(--custom-radius);
    overflow: hidden;
  }
}

.inbox-link-lock.el-checkbox {
  height: auto;

  :deep(.el-checkbox__label) {
    white-space: normal;
    line-height: 1.5;
  }
}
</style>
