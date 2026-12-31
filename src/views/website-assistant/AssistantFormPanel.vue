<template>
  <div class="assistant-form-panel flex flex-col gap-4 min-h-0 min-w-0 text-sm leading-5 [overflow-wrap:anywhere]">
    <div class="shrink-0 flex flex-wrap items-center justify-between gap-2 border-0 border-b border-solid border-[var(--divider-color)] pb-2.5">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.title") }}
        </span>
        <el-tag v-if="task" size="small" :type="stateTagType(task.state)">
          {{ $t(hasChanges && task.payload ? "websiteAssistant.form.pendingRefresh" : `websiteAssistant.form.states.${task.state}`) }}
        </el-tag>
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
        <el-button size="default" :disabled="confirming || submitting" @click="emit('close')">
          {{ $t("common.close") }}
        </el-button>
      </div>
    </div>

    <!-- 未启动任务：新建或选择已有询盘配置 -->
    <div v-if="!task" class="flex flex-col gap-4 overflow-y-auto pr-2">
      <el-radio-group
        v-model="mode"
        :aria-label="$t('websiteAssistant.form.action')"
        size="default"
        :disabled="submitting"
      >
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
          :aria-label="$t('websiteAssistant.form.selectInquiryPlaceholder')"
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

      <div v-if="mode === 'new' && !managesWebsite && !attachExplicitSource" class="text-sm text-muted">
        {{ $t("websiteAssistant.form.assignedToMe", { name: userStore.userInfo.nickname }) }}
      </div>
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
          :placeholder="$t('websiteAssistant.form.chooseOwner')"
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
        <el-button size="default" :disabled="submitting" @click="emit('close')">
          {{ $t("websiteAssistant.form.backToSelection") }}
        </el-button>
        <el-button
          size="default"
          type="primary"
          :loading="submitting"
          :disabled="!canStartCheck"
          @click="startCheck"
        >
          {{ $t(submitting ? "websiteAssistant.form.states.processing" : "websiteAssistant.form.startCheck") }}
        </el-button>
      </div>
      <details open class="border-0 border-t border-solid border-[var(--divider-color)] pt-2">
        <summary class="cursor-pointer text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.selectedMessagesCount", { count: selectedMessages.length }) }}
        </summary>
        <details v-for="msg in selectedMessages" :key="msg.turnId + ':' + msg.role" class="mt-2">
          <summary class="cursor-pointer text-sm text-muted truncate">
            {{ messageLabel(msg.role) }} / {{ msg.content.slice(0, 42) }}
          </summary>
          <div class="p-2 whitespace-pre-wrap break-words">
            {{ msg.content }}
          </div>
        </details>
      </details>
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
    <AssistantFormResultCard v-else-if="task.state === 'created' && task.result" :result="task.result" />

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

      <p v-if="restoredChanges && hasChanges" role="status" class="m-0 text-sm text-muted">
        {{ $t("websiteAssistant.form.restoredEdits") }}
      </p>
      <section v-if="task.payload.preview.questions?.length" class="text-sm text-strong" aria-labelledby="assistant-questions">
        <div class="flex items-center gap-2">
          <strong id="assistant-questions">{{ $t("websiteAssistant.form.questions") }}</strong>
          <el-button
            v-if="canEdit"
            link
            type="primary"
            :disabled="submitting || confirming"
            @click="focusReply"
          >
            {{ $t("websiteAssistant.form.supplementTitle") }}
          </el-button>
        </div>
        <div aria-live="polite">
          <p v-for="(question, i) in task.payload.preview.questions" :key="i" class="my-1 whitespace-pre-wrap break-words">
            {{ question }}
          </p>
        </div>
      </section>
      <section
        v-if="issueGroups.length"
        role="alert"
        class="rounded-[var(--custom-radius)] border border-solid border-[var(--el-color-danger-light-5)] bg-[var(--el-color-danger-light-9)] p-3"
      >
        <div class="mb-1.5 text-sm font-600 text-[var(--el-color-danger)]">
          {{ $t(hasChanges ? "websiteAssistant.form.previousIssues" : "websiteAssistant.form.issuesTitle", { count: task.payload.preview.issues.length }) }}
        </div>
        <ul class="m-0 pl-4 flex flex-col gap-1 text-sm text-strong">
          <li v-for="(group, idx) in issueGroups" :key="idx">
            {{ group.label }}
            <span v-if="canEdit" class="inline-flex flex-wrap gap-1">
              <el-button
                v-for="(target, i) in group.targets"
                :key="i"
                link
                type="primary"
                :disabled="submitting || confirming"
                :aria-label="target.message"
                @click="beginCorrection(target)"
              >
                {{ target.day ? "D" + target.day : $t("websiteAssistant.form.fixField") }}
                {{ target.index !== undefined && group.targets.filter((entry) => entry.day === target.day).length > 1 ? " / " + (target.index + 1) : "" }}
              </el-button>
            </span>
            <span v-else>{{ group.targets.map((entry) => entry.day ? "D" + entry.day : "").join(", ") }}</span>
          </li>
        </ul>
      </section>

      <AssistantFormChanges
        :key="task.id + task.version"
        :before="previousFields"
        :fields="task.payload.start.inquiryId ? { days: task.payload.fields.days, title: task.payload.fields.title } : task.payload.fields"
        :can-edit="canEdit"
        :busy="formBusy"
        :status="restoreStatus"
        @restore="restoreField"
      />
      <div v-if="canEdit && firstOverlap" class="text-sm">
        <el-button
          type="primary"
          link
          :disabled="formBusy"
          @click="openLetter(firstOverlap.id)"
        >
          {{ $t("websiteAssistant.form.chooseLetter") }}
        </el-button>
      </div>
      <div v-if="staySummary" class="flex flex-wrap gap-x-2 gap-y-1 text-sm text-strong">
        <strong>{{ staySummary.nights }}</strong>
        <span v-if="staySummary.skipped">{{ staySummary.skipped }}</span>
      </div>

      <div v-if="canEdit && pendingBreakfast.length > 1" class="flex flex-wrap items-center gap-2 text-sm text-strong">
        <span>{{ $t("websiteAssistant.form.breakfastFor", { days: dayList(pendingBreakfast) }) }}</span>
        <el-button
          v-for="include in [true, false]"
          :key="String(include)"
          size="default"
          :disabled="submitting || confirming || refreshing"
          @click="fillBreakfast(include)"
        >
          {{ $t(include ? "websiteAssistant.form.includeBreakfast" : "websiteAssistant.form.excludeBreakfast") }}
        </el-button>
      </div>
      <div v-if="changedDays.length" class="text-sm text-muted" role="status">
        {{ $t("websiteAssistant.form.dayChanges", { days: dayList(changedDays) }) }}
      </div>

      <div v-if="task.payload.preview.changes.length" class="text-sm flex flex-col gap-1" role="status">
        <div class="font-600 text-strong">
          {{ $t("websiteAssistant.form.changesTitle") }}
        </div>
        <div v-for="(chg, idx) in task.payload.preview.changes" :key="idx">
          {{ chg }}
        </div>
      </div>
      <details v-if="task.payload.preview.differences?.length" class="text-sm">
        <summary class="cursor-pointer font-600 text-strong">
          {{ $t("websiteAssistant.form.descriptionChanges", { count: task.payload.preview.differences.length }) }}
        </summary>
        <div v-for="(diff, idx) in task.payload.preview.differences" :key="idx" class="mt-2 p-2 bg-[var(--surface-muted)]">
          <div class="font-600 text-strong">
            D{{ diff.day }} / {{ diff.name }}
            <el-button
              v-if="canEdit"
              link
              type="primary"
              @click="beginCorrection({ day: diff.day, field: 'visits', index: diff.index })"
            >
              {{ $t("websiteAssistant.form.editVisit") }}
            </el-button>
          </div>
          <div class="flex flex-wrap gap-3 mt-1">
            <div class="flex-1 basis-36">
              <div class="text-muted">
                {{ $t("websiteAssistant.form.beforeCopy") }}
              </div>
              <div class="whitespace-pre-wrap">
                {{ diff.before || "-" }}
              </div>
            </div>
            <div class="flex-1 basis-36">
              <div class="text-muted">
                {{ $t("websiteAssistant.form.afterCopy") }}
              </div>
              <div class="whitespace-pre-wrap">
                {{ diff.after }}
              </div>
            </div>
          </div>
        </div>
      </details>

      <!-- 定稿原文与来源 -->
      <details class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3">
        <summary class="cursor-pointer text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.originalAndSource") }}
          <span class="text-xs text-muted tabular-nums">v{{ task.version }}</span>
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
            <div class="whitespace-pre-wrap break-words" @mouseup="captureExcerpt(idx, $event)" @keyup="captureExcerpt(idx, $event)">
              {{ line }}
            </div>
            <el-button
              v-if="canEdit && !task.payload.start.inquiryId && task.payload.start.messages[idx]!.role === 'user'"
              link
              type="primary"
              :disabled="formBusy"
              @click="openLetter(idx + 1, excerpt?.index === idx ? excerpt.text : line.trim())"
            >
              {{ $t(excerpt?.index === idx ? "websiteAssistant.form.addExcerpt" : "websiteAssistant.form.addOriginal") }}
            </el-button>
          </div>
          <div
            v-for="(line, idx) in task.payload.corrections"
            :key="'correction-' + idx"
            class="rounded bg-[var(--content-bg)] p-2 text-strong"
          >
            <template v-if="task.payload.questionsBefore?.[idx]?.length">
              <div class="text-xs text-muted">
                {{ $t("websiteAssistant.form.aiReply") }}
              </div>
              <p v-for="(question, i) in task.payload.questionsBefore[idx]" :key="i" class="my-1 whitespace-pre-wrap break-words">
                {{ question }}
              </p>
            </template>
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
        <div class="mb-2 flex items-center justify-between text-sm font-600 text-strong">
          {{ $t("websiteAssistant.form.inquirySummary") }}
          <el-button
            v-if="canEdit && !task.payload.start.inquiryId"
            type="primary"
            link
            @click="beginCorrection({ field: 'customerName' })"
          >
            {{ $t("websiteAssistant.form.structuredMode") }}
          </el-button>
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
          <el-descriptions-item :label="$t(task.payload.preview.inquiry.serviceDates?.length ? 'websiteAssistant.form.serviceDates' : 'common.startDate')">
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
          <template v-if="!task.payload.start.inquiryId">
            <el-descriptions-item :label="$t('websiteInquiry.destinations')">
              <span v-if="patchDraft.destinations.length">{{ patchDraft.destinations.join("、") }}</span>
              <span v-else-if="!canEdit || !task.payload.preview.destinationNames?.length">-</span>
              <el-button
                v-if="canEdit && !patchDraft.destinations.length && task.payload.preview.destinationNames?.length"
                link
                type="primary"
                :disabled="submitting || confirming || refreshing"
                @click="applyDestinations"
              >
                {{ $t("websiteAssistant.form.useCities", { cities: task.payload.preview.destinationNames.join("、") }) }}
              </el-button>
            </el-descriptions-item>
            <el-descriptions-item :label="$t('websiteInquiry.contactChannel')">
              <el-button
                v-if="canEdit && !task.payload.start.source && !patchDraft.contactChannel"
                link
                type="primary"
                :disabled="submitting || confirming || refreshing"
                @click="beginCorrection({ field: 'contactChannel' })"
              >
                {{ $t("websiteAssistant.form.chooseChannel") }}
              </el-button>
              <span v-else>{{ inquirySourceChannelLabel(patchDraft.contactChannel, t) || "-" }}</span>
            </el-descriptions-item>
            <el-descriptions-item :label="$t('websiteInquiry.acquisitionSource')">
              {{ task.payload.fields.acquisitionSource || "-" }}
            </el-descriptions-item>
          </template>
          <el-descriptions-item :label="$t('inquiry.originalMessage')">
            <details v-if="task.payload.start.inquiryId">
              <summary class="cursor-pointer text-[var(--el-color-primary)]">
                {{ $t("websiteAssistant.form.readOriginal") }}
              </summary>
              <span class="whitespace-pre-wrap break-words">{{ task.payload.preview.inquiry.requirements }}</span>
            </details>
            <div v-else ref="letterField" class="flex flex-col gap-1.5 [overflow-wrap:anywhere]">
              <template v-if="letterEdited && canEdit">
                <div role="status" class="flex flex-wrap gap-2 items-center text-xs text-muted">
                  {{ $t("websiteAssistant.form.letterPending") }}
                  <el-button
                    type="primary"
                    link
                    :disabled="formBusy"
                    @click="patchDraft.originalMessage = currentLetter"
                  >
                    {{ $t("websiteAssistant.form.undoLetter") }}
                  </el-button>
                </div>
                <AssistantValueDiff
                  :before="currentLetter"
                  :after="patchDraft.originalMessage"
                  :before-label="$t('websiteAssistant.form.currentLetter')"
                  :after-label="$t('websiteAssistant.form.draftLetter')"
                />
              </template>
              <details v-else-if="currentLetter" :key="task.version" class="group">
                <summary class="cursor-pointer text-[var(--el-color-primary)]">
                  {{ $t("websiteAssistant.form.readOriginal") }}
                  <span class="ml-1 text-xs text-muted">{{ $t("websiteAssistant.form.characters", { count: currentLetter.length }, currentLetter.length) }}</span>
                  <span class="block text-sm text-strong font-normal group-open:hidden">{{ letterPreview(currentLetter) }}</span>
                </summary>
                <div class="max-h-56 overflow-auto whitespace-pre-wrap" tabindex="0">
                  {{ currentLetter }}
                </div>
              </details>
              <span v-else class="text-muted">{{ $t("websiteAssistant.form.blank") }}</span>
              <div v-if="canEdit" class="flex flex-wrap gap-x-3 gap-y-1">
                <el-button
                  v-if="sources.length"
                  link
                  type="primary"
                  :disabled="formBusy"
                  @click="openLetter()"
                >
                  {{ $t("websiteAssistant.form.pickLetter") }}
                </el-button>
                <el-button
                  type="primary"
                  link
                  :disabled="formBusy"
                  @click="beginCorrection({ field: 'originalMessage' })"
                >
                  {{ $t("websiteAssistant.form.fillOriginal") }}
                </el-button>
              </div>
            </div>
          </el-descriptions-item>
          <el-descriptions-item v-if="!task.payload.start.inquiryId" :label="$t('websiteAssistant.form.requirements')">
            <div class="whitespace-pre-wrap break-words">
              {{ task.payload.fields.requirements || "-" }}
            </div>
            <span class="text-xs text-muted">{{ $t(patchDraft.originalMessage ? "websiteAssistant.form.summaryInternal" : "websiteAssistant.form.summaryOnly") }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <!-- 逐日预览（保留备选/自理/不含/未知及可见性，内部备注单列） -->
      <div v-if="task.payload.fields.days?.length" class="rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] p-3 flex flex-col gap-2">
        <div class="text-sm font-600 text-strong">
          {{ task.payload.fields.title || $t("websiteAssistant.form.daysPreview") }}
          <el-button
            v-if="canEdit"
            link
            type="primary"
            @click="beginCorrection({ field: 'title' })"
          >
            {{ $t("websiteAssistant.form.editTitle") }}
          </el-button>
          <span v-if="task.payload.preview.requestedTier" class="ml-1 text-sm font-normal">
            {{ $t("websiteAssistant.form.requestedTier", { tier: $t("websiteItineraryUi.hotelTier" + task.payload.preview.requestedTier) }) }}
          </span>
        </div>
        <div v-if="includedTransport.length" class="flex flex-wrap items-center gap-x-2 text-sm text-strong">
          <span>{{ $t("websiteAssistant.form.includedLegs", { count: includedTransport.length }, includedTransport.length) }}</span>
          <el-button
            v-if="canEdit"
            link
            type="primary"
            :disabled="submitting || confirming || refreshing"
            @click="markTransportPending"
          >
            {{ $t("websiteAssistant.form.markTransportPending") }}
          </el-button>
        </div>
        <div
          v-for="day in task.payload.fields.days ?? []"
          :key="day.number"
          class="rounded border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-2.5 text-sm flex flex-col gap-1.5"
        >
          <div class="flex flex-wrap items-center justify-between gap-1">
            <div class="font-600 text-strong">
              D{{ day.number }}<span v-if="dayDate(day.number)" class="text-muted font-normal">{{ " / " + dayDate(day.number) }}</span> / {{ day.depart || "-" }}
              <span v-if="day.via.length"> → {{ day.via.join(" → ") }}</span>
              <span v-if="day.via.length || day.end !== day.depart"> → {{ day.end || "-" }}</span>
            </div>
            <el-button
              v-if="canEdit"
              link
              type="primary"
              @click="beginCorrection({ day: day.number, field: 'depart' })"
            >
              {{ $t("websiteAssistant.form.editDay", { day: day.number }) }}
            </el-button>
          </div>
          <div v-if="emptySections(day).length" class="flex flex-wrap gap-x-2 items-center text-muted">
            <span>{{ $t("websiteAssistant.form.blank") }}</span>
            <template v-for="field in emptySections(day)" :key="field">
              <el-button
                v-if="canEdit"
                link
                type="primary"
                :aria-label="$t('websiteAssistant.form.editBlank', { day: day.number, field: $t('websiteAssistant.records.labels.' + field) })"
                @click="beginCorrection({ day: day.number, field })"
              >
                {{ $t("websiteAssistant.records.labels." + field) }}
              </el-button>
              <span v-else>{{ $t("websiteAssistant.records.labels." + field) }}</span>
            </template>
          </div>
          <div v-for="(event, idx) in dayTimeline(day)" :key="idx" class="flex flex-wrap gap-1 items-center">
            <span class="tabular-nums text-muted">{{ idx + 1 }}.</span>
            <template v-if="event.type === 'transport'">
              <span>{{ legTitle(event.item) }}</span>
              <el-tag v-if="event.item.pickup" size="small" type="success">
                {{ $t("websiteAssistant.form.pickup") }}
              </el-tag>
              <el-tag v-if="event.item.dropoff" size="small" type="success">
                {{ $t("websiteAssistant.form.dropoff") }}
              </el-tag>
            </template>
            <template v-else>
              <span>{{ event.item.name }}</span>
              <el-tag size="small" :type="event.item.show && event.item.fee !== 'UNKNOWN' ? 'success' : 'info'">
                {{ visibilityLabel(event.item) }}
              </el-tag>
            </template>
            <el-tag v-if="event.type === 'transport' || !event.item.show || event.item.fee !== 'UNKNOWN'" size="small" type="info">
              {{ $t(event.item.fee === 'UNKNOWN' ? 'websiteAssistant.form.feePending' : 'websiteInquiry.feeStates.' + event.item.fee) }}
            </el-tag>
          </div>
          <div v-if="day.meals.length" class="flex flex-wrap gap-1.5">
            <span class="text-muted">{{ $t("websiteAssistant.form.meals") }}:</span>
            <span v-for="(meal, idx) in day.meals" :key="idx">
              {{ $t(`itinerary.meals.${meal.slot}`) }}: {{ meal.name }} ({{ $t(`websiteInquiry.feeStates.${meal.fee}`) }})
            </span>
          </div>
          <div v-if="day.noStay">
            {{ $t("itinerary.noOvernightStay") }}
          </div>
          <div v-else-if="day.overnight" class="text-strong">
            {{ $t("websiteAssistant.form.overnight") }} / {{ day.overnight }}
          </div>
          <div v-for="(hotel, idx) in day.hotels" :key="idx" class="flex flex-wrap gap-1.5 items-center">
            <span>{{ hotel.name || $t("websiteAssistant.form.hotelPending") }}</span>
            <el-tag v-if="hotel.tier" size="small" :type="task.payload.preview.requestedTier && task.payload.preview.requestedTier !== hotel.tier ? 'warning' : 'info'">
              {{ $t('websiteItineraryUi.hotelTier' + hotel.tier) }}
            </el-tag>
            <span>{{ hotel.room }}</span>
            <span>{{ $t(hotel.breakfast === true ? "websiteAssistant.form.breakfastYes" : hotel.breakfast === false ? "websiteAssistant.form.breakfastNo" : "websiteAssistant.form.breakfastPending") }}</span>
          </div>
          <div v-if="day.services.length" class="flex flex-col gap-1">
            <span class="text-muted">{{ $t("websiteAssistant.form.services") }}:</span>
            <div v-for="(svc, idx) in day.services" :key="idx" class="pl-2 flex flex-wrap items-center gap-1.5">
              <span>{{ svc.name }}</span>
              <el-button
                v-if="canEdit"
                link
                type="primary"
                :aria-label="$t('websiteAssistant.form.editService', { name: svc.name })"
                @click="beginCorrection({ day: day.number, field: 'services', index: idx })"
              >
                {{ $t("common.edit") }}
              </el-button>
              <el-tag v-if="!svc.show || svc.fee !== 'UNKNOWN'" size="small" type="info">
                {{ $t(`websiteInquiry.feeStates.${svc.fee}`) }}
              </el-tag>
              <el-tag size="small" :type="svc.show && svc.fee !== 'UNKNOWN' ? 'success' : 'warning'">
                {{ visibilityLabel(svc) }}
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
          :maxlength="20000"
          :disabled="submitting || confirming"
          :placeholder="issueGroups[0] && issueGroups[0].targets[0]?.field !== 'note' ? issueGroups[0].label : $t('websiteAssistant.form.supplementPlaceholder')"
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
          <template v-if="!task.payload.start.inquiryId">
            <el-form-item data-field="customerName" :label="$t('websiteInquiry.customerName')">
              <el-input v-model.trim="patchDraft.customerName" :maxlength="100" />
            </el-form-item>
            <el-form-item data-field="country" :label="$t('websiteAssistant.form.country')">
              <BusinessItemSelect
                v-model="patchDraft.country"
                type-code="country-region"
                value-field="name"
                clearable
              />
            </el-form-item>
            <el-form-item data-field="contactInfo" :label="$t('websiteInquiry.contactInfo')">
              <el-input v-model.trim="patchDraft.contactInfo" :maxlength="500" />
            </el-form-item>
            <el-form-item data-field="startDate" :label="$t(patchDraft.serviceDates ? 'websiteInquiry.serviceDates.label' : 'common.startDate')">
              <div class="flex w-full flex-wrap items-center gap-x-3">
                <el-date-picker
                  v-if="patchDraft.serviceDates"
                  :model-value="patchDraft.serviceDates"
                  popper-class="use-app-theme"
                  type="dates"
                  class="min-w-0 flex-1 basis-36 w-auto!"
                  value-format="YYYY-MM-DD"
                  clearable
                  @update:model-value="updateServiceDates"
                />
                <el-date-picker
                  v-else
                  v-model="patchDraft.startDate"
                  popper-class="use-app-theme"
                  type="date"
                  class="min-w-0 flex-1 basis-36 w-auto!"
                  value-format="YYYY-MM-DD"
                  clearable
                />
                <el-checkbox :model-value="!!patchDraft.serviceDates" @change="toggleServiceDates($event === true)">
                  {{ $t("websiteInquiry.serviceDates.toggle") }}
                </el-checkbox>
              </div>
            </el-form-item>
            <el-form-item data-field="pax" :label="$t('common.pax')">
              <el-input-number
                v-model="patchDraft.pax"
                :min="1"
                :max="10000"
                :precision="0"
                :value-on-clear="null"
              />
            </el-form-item>
            <el-form-item data-field="plannedDays" :label="$t('websiteAssistant.form.plannedDays')">
              <span v-if="patchDraft.serviceDates">{{ patchDraft.serviceDates.length }}</span>
              <el-input-number
                v-else
                v-model="patchDraft.plannedDays"
                :min="1"
                :max="365"
                :precision="0"
                :value-on-clear="null"
              />
            </el-form-item>
            <el-form-item class="col-span-full" data-field="destinations" :label="$t('websiteInquiry.destinations')">
              <el-select
                v-model="patchDraft.destinations"
                autocomplete="new-password"
                popper-class="use-app-theme"
                multiple
                filterable
                allow-create
                default-first-option
                clearable
              >
                <el-option
                  v-for="name in task.payload.preview.destinationNames"
                  :key="name"
                  :value="name"
                  :label="name"
                />
              </el-select>
            </el-form-item>
            <el-form-item data-field="contactChannel" :label="$t('websiteInquiry.contactChannel')">
              <InquirySourceChannelSelect v-model="patchDraft.contactChannel" :disabled="!!task.payload.start.source" clearable />
            </el-form-item>
            <el-form-item :label="$t('websiteInquiry.acquisitionSource')">
              <el-input v-model.trim="patchDraft.acquisitionSource" :disabled="!!task.payload.start.source" :maxlength="2048" />
            </el-form-item>
            <el-form-item class="col-span-full" data-field="originalMessage" :label="$t('inquiry.originalMessage')">
              <el-input
                v-model="patchDraft.originalMessage"
                type="textarea"
                :maxlength="20000"
                :autosize="{ minRows: 3, maxRows: 8 }"
              />
              <div class="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <el-button
                  v-if="sources.length"
                  link
                  type="primary"
                  :disabled="formBusy"
                  @click="openLetter()"
                >
                  {{ $t("websiteAssistant.form.pickLetter") }}
                </el-button>
                <span>{{ $t("websiteAssistant.form.originalHint") }}</span>
              </div>
            </el-form-item>
            <el-form-item class="col-span-full" data-field="requirements" :label="$t('websiteAssistant.form.requirements')">
              <el-input
                v-model="patchDraft.requirements"
                type="textarea"
                :maxlength="20000"
                :autosize="{ minRows: 3, maxRows: 8 }"
              />
            </el-form-item>
          </template>
          <el-form-item data-field="title" class="col-span-full" :label="$t('itinerary.title')">
            <el-input v-model.trim="patchDraft.title" :maxlength="150" />
          </el-form-item>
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
                :label="editDayLabel(day)"
              />
            </el-select>
          </el-form-item>
          <AssistantDayEditor
            v-if="dayPatch"
            :key="dayPatch.number"
            :model-value="dayPatch"
            :version="task.payload.preview.plan.configVersion"
            :next-nights="nextNights"
            :initial-overnight-id="initialOvernightId"
            @copy-nights="copyNights"
          />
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
        @click="beginCorrection()"
      >
        {{ $t(issueGroups[0]?.targets[0]?.day ? "websiteAssistant.form.reviewDay" : "websiteAssistant.form.completeDetails", { day: issueGroups[0]?.targets[0]?.day }) }}
      </el-button>
      <el-button
        v-else-if="!isSessionDifferent && !sessionReadOnly"
        size="default"
        type="primary"
        :loading="submitting"
        :disabled="!hasChanges || confirming || refreshing"
        @click="submitCorrection"
      >
        {{ $t(submitting ? "websiteAssistant.form.updating" : "websiteAssistant.form.submitSupplement") }}
      </el-button>
    </div>
    <AssistantLetterPicker
      v-if="letterPreset && sources.length && canEdit"
      :key="task?.id"
      :sources="sources"
      :current="patchDraft.originalMessage"
      :busy="formBusy"
      :preset="letterPreset"
      @close="letterPreset = undefined"
      @choose="chooseLetter"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import { ApiErrorCode } from "@/api/error-code";
import { isApiError } from "@/api/request";
import { useOpenInNewTab } from "@/composables";
import BusinessItemSelect from "@/components/BusinessItemSelect/index.vue";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage, websiteService, type WebsiteOwnerOption } from "@/services/website.service";
import type { WebsiteInquiry } from "@/types/website";
import type {
  AssistantFormDay,
  AssistantFormFields,
  AssistantFormLocation,
  AssistantFormMessage,
  AssistantFormTask,
} from "@/types/website-assistant";
import { serviceDayDate } from "@/utils/service-dates";
import { selectServiceDates, setServiceDates, switchToConsecutiveDates } from "@/views/website-inquiries/inquiry-dates";
import { hasPerm } from "@/utils/auth";
import { hasAllWebsiteCandidateScope } from "@/utils/permission";
import { useUserStore } from "@/stores/user";
import { inquirySourceChannelLabel } from "@/views/inquiries/options";
import { transportDescription } from "@/views/website-inquiries/itineraries/transport-route";
import InquirySourceChannelSelect from "@/views/inquiries/components/InquirySourceChannelSelect.vue";
import AssistantDayEditor from "./AssistantDayEditor.vue";
import AssistantFormChanges from "./AssistantFormChanges.vue";
import AssistantLetterPicker from "./AssistantLetterPicker.vue";
import AssistantValueDiff from "./AssistantValueDiff.vue";
import { letterPreview, letterSources, locateLetter } from "./assistant-letter";
import { changeStatus, copyDayForChanges, restoreChange, type FormChange } from "./assistant-changes";
import AssistantFormResultCard from "./AssistantFormResultCard.vue";
import { dayTimeline, groupFormIssues, repeatedNights, stayProgress } from "./assistant-form";
import { assistantInquiryRevision, useAssistantRuntime } from "./assistant-runtime";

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
const identity = runtime.identityGeneration.value;
const restoredChanges = ref(false);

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
const letterField = ref<HTMLElement>();
const correctionPanel = ref<HTMLElement>();
const structuredMode = ref(false);
const editingDayNumber = ref<number | null>(null);
const editedDays = reactive(new Map<number, AssistantFormDay>());

