<template>
  <div class="assistant-form-panel flex flex-col gap-3 min-h-0">
    <div class="flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-[var(--divider-color)] pb-2.5">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.title") }}
        </span>
        <el-tag v-if="task" size="small" :type="stateTagType(task.state)">
          {{ $t(`websiteAssistant.form.states.${task.state}`) }}
        </el-tag>
        <span v-if="task" class="text-xs text-muted tabular-nums">
          v{{ task.version }}
        </span>
      </div>
      <div class="flex items-center gap-1.5">
        <el-button
          v-if="task && task.state !== 'created' && task.state !== 'cancelled'"
          size="small"
          :loading="refreshing"
          @click="reloadTask"
        >
          {{ $t("common.refresh") }}
        </el-button>
        <el-button size="small" @click="emit('close')">
          {{ $t("common.close") }}
        </el-button>
      </div>
    </div>

    <!-- 未启动任务：新建或选择已有询盘配置 -->
    <div v-if="!task" class="flex flex-col gap-3 overflow-y-auto pr-1">
      <el-alert
        type="info"
        :closable="false"
        :title="$t('websiteAssistant.form.selectedMessagesCount', { count: selectedMessages.length })"
      />

      <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3">
        <div class="mb-2 text-xs font-500 text-muted">
          {{ $t("websiteAssistant.form.selectedOriginal") }}
        </div>
        <ol class="m-0 pl-4 flex flex-col gap-1.5 text-xs text-strong">
          <li
            v-for="msg in selectedMessages"
            :key="msg.id"
            class="whitespace-pre-wrap break-words"
          >
            {{ msg.question }}
          </li>
        </ol>
      </div>

      <el-radio-group v-model="mode" :disabled="submitting">
        <el-radio-button v-if="canCreateInquiry" value="new">
          {{ $t("websiteAssistant.form.modeNew") }}
        </el-radio-button>
        <el-radio-button value="append">
          {{ $t("websiteAssistant.form.modeAppend") }}
        </el-radio-button>
      </el-radio-group>

      <div v-if="mode === 'append'" class="flex flex-col gap-2">
        <div class="text-xs text-muted">
          {{ $t(managesWebsite ? "websiteAssistant.form.managerAppendHint" : "websiteAssistant.form.appendHint") }}
        </div>
        <el-select
          v-model="targetInquiryId"
          filterable
          remote
          clearable
          autocomplete="new-password"
          :remote-method="searchEditableInquiries"
          :loading="inquiriesLoading"
          :placeholder="$t('websiteAssistant.form.selectInquiryPlaceholder')"
          class="w-full"
        >
          <el-option
            v-for="item in editableInquiries"
            :key="item.id"
            :value="item.id"
            :label="`${item.code} - ${item.customerName || '-'} (${$t('itinerary.durationDays', { days: item.plannedDays })})`"
          />
        </el-select>
      </div>

      <div
        v-if="availableExplicitSource"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3 flex flex-col gap-1.5"
      >
        <el-checkbox v-model="attachExplicitSource" :disabled="submitting">
          {{
            $t("websiteAssistant.form.attachExplicitSource", {
              channel: availableExplicitSource.channel === "mail" ? $t("websiteAssistant.form.channelMail") : "WhatsApp",
              label: availableExplicitSource.label || availableExplicitSource.id,
            })
          }}
        </el-checkbox>
        <span class="text-xs text-muted">
          {{ $t("websiteAssistant.form.explicitSourceHint") }}
        </span>
      </div>

      <div v-if="chooseOwner" class="flex flex-col gap-2">
        <label for="assistant-coordinator" class="text-sm text-strong">{{ $t("inquiry.owner") }}</label>
        <el-select
          id="assistant-coordinator"
          v-model="ownerId"
          filterable
          autocomplete="new-password"
          :loading="ownersLoading"
          :disabled="submitting"
          :placeholder="$t('websiteInquiry.ownerRequired')"
          @visible-change="(open) => { if (open && !owners.length) void loadOwners(); }"
        >
          <el-option
            v-for="item in owners"
            :key="item.id"
            :value="item.id"
            :label="item.name"
          />
        </el-select>
      </div>
      <div v-else-if="managesWebsite && mode === 'new' && attachExplicitSource && availableExplicitSource" class="text-xs text-muted">
        {{ $t("websiteAssistant.form.sourceOwnerHint") }}
      </div>

      <el-alert
        v-if="conflictInquiryId"
        type="warning"
        :closable="false"
        show-icon
      >
        <template #title>
          {{ $t("websiteAssistant.form.sourceBoundConflict") }}
        </template>
        <div class="mt-2 flex flex-wrap gap-2">
          <el-button size="small" type="primary" @click="openInquiryPage(conflictInquiryId)">
            {{ $t("websiteAssistant.form.openBoundInquiry") }}
          </el-button>
          <el-button size="small" @click="switchToAppendInquiry(conflictInquiryId)">
            {{ $t("websiteAssistant.form.appendToBoundInquiry") }}
          </el-button>
        </div>
      </el-alert>

      <el-alert
        v-if="actionError"
        type="error"
        :closable="false"
        :title="actionError"
      />

      <div class="flex justify-end gap-2 pt-2">
        <el-button @click="emit('close')">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="submitting"
          :disabled="!canStartCheck"
          @click="startCheck"
        >
          {{ $t("websiteAssistant.form.startCheck") }}
        </el-button>
      </div>
    </div>

    <div v-else-if="task.state === 'processing'" class="flex flex-col gap-3">
      <el-alert
        v-if="actionError"
        type="error"
        :closable="false"
        :title="actionError"
      />
      <el-button
        type="danger"
        plain
        :loading="submitting"
        @click="cancelTask"
      >
        {{ $t("websiteAssistant.form.cancelTask") }}
      </el-button>
    </div>

    <!-- 已创建完成 -->
    <div v-else-if="task.state === 'created' && task.result" class="flex flex-col gap-3">
      <el-alert
        type="success"
        :closable="false"
        show-icon
        :title="$t('websiteAssistant.form.createdSuccess', { inquiryCode: task.result.code, itineraryCode: task.result.itineraryCode })"
      />
      <div class="flex flex-wrap gap-2">
        <el-button
          type="primary"
          @click="openDraftItinerary(task.result.inquiryId, task.result.itineraryId)"
        >
          {{ $t("websiteAssistant.form.openDraftItinerary") }}
        </el-button>
        <el-button @click="openInquiryPage(task.result.inquiryId)">
          {{ $t("websiteAssistant.form.openBoundInquiry") }}
        </el-button>
      </div>
    </div>

    <!-- 已取消 -->
    <div v-else-if="task.state === 'cancelled'" class="flex flex-col gap-3">
      <el-alert
        type="info"
        :closable="false"
        :title="$t('websiteAssistant.form.cancelledNotice')"
      />
    </div>

    <!-- 核对预览与补发 -->
    <div v-else-if="task.payload" class="flex flex-col gap-3 overflow-y-auto pr-1 min-h-0 flex-1">
      <el-alert
        v-if="isSessionDifferent"
        type="warning"
        :closable="false"
        show-icon
      >
        <template #title>
          {{ $t("websiteAssistant.form.belongsToOtherSession") }}
        </template>
        <div class="mt-2">
          <el-button
            size="small"
            type="primary"
            :loading="submitting"
            :disabled="sessionReadOnly"
            @click="moveToCurrentSession"
          >
            {{ $t("websiteAssistant.form.continueHere") }}
          </el-button>
        </div>
      </el-alert>

      <el-alert
        v-if="sessionReadOnly && !isSessionDifferent"
        type="warning"
        :closable="false"
        show-icon
        :title="$t('websiteAssistant.form.sessionReadOnlyHint')"
      />

      <el-alert
        v-if="actionError"
        type="error"
        :closable="false"
        :title="actionError"
      />

      <!-- 缺项与冲突 -->
      <div
        v-if="task.payload.preview.issues.length"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--el-color-danger-light-5)] bg-[var(--el-color-danger-light-9)] p-3"
      >
        <div class="mb-1.5 text-xs font-600 text-[var(--el-color-danger)]">
          {{ $t("websiteAssistant.form.issuesTitle", { count: task.payload.preview.issues.length }) }}
        </div>
        <ul class="m-0 pl-4 flex flex-col gap-1 text-xs text-strong">
          <li v-for="(issue, idx) in task.payload.preview.issues" :key="idx">
            {{ issue }}
          </li>
        </ul>
      </div>

      <!-- 系统默认与差异提示 -->
      <div
        v-if="task.payload.preview.changes.length"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--el-color-warning-light-5)] bg-[var(--el-color-warning-light-9)] p-3"
      >
        <div class="mb-1.5 text-xs font-600 text-[var(--el-color-warning-dark-2)]">
          {{ $t("websiteAssistant.form.changesTitle") }}
        </div>
        <ul class="m-0 pl-4 flex flex-col gap-1 text-xs text-strong">
          <li v-for="(chg, idx) in task.payload.preview.changes" :key="idx">
            {{ chg }}
          </li>
        </ul>
      </div>

      <!-- 定稿原文与来源 -->
      <details class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3">
        <summary class="cursor-pointer text-xs font-600 text-strong">
          {{ $t("websiteAssistant.form.originalAndSource") }}
        </summary>
        <div class="mt-2 flex flex-col gap-1.5 text-xs">
          <div class="text-muted">
            {{
              task.payload.start.inquiryId
                ? $t("websiteAssistant.form.sourceAppend", { id: task.payload.start.inquiryId })
                : $t("websiteAssistant.form.sourceNew")
            }}
            <span v-if="task.payload.start.source">
              / {{ task.payload.start.source.channel === "mail" ? $t("websiteAssistant.form.channelMail") : "WhatsApp" }} ({{ task.payload.start.source.id }})
            </span>
          </div>
          <div
            v-for="(line, idx) in task.payload.original"
            :key="idx"
            class="whitespace-pre-wrap break-words rounded bg-[var(--content-bg)] p-2 text-strong"
          >
            {{ line }}
          </div>
        </div>
      </details>

      <!-- 询盘摘要与覆盖日序 -->
      <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] p-3">
        <div class="mb-2 text-xs font-600 text-strong">
          {{ $t("websiteAssistant.form.inquirySummary") }}
        </div>
        <el-descriptions :column="2" size="small" border>
          <el-descriptions-item v-if="task.payload.preview.owner" :label="$t('inquiry.owner')">
            {{ task.payload.preview.owner }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteInquiry.customerName')">
            {{ task.payload.preview.inquiry.customerName || "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.form.country')">
            {{ task.payload.fields.country || "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteInquiry.contactInfo')">
            {{ task.payload.preview.inquiry.contactInfo || "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.form.plannedDays')">
            {{ task.payload.preview.inquiry.plannedDays ?? "-" }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.form.serviceDates')">
            {{
              task.payload.preview.inquiry.serviceDates?.length
                ? task.payload.preview.inquiry.serviceDates.join(", ")
                : (task.payload.preview.inquiry.startDate || "-")
            }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.form.coveredDays')">
            {{
              task.payload.preview.coveredDays.length
                ? task.payload.preview.coveredDays.map(d => `D${d}`).join(", ")
                : "-"
            }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('websiteAssistant.form.requirements')" :span="2">
            <span class="whitespace-pre-wrap break-words">
              {{ task.payload.preview.inquiry.requirements || "-" }}
            </span>
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <!-- 逐日预览（保留备选/自理/不含/未知及可见性，内部备注单列） -->
      <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] p-3 flex flex-col gap-2">
        <div class="text-xs font-600 text-strong">
          {{ $t("websiteAssistant.form.daysPreview") }}
        </div>
        <div
          v-for="day in task.payload.fields.days ?? []"
          :key="day.number"
          class="rounded border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-2.5 text-xs flex flex-col gap-1.5"
        >
          <div class="font-600 text-strong">
            D{{ day.number }}: {{ day.depart || "-" }}
            <span v-if="day.via.length"> → {{ day.via.join(" → ") }}</span>
            → {{ day.end || "-" }}
            <span v-if="day.overnight" class="text-muted"> ({{ $t("websiteAssistant.form.overnight") }}: {{ day.overnight }})</span>
          </div>
          <div v-if="day.visits.length" class="flex flex-col gap-1">
            <span class="text-muted">{{ $t("websiteAssistant.form.visits") }}:</span>
            <div v-for="(v, idx) in day.visits" :key="idx" class="pl-2 flex flex-wrap items-center gap-1.5">
              <span>{{ v.name }}</span>
              <el-tag size="small" type="info">
                {{ v.fee }}
              </el-tag>
              <el-tag size="small" :type="v.show && v.fee !== 'UNKNOWN' ? 'success' : 'warning'">
                {{ v.show && v.fee !== 'UNKNOWN' ? $t("websiteAssistant.form.visibleToGuest") : $t("websiteAssistant.form.hiddenFromGuest") }}
              </el-tag>
            </div>
          </div>
          <div v-if="day.transport.length" class="flex flex-col gap-1">
            <span class="text-muted">{{ $t("websiteAssistant.form.transport") }}:</span>
            <div v-for="(tr, idx) in day.transport" :key="idx" class="pl-2 flex flex-wrap items-center gap-1.5">
              <span>{{ tr.name || `${tr.from}→${tr.to}` }} ({{ tr.mode }})</span>
              <el-tag size="small" type="info">
                {{ tr.fee }}
              </el-tag>
              <el-tag v-if="tr.pickup" size="small" type="success">
                {{ $t("websiteAssistant.form.pickup") }}
              </el-tag>
              <el-tag v-if="tr.dropoff" size="small" type="success">
                {{ $t("websiteAssistant.form.dropoff") }}
              </el-tag>
            </div>
          </div>
          <div v-if="day.meals.length" class="flex flex-wrap gap-1.5">
            <span class="text-muted">{{ $t("websiteAssistant.form.meals") }}:</span>
            <span v-for="(meal, idx) in day.meals" :key="idx">
              {{ meal.slot }}: {{ meal.name }} ({{ meal.fee }})
            </span>
          </div>
          <div v-if="day.hotels.length" class="flex flex-wrap gap-1.5">
            <span class="text-muted">{{ $t("websiteAssistant.form.hotels") }}:</span>
            <span v-for="(hotel, idx) in day.hotels" :key="idx">
              {{ hotel.name }} {{ hotel.tier ? `[${hotel.tier}]` : "" }} {{ hotel.room }}
              {{ hotel.breakfast === true ? $t("websiteAssistant.form.breakfastYes") : hotel.breakfast === false ? $t("websiteAssistant.form.breakfastNo") : "" }}
            </span>
          </div>
          <div v-if="day.services.length" class="flex flex-col gap-1">
            <span class="text-muted">{{ $t("websiteAssistant.form.services") }}:</span>
            <div v-for="(svc, idx) in day.services" :key="idx" class="pl-2 flex flex-wrap items-center gap-1.5">
              <span>{{ svc.name }}</span>
              <el-tag size="small" type="info">
                {{ svc.fee }}
              </el-tag>
              <el-tag size="small" :type="svc.show && svc.fee !== 'UNKNOWN' ? 'success' : 'warning'">
                {{ svc.show && svc.fee !== 'UNKNOWN' ? $t("websiteAssistant.form.visibleToGuest") : $t("websiteAssistant.form.hiddenFromGuest") }}
              </el-tag>
            </div>
          </div>
          <div v-if="day.guide" class="text-muted">
            {{ $t("websiteAssistant.form.guide") }}: {{ day.guide }}
          </div>
          <div v-if="day.internal" class="rounded bg-[var(--el-color-warning-light-9)] px-2 py-1 text-[var(--el-color-warning-dark-2)]">
            {{ $t("websiteAssistant.form.internalRemarkOnly") }}: {{ day.internal }}
          </div>
        </div>
      </div>

      <!-- 补发与结构化更正 -->
      <div
        v-if="!isSessionDifferent && !sessionReadOnly"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] p-3 flex flex-col gap-2"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-600 text-strong">
            {{ $t("websiteAssistant.form.supplementTitle") }}
          </span>
          <el-switch
            v-model="structuredMode"
            :active-text="$t('websiteAssistant.form.structuredMode')"
          />
        </div>

        <el-input
          v-model="correctionNote"
          type="textarea"
          :rows="2"
          :maxlength="5000"
          :disabled="submitting"
          :placeholder="$t('websiteAssistant.form.supplementPlaceholder')"
        />

        <div v-if="structuredMode" class="flex flex-col gap-2 rounded bg-[var(--surface-muted)] p-2.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <el-input v-model.trim="patchDraft.customerName" size="small" :placeholder="$t('websiteInquiry.customerName')" />
            <el-input v-model.trim="patchDraft.country" size="small" :placeholder="$t('websiteAssistant.form.country')" />
            <el-input v-model.trim="patchDraft.contactInfo" size="small" :placeholder="$t('websiteInquiry.contactInfo')" />
            <el-input-number
              v-model="patchDraft.plannedDays"
              size="small"
              :min="1"
              :max="365"
              :placeholder="$t('websiteAssistant.form.plannedDays')"
            />
            <el-date-picker
              v-model="patchDraft.startDate"
              type="date"
              size="small"
              value-format="YYYY-MM-DD"
              clearable
              :placeholder="$t('common.startDate')"
            />
            <el-input-number
              v-model="patchDraft.pax"
              size="small"
              :min="1"
              :max="10000"
              :placeholder="$t('common.pax')"
            />
          </div>
          <el-input
            v-model="patchDraft.requirements"
            type="textarea"
            size="small"
            :rows="2"
            :placeholder="$t('websiteAssistant.form.requirements')"
          />
          <el-checkbox v-model="clearUnresolved">
            {{ $t("websiteAssistant.form.clearUnresolved") }}
          </el-checkbox>
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs text-muted">{{ $t("websiteAssistant.form.editModifiedDaysHint") }}</span>
              <el-select
                v-model="editingDayNumber"
                size="small"
                clearable
                autocomplete="new-password"
                :placeholder="$t('websiteAssistant.form.selectDayToEdit')"
                class="w-36"
                @change="loadDayPatch"
              >
                <el-option
                  v-for="day in task.payload.fields.days ?? []"
                  :key="day.number"
                  :value="day.number"
                  :label="`D${day.number}`"
                />
              </el-select>
            </div>
            <div v-if="editingDayNumber !== null && dayPatch" class="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded border border-solid border-[var(--divider-color)] bg-[var(--content-bg)] p-2">
              <el-input v-model.trim="dayPatch.depart" size="small" :placeholder="$t('websiteItineraryUi.departureCity')" />
              <el-input v-model.trim="dayPatch.end" size="small" :placeholder="$t('websiteItineraryUi.arrivalCity')" />
              <el-input v-model.trim="dayPatch.overnight" size="small" :placeholder="$t('websiteAssistant.form.overnight')" />
              <el-input v-model.trim="dayPatch.guide" size="small" :placeholder="$t('websiteAssistant.form.guide')" />
              <el-input
                v-model="dayPatch.internal"
                size="small"
                :maxlength="200"
                class="sm:col-span-2"
                :placeholder="$t('websiteAssistant.form.internalRemarkOnly')"
              />
            </div>
          </div>
        </div>

        <div class="flex justify-end">
          <el-button
            size="small"
            type="primary"
            plain
            :loading="submitting"
            :disabled="!correctionNote.trim()"
            @click="submitCorrection"
          >
            {{ $t("websiteAssistant.form.submitSupplement") }}
          </el-button>
        </div>
      </div>

      <!-- 底部操作：取消、确认创建（仅 state=ready 且 issues 为空显示） -->
      <div class="flex flex-wrap items-center justify-between gap-2 border-0 border-t border-solid border-[var(--divider-color)] pt-2.5">
        <el-button
          type="danger"
          plain
          size="small"
          :loading="submitting"
          @click="cancelTask"
        >
          {{ $t("websiteAssistant.form.cancelTask") }}
        </el-button>

        <el-button
          v-if="canConfirmCreate"
          type="primary"
          :loading="confirming"
          :disabled="submitting"
          @click="confirmCreate"
        >
          {{ $t("websiteAssistant.form.confirmCreate") }}
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import { ApiErrorCode } from "@/api/error-code";
import { isApiError } from "@/api/request";
import { useOpenInNewTab } from "@/composables";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage, websiteService, type WebsiteOwnerOption } from "@/services/website.service";
import type { WebsiteInquiry } from "@/types/website";
import type {
  AssistantFormDay,
  AssistantFormFields,
  AssistantFormTask,
  AssistantTurn,
} from "@/types/website-assistant";
import { hasPerm } from "@/utils/auth";
import { hasAllWebsiteCandidateScope } from "@/utils/permission";
import { useUserStore } from "@/stores/user";
import { useAssistantRuntime } from "./assistant-runtime";

defineOptions({ name: "AssistantFormPanel" });

const props = defineProps<{
  sessionId: string;
  sessionReadOnly: boolean;
  selectedMessages: AssistantTurn[];
  task: AssistantFormTask | null;
}>();

const emit = defineEmits<{
  (event: "update:task", value: AssistantFormTask | null): void;
  (event: "close"): void;
  (event: "session-refresh"): void;
}>();

const { t } = useI18n();
const openInNewTab = useOpenInNewTab();
const runtime = useAssistantRuntime();

const userStore = useUserStore();
const managesWebsite = computed(() => hasAllWebsiteCandidateScope(userStore.userInfo));
const ownerId = ref("");
const owners = ref<WebsiteOwnerOption[]>([]);
const ownersLoading = ref(false);
const canCreateInquiry = computed(() => hasPerm("website:inquiry:create"));
const mode = ref<"new" | "append">(canCreateInquiry.value ? "new" : "append");
const targetInquiryId = ref("");
const editableInquiries = ref<WebsiteInquiry[]>([]);
const inquiriesLoading = ref(false);
const attachExplicitSource = ref(false);

const submitting = ref(false);
let pendingRequest: { input: string; id: string } | undefined;
const confirming = ref(false);
const refreshing = ref(false);
const actionError = ref("");
const conflictInquiryId = ref("");

const correctionNote = ref("");
const structuredMode = ref(false);
const clearUnresolved = ref(false);
const editingDayNumber = ref<number | null>(null);
const dayPatch = ref<AssistantFormDay | null>(null);

const patchDraft = reactive<{
  customerName: string;
  contactInfo: string;
  country: string;
  requirements: string;
  plannedDays: number | undefined;
  startDate: string | null;
  pax: number | undefined;
}>({
  customerName: "",
  contactInfo: "",
  country: "",
  requirements: "",
  plannedDays: undefined,
  startDate: null,
  pax: undefined,
});

const availableExplicitSource = computed(() => {
  const src = runtime.state.explicitSource;
  if (!src) return null;
  if (src.channel === "mail" && !hasPerm("mail:inquiry:create")) return null;
  if (src.channel === "whatsapp" && !hasPerm("whatsapp:inquiry:create")) return null;
  return src;
});

const chooseOwner = computed(() =>
  !props.task && mode.value === "new" && canCreateInquiry.value && managesWebsite.value
  && !(attachExplicitSource.value && availableExplicitSource.value),
);

async function loadOwners() {
  if (ownersLoading.value) return;
  ownersLoading.value = true;
  actionError.value = "";
  const guard = runtime.captureGuard();
  try {
    const list = await websiteService.owners("website");
    if (runtime.isGuardValid(guard)) owners.value = list;
  } catch (cause) {
    if (runtime.isGuardValid(guard) && chooseOwner.value) actionError.value = websiteErrorMessage(cause);
  } finally {
    ownersLoading.value = false;
  }
}

const isSessionDifferent = computed(
  () => Boolean(props.task && props.task.session_id !== props.sessionId),
);

const canStartCheck = computed(() => {
  if (props.sessionReadOnly || !props.selectedMessages.length) return false;
  if (mode.value === "append") return Boolean(targetInquiryId.value);
  return canCreateInquiry.value && (!chooseOwner.value || owners.value.some((item) => item.id === ownerId.value));
});

const canConfirmCreate = computed(() => {
  const current = props.task;
  if (!current || !current.payload) return false;
  if (isSessionDifferent.value || props.sessionReadOnly) return false;
  return current.state === "ready" && current.payload.preview.issues.length === 0;
});

function stateTagType(state: AssistantFormTask["state"]) {
  if (state === "created") return "success";
  if (state === "ready") return "primary";
  if (state === "cancelled") return "info";
  return "warning";
}

function syncPatchDefaults(task: AssistantFormTask | null) {
  const f = task?.payload?.fields;
  patchDraft.customerName = f?.customerName ?? "";
  patchDraft.contactInfo = f?.contactInfo ?? "";
  patchDraft.country = f?.country ?? "";
  patchDraft.requirements = f?.requirements ?? "";
  patchDraft.plannedDays = f?.plannedDays;
  patchDraft.startDate = f?.startDate ?? null;
  patchDraft.pax = f?.pax ?? undefined;
  clearUnresolved.value = false;
  editingDayNumber.value = null;
  dayPatch.value = null;
}

watch(
  () => props.task,
  (next) => {
    actionError.value = "";
    if (pendingRequest && next?.payload?.requests.includes(pendingRequest.id)) {
      pendingRequest = undefined;
      correctionNote.value = "";
    }
    syncPatchDefaults(next);
  },
  { immediate: true },
);

watch(chooseOwner, (required) => {
  if (required && !owners.value.length) void loadOwners();
  if (!required) ownerId.value = "";
}, { immediate: true });

async function searchEditableInquiries(keyword = "") {
  inquiriesLoading.value = true;
  try {
    const res = await websiteService.inquiries({
      businessUnit: "website",
      keyword: keyword.trim() || undefined,
      page: 1,
      pageSize: 20,
    });
    editableInquiries.value = res.list.filter(
      (item) => item.businessUnit === "website" && item.canEdit && item.canCreateItinerary,
    );
  } catch (cause) {
    actionError.value = websiteErrorMessage(cause);
  } finally {
    inquiriesLoading.value = false;
  }
}

watch(mode, (val) => {
  if (val === "append" && !editableInquiries.value.length) {
    void searchEditableInquiries();
  }
});

function loadDayPatch(dayNum: number | null) {
  if (dayNum === null || !props.task?.payload?.fields.days) {
    dayPatch.value = null;
    return;
  }
  const found = props.task.payload.fields.days.find((d) => d.number === dayNum);
  dayPatch.value = found ? (JSON.parse(JSON.stringify(found)) as AssistantFormDay) : null;
}

function requestIdFor(input: object) {
  const key = JSON.stringify(input);
  if (pendingRequest?.input !== key) pendingRequest = { input: key, id: crypto.randomUUID() };
  return pendingRequest.id;
}

async function startCheck() {
  if (!canStartCheck.value || submitting.value) return;
  const guard = runtime.captureGuard();
  submitting.value = true;
  actionError.value = "";
  conflictInquiryId.value = "";
  const src = attachExplicitSource.value ? availableExplicitSource.value : null;
  const sourcePayload = src
    ? src.channel === "mail"
      ? { channel: "mail" as const, id: src.id, messageId: src.messageId, version: src.version }
      : { channel: "whatsapp" as const, id: src.id, version: src.version }
    : undefined;

  const input = {
    sessionId: props.sessionId,
    messages: props.selectedMessages.map((m) => m.id),
    ...(mode.value === "append" && targetInquiryId.value ? { inquiryId: targetInquiryId.value } : {}),
    ...(chooseOwner.value ? { ownerId: ownerId.value } : {}),
    ...(sourcePayload ? { source: sourcePayload } : {}),
  };
  const requestId = requestIdFor(input);
  try {
    const created = await websiteAssistantService.startForm({ ...input, requestId });
    pendingRequest = undefined;
    if (!runtime.isGuardValid(guard)) return;
    emit("update:task", created);
    emit("session-refresh");
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && cause.code === ApiErrorCode.REQUEST_TIMEOUT) {
      // 超时先按同一 taskId 回查，禁止盲目重建。
      try {
        const recovered = await websiteAssistantService.getForm(requestId);
        if (!runtime.isGuardValid(guard)) return;
        pendingRequest = undefined;
        emit("update:task", recovered);
        emit("session-refresh");
        return;
      } catch {
        // 回查未命中则展示超时错误
      }
    }
    if (isApiError(cause) && cause.status === 409 && typeof cause.details?.inquiryId === "string") {
      conflictInquiryId.value = cause.details.inquiryId;
    }
    actionError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard)) submitting.value = false;
  }
}

async function reloadTask() {
  if (!props.task || refreshing.value) return;
  const guard = runtime.captureGuard();
  refreshing.value = true;
  actionError.value = "";
  try {
    const latest = await websiteAssistantService.getForm(props.task.id);
    if (!runtime.isGuardValid(guard)) return;
    emit("update:task", latest);
    if (latest.state === "processing") emit("session-refresh");
    return latest;
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    actionError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard)) refreshing.value = false;
  }
}

function buildStructuredPatch(): AssistantFormFields | undefined {
  if (!structuredMode.value || !props.task?.payload) return undefined;
  const orig = props.task.payload.fields;
  const patch: AssistantFormFields = {};
  if (patchDraft.customerName && patchDraft.customerName !== (orig.customerName ?? "")) {
    patch.customerName = patchDraft.customerName;
  }
  if (patchDraft.contactInfo !== (orig.contactInfo ?? "")) {
    patch.contactInfo = patchDraft.contactInfo;
  }
  if (patchDraft.country && patchDraft.country !== (orig.country ?? "")) {
    patch.country = patchDraft.country;
  }
  if (patchDraft.requirements && patchDraft.requirements !== (orig.requirements ?? "")) {
    patch.requirements = patchDraft.requirements;
  }
  if (patchDraft.plannedDays !== undefined && patchDraft.plannedDays !== orig.plannedDays) {
    patch.plannedDays = patchDraft.plannedDays;
  }
  if (patchDraft.startDate !== (orig.startDate ?? null)) {
    patch.startDate = patchDraft.startDate;
  }
  if (patchDraft.pax !== undefined && patchDraft.pax !== (orig.pax ?? undefined)) {
    patch.pax = patchDraft.pax;
  }
  if (clearUnresolved.value) {
    patch.unresolved = [];
  }
  // 结构化更正只提交修改日的整日字段，保持其余日期不动。
  if (dayPatch.value) {
    patch.days = [JSON.parse(JSON.stringify(dayPatch.value)) as AssistantFormDay];
  }
  return Object.keys(patch).length ? patch : undefined;
}

async function submitCorrection() {
  const current = props.task;
  const note = correctionNote.value.trim();
  if (!current || !note || submitting.value || props.sessionReadOnly) return;
  const guard = runtime.captureGuard();
  submitting.value = true;
  actionError.value = "";
  const patch = buildStructuredPatch();
  const requestId = requestIdFor({ id: current.id, version: current.version, note, patch });

  try {
    const updated = await websiteAssistantService.changeForm(current.id, {
      version: current.version,
      action: "correct",
      requestId,
      note,
      ...(patch ? { patch } : {}),
    });
    if (!runtime.isGuardValid(guard)) return;
    pendingRequest = undefined;
    correctionNote.value = "";
    emit("update:task", updated);
    emit("session-refresh");
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && (cause.code === ApiErrorCode.REQUEST_TIMEOUT || cause.status === 409)) {
      const latest = await reloadTask();
      if (latest?.state === "processing" || latest?.payload?.requests.includes(requestId)) return;
    }
    actionError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard)) submitting.value = false;
  }
}

