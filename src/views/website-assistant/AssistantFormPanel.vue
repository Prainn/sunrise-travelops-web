<template>
  <div class="assistant-form-panel flex flex-col gap-4 min-h-0 min-w-0 text-sm leading-5 [overflow-wrap:anywhere]">
    <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-[var(--divider-color)] pb-2.5">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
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
          size="default"
          :loading="refreshing"
          :disabled="submitting || confirming || hasChanges"
          @click="reloadTask"
        >
          {{ $t("common.refresh") }}
        </el-button>
        <el-button size="default" @click="emit('close')">
          {{ $t("common.close") }}
        </el-button>
      </div>
    </div>

    <!-- 未启动任务：新建或选择已有询盘配置 -->
    <div v-if="!task" class="flex flex-col gap-4 overflow-y-auto pr-2">
      <div class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3">
        <div class="mb-2 text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.selectedMessagesCount", { count: selectedMessages.length }) }}
        </div>
        <ol class="m-0 pl-4 flex flex-col gap-1.5 text-sm text-strong">
          <li
            v-for="msg in selectedMessages"
            :key="msg.turnId + ':' + msg.role"
          >
            <div class="text-xs text-muted">
              {{ messageLabel(msg.role) }}
            </div>
            <div class="whitespace-pre-wrap break-words">
              {{ msg.content }}
            </div>
          </li>
        </ol>
      </div>

      <el-radio-group v-model="mode" size="default" :disabled="submitting">
        <el-radio-button v-if="canCreateInquiry" value="new">
          {{ $t("websiteAssistant.form.modeNew") }}
        </el-radio-button>
        <el-radio-button value="append">
          {{ $t("websiteAssistant.form.modeAppend") }}
        </el-radio-button>
      </el-radio-group>

      <div v-if="mode === 'append'" class="flex flex-col gap-2">
        <div class="text-sm text-muted">
          {{ $t(managesWebsite ? "websiteAssistant.form.managerAppendHint" : "websiteAssistant.form.appendHint") }}
        </div>
        <el-select
          v-model="targetInquiryId"
          popper-class="use-app-theme"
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

      <el-checkbox
        v-if="availableExplicitSource"
        v-model="attachExplicitSource"
        :disabled="submitting"
      >
        {{
          $t("websiteAssistant.form.attachExplicitSource", {
            channel: availableExplicitSource.channel === "mail" ? $t("websiteAssistant.form.channelMail") : "WhatsApp",
            label: availableExplicitSource.label || availableExplicitSource.id,
          })
        }}
      </el-checkbox>

      <div v-if="chooseOwner" class="flex flex-col gap-2">
        <label for="assistant-coordinator" class="text-sm text-strong">{{ $t("inquiry.owner") }}</label>
        <el-select
          id="assistant-coordinator"
          v-model="ownerId"
          popper-class="use-app-theme"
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
      <div v-else-if="managesWebsite && mode === 'new' && attachExplicitSource && availableExplicitSource" class="text-sm text-muted">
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
          <el-button size="default" type="primary" @click="openInquiryPage(conflictInquiryId)">
            {{ $t("websiteAssistant.form.openBoundInquiry") }}
          </el-button>
          <el-button size="default" @click="switchToAppendInquiry(conflictInquiryId)">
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

      <div class="flex flex-wrap justify-end gap-2 pt-2">
        <el-button size="default" @click="emit('close')">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          size="default"
          type="primary"
          :loading="submitting"
          :disabled="!canStartCheck"
          @click="startCheck"
        >
          {{ $t("websiteAssistant.form.startCheck") }}
        </el-button>
      </div>
    </div>

    <div v-else-if="task.state === 'processing' || task.state === 'invalidated'" class="flex flex-col gap-3">
      <el-alert
        v-if="task.state === 'invalidated'"
        type="warning"
        :closable="false"
        :title="$t('websiteAssistant.form.invalidatedNotice')"
      />
      <el-alert
        v-if="actionError"
        type="error"
        :closable="false"
        :title="actionError"
      />
      <el-button
        size="default"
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
          size="default"
          type="primary"
          @click="openDraftItinerary(task.result.inquiryId, task.result.itineraryId)"
        >
          {{ $t("websiteAssistant.form.openDraftItinerary") }}
        </el-button>
        <el-button size="default" @click="openInquiryPage(task.result.inquiryId)">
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
    <div v-else-if="task.payload" ref="previewPanel" class="flex flex-col gap-4 overflow-y-auto pr-2 min-h-0 flex-1">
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
            size="default"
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
        role="alert"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--el-color-danger-light-5)] bg-[var(--el-color-danger-light-9)] p-3"
      >
        <div class="mb-1.5 text-sm font-600 text-[var(--el-color-danger)]">
          {{ $t("websiteAssistant.form.issuesTitle", { count: task.payload.preview.issues.length }) }}
        </div>
        <ul class="m-0 pl-4 flex flex-col gap-1 text-sm text-strong">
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
        <div class="mb-1.5 text-sm font-600 text-[var(--el-color-warning-dark-2)]">
          {{ $t("websiteAssistant.form.changesTitle") }}
        </div>
        <ul class="m-0 pl-4 flex flex-col gap-1 text-sm text-strong">
          <li v-for="(chg, idx) in task.payload.preview.changes" :key="idx">
            {{ chg }}
          </li>
        </ul>
      </div>

      <!-- 定稿原文与来源 -->
      <details class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3">
        <summary class="cursor-pointer text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.originalAndSource") }}
          <span v-if="task.payload.corrections.length" class="ml-2 text-xs font-normal text-muted">
            {{ $t("websiteAssistant.form.correctionCount", { count: task.payload.corrections.length }) }}
          </span>
        </summary>
        <div class="mt-2 flex flex-col gap-1.5 text-sm">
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
            class="rounded bg-[var(--content-bg)] p-2 text-strong"
          >
            <div class="mb-1 text-xs text-muted">
              {{ messageLabel(task.payload.start.messages[idx]!.role) }}
            </div>
            <div class="whitespace-pre-wrap break-words">
              {{ line }}
            </div>
          </div>
          <div
            v-for="(line, idx) in task.payload.corrections"
            :key="'correction-' + idx"
            class="rounded bg-[var(--content-bg)] p-2 text-strong"
          >
            <div class="mb-1 flex items-center justify-between gap-2 text-xs text-muted">
              <span>{{ $t("websiteAssistant.form.supplementTitle") }} {{ idx + 1 }}</span>
              <el-button
                v-if="!isSessionDifferent && !sessionReadOnly"
                link
                type="primary"
                :disabled="submitting || confirming || Boolean(correctionNote.trim())"
                @click="reuseNote(line)"
              >
                {{ $t("websiteAssistant.form.reuseNote") }}
              </el-button>
            </div>
            <div class="whitespace-pre-wrap break-words">
              {{ line }}
            </div>
          </div>
        </div>
      </details>

      <!-- 询盘信息 -->
      <div>
        <div class="mb-2 text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.inquirySummary") }}
        </div>
        <el-descriptions
          :column="1"
          size="default"
          label-width="116px"
          border
        >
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
          <el-descriptions-item :label="$t('common.pax')">
            {{ task.payload.preview.inquiry.pax ?? "-" }}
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
          <el-descriptions-item :label="$t('websiteAssistant.form.requirements')">
            <span class="whitespace-pre-wrap break-words">
              {{ task.payload.preview.inquiry.requirements || "-" }}
            </span>
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <!-- 逐日预览（保留备选/自理/不含/未知及可见性，内部备注单列） -->
      <div v-if="task.payload.fields.days?.length" class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] p-3 flex flex-col gap-2">
        <div class="text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.daysPreview") }}
        </div>
        <div
          v-for="day in task.payload.fields.days ?? []"
          :key="day.number"
          class="rounded border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-2.5 text-sm flex flex-col gap-1.5"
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
                {{ $t(`websiteInquiry.feeStates.${v.fee}`) }}
              </el-tag>
              <el-tag size="small" :type="v.show && v.fee !== 'UNKNOWN' ? 'success' : 'warning'">
                {{ v.show && v.fee !== 'UNKNOWN' ? $t("websiteAssistant.form.visibleToGuest") : $t("websiteAssistant.form.hiddenFromGuest") }}
              </el-tag>
            </div>
          </div>
          <div v-if="day.transport.length" class="flex flex-col gap-1">
            <span class="text-muted">{{ $t("websiteAssistant.form.transport") }}:</span>
            <div v-for="(tr, idx) in day.transport" :key="idx" class="pl-2 flex flex-wrap items-center gap-1.5">
              <span>{{ tr.name || `${tr.from}→${tr.to}` }} ({{ $t(`websiteInquiry.transportModes.${tr.mode}`) }})</span>
              <el-tag size="small" type="info">
                {{ $t(`websiteInquiry.feeStates.${tr.fee}`) }}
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
              {{ $t(`itinerary.meals.${meal.slot}`) }}: {{ meal.name }} ({{ $t(`websiteInquiry.feeStates.${meal.fee}`) }})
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
                {{ $t(`websiteInquiry.feeStates.${svc.fee}`) }}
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
            {{ $t("websiteItineraryUi.dayInternalRemark") }}: {{ day.internal }}
          </div>
        </div>
      </div>

      <!-- 补充说明与表单编辑 -->
      <div v-if="!isSessionDifferent && !sessionReadOnly" ref="correctionPanel" class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label for="assistant-correction-note" class="text-sm font-600 text-strong">
            {{ $t("websiteAssistant.form.supplementTitle") }}
          </label>
          <el-switch
            v-model="structuredMode"
            size="default"
            :disabled="submitting || confirming"
            :active-text="$t('websiteAssistant.form.structuredMode')"
          />
        </div>
        <el-input
          id="assistant-correction-note"
          ref="noteInput"
          v-model="correctionNote"
          type="textarea"
          size="default"
          :rows="3"
          :maxlength="5000"
          :disabled="submitting || confirming"
          :placeholder="$t('websiteAssistant.form.supplementPlaceholder')"
        />
        <span v-if="!structuredMode && structuredPatch" class="text-xs text-muted" role="status">
          {{ $t("websiteAssistant.form.pendingEdits") }}
        </span>

        <el-form
          v-if="structuredMode"
          :disabled="submitting || confirming"
          label-position="top"
          size="default"
          class="assistant-correction grid grid-cols-1 gap-3"
          @submit.prevent
        >
          <el-form-item :label="$t('websiteInquiry.customerName')">
            <el-input v-model.trim="patchDraft.customerName" />
          </el-form-item>
          <el-form-item :label="$t('websiteAssistant.form.country')">
            <el-input v-model.trim="patchDraft.country" />
          </el-form-item>
          <el-form-item :label="$t('websiteInquiry.contactInfo')">
            <el-input v-model.trim="patchDraft.contactInfo" />
          </el-form-item>
          <el-form-item :label="$t('common.startDate')">
            <el-date-picker
              v-model="patchDraft.startDate"
              popper-class="use-app-theme"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
            />
          </el-form-item>
          <el-form-item :label="$t('common.pax')">
            <el-input-number
              v-model="patchDraft.pax"
              :min="1"
              :max="10000"
              :precision="0"
              :value-on-clear="null"
            />
          </el-form-item>
          <el-form-item :label="$t('websiteAssistant.form.plannedDays')">
            <el-input-number
              v-model="patchDraft.plannedDays"
              :min="1"
              :max="365"
              :precision="0"
              :value-on-clear="null"
            />
          </el-form-item>
          <el-form-item class="col-span-full" :label="$t('websiteAssistant.form.requirements')">
            <el-input v-model="patchDraft.requirements" type="textarea" :autosize="{ minRows: 3, maxRows: 8 }" />
          </el-form-item>
          <el-checkbox
            v-if="task.payload.fields.unresolved?.length"
            v-model="clearUnresolved"
            class="col-span-full"
          >
            {{ $t("websiteAssistant.form.clearUnresolved") }}
          </el-checkbox>
          <el-form-item
            v-if="dayNumbers.length"
            class="col-span-full"
            :label="$t('websiteAssistant.form.editModifiedDaysHint')"
          >
            <el-select
              v-model="editingDayNumber"
              popper-class="use-app-theme"
              clearable
              autocomplete="new-password"
              :placeholder="$t('websiteAssistant.form.selectDayToEdit')"
              @change="loadDayPatch"
            >
              <el-option
                v-for="day in dayNumbers"
                :key="day"
                :value="day"
                :label="$t(originalDays.has(day) ? 'websiteInquiry.log.day' : 'websiteAssistant.form.missingDay', { day })"
              />
            </el-select>
          </el-form-item>
          <div v-if="changedDays.length" class="col-span-full text-xs text-muted" role="status">
            {{ $t("websiteAssistant.form.dayChanges", { days: changedDays.map(d => 'D' + d.number).join(', ') }) }}
          </div>
          <template v-if="dayPatch">
            <el-form-item :label="$t('websiteItineraryUi.departureCity')">
              <el-input v-model.trim="dayPatch.depart" />
            </el-form-item>
            <el-form-item :label="$t('websiteItineraryUi.arrivalCity')">
              <el-input v-model.trim="dayPatch.end" />
            </el-form-item>
            <el-form-item :label="$t('websitePrint.overnightColumn')">
              <el-input v-model.trim="dayPatch.overnight" />
            </el-form-item>
            <el-form-item :label="$t('websiteItineraryUi.guideLanguage')">
              <el-input v-model.trim="dayPatch.guide" />
            </el-form-item>
            <el-form-item
              v-for="(visit, index) in dayPatch.visits"
              :key="index"
              class="col-span-full"
              :label="$t('websiteAssistant.form.visits') + ' ' + (index + 1)"
            >
              <el-input v-model.trim="visit.name" :maxlength="150" />
              <el-checkbox v-model="visit.manual">
                {{ $t("websiteItineraryUi.manualAttractionOrComponent") }}
              </el-checkbox>
            </el-form-item>
            <el-form-item class="col-span-full" :label="$t('websiteItineraryUi.dayInternalRemark')">
              <el-input v-model="dayPatch.internal" :maxlength="200" />
            </el-form-item>
          </template>
        </el-form>
      </div>
    </div>
    <div
      v-if="task?.payload"
      class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-0 border-t border-solid border-[var(--divider-color)] pt-2.5"
    >
      <el-button
        type="danger"
        plain
        size="default"
        :disabled="submitting || confirming"
        @click="cancelTask"
      >
        {{ $t("websiteAssistant.form.cancelTask") }}
      </el-button>

      <el-button
        v-if="canConfirmCreate && !hasChanges"
        size="default"
        type="primary"
        :loading="confirming"
        :disabled="submitting || refreshing"
        @click="confirmCreate"
      >
        {{ $t("websiteAssistant.form.confirmCreate") }}
      </el-button>
      <el-button
        v-else-if="!hasChanges && !isSessionDifferent && !sessionReadOnly"
        size="default"
        type="primary"
        :disabled="submitting || confirming || refreshing"
        @click="beginCorrection"
      >
        {{ $t("websiteAssistant.form.completeDetails") }}
      </el-button>
      <el-button
        v-else-if="!isSessionDifferent && !sessionReadOnly"
        size="default"
        type="primary"
        :loading="submitting"
        :disabled="!hasChanges || confirming || refreshing"
        @click="submitCorrection"
      >
        {{ $t("websiteAssistant.form.submitSupplement") }}
      </el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from "vue";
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
  AssistantFormMessage,
  AssistantFormTask,
} from "@/types/website-assistant";
import { hasPerm } from "@/utils/auth";
import { hasAllWebsiteCandidateScope } from "@/utils/permission";
import { useUserStore } from "@/stores/user";
import { useAssistantRuntime } from "./assistant-runtime";