const patchDraft = reactive<{
  customerName: string;
  contactInfo: string;
  country: string;
  originalMessage: string;
  destinations: string[];
  contactChannel: string;
  acquisitionSource: string;
  title: string;
  requirements: string;
  plannedDays: number | null;
  startDate: string | null;
  serviceDates: string[] | null;
  pax: number | null;
}>({
  customerName: "",
  contactInfo: "",
  country: "",
  originalMessage: "",
  destinations: [],
  contactChannel: "",
  acquisitionSource: "",
  title: "",
  requirements: "",
  plannedDays: null,
  startDate: null,
  serviceDates: null,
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
function dayDate(number: number) {
  const calendar = props.task?.payload?.preview.plan;
  return calendar && serviceDayDate(calendar, number);
}
const staySummary = computed(() => {
  const days = [...currentDays.value.values()];
  const { count, selected } = stayProgress(days, props.task?.payload?.preview.plan.days ?? []);
  if (!count) return;
  const skipped = days.filter(day => day.noStay).map(day => "D" + day.number);
  return {
    nights: selected < count
      ? t("websiteAssistant.form.pendingHotelNights", { count, selected }, count)
      : t("websiteAssistant.form.hotelNights", { count: selected }, selected),
    skipped: skipped.length ? t("websiteAssistant.form.nightsOff", { days: skipped.join(t("websiteInquiry.listSeparator")) }) : "",
  };
});
const serviceDates = computed(() => props.task?.payload?.start.inquiryId
  ? props.task.payload.preview.inquiry.serviceDates
  : patchDraft.serviceDates);
function toggleServiceDates(selected: boolean) {
  if (selected) selectServiceDates(patchDraft);
  else switchToConsecutiveDates(patchDraft);
}
function updateServiceDates(dates: string[] | null) {
  setServiceDates(patchDraft, dates);
  if (patchDraft.serviceDates?.length) {
    patchDraft.plannedDays = patchDraft.serviceDates.length;
    patchDraft.startDate = patchDraft.serviceDates[0]!;
  }
}
const dayNumbers = computed(() => {
  const count = serviceDates.value?.length ?? patchDraft.plannedDays ?? props.task?.payload?.preview.inquiry.plannedDays ?? 0;
  const numbers = new Set(Array.from({ length: count }, (_, i) => i + 1));
  for (const day of originalDays.value.keys()) numbers.add(day);
  return [...numbers].sort((a, b) => a - b);
});
function editDayLabel(day: number) {
  const filled = originalDays.value.has(day) || changedDays.value.some(item => item.number === day);
  const calendar = props.task?.payload?.start.inquiryId ? props.task.payload.preview.inquiry : patchDraft;
  const date = calendar && serviceDayDate(calendar, day);
  const label = t(filled ? "websiteInquiry.log.day" : "websiteAssistant.form.missingDay", { day });
  return date ? label + " / " + date : label;
}
const dayPatch = computed(() => editingDayNumber.value ? editedDays.get(editingDayNumber.value) : undefined);
const changedDays = computed(() => [...editedDays.values()].filter((day) =>
  JSON.stringify(day) !== JSON.stringify(originalDays.value.get(day.number) ?? emptyDay(day.number)),
));
const structuredPatch = computed(buildStructuredPatch);
const hasChanges = computed(() => Boolean(correctionNote.value.trim() || structuredPatch.value));

function visibilityLabel(item: AssistantFormDay["visits"][number]) {
  if (!item.show) return t("websiteAssistant.form.hiddenFromGuest");
  return t(item.fee === "UNKNOWN" ? "websiteAssistant.form.hiddenUntilFee" : "websiteAssistant.form.visibleToGuest");
}

function legTitle(item: AssistantFormDay["transport"][number]) {
  const { label, detail } = transportDescription(t, {
    ...item,
    from: item.from || t("websiteAssistant.form.fromMissing"),
    to: item.to || t("websiteAssistant.form.toMissing"),
    mode: t("websiteInquiry.transportModes." + item.mode),
  });
  return [label, detail].filter(Boolean).join(" / ");
}

function messageLabel(role: AssistantFormMessage["role"]) {
  return t(role === "assistant" ? "websiteAssistant.form.aiReply" : "websiteAssistant.form.userMessage");
}

async function reuseNote(line: string) {
  if (correctionNote.value.trim()) return;
  correctionNote.value = line;
  await nextTick();
  noteInput.value?.focus();
}

const canEdit = computed(() => !isSessionDifferent.value && !props.sessionReadOnly);
const issueGroups = computed(() => props.task?.payload ? groupFormIssues(props.task.payload.preview) : []);
const currentDays = computed(() => new Map([...originalDays.value, ...editedDays]));
const includedTransport = computed(() => [...currentDays.value.values()]
  .flatMap(day => day.transport.filter(leg => leg.fee === "INCLUDED")));
function markTransportPending() {
  if (!canEdit.value || submitting.value || confirming.value || refreshing.value) return;
  for (const day of currentDays.value.values()) {
    if (!day.transport.some(leg => leg.fee === "INCLUDED")) continue;
    loadDayPatch(day.number);
    for (const leg of editedDays.get(day.number)?.transport ?? []) {
      if (leg.fee === "INCLUDED") leg.fee = "UNKNOWN";
    }
  }
}
function emptySections(day: AssistantFormDay) {
  const blanks = [];
  if (!day.guide) blanks.push("guide");
  if (!day.transport.length) blanks.push("transport");
  if (!day.visits.length) blanks.push("visits");
  if (!day.noStay && !day.overnight) blanks.push("overnight");
  return blanks;
}
function restoreStatus(change: FormChange) {
  return changeStatus(change, patchDraft, change.day ? currentDays.value.get(change.day) : undefined);
}
function restoreField(change: FormChange, undo: boolean) {
  if (!canEdit.value || submitting.value || confirming.value || refreshing.value) return;
  if (change.day) loadDayPatch(change.day);
  restoreChange(change, patchDraft, change.day ? editedDays.get(change.day) : undefined, undo);
}
const previousFields = computed(() => {
  const payload = props.task?.payload;
  if (!payload?.previousFields || !payload.start.inquiryId) return payload?.previousFields;
  return { days: payload.previousFields.days, title: payload.previousFields.title };
});
const formBusy = computed(() => submitting.value || confirming.value || refreshing.value);
const currentLetter = computed(() => props.task?.payload?.fields.originalMessage ?? "");
const letterEdited = computed(() => patchDraft.originalMessage !== currentLetter.value);
const sources = computed(() => letterSources(props.task?.payload));
const letterPreset = ref<{ id: number; text?: string }>();
const firstOverlap = computed(() => sources.value.find(s => s.excerpts.length));

function openLetter(id?: number, text?: string) {
  if (!canEdit.value || formBusy.value) return;
  const source = id !== undefined
    ? sources.value.find(s => s.id === id)
    : sources.value.find(s => locateLetter(s.text, patchDraft.originalMessage)) ?? firstOverlap.value ?? sources.value[0];
  if (source) letterPreset.value = { id: source.id, text };
}

function chooseLetter(letter: string) {
  if (!canEdit.value || formBusy.value || !letterPreset.value) return;
  patchDraft.originalMessage = letter;
  letterPreset.value = undefined;
  void nextTick(() => letterField.value?.scrollIntoView?.({ block: "nearest" }));
}
const pendingBreakfast = computed(() => [...currentDays.value.values()].filter((day) =>
  !day.noStay && day.overnight && day.hotels.length === 1 && day.hotels[0]?.breakfast === undefined,
));
function dayList(days: AssistantFormDay[]) {
  return days.map(day => "D" + day.number).join(t("websiteInquiry.listSeparator"));
}
function fillBreakfast(include: boolean) {
  if (!canEdit.value || submitting.value || confirming.value || refreshing.value) return;
  for (const day of pendingBreakfast.value) {
    loadDayPatch(day.number);
    const hotel = editedDays.get(day.number)?.hotels[0];
    if (hotel && hotel.breakfast === undefined) hotel.breakfast = include;
  }
}
const nextNights = computed(() => dayPatch.value
  ? repeatedNights(dayPatch.value, currentDays.value, serviceDates.value)
  : []);
const initialOvernightId = computed(() => {
  const current = dayPatch.value;
  if (!current || current.overnight !== originalDays.value.get(current.number)?.overnight) return;
  const id = props.task?.payload?.preview.plan.days?.find((row) => row.dayNumber === current.number)?.overnightCityId;
  return typeof id === "string" ? id : undefined;
});
async function copyNights() {
  const current = dayPatch.value;
  const nights = nextNights.value;
  if (!current || !nights.length) return;
  try {
    await ElMessageBox.confirm(t("websiteAssistant.form.confirmCopy", {
      days: nights.map((n) => "D" + n).join(", "),
      hotels: current.hotels.map((h) => h.name || t("websiteAssistant.form.hotelPending")).join("、"),
    }), { confirmButtonText: t("common.confirm"), cancelButtonText: t("common.cancel") });
  } catch { return; }
  for (const number of nights) {
    loadDayPatch(number);
    const updated = editedDays.get(number);
    if (updated) updated.hotels = current.hotels.map((h) => ({ ...h }));
  }
}

const excerpt = ref<{ index: number; text: string }>();
function captureExcerpt(index: number, event: Event) {
  const selection = window.getSelection();
  const inMessage = selection?.rangeCount && (event.currentTarget as HTMLElement).contains(selection.getRangeAt(0).commonAncestorContainer);
  const text = inMessage ? selection.toString().trim() : "";
  excerpt.value = text ? { index, text } : undefined;
}
function applyDestinations() {
  const cities = props.task?.payload?.preview.destinationNames;
  if (!canEdit.value || submitting.value || confirming.value || refreshing.value || !cities?.length || patchDraft.destinations.length) return;
  const pending = hasChanges.value;
  patchDraft.destinations = [...cities];
  if (pending) void beginCorrection({ field: "destinations" });
  else void submitCorrection();
}

function focusReply() {
  noteInput.value?.focus();
  correctionPanel.value?.scrollIntoView?.({ block: "start" });
}

async function beginCorrection(target: Omit<AssistantFormLocation, "message"> = issueGroups.value[0]?.targets[0] ?? { field: "note" }) {
  if (!canEdit.value || submitting.value || confirming.value) return;
  structuredMode.value = true;
  editingDayNumber.value = target.day ?? dayNumbers.value.find(day => !originalDays.value.has(day)) ?? null;
  loadDayPatch(editingDayNumber.value);
  await nextTick();
  const targets = correctionPanel.value?.querySelectorAll?.<HTMLElement>("[data-field]");
  const section = targets && Array.from(targets).find((row) => row.dataset.field === target.field &&
    (target.index === undefined || row.dataset.index === String(target.index)));
  const input = section?.matches("button:not(:disabled)") ? section : section?.querySelector<HTMLElement>("input:not(:disabled):not([type=checkbox]):not([type=radio]), textarea:not(:disabled)")
    ?? section?.querySelector<HTMLElement>("button:not(:disabled), input:not(:disabled)");
  if (input) input.focus({ preventScroll: true });
  else noteInput.value?.focus();
  (section ?? correctionPanel.value)?.scrollIntoView?.({ block: "center", inline: "nearest" });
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
  patchDraft.originalMessage = f?.originalMessage ?? "";
  patchDraft.contactChannel = f?.contactChannel ?? "";
  patchDraft.acquisitionSource = f?.acquisitionSource ?? "";
  patchDraft.destinations = [...(f?.destinations ?? [])];
  excerpt.value = undefined;
  letterPreset.value = undefined;
  patchDraft.title = f?.title ?? "";
  patchDraft.requirements = f?.requirements ?? "";
  patchDraft.plannedDays = f?.plannedDays ?? null;
  patchDraft.startDate = f?.startDate ?? null;
  patchDraft.serviceDates = f?.serviceDates ? [...f.serviceDates].sort() : null;
  patchDraft.pax = f?.pax ?? null;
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
    restoredChanges.value = false;
    if (next && canEdit.value) {
      const edit = runtime.takeFormEdit(next);
      if (edit) {
        const { days, ...changes } = edit.patch ?? {};
        Object.assign(patchDraft, changes);
        for (const day of days ?? []) editedDays.set(day.number, day);
        correctionNote.value = edit.note;
        pendingRequest = edit.request;
        editingDayNumber.value = edit.day;
        loadDayPatch(edit.day);
        structuredMode.value = Boolean(edit.patch);
        restoredChanges.value = true;
      }
    }
    if (previewPanel.value) previewPanel.value.scrollTop = 0;
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  const task = props.task;
  if (!task?.payload || !hasChanges.value || !canEdit.value) return;
  runtime.pauseFormEdit(props.sessionId, {
    taskId: task.id,
    version: task.version,
    note: correctionNote.value,
    patch: structuredPatch.value,
    day: editingDayNumber.value,
    request: pendingRequest,
  }, identity);
});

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
}, { immediate: true });