async function moveToCurrentSession() {
  const current = props.task;
  if (!current || submitting.value || props.sessionReadOnly) return;
  const guard = runtime.captureGuard();
  submitting.value = true;
  actionError.value = "";
  try {
    const moved = await websiteAssistantService.changeForm(current.id, {
      version: current.version,
      action: "move",
      sessionId: props.sessionId,
    });
    if (!runtime.isGuardValid(guard)) return;
    emit("update:task", moved);
    emit("session-refresh");
    ElMessage.success(t("websiteAssistant.form.movedSuccess"));
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && cause.status === 409) await reloadTask();
    actionError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard)) submitting.value = false;
  }
}

async function cancelTask() {
  const current = props.task;
  if (!current || submitting.value) return;
  try {
    await ElMessageBox.confirm(
      t("websiteAssistant.form.cancelConfirm"),
      t("common.tip"),
      { type: "warning" },
    );
  } catch {
    return;
  }
  const guard = runtime.captureGuard();
  submitting.value = true;
  actionError.value = "";
  try {
    const cancelled = await websiteAssistantService.changeForm(current.id, {
      version: current.version,
      action: "cancel",
    });
    if (!runtime.isGuardValid(guard)) return;
    emit("update:task", cancelled);
    emit("session-refresh");
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && cause.status === 409) await reloadTask();
    actionError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard)) submitting.value = false;
  }
}