defineOptions({ name: "AssistantFormPanel" });

const props = defineProps<{
  sessionId: string;
  sessionReadOnly: boolean;
  selectedMessages: (AssistantFormMessage & { content: string })[];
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
const noteInput = ref<{ focus: () => void }>();
const previewPanel = ref<HTMLElement>();
const correctionPanel = ref<HTMLElement>();
const structuredMode = ref(false);
const clearUnresolved = ref(false);
const editingDayNumber = ref<number | null>(null);
const editedDays = reactive(new Map<number, AssistantFormDay>());

const patchDraft = reactive<{
  customerName: string;
  contactInfo: string;
  country: string;
  requirements: string;
  plannedDays: number | null;
  startDate: string | null;
  pax: number | null;
}>({
  customerName: "",
  contactInfo: "",
  country: "",
  requirements: "",
  plannedDays: null,
  startDate: null,
  pax: null,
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

const originalDays = computed(() => new Map(props.task?.payload?.fields.days?.map((day) => [day.number, day])));
const dayNumbers = computed(() => {
  const count = patchDraft.plannedDays ?? props.task?.payload?.preview.inquiry.plannedDays ?? 0;
  const numbers = new Set(Array.from({ length: count }, (_, i) => i + 1));
  for (const day of originalDays.value.keys()) numbers.add(day);
  return [...numbers].sort((a, b) => a - b);
});
const dayPatch = computed(() => editingDayNumber.value ? editedDays.get(editingDayNumber.value) : undefined);
const changedDays = computed(() => [...editedDays.values()].filter((day) =>
  JSON.stringify(day) !== JSON.stringify(originalDays.value.get(day.number) ?? emptyDay(day.number)),
));
const structuredPatch = computed(buildStructuredPatch);
const hasChanges = computed(() => Boolean(correctionNote.value.trim() || structuredPatch.value));

function messageLabel(role: AssistantFormMessage["role"]) {
  return t(role === "assistant" ? "websiteAssistant.form.aiReply" : "websiteAssistant.form.userMessage");
}

async function reuseNote(line: string) {
  if (correctionNote.value.trim()) return;
  correctionNote.value = line;
  await nextTick();
  noteInput.value?.focus();
}

async function beginCorrection() {
  structuredMode.value = true;
  editingDayNumber.value = dayNumbers.value.find(day => !originalDays.value.has(day)) ?? null;
  loadDayPatch(editingDayNumber.value);
  await nextTick();
  noteInput.value?.focus();
  correctionPanel.value?.scrollIntoView?.({ block: "start", inline: "nearest" });
}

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
  patchDraft.plannedDays = f?.plannedDays ?? null;
  patchDraft.startDate = f?.startDate ?? null;
  patchDraft.pax = f?.pax ?? null;
  clearUnresolved.value = false;
  editingDayNumber.value = null;
  editedDays.clear();
}

watch(
  () => props.task,
  (next, previous) => {
    if (previous && previous.id === next?.id && previous.version === next.version && previous.state === next.state) return;
    actionError.value = "";
    if (previous?.id !== next?.id) correctionNote.value = "";
    if (pendingRequest && next?.payload?.requests.includes(pendingRequest.id)) {
      pendingRequest = undefined;
      correctionNote.value = "";
    }
    syncPatchDefaults(next);
    if (previewPanel.value) previewPanel.value.scrollTop = 0;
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

function emptyDay(number: number): AssistantFormDay {
  return {
    number, depart: "", via: [], end: "", overnight: "", guide: "", internal: "",
    visits: [], transport: [], meals: [], hotels: [], services: [],
  };
}

function loadDayPatch(dayNum: number | null) {
  if (!dayNum || editedDays.has(dayNum)) return;
  const found = originalDays.value.get(dayNum);
  editedDays.set(dayNum, found ? JSON.parse(JSON.stringify(found)) as AssistantFormDay : emptyDay(dayNum));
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
    messages: props.selectedMessages.map(({ turnId, role }) => ({ turnId, role })),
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
  if (!props.task?.payload) return undefined;
  const orig = props.task.payload.fields;
  const patch: AssistantFormFields = {};
  if (patchDraft.customerName !== (orig.customerName ?? "")) {
    patch.customerName = patchDraft.customerName;
  }
  if (patchDraft.contactInfo !== (orig.contactInfo ?? "")) {
    patch.contactInfo = patchDraft.contactInfo;
  }
  if (patchDraft.country !== (orig.country ?? "")) {
    patch.country = patchDraft.country;
  }
  if (patchDraft.requirements !== (orig.requirements ?? "")) {
    patch.requirements = patchDraft.requirements;
  }
  if ((patchDraft.plannedDays ?? null) !== (orig.plannedDays ?? null)) {
    patch.plannedDays = patchDraft.plannedDays ?? null;
  }
  if (patchDraft.startDate !== (orig.startDate ?? null)) {
    patch.startDate = patchDraft.startDate;
  }
  if ((patchDraft.pax ?? null) !== (orig.pax ?? null)) {
    patch.pax = patchDraft.pax ?? null;
  }
  if (clearUnresolved.value) {
    patch.unresolved = [];
  }
  // 结构化更正只提交修改日的整日字段，保持其余日期不动。
  if (changedDays.value.length) {
    patch.days = changedDays.value;
  }
  return Object.keys(patch).length ? patch : undefined;
}

async function submitCorrection() {
  const current = props.task;
  const note = correctionNote.value.trim();
  const patch = structuredPatch.value;
  if (!current || (!note && !patch) || submitting.value || confirming.value || refreshing.value || props.sessionReadOnly || isSessionDifferent.value) return;
  const guard = runtime.captureGuard();
  submitting.value = true;
  actionError.value = "";
  const requestId = requestIdFor({ id: current.id, version: current.version, note, patch });

  try {
    const updated = await websiteAssistantService.changeForm(current.id, {
      version: current.version,
      action: "correct",
      requestId,
      ...(note ? { note } : {}),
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
      { type: "warning", buttonSize: "default", modalClass: "use-app-theme" },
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
  if (!current || !canConfirmCreate.value || hasChanges.value || submitting.value || confirming.value || refreshing.value) return;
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

<style scoped lang="scss">
.assistant-form-panel {
  container-type: inline-size;

  :deep(.el-alert) {
    flex-shrink: 0;
  }

  :deep(.el-checkbox) {
    height: auto;
    white-space: normal;
  }

  :deep(.el-checkbox__label) {
    min-width: 0;
    line-height: 1.5;
  }
}

.assistant-correction {
  @container (min-width: 410px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  :deep(.el-form-item) {
    min-width: 0;
    margin-bottom: 0;
  }

  :deep(.el-input-number),
  :deep(.el-date-editor.el-input) {
    width: 100%;
    min-width: 0;
  }
}
</style>