function emptyDay(number: number): AssistantFormDay {
  return {
    number, depart: "", via: [], end: "", overnight: "", guide: "", internal: "",
    visits: [], transport: [], meals: [], hotels: [], services: [],
  };
}

function loadDayPatch(dayNum: number | null) {
  if (!dayNum || editedDays.has(dayNum)) return;
  const found = originalDays.value.get(dayNum);
  editedDays.set(dayNum, found ? copyDayForChanges(found) : emptyDay(dayNum));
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
  for (const field of ["originalMessage", "contactChannel", "acquisitionSource", "title"] as const) {
    if (patchDraft[field] !== (orig[field] ?? "")) patch[field] = patchDraft[field];
  }
  if (JSON.stringify(patchDraft.destinations) !== JSON.stringify(orig.destinations ?? [])) {
    patch.destinations = [...patchDraft.destinations];
  }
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
  if (JSON.stringify(patchDraft.serviceDates) !== JSON.stringify(orig.serviceDates?.slice().sort() ?? null)) {
    patch.serviceDates = patchDraft.serviceDates;
    if (patchDraft.serviceDates) {
      patch.plannedDays = patchDraft.serviceDates.length;
      patch.startDate = patchDraft.serviceDates[0] ?? null;
    }
  }
  if ((patchDraft.pax ?? null) !== (orig.pax ?? null)) {
    patch.pax = patchDraft.pax ?? null;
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
  if (patchDraft.serviceDates && (!patchDraft.serviceDates.length || patchDraft.serviceDates.length > 365)) {
    ElMessage.warning(t("websiteInquiry.serviceDates.range"));
    await beginCorrection({ field: "startDate" });
    return;
  }
  for (const day of patch?.days ?? []) {
    for (const field of ["visits", "services"] as const) {
      const index = day[field].findIndex(item => !item.name.trim());
      if (index === -1) continue;
      ElMessage.warning(t("websiteAssistant.form.itemNameRequired", {
        day: day.number,
        type: t("websiteAssistant.form." + field),
      }));
      await beginCorrection({ field, day: day.number, index });
      return;
    }
  }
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
  if (!current || submitting.value || confirming.value) return;
  const guard = runtime.captureGuard();
  const preview = Boolean(current.payload);
  try {
    await ElMessageBox.confirm(
      t(preview ? "websiteAssistant.form.cancelConfirm" : "websiteAssistant.form.endTaskHint"),
      t(preview ? "websiteAssistant.form.discardTitle" : "websiteAssistant.form.endTaskTitle"),
      {
        type: "warning",
        buttonSize: "default",
        modalClass: "use-app-theme",
        cancelButtonText: t(preview ? "websiteAssistant.form.keepEditing" : "websiteAssistant.form.keepTask"),
        confirmButtonText: t(preview ? "websiteAssistant.form.discardPreview" : "websiteAssistant.form.endTask"),
      },
    );
  } catch {
    return;
  }
  if (!runtime.isGuardValid(guard) || current.id !== props.task?.id || current.version !== props.task.version) return;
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
    if (runtime.isIdentityValid(guard.identity) && done.state === "created" && done.result) {
      assistantInquiryRevision.value++;
    }
    if (!runtime.isGuardValid(guard)) return;
    emit("update:task", done);
    emit("session-refresh");
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && cause.code === ApiErrorCode.REQUEST_TIMEOUT) {
      // 超时先 GET 同一任务，严禁重新建单。
      try {
        const latest = await websiteAssistantService.getForm(current.id);
        if (!runtime.isGuardValid(guard)) return;
        emit("update:task", latest);
        if (latest.state === "created" && latest.result) {
          assistantInquiryRevision.value++;
          emit("session-refresh");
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