async function confirmCreate() {
  const current = props.task;
  if (!current || !canConfirmCreate.value || confirming.value) return;
  const guard = runtime.captureGuard();
  confirming.value = true;
  actionError.value = "";
  try {
    const done = await websiteAssistantService.confirmForm(current.id, current.version);
    if (!runtime.isGuardValid(guard)) return;
    emit("update:task", done);
    emit("session-refresh");
    if (done.state === "created" && done.result) {
      ElMessage.success(
        t("websiteAssistant.form.createdSuccess", {
          inquiryCode: done.result.code,
          itineraryCode: done.result.itineraryCode,
        }),
      );
      openDraftItinerary(done.result.inquiryId, done.result.itineraryId);
    }
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && cause.code === ApiErrorCode.REQUEST_TIMEOUT) {
      // 超时先 GET 同一任务，严禁重新建单。
      try {
        const latest = await websiteAssistantService.getForm(current.id);
        if (!runtime.isGuardValid(guard)) return;
        emit("update:task", latest);
        if (latest.state === "created" && latest.result) {
          openDraftItinerary(latest.result.inquiryId, latest.result.itineraryId);
          return;
        }
      } catch {
        // ignore and show timeout error
      }
    } else if (isApiError(cause) && cause.status === 409) {
      await reloadTask();
    }
    actionError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard)) confirming.value = false;
  }
}

function openDraftItinerary(inquiryId: string, itineraryId: string) {
  openInNewTab({
    name: "InquiryItineraries",
    params: { inquiryId },
    query: { module: "website", itineraryId },
  });
}

function openInquiryPage(inquiryId: string) {
  openInNewTab({
    name: "WebsiteInquiryList",
    query: { inquiryId },
  });
}

function switchToAppendInquiry(inquiryId: string) {
  mode.value = "append";
  targetInquiryId.value = inquiryId;
  conflictInquiryId.value = "";
  void searchEditableInquiries();
}
</script>
