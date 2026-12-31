<template>
  <AppDialog
    :model-value="modelValue"
    size="full"
    :title="$t('websiteAssistant.dialogTitle')"
    :close-on-click-modal="false"
    :close-on-press-escape="true"
    append-to-body
    modal-class="use-app-theme"
    class="assistant-chat-dialog"
    @update:model-value="handleVisibilityChange"
    @opened="handleOpened"
    @closed="handleClosed"
  >
    <div class="assistant-chat-shell" :class="{ 'has-form': formPanelOpen && activeSession }">
      <!-- 左侧会话列表（窄屏可折叠切换） -->
      <aside
        class="assistant-sidebar"
        :class="{ 'is-open': mobileSidebarOpen }"
        :aria-label="$t('websiteAssistant.sessionsAriaLabel')"
      >
        <div class="flex items-center gap-2">
          <el-button
            size="default"
            text
            :icon="EditPen"
            class="assistant-new-session"
            :disabled="!serviceEnabled || creatingSession"
            :loading="creatingSession"
            @click="createNewSession()"
          >
            {{ $t("websiteAssistant.newSession") }}
          </el-button>
          <el-button
            class="assistant-mobile-only"
            text
            circle
            :icon="Close"
            :aria-label="$t('common.close')"
            @click="mobileSidebarOpen = false"
          />
        </div>

        <el-input
          v-model="searchKeyword"
          class="assistant-search"
          clearable
          :prefix-icon="Search"
          :maxlength="100"
          :placeholder="$t('websiteAssistant.searchSessionsPlaceholder')"
          :aria-label="$t('websiteAssistant.searchSessionsPlaceholder')"
          @update:model-value="sessionSearch.schedule"
          @keydown.enter="runOnEnter($event, () => loadSessions(true))"
          @clear="loadSessions(true)"
        />

        <div class="flex items-center gap-1">
          <button
            v-for="filter in ['false', 'true'] as const"
            :key="filter"
            type="button"
            class="assistant-filter"
            :aria-pressed="archivedFilter === filter"
            @click="setArchiveFilter(filter)"
          >
            {{ filter === "true" ? $t("websiteAssistant.archivedSessions") : $t("websiteAssistant.activeSessions") }}
          </button>
        </div>

        <div
          v-loading="sessionsLoading"
          class="assistant-sidebar__list flex-1 min-h-0 overflow-y-auto flex flex-col gap-0.5"
        >
          <div v-if="sessionsError" class="p-2 text-[13px] text-[var(--el-color-danger)]">
            <div>{{ sessionsError }}</div>
            <el-button
              size="default"
              text
              type="primary"
              @click="loadSessions(false)"
            >
              {{ $t("common.retry") }}
            </el-button>
          </div>
          <div
            v-else-if="!sessions.length && !sessionsLoading"
            class="py-8 text-center text-[13px] text-muted"
          >
            {{ appliedKeyword ? $t("websiteAssistant.noMatchingSessions") : $t("websiteAssistant.noSessions") }}
          </div>
          <div
            v-for="item in sessions"
            :key="item.id"
            class="assistant-session-item"
            :class="{ 'is-active': item.id === activeSessionId }"
            role="button"
            tabindex="0"
            @click="selectSession(item.id)"
            @keydown.enter.prevent="selectSession(item.id)"
            @keydown.space.prevent="selectSession(item.id)"
          >
            <div class="flex items-start justify-between gap-2 min-w-0">
              <span class="text-[13px] font-500 text-strong truncate">
                <InboxSearchText
                  :text="item.title || $t('websiteAssistant.untitledSession')"
                  :keyword="appliedKeyword"
                  preview
                />
              </span>
              <el-tag v-if="item.readOnly" size="small" type="info">
                {{ $t("websiteAssistant.readOnlyBadge") }}
              </el-tag>
            </div>
            <div v-if="appliedKeyword && item.searchSnippet" class="mt-1 text-xs text-muted truncate">
              <InboxSearchText :text="item.searchSnippet" :keyword="appliedKeyword" />
            </div>
            <div v-else class="mt-1 text-xs text-muted tabular-nums">
              {{ formatDateTime(item.updatedAt) }}
            </div>
          </div>
          <el-button
            v-if="hasMoreSessions && !sessionsError"
            text
            size="default"
            :disabled="sessionsLoading"
            @click="loadSessions(false, undefined, true)"
          >
            {{ $t("websiteAssistant.mentionMore") }}
          </el-button>
        </div>
      </aside>

      <!-- 主会话区 -->
      <section class="assistant-main flex flex-col min-w-0 min-h-0 flex-1">
        <div class="flex items-center justify-between gap-2.5 border-0 border-b border-solid border-[var(--divider-color)] pb-3">
          <div class="flex items-center gap-2 min-w-0">
            <el-button
              size="default"
              class="assistant-mobile-only"
              @click="mobileSidebarOpen = !mobileSidebarOpen"
            >
              {{ $t("websiteAssistant.sessionList") }}
            </el-button>
            <strong class="text-[15px] font-600 text-strong truncate">
              <InboxSearchText
                :text="activeSession?.title || $t(activeSession ? 'websiteAssistant.newSessionTitle' : 'websiteAssistant.selectOrStartSession')"
                :keyword="appliedKeyword"
              />
            </strong>
            <el-tag
              v-if="activeSession?.archived"
              size="small"
              type="info"
              effect="plain"
            >
              {{ $t("websiteAssistant.archivedBadge") }}
            </el-tag>
            <el-tag
              v-if="activeSession?.readOnly"
              size="small"
              type="info"
              effect="plain"
            >
              {{ $t("websiteAssistant.readOnlyBadge") }}
            </el-tag>
          </div>

          <el-button
            v-if="canStartForm && activeSession?.intakeRecords?.length"
            class="ml-auto shrink-0"
            size="default"
            type="primary"
            text
            @click="openIntakeRecords"
          >
            {{ $t("websiteAssistant.records.title") }}
          </el-button>
          <el-dropdown
            v-if="activeSession"
            :key="activeSession.id"
            trigger="click"
            placement="bottom-end"
            popper-class="use-app-theme"
            class="shrink-0"
          >
            <el-button
              size="default"
              text
              circle
              :icon="MoreFilled"
              :loading="sessionActionBusy"
              :aria-label="$t('common.moreActions')"
            />
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item :icon="EditPen" @click="openRenameDialog">
                  {{ $t("websiteAssistant.rename") }}
                </el-dropdown-item>
                <el-dropdown-item :icon="activeSession.archived ? RefreshLeft : FolderChecked" @click="toggleArchiveSession">
                  {{ activeSession.archived ? $t("websiteAssistant.restore") : $t("websiteAssistant.archive") }}
                </el-dropdown-item>
                <el-dropdown-item
                  :icon="ChatLineRound"
                  :disabled="!serviceEnabled || creatingSession"
                  @click="continueInNewSession(activeSession.id)"
                >
                  {{ $t("websiteAssistant.continueSession") }}
                </el-dropdown-item>
                <el-dropdown-item
                  divided
                  class="is-danger"
                  :icon="Delete"
                  @click="openDeleteImpact"
                >
                  {{ $t("common.delete") }}
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>

        <el-alert
          v-if="!serviceEnabled"
          type="warning"
          :closable="false"
          show-icon
          class="mt-2 shrink-0"
          :title="$t('websiteAssistant.serviceDisabled')"
        />

        <!-- 容量 80% 警告与 100% 只读提示 -->
        <el-alert
          v-if="activeSession?.readOnly"
          type="warning"
          :closable="false"
          show-icon
          class="mt-2 shrink-0"
        >
          <template #title>
            {{ $t("websiteAssistant.capacityReadOnlyNotice") }}
          </template>
          <div class="mt-1.5 flex flex-wrap items-center gap-2">
            <el-button
              size="default"
              type="primary"
              :disabled="!serviceEnabled || creatingSession"
              @click="continueInNewSession(activeSession.id)"
            >
              {{ $t("websiteAssistant.continueSession") }}
            </el-button>
            <el-button
              v-if="activeFormTask?.state === 'incomplete' || activeFormTask?.state === 'ready'"
              size="default"
              @click="startContinueFormInNewSession"
            >
              {{ $t("websiteAssistant.form.continueInNewSession") }}
            </el-button>
          </div>
        </el-alert>
        <el-alert
          v-else-if="activeSession?.warning"
          type="warning"
          :closable="false"
          show-icon
          class="mt-2 shrink-0"
          :title="$t('websiteAssistant.capacityWarningNotice')"
        />

        <!-- 跨会话待接续建单提示 -->
        <el-alert
          v-if="handoffBannerVisible"
          type="info"
          :closable="false"
          show-icon
          class="mt-2 shrink-0"
        >
          <template #title>
            {{ $t("websiteAssistant.form.handoffAvailable") }}
          </template>
          <div class="mt-1.5 flex flex-wrap gap-2">
            <el-button
              size="default"
              type="primary"
              :loading="handoffBusy"
              @click="acceptHandoffTask"
            >
              {{ $t("websiteAssistant.form.continueHere") }}
            </el-button>
            <el-button size="default" @click="dismissHandoff">
              {{ $t("common.cancel") }}
            </el-button>
          </div>
        </el-alert>

        <!-- 仅在存在续聊来源或临时参考时紧凑提示（平时通过输入框 @会话标题 添加） -->
        <div
          v-if="activeSession && (activeSession.continued || effectiveRefs.extraRefs.length)"
          class="mt-2 flex flex-wrap items-center gap-2 text-xs shrink-0"
        >
          <el-tag
            v-if="activeSession.continued"
            size="small"
            effect="plain"
            :type="activeSession.continuedValid ? 'info' : 'danger'"
          >
            {{
              activeSession.continuedValid
                ? $t("websiteAssistant.continuedFromTag", { title: sessionTitleById(activeSession.continued) })
                : $t("websiteAssistant.continuedInvalidTag")
            }}
          </el-tag>
          <el-tag
            v-for="refId in effectiveRefs.extraRefs"
            :key="refId"
            size="small"
            effect="plain"
            type="info"
            closable
            @close="removeTempRef(refId)"
          >
            {{ $t("websiteAssistant.tempRefTag", { title: sessionTitleById(refId) }) }}
          </el-tag>
        </div>

        <!-- 对话区 -->
        <div class="assistant-workspace mt-2.5 flex-1 min-h-0 flex">
          <div
            ref="messagesContainer"
            v-loading="detailLoading"
            class="assistant-messages min-w-0 flex-1 min-h-0 overflow-y-auto flex flex-col gap-6 px-3 py-3"
          >
            <div v-if="detailError" class="p-3 text-xs text-[var(--el-color-danger)]">
              <div>{{ detailError }}</div>
              <el-button
                text
                type="primary"
                size="default"
                @click="loadSessionDetail(activeSessionId)"
              >
                {{ $t("common.retry") }}
              </el-button>
            </div>
            <div v-else-if="!activeSession" class="py-12 text-center text-sm text-muted">
              {{ $t("websiteAssistant.emptyWorkspaceHint") }}
            </div>

            <div v-else-if="!activeSession.turns.length" class="m-auto max-w-90 py-6 px-3 text-sm leading-6 text-muted">
              {{ $t(isIntake ? "websiteAssistant.form.intakeIntro" : "websiteAssistant.firstExample") }}
            </div>
            <section v-if="reviewMessages.length" class="flex flex-col gap-4 text-sm">
              <div class="font-600 text-strong">
                {{ $t("websiteAssistant.form.reviewSources") }}
              </div>
              <article v-for="(message, index) in reviewMessages" :key="index" class="flex flex-col gap-1">
                <div class="text-xs text-muted">
                  {{ message.label }}
                </div>
                <div class="whitespace-pre-wrap break-words leading-6">
                  {{ message.content }}
                </div>
              </article>
            </section>
            <article
              v-for="turn in displayTurns"
              :key="turn.id"
              class="assistant-turn flex flex-col gap-3.5"
            >
              <!-- 计调提问气泡（右对齐、暖色无框气泡；点击建单按钮后再展示复选框） -->
              <div v-if="turn.kind === 'form' && turn.state === 'done'" class="text-center text-xs text-muted">
                {{ $t("websiteAssistant.form.updated") }}
              </div>
              <template v-else>
                <div
                  v-if="turn.kind === 'chat'"
                  class="assistant-row assistant-row--user"
                  :class="{ 'is-selecting': isSelectingDraft, 'is-selected': selectedDraftIds.includes(turn.id + ':user') && isSelectingDraft }"
                >
                  <el-checkbox
                    v-if="isSelectingDraft && canSelectTurnForForm(turn, 'user')"
                    :model-value="selectedDraftIds.includes(turn.id + ':user')"
                    :disabled="selectedDraftIds.length >= MAX_DRAFT_MESSAGES && !selectedDraftIds.includes(turn.id + ':user')"
                    :aria-label="$t('websiteAssistant.form.selectDraftMessageAria', { seq: turn.seq })"
                    class="mt-1 shrink-0"
                    @change="(checked) => toggleDraftSelection(turn.id + ':user', Boolean(checked))"
                  />
                  <div class="assistant-bubble assistant-bubble--user">
                    <div class="whitespace-pre-wrap break-words text-sm leading-7 text-strong">
                      <InboxSearchText :text="turn.question" :keyword="appliedKeyword" />
                    </div>
                  </div>
                </div>

                <!-- 助手答复气泡（左对齐、自适应宽度；严格按不可信纯文本渲染，禁止 v-html） -->
                <div
                  v-if="!isSelectingDraft || !turn.metrics?.previewHint"
                  class="assistant-row assistant-row--assistant"
                  :class="{ 'is-selecting': isSelectingDraft, 'is-selected': selectedDraftIds.includes(turn.id + ':assistant') && isSelectingDraft }"
                >
                  <el-checkbox
                    v-if="isSelectingDraft && canSelectTurnForForm(turn, 'assistant')"
                    :model-value="selectedDraftIds.includes(turn.id + ':assistant')"
                    :disabled="selectedDraftIds.length >= MAX_DRAFT_MESSAGES && !selectedDraftIds.includes(turn.id + ':assistant')"
                    :aria-label="$t('websiteAssistant.form.selectDraftReplyAria', { seq: turn.seq })"
                    class="mt-1 shrink-0"
                    @change="(checked) => toggleDraftSelection(turn.id + ':assistant', Boolean(checked))"
                  />
                  <picture v-if="!isSelectingDraft" class="assistant-avatar" aria-hidden="true">
                    <source
                      media="(prefers-reduced-motion: reduce)"
                      :srcset="getTurnAvatar(turn).reduced"
                      type="image/webp"
                    />
                    <img
                      class="assistant-avatar__img"
                      :src="getTurnAvatar(turn).animated"
                      alt=""
                      width="40"
                      height="40"
                      draggable="false"
                      decoding="async"
                    />
                  </picture>
                  <div class="assistant-bubble assistant-bubble--assistant">
                    <!-- 在途查询进度 -->
                    <div
                      v-if="turn.state === 'running'"
                      role="status"
                      class="assistant-status-row"
                    >
                      <span class="assistant-running-status">
                        {{
                          turn.kind === "form"
                            ? $t("websiteAssistant.form.states.processing")
                            : turn.metrics?.stage === "answer"
                              ? $t(turn.metrics.entry ? "websiteAssistant.stages.entry" : "websiteAssistant.stages.answer")
                              : $t("websiteAssistant.stages.search")
                        }}
                      </span>
                      <span v-if="turn.metrics?.resources === true" class="assistant-status-detail">
                        {{ $t("websiteAssistant.searchingResources") }}
                      </span>
                      <span v-if="turn.metrics?.knowledge === true" class="assistant-status-detail">
                        {{ $t("websiteAssistant.searchingKnowledge") }}
                      </span>
                      <el-button
                        v-if="turn.kind === 'chat'"
                        size="default"
                        text
                        class="text-muted"
                        :disabled="stoppingTurnId === turn.id"
                        @click="stopTurn(turn.id)"
                      >
                        <span class="mr-1.5 w-1.5 h-1.5 rounded-[1.5px] bg-current opacity-75 shrink-0" aria-hidden="true" />
                        <span>{{ $t("websiteAssistant.stopWaiting") }}</span>
                      </el-button>
                    </div>

                    <!-- 回复失败也可用本人发送的原消息填表。 -->
                    <div
                      v-else-if="turn.state === 'failed' || turn.state === 'stopped'"
                      class="assistant-status-row"
                    >
                      <span
                        v-if="turn.metrics?.failure === 'insufficient_balance' && turn.seq !== activeSession?.rounds"
                        class="text-xs text-muted"
                      >
                        {{ $t("websiteAssistant.turnStates.pastNoBalance") }}
                      </span>
                      <span v-else :class="turn.state === 'failed' ? 'assistant-failed-text' : 'assistant-stopped-text'">
                        {{ $t(turn.state === "failed" && turn.metrics?.failure === "insufficient_balance"
                          ? "websiteAssistant.turnStates.noBalance"
                          : `websiteAssistant.turnStates.${turn.state}`) }}
                      </span>
                      <el-button
                        v-if="turn.state === 'failed' && turn.seq === activeSession?.rounds && canChooseMessages && !isSelectingDraft && !hasResults && canSelectTurnForForm(turn, 'user')"
                        size="default"
                        type="primary"
                        plain
                        @click="selectMessageForForm(turn, 'user')"
                      >
                        {{ $t("websiteAssistant.form.useOriginal") }}
                      </el-button>
                      <el-button
                        v-if="canRetryTurn(turn)"
                        size="default"
                        :disabled="sending"
                        @click="retryTurn(turn)"
                      >
                        {{ $t("common.retry") }}
                      </el-button>
                    </div>

                    <!-- 已完成：轻量状态说明、结构化文本、引用与反馈 -->
                    <template v-else>
                      <div
                        v-if="statusBadges(turn).length"
                        class="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted"
                      >
                        <span
                          v-for="badge in statusBadges(turn)"
                          :key="badge.key"
                          class="assistant-status-note"
                          :class="`is-${badge.type}`"
                        >
                          <span class="assistant-status-note__dot" aria-hidden="true" />
                          <span>{{ badge.label }}</span>
                        </span>
                      </div>

                      <div class="flex flex-col gap-2 text-sm leading-7 text-strong">
                        <template v-if="isTurnInvalidated(turn)">
                          <p class="m-0 text-[13px] text-muted">
                            <InboxSearchText :text="turn.answer" :keyword="appliedKeyword" />
                          </p>
                        </template>
                        <p v-else-if="turn.metrics?.previewHint" class="m-0">
                          {{ $t("websiteAssistant.form.previewHint") }}
                        </p>
                        <p v-else-if="turn.metrics?.entry" class="m-0 whitespace-pre-wrap break-words">
                          <InboxSearchText :text="turn.answer" :keyword="appliedKeyword" />
                        </p>
                        <template v-else>
                          <div
                            v-for="(sec, sIdx) in parseStructuredAnswer(turn.answer, appliedKeyword)"
                            :key="sIdx"
                            class="assistant-answer-section"
                            :class="`assistant-answer-section--${sec.kind}`"
                          >
                            <div v-if="sec.heading" class="text-xs font-600 mb-1">
                              <InboxSearchText :text="sec.heading" :keyword="appliedKeyword" />
                            </div>
                            <p
                              v-for="(line, lIdx) in sec.lines"
                              :key="lIdx"
                              class="m-0 whitespace-pre-wrap break-words"
                            >
                              <InboxSearchText :text="line" :keyword="appliedKeyword" />
                            </p>
                          </div>
                        </template>
                      </div>

                      <!-- 真实引用（仅 cited=true，失效或过期来源禁止跳转） -->
                      <div
                        v-if="citedSources(turn).length && !isTurnInvalidated(turn)"
                        :aria-label="$t('websiteAssistant.citationsTitle')"
                        class="mt-3 flex flex-wrap gap-2"
                      >
                        <template v-for="src in citedSources(turn)" :key="`${src.kind}-${src.id}-${src.version}`">
                          <el-button
                            v-if="citationTarget(src, turn)"
                            size="default"
                            class="assistant-citation-chip is-clickable"
                            @click="openCitation(src, turn)"
                          >
                            {{ formatCitationLabel(src) }}
                          </el-button>
                          <span
                            v-else
                            class="assistant-citation-chip is-disabled"
                          >
                            {{ formatCitationLabel(src) }} ({{ $t("websiteAssistant.citationUnavailable") }})
                          </span>
                        </template>
                      </div>

                      <div v-if="!isSelectingDraft" class="mt-2.5 flex flex-wrap items-center gap-3">
                        <el-button
                          v-if="canChooseMessages && !turn.metrics?.entry && canSelectTurnForForm(turn, 'assistant') && !hasResults"
                          type="primary"
                          plain
                          size="default"
                          @click="selectMessageForForm(turn, 'assistant')"
                        >
                          {{ $t("websiteAssistant.form.useReply") }}
                        </el-button>
                        <details class="text-xs text-muted">
                          <summary class="cursor-pointer">
                            {{ $t("websiteAssistant.feedbackLabel") }}
                          </summary>
                          <div class="flex flex-wrap items-center gap-1">
                            <el-button
                              v-for="fb in FEEDBACK_OPTIONS"
                              :key="fb"
                              size="default"
                              text
                              :bg="turn.feedback === fb"
                              :type="turn.feedback === fb ? 'primary' : undefined"
                              :aria-pressed="turn.feedback === fb"
                              @click="submitFeedback(turn, fb)"
                            >
                              {{ $t(`websiteAssistant.feedback.${fb}`) }}
                            </el-button>
                          </div>
                        </details>
                      </div>
                    </template>
                  </div>
                </div>
              </template>
            </article>
            <AssistantFormResultCard
              v-for="result in visibleResults"
              :key="result.itineraryId"
              :result="result"
              :data-form-result="result.code + ' ' + result.itineraryCode"
            />
          </div>
        </div>

        <div v-if="activeSession && isSelectingDraft" class="shrink-0 flex flex-col gap-2 mt-2 p-3 rounded-[var(--custom-radius)] bg-[var(--surface-muted)]">
          <div role="status" class="text-sm text-strong" :class="{ 'text-warning': replyOnly }">
            {{ $t(replyOnly ? "websiteAssistant.form.onlyReply" : "websiteAssistant.form.selectHint") }}
          </div>
          <div v-if="unselectedOriginals.length" class="max-h-36 overflow-y-auto flex flex-col items-start gap-1">
            <span class="text-xs text-muted">
              {{ $t(selectedDraftMessages.length ? "websiteAssistant.form.addOriginals" : "websiteAssistant.form.originals") }}
            </span>
            <div v-for="msg in unselectedOriginals" :key="msg.turnId" class="max-w-full">
              <el-button
                size="default"
                text
                bg
                class="max-w-full [&>span]:min-w-0"
                :title="msg.content"
                :disabled="selectedDraftIds.length >= MAX_DRAFT_MESSAGES"
                @click="toggleDraftSelection(msg.turnId + ':user', true)"
              >
                <span class="shrink-0 mr-2">{{ $t("websiteAssistant.form.addRound", { round: msg.seq }) }}</span>
                <span class="truncate">{{ msg.content.slice(0, 55) }}{{ msg.content.length > 55 ? "…" : "" }}</span>
              </el-button>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <el-button v-if="canStartForm" size="default" @click="cancelDraftSelection">
              {{ $t("common.cancel") }}
            </el-button>
            <el-popover
              v-if="selectedDraftMessages.length"
              placement="top"
              trigger="click"
              :width="300"
            >
              <template #reference>
                <el-button size="default">
                  {{ $t("websiteAssistant.form.reviewSelected") }}
                </el-button>
              </template>
              <div class="max-h-60 overflow-auto text-sm">
                <details v-for="msg in selectedDraftMessages" :key="msg.turnId + msg.role" class="py-1">
                  <summary class="cursor-pointer">
                    {{ $t(msg.role === 'user' ? 'websiteAssistant.form.userMessage' : 'websiteAssistant.form.aiReply') }} / {{ msg.content.slice(0, 24) }}
                  </summary>
                  <div class="whitespace-pre-wrap break-words">
                    {{ msg.content }}
                  </div>
                </details>
              </div>
            </el-popover>
            <el-button
              v-if="canStartForm"
              size="default"
              type="primary"
              :disabled="activeSession.readOnly || activeSession.archived || hasRunningTurn || !selectedDraftMessages.length"
              aria-live="polite"
              @click="openFormFromSelected"
            >
              {{ $t("websiteAssistant.form.nextStep", { count: selectedDraftMessages.length }) }}
            </el-button>
          </div>
        </div>
        <div
          v-else-if="activeSession && !formPanelOpen"
          class="relative mt-3 shrink-0"
        >
          <!-- 输入 @ 时在输入框上方弹出历史会话引用列表 -->
          <div
            v-if="mentionMenuOpen"
            class="assistant-mention-popover"
            @mousedown.prevent
          >
            <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-muted border-0 border-b border-solid border-[var(--divider-color)]">
              <span>{{ $t("websiteAssistant.mentionHeader") }}</span>
              <span class="tabular-nums">
                {{
                  effectiveRefs.remainingSlots === 0
                    ? $t("websiteAssistant.maxRefsReached")
                    : $t("websiteAssistant.mentionSlotsLeft", { left: effectiveRefs.remainingSlots })
                }}
              </span>
            </div>
            <div
              :id="mentionListId"
              ref="mentionList"
              role="listbox"
              :aria-busy="mentionLoading"
              :aria-label="$t('websiteAssistant.mentionListAria')"
            >
              <button
                v-for="candidate in mentionCandidates"
                :id="mentionListId + '-' + candidate.id"
                :key="candidate.id"
                type="button"
                role="option"
                tabindex="-1"
                :disabled="!canMention(candidate.id)"
                :aria-selected="candidate.id === activeMention?.id"
                class="assistant-mention-item"
                :class="{ 'is-active': candidate.id === activeMention?.id }"
                @click="selectMentionCandidate(candidate)"
              >
                <span class="min-w-0 flex-1 truncate text-sm font-500 text-strong">
                  {{ candidate.title || $t("websiteAssistant.untitledSession") }}
                </span>
                <el-tag v-if="candidate.archived" size="small" type="info">
                  {{ $t("websiteAssistant.archivedBadge") }}
                </el-tag>
                <el-tag v-if="candidate.id === effectiveRefs.continuedRef" size="small">
                  {{ $t("websiteAssistant.mentionAutoReferenced") }}
                </el-tag>
                <el-tag v-else-if="effectiveRefs.extraRefs.includes(candidate.id)" size="small" type="info">
                  {{ $t("websiteAssistant.mentionReferenced") }}
                </el-tag>
                <span class="hidden sm:inline shrink-0 text-xs text-muted tabular-nums">
                  {{ formatDateTime(candidate.updatedAt) }}
                </span>
              </button>
            </div>
            <div v-if="mentionLoading" role="status" class="px-3 py-2.5 text-xs text-muted">
              {{ $t("common.loading") }}
            </div>
            <el-button
              v-else-if="mentionError || mentionHasMore"
              size="default"
              text
              tabindex="-1"
              class="w-full text-muted"
              @click="loadMentionPage()"
            >
              {{ mentionError ? $t("websiteAssistant.mentionRetry") : $t("websiteAssistant.mentionMore") }}
            </el-button>
            <div v-else-if="!mentionCandidates.length" role="status" class="px-3 py-2.5 text-xs text-muted">
              {{ $t("websiteAssistant.mentionEmpty") }}
            </div>
          </div>

          <div class="assistant-composer">
            <el-input
              :model-value="currentDraft"
              :aria-label="$t('websiteAssistant.inputLabel')"
              :aria-controls="mentionMenuOpen ? mentionListId : undefined"
              :aria-activedescendant="mentionMenuOpen && activeMention ? mentionListId + '-' + activeMention.id : undefined"
              aria-autocomplete="list"
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 7 }"
              resize="none"
              :maxlength="10000"
              :placeholder="
                activeSession.readOnly
                  ? $t('websiteAssistant.readOnlyDraftPreservedPlaceholder')
                  : $t(isIntake ? 'websiteAssistant.form.intakePlaceholder' : 'websiteAssistant.inputPlaceholder')
              "
              class="assistant-composer__input"
              @update:model-value="updateDraft"
              @keydown="handleComposerKeydown"
              @blur="closeMentionMenu"
            />
            <div class="assistant-composer__footer">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <el-button
                  v-if="hasPendingTask"
                  size="default"
                  type="primary"
                  @click="formPanelOpen = true"
                >
                  {{ $t("websiteAssistant.form.reopenTaskPreview") }}
                </el-button>
                <template v-else-if="canStartForm && !activeSession.readOnly && !activeSession.archived">
                  <el-button
                    size="default"
                    :text="hasResults"
                    :type="latestCheck && !hasResults ? 'primary' : undefined"
                    :disabled="!canChooseMessages"
                    @click="enterDraftSelection"
                  >
                    {{ $t(hasResults ? "websiteAssistant.form.another" : latestCheck ? "websiteAssistant.form.selectOriginals" : "websiteAssistant.form.createButton") }}
                  </el-button>
                  <span v-if="!hasResults && !sending && !hasRunningTurn && !hasEntryReply" class="text-xs text-muted">
                    {{ $t(hasSelectableDraftTurns ? "websiteAssistant.form.confirmHint" : "websiteAssistant.form.sendFirst") }}
                  </span>
                </template>
              </div>
              <el-button
                size="default"
                type="primary"
                circle
                class="assistant-send-btn"
                :loading="sending"
                :disabled="!canSendMessage"
                :aria-label="$t('websiteAssistant.send')"
                :title="$t('websiteAssistant.sendWithShortcut', { shortcut: sendShortcutLabel })"
                @click="sendMessage"
              >
                <svg
                  v-if="!sending"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 19V5" />
                  <path d="m6 11 6-6 6 6" />
                </svg>
              </el-button>
            </div>
          </div>
          <div v-if="!activeSession.readOnly && !activeSession.archived" class="mt-1 text-xs text-muted">
            {{ $t("websiteAssistant.inputHint", { shortcut: sendShortcutLabel }) }}
          </div>
        </div>
      </section>

      <!-- 右侧定稿建单核对面板 -->
      <div
        v-if="formPanelOpen && activeSession"
        class="assistant-form-drawer w-full lg:w-[500px] shrink-0 min-w-0 rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--content-bg)] p-4 flex flex-col min-h-0"
      >
        <AssistantFormPanel
          :session-id="activeSession.id"
          :session-read-only="activeSession.readOnly || activeSession.archived"
          :selected-messages="selectedDraftMessages"
          :task="activeFormTask"
          @update:task="handleFormTaskUpdated"
          @close="closeFormPanel"
          @session-refresh="loadSessionDetail(activeSession.id, undefined, true)"
        />
      </div>
    </div>

    <AssistantIntakeRecords
      v-if="modelValue && recordsVisible && canStartForm && activeSession?.intakeRecords?.length"
      :key="activeSession.id"
      :session-id="activeSession.id"
      :records="activeSession.intakeRecords"
      @close="recordsVisible = false"
    />

    <!-- 重命名弹窗 -->
    <AppDialog
      v-model="renameDialogVisible"
      size="sm"
      :title="$t('websiteAssistant.rename')"
      append-to-body
      modal-class="use-app-theme"
    >
      <el-input
        v-model.trim="renameValue"
        :maxlength="100"
        :placeholder="$t('websiteAssistant.renamePlaceholder')"
        @keydown.enter="runOnEnter($event, confirmRename)"
      />
      <template #footer>
        <el-button size="default" @click="renameDialogVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          size="default"
          type="primary"
          :loading="sessionActionBusy"
          :disabled="!renameValue"
          @click="confirmRename"
        >
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>

    <!-- 删除影响预览弹窗 -->
    <AppDialog
      v-model="deleteDialogVisible"
      size="md"
      :title="$t('websiteAssistant.deleteImpactTitle')"
      append-to-body
      modal-class="use-app-theme"
    >
      <div v-if="activeSession" class="flex flex-col gap-3 text-sm">
        <p class="m-0 text-strong">
          {{ $t("websiteAssistant.deleteImpactSummary", { title: activeSession.title || $t("websiteAssistant.untitledSession") }) }}
        </p>

        <div class="rounded border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3 text-xs">
          <div class="font-600 text-strong mb-1">
            {{ $t("websiteAssistant.impactReferences", { count: activeSession.references.length }) }}
          </div>
          <div v-if="!activeSession.references.length" class="text-muted">
            {{ $t("websiteAssistant.impactNone") }}
          </div>
          <ul v-else class="m-0 pl-4 flex flex-col gap-1">
            <li v-for="refId in activeSession.references" :key="refId">
              {{ sessionTitleById(refId) }} ({{ refId }})
            </li>
          </ul>
        </div>

        <div class="rounded border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] p-3 text-xs">
          <div class="font-600 text-strong mb-1">
            {{ $t("websiteAssistant.impactTasks", { count: activeSession.tasks.length }) }}
          </div>
          <div v-if="!activeSession.tasks.length" class="text-muted">
            {{ $t("websiteAssistant.impactNone") }}
          </div>
          <template v-else>
            <p class="m-0 mb-2 text-[var(--el-color-danger)]">
              {{ $t("websiteAssistant.deleteBlockedByTasks") }}
            </p>
            <ul class="m-0 pl-4 flex flex-col gap-1">
              <li v-for="taskId in activeSession.tasks" :key="taskId" class="font-mono">
                {{ taskId }}
              </li>
            </ul>
          </template>
        </div>
      </div>

      <template #footer>
        <el-button size="default" @click="deleteDialogVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          size="default"
          type="danger"
          :loading="sessionActionBusy"
          :disabled="!activeSession || activeSession.tasks.length > 0"
          @click="confirmDeleteSession"
        >
          {{ $t("common.delete") }}
        </el-button>
      </template>
    </AppDialog>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ChatLineRound, Close, Delete, EditPen, FolderChecked, MoreFilled, RefreshLeft, Search } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { ApiErrorCode } from "@/api/error-code";
import { isApiError } from "@/api/request";
import assistantAvatarReading from "@/assets/images/assistant/xiaoxi-reading.webp";
import assistantAvatarTurn from "@/assets/images/assistant/xiaoxi-turn.webp";
import assistantAvatarWrite from "@/assets/images/assistant/xiaoxi-write.webp";
import assistantAvatarWriting from "@/assets/images/assistant/xiaoxi-writing.webp";
import assistantAvatarStill from "@/assets/images/assistant/xiaoxi.webp";
import AppDialog from "@/components/AppDialog/index.vue";
import InboxSearchText from "@/components/InboxSearchText/index.vue";
import { useOpenInNewTab } from "@/composables";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type {
  AssistantFeedback,
  AssistantFormMessage,
  AssistantFormTask,
  AssistantSession,
  AssistantSessionDetail,
  AssistantTurn,
  AssistantTurnSource,
} from "@/types/website-assistant";
import { formatDateTime, isApplePlatform, runOnEnter } from "@/utils";
import { hasPerm } from "@/utils/auth";
import { hasAllWebsiteCandidateScope } from "@/utils/permission";
import {
  applySessionMention,
  extractSessionMention,
  getCitationTarget,
  isTurnInvalidated,
  parseStructuredAnswer,
  resolveEffectiveRefs,
  type MentionMatch,
} from "./assistant-helpers";
import {
  bumpAssistantWindowGeneration,
  setAssistantHandoffTask,
  useAssistantRuntime,
} from "./assistant-runtime";
import AssistantFormResultCard from "./AssistantFormResultCard.vue";
import AssistantIntakeRecords from "./AssistantIntakeRecords.vue";
import AssistantFormPanel from "./AssistantFormPanel.vue";

defineOptions({ name: "AssistantChatDialog" });

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
  (event: "closed"): void;
}>();

const FEEDBACK_OPTIONS: readonly Exclude<AssistantFeedback, null>[] = [
  "helpful",
  "wrong",
  "missing",
  "unhelpful",
];

const POLL_INTERVAL_MS = 2000;

const { t } = useI18n();
const userStore = useUserStore();
const openInNewTab = useOpenInNewTab();
const runtime = useAssistantRuntime();
const sendShortcutLabel = isApplePlatform() ? "⌘+Enter" : "Ctrl+Enter";

const serviceEnabled = ref(true);
const sessions = ref<AssistantSession[]>([]);
const sessionsLoading = ref(false);
const hasMoreSessions = ref(false);
let sessionPage = 1;
const sessionsError = ref("");
const searchKeyword = ref("");
const appliedKeyword = ref("");
const archivedFilter = ref<"false" | "true">("false");
const mobileSidebarOpen = ref(false);

const activeSession = ref<AssistantSessionDetail | null>(null);
const recordsVisible = ref(false);
const detailLoading = ref(false);
const detailError = ref("");
const creatingSession = ref(false);
const sessionActionBusy = ref(false);
const pendingTurns = ref(new Map<string, { id: string; acknowledge: () => void }>());
const stoppingTurnId = ref("");
const mentionMatch = ref<MentionMatch | null>(null);
const mentionListId = useId();
const mentionList = ref<HTMLElement | null>(null);
const messagesContainer = ref<HTMLElement | null>(null);
const mentionCandidates = ref<AssistantSession[]>([]);
const mentionLoading = ref(false);
const mentionError = ref(false);
const mentionHasMore = ref(false);
const mentionActiveId = ref("");
const referenceTitles = ref(new Map<string, string>());
let mentionPage = 0;
let mentionSeq = 0;

const isSelectingDraft = ref(false);
const MAX_DRAFT_MESSAGES = 100;
const selectedDraftIds = ref<string[]>([]);
const formPanelOpen = ref(false);
const activeFormTask = ref<AssistantFormTask | null>(null);
const handoffBusy = ref(false);

const renameDialogVisible = ref(false);
const renameValue = ref("");
const deleteDialogVisible = ref(false);

let pollTimer: ReturnType<typeof setTimeout> | undefined;
let listSeq = 0;
let detailSeq = 0;
let pendingScrollOnSend = false;

function isMessagesNearBottom(): boolean {
  const el = messagesContainer.value;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight <= 64;
}

function scrollMessagesToBottom() {
  void nextTick(() => {
    const el = messagesContainer.value;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  });
}

const activeSessionId = computed(() => runtime.state.selectedSessionId);
const isIntake = computed(() => {
  const session = activeSession.value;
  return !!session && (session.id === runtime.state.intakeSessionId || !!session.turns[0]?.metrics?.intake);
});

const sending = computed(() => pendingTurns.value.has(activeSessionId.value));
const currentDraft = computed(() =>
  activeSessionId.value ? runtime.getDraft(activeSessionId.value) : "",
);

const effectiveRefs = computed(() =>
  resolveEffectiveRefs(
    activeSession.value,
    activeSessionId.value ? runtime.getTempRefs(activeSessionId.value) : [],
  ),
);

function canMention(id: string) {
  const refs = effectiveRefs.value;
  return id !== activeSessionId.value && refs.remainingSlots > 0 && !refs.allRefs.includes(id);
}

const selectableMentions = computed(() => mentionCandidates.value.filter((item) => canMention(item.id)));
const activeMention = computed(() =>
  selectableMentions.value.find((item) => item.id === mentionActiveId.value) ?? selectableMentions.value[0],
);

const mentionMenuOpen = computed(() => {
  const s = activeSession.value;
  return Boolean(mentionMatch.value && s && !s.readOnly && !s.archived);
});

const canStartForm = computed(
  () =>
    (hasAllWebsiteCandidateScope(userStore.userInfo) ||
      (userStore.userInfo.scope === "website" && userStore.userInfo.roles.includes("COORDINATOR"))) &&
    hasPerm("website:knowledge:use") &&
    hasPerm("website:itinerary:create") &&
    hasPerm("website:inquiry:list"),
);

const draftMessages = computed(() => (activeSession.value?.turns ?? []).flatMap((turn) =>
  (["user", "assistant"] as const)
    .filter((role) => canSelectTurnForForm(turn, role))
    .map((role) => ({
      turnId: turn.id,
      seq: turn.seq,
      role,
      content: role === "user" ? turn.question : turn.answer,
    })),
));
const latestCheck = computed(() => {
  const last = activeSession.value?.turns.at(-1);
  return last?.state === "done" && last.metrics?.entry;
});
const hasEntryReply = computed(() => activeSession.value?.turns.some((turn) =>
  turn.metrics?.entry && canSelectTurnForForm(turn, "user"),
));
const hasSelectableDraftTurns = computed(() => draftMessages.value.length > 0);
const selectedDraftMessages = computed(() => draftMessages.value.filter((message) =>
  selectedDraftIds.value.includes(message.turnId + ":" + message.role),
));

const unselectedOriginals = computed(() => draftMessages.value.filter((message) =>
  message.role === "user" && !selectedDraftIds.value.includes(message.turnId + ":user"),
));
const replyOnly = computed(() => selectedDraftMessages.value.length > 0 &&
  selectedDraftMessages.value.every((message) => message.role === "assistant"));

const hasRunningTurn = computed(() =>
  Boolean(activeSession.value?.turns.some((turn) => turn.state === "running")),
);

const hasPendingTask = computed(() => !!activeFormTask.value && !["cancelled", "created"].includes(activeFormTask.value.state));
const hasResults = computed(() => Boolean(activeSession.value?.results?.length || activeFormTask.value?.result));
const reviewMessages = computed(() => {
  if (!formPanelOpen.value) return [];
  const source = activeFormTask.value?.payload;
  const messages = source ? source.original.map((content, i) => ({ content, role: source.start.messages[i]!.role })) : selectedDraftMessages.value;
  const result = messages.map(({ content, role }) => ({
    content, label: t(role === "assistant" ? "websiteAssistant.form.aiReply" : "websiteAssistant.form.userMessage"),
  }));
  source?.corrections.forEach((content, index) => {
    const questions = source.questionsBefore?.[index];
    if (questions?.length) {
      result.push({ content: questions.join("\n"), label: t("websiteAssistant.form.aiReply") });
    }
    result.push({ content, label: t("websiteAssistant.form.supplementTitle") });
  });
  return result;
});
const visibleResults = computed(() => {
  if (isSelectingDraft.value || reviewMessages.value.length) return [];
  const entries = activeSession.value?.results ?? [];
  const last = activeFormTask.value?.result;
  if (!last) return entries;
  return [...entries.filter((item) => item.itineraryId !== last.itineraryId), ...(!formPanelOpen.value ? [last] : [])];
});
const displayTurns = computed(() => {
  if (reviewMessages.value.length) return [];
  const turns = activeSession.value?.turns ?? [];
  const latestForm = turns.findLast((turn) => turn.kind === "form");
  return turns.filter((turn) => turn.kind === "chat" || (turn === latestForm && (turn.state !== "done" || hasPendingTask.value)));
});
const canChooseMessages = computed(() => serviceEnabled.value && canStartForm.value && !hasPendingTask.value && !formPanelOpen.value
  && !activeSession.value?.readOnly && !activeSession.value?.archived && !hasRunningTurn.value && !sending.value && hasSelectableDraftTurns.value);

const canSendMessage = computed(() => {
  const s = activeSession.value;
  if (formPanelOpen.value || isSelectingDraft.value || !s || s.id !== activeSessionId.value || detailLoading.value || !serviceEnabled.value) return false;
  if (s.readOnly || s.archived || sending.value || hasRunningTurn.value) return false;
  return currentDraft.value.trim().length > 0;
});

const handoffBannerVisible = computed(() => {
  const h = runtime.state.handoffTask;
  const s = activeSession.value;
  return Boolean(h && s && h.fromSessionId !== s.id && !s.readOnly && !s.archived);
});

const sessionSearch = useDebouncedSearch({
  onInput: () => {
    ++listSeq;
    hasMoreSessions.value = false;
    sessionsError.value = "";
  },
  search: () => {
    void loadSessions(false);
  },
  active: () => props.modelValue,
});

function setArchiveFilter(filter: "true" | "false") {
  if (archivedFilter.value === filter) return;
  archivedFilter.value = filter;
  void loadSessions(true);
}

function scrollToSearchResult() {
  void nextTick(() => {
    const el = messagesContainer.value;
    if (!el || !appliedKeyword.value) return;
    // The transcript is ordered by turn, with each question before its answer.
    const code = appliedKeyword.value.trim().toUpperCase();
    const result = activeSession.value?.results?.find((item) => item.code === code || item.itineraryCode === code);
    const match = result
      ? el.querySelector('[data-form-result="' + CSS.escape(result.code + " " + result.itineraryCode) + '"]')
      : el.querySelector("mark");
    if (match) match.scrollIntoView({ block: "center" });
    else el.scrollTop = 0;
  });
}

function stopPolling() {
  if (pollTimer !== undefined) {
    clearTimeout(pollTimer);
    pollTimer = undefined;
  }
}

function schedulePolling(sessionId: string, guard: { identity: number; window: number }) {
  stopPolling();
  if (!runtime.isGuardValid(guard)) return;
  pollTimer = setTimeout(() => {
    pollTimer = undefined;
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== sessionId) return;
    void pollSessionProgress(sessionId, guard);
  }, POLL_INTERVAL_MS);
}

async function pollSessionProgress(sessionId: string, guard: { identity: number; window: number }) {
  const seq = detailSeq;
  try {
    const detail = await websiteAssistantService.sessionDetail(sessionId);
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== sessionId) return;
    if (seq !== detailSeq) return;
    const sent = pendingTurns.value.get(sessionId);
    if (sent && detail.turns.some(turn => turn.id === sent.id)) sent.acknowledge();
    const prevCount = activeSession.value?.turns.length ?? 0;
    const shouldScroll = pendingScrollOnSend || isMessagesNearBottom();
    activeSession.value = detail;
    if (shouldScroll) {
      scrollMessagesToBottom();
    }
    const stillRunning = detail.turns.some((turn) => turn.state === "running");
    if (detail.turns.length > prevCount || !stillRunning) {
      pendingScrollOnSend = false;
    }
    if (stillRunning) {
      schedulePolling(sessionId, guard);
    } else {
      syncSessionInList(detail);
      void loadActiveTaskIfNeeded(detail, guard);
    }
  } catch {
    if (runtime.isGuardValid(guard) && activeSessionId.value === sessionId && (sending.value || hasRunningTurn.value)) {
      schedulePolling(sessionId, guard);
    }
  }
}

function syncSessionInList(detail: AssistantSession) {
  const idx = sessions.value.findIndex((s) => s.id === detail.id);
  const summary: AssistantSession = {
    id: detail.id,
    title: detail.title,
    rounds: detail.rounds,
    tokens: detail.tokens,
    estimated: detail.estimated,
    version: detail.version,
    archived: detail.archived,
    continued: detail.continued,
    updatedAt: detail.updatedAt,
    warning: detail.warning,
    readOnly: detail.readOnly,
  };
  if (idx >= 0) {
    sessions.value[idx] = { ...sessions.value[idx], ...summary };
  } else if (!appliedKeyword.value && detail.archived === (archivedFilter.value === "true")) {
    sessions.value = [summary, ...sessions.value];
  }
}

function sessionTitleById(id: string): string {
  const found = sessions.value.find((s) => s.id === id);
  return found?.title || referenceTitles.value.get(id) || id.slice(0, 8);
}

function handleVisibilityChange(value: boolean) {
  emit("update:modelValue", value);
}

function handleOpened() {
  const guard = runtime.captureGuard();
  void initializeOnOpen(guard);
}

function openIntakeRecords() {
  recordsVisible.value = true;
}

function handleClosed() {
  recordsVisible.value = false;
  // 关闭只收起弹窗，释放消息列表并递增窗口代次，不停止服务端请求，也不删除会话。
  stopPolling();
  pendingScrollOnSend = false;
  detailLoading.value = false;
  creatingSession.value = false;
  sessionActionBusy.value = false;
  handoffBusy.value = false;
  stoppingTurnId.value = "";
  sessionSearch.cancel();
  sessionsLoading.value = false;
  mobileSidebarOpen.value = false;
  closeMentionMenu();
  bumpAssistantWindowGeneration();
  activeSession.value = null;
  activeFormTask.value = null;
  formPanelOpen.value = false;
  isSelectingDraft.value = false;
  selectedDraftIds.value = [];
  detailError.value = "";
  sessionsError.value = "";
  emit("closed");
}

async function initializeOnOpen(guard: { identity: number; window: number }) {
  await loadSessions(false, guard);
  if (!runtime.isGuardValid(guard)) return;

  if (runtime.state.newInquiryRequested) {
    runtime.state.newInquiryRequested = false;
    runtime.state.selectedSessionId = "";
    const created = canStartForm.value ? await createNewSession() : null;
    if (created && runtime.isGuardValid(guard)) runtime.state.intakeSessionId = created.id;
    return;
  }
  const targetId =
    runtime.state.selectedSessionId &&
    sessions.value.some((s) => s.id === runtime.state.selectedSessionId)
      ? runtime.state.selectedSessionId
      : (sessions.value[0]?.id ?? "");

  if (targetId) {
    runtime.state.selectedSessionId = targetId;
    await loadSessionDetail(targetId, guard);
  } else {
    activeSession.value = null;
  }
}

async function loadSessions(
  resetSelectionIfMissing = false,
  existingGuard?: { identity: number; window: number },
  append = false,
) {
  const guard = existingGuard ?? runtime.captureGuard();
  sessionSearch.cancel();
  const keyword = searchKeyword.value.trim();
  const seq = ++listSeq;
  sessionsLoading.value = true;
  sessionsError.value = "";
  try {
    const res = await websiteAssistantService.sessions({
      page: append ? sessionPage + 1 : 1,
      pageSize: 50,
      keyword: keyword || undefined,
      archived: archivedFilter.value,
    });
    if (!runtime.isGuardValid(guard) || seq !== listSeq) return;
    appliedKeyword.value = keyword;
    serviceEnabled.value = res.enabled;
    sessionPage = res.page;
    hasMoreSessions.value = res.page * res.pageSize < res.total;
    if (append) {
      const known = new Set(sessions.value.map(item => item.id));
      sessions.value.push(...res.list.filter(item => !known.has(item.id)));
    } else {
      sessions.value = res.list;
    }
    if (
      resetSelectionIfMissing &&
      !res.list.some((s) => s.id === activeSessionId.value)
    ) {
      runtime.state.selectedSessionId = res.list[0]?.id ?? "";
      if (runtime.state.selectedSessionId) {
        await loadSessionDetail(runtime.state.selectedSessionId, guard);
      } else {
        activeSession.value = null;
      }
    } else if (resetSelectionIfMissing && keyword) {
      scrollToSearchResult();
    }
  } catch (cause) {
    if (!runtime.isGuardValid(guard) || seq !== listSeq) return;
    sessionsError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard) && seq === listSeq) {
      sessionsLoading.value = false;
    }
  }
}

async function loadSessionDetail(
  sessionId: string,
  existingGuard?: { identity: number; window: number },
  preserveActiveTask = false,
) {
  if (!sessionId) {
    activeSession.value = null;
    return;
  }
  if (sessionId !== activeSessionId.value) return;
  const guard = existingGuard ?? runtime.captureGuard();
  const seq = ++detailSeq;
  stopPolling();
  detailLoading.value = true;
  detailError.value = "";
  try {
    const detail = await websiteAssistantService.sessionDetail(sessionId);
    if (!runtime.isGuardValid(guard) || seq !== detailSeq || activeSessionId.value !== sessionId) return;
    // Server-confirmed dates and nights add a row to the receipt. Keep both
    // actions in view unless the planner has scrolled back to a message.
    const followReceipt = activeFormTask.value?.state === "created" && !formPanelOpen.value && isMessagesNearBottom();
    activeSession.value = detail;
    // After a save use only the results the refreshed session is still allowed to open.
    if (activeFormTask.value?.state === "created" && !formPanelOpen.value) activeFormTask.value = null;
    syncSessionInList(detail);
    if (followReceipt) scrollMessagesToBottom();
    else if (!preserveActiveTask) {
      if (appliedKeyword.value) scrollToSearchResult();
      else scrollMessagesToBottom();
    }
    selectedDraftIds.value = selectedDraftMessages.value.map((message) => message.turnId + ":" + message.role);
    if (detail.turns.some((turn) => turn.state === "running")) {
      schedulePolling(sessionId, guard);
    }
    await loadActiveTaskIfNeeded(detail, guard, preserveActiveTask);
  } catch (cause) {
    if (!runtime.isGuardValid(guard) || seq !== detailSeq || activeSessionId.value !== sessionId) return;
    detailError.value = websiteErrorMessage(cause);
  } finally {
    if (runtime.isGuardValid(guard) && seq === detailSeq) {
      detailLoading.value = false;
    }
  }
}

async function loadActiveTaskIfNeeded(
  detail: AssistantSessionDetail,
  guard: { identity: number; window: number },
  preserveActiveTask = false,
) {
  if (!detail.tasks.length) {
    if (
      !preserveActiveTask &&
      activeFormTask.value &&
      activeFormTask.value.session_id === detail.id &&
      activeFormTask.value.state !== "created" &&
      activeFormTask.value.state !== "cancelled"
    ) {
      activeFormTask.value = null;
    }
    return;
  }
  const seq = detailSeq;
  const latestTaskId = detail.tasks[detail.tasks.length - 1]!;
  if (preserveActiveTask && activeFormTask.value && activeFormTask.value.state !== "processing") {
    return;
  }
  try {
    const task = await websiteAssistantService.getForm(latestTaskId);
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== detail.id || seq !== detailSeq) return;
    activeFormTask.value = task;
  } catch {
    // 忽略读取失败，用户可手动重新打开
  }
}

function selectSession(sessionId: string) {
  if (sessionId === activeSessionId.value && activeSession.value && !detailError.value) {
    mobileSidebarOpen.value = false;
    if (appliedKeyword.value) scrollToSearchResult();
    return;
  }
  runtime.state.selectedSessionId = sessionId;
  mobileSidebarOpen.value = false;
  void loadSessionDetail(sessionId);
}

async function createNewSession(continuedId?: string): Promise<AssistantSession | null> {
  if (creatingSession.value || !serviceEnabled.value) return null;
  const guard = runtime.captureGuard();
  creatingSession.value = true;
  try {
    const created = await websiteAssistantService.createSession(
      continuedId ? { continued: continuedId } : {},
    );
    if (!runtime.isGuardValid(guard)) return null;
    const resetFilters = archivedFilter.value === "true" || searchKeyword.value || appliedKeyword.value;
    archivedFilter.value = "false";
    searchKeyword.value = "";
    appliedKeyword.value = "";
    closeMentionMenu();
    if (resetFilters) {
      sessions.value = [created];
      void loadSessions(false, guard);
    } else {
      sessions.value = [created, ...sessions.value.filter((s) => s.id !== created.id)];
    }
    runtime.state.selectedSessionId = created.id;
    await loadSessionDetail(created.id, guard);
    return created;
  } catch (cause) {
    if (runtime.isGuardValid(guard)) ElMessage.error(websiteErrorMessage(cause));
    return null;
  } finally {
    if (runtime.isGuardValid(guard)) creatingSession.value = false;
  }
}

async function continueInNewSession(sourceSessionId: string) {
  const unsentDraft = runtime.getDraft(sourceSessionId);
  const created = await createNewSession(sourceSessionId);
  if (created && unsentDraft) {
    runtime.setDraft(created.id, unsentDraft);
  }
}

async function startContinueFormInNewSession() {
  const task = activeFormTask.value;
  const source = activeSession.value;
  if (!task || !source || task.state === "processing") return;
  setAssistantHandoffTask({
    id: task.id,
    version: task.version,
    fromSessionId: source.id,
  });
  await continueInNewSession(source.id);
}

async function acceptHandoffTask() {
  const handoff = runtime.state.handoffTask;
  const target = activeSession.value;
  if (!handoff || !target || handoffBusy.value) return;
  const guard = runtime.captureGuard();
  handoffBusy.value = true;
  try {
    const moved = await websiteAssistantService.changeForm(handoff.id, {
      version: handoff.version,
      action: "move",
      sessionId: target.id,
    });
    if (!runtime.isGuardValid(guard)) return;
    setAssistantHandoffTask(null);
    if (activeSessionId.value !== target.id) return;
    activeFormTask.value = moved;
    formPanelOpen.value = true;
    await loadSessionDetail(target.id, guard);
    ElMessage.success(t("websiteAssistant.form.movedSuccess"));
  } catch (cause) {
    if (runtime.isGuardValid(guard)) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (runtime.isGuardValid(guard)) handoffBusy.value = false;
  }
}

function dismissHandoff() {
  setAssistantHandoffTask(null);
}

function openRenameDialog() {
  if (!activeSession.value) return;
  renameValue.value = activeSession.value.title;
  renameDialogVisible.value = true;
}

async function confirmRename() {
  const s = activeSession.value;
  if (!s || !renameValue.value || sessionActionBusy.value) return;
  const guard = runtime.captureGuard();
  sessionActionBusy.value = true;
  try {
    const updated = await websiteAssistantService.updateSession(s.id, {
      version: s.version,
      title: renameValue.value,
    });
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== s.id) return;
    renameDialogVisible.value = false;
    activeSession.value = { ...s, ...updated };
    syncSessionInList(updated);
    if (appliedKeyword.value) void loadSessions(false, guard);
    ElMessage.success(t("common.updateSuccess"));
  } catch (cause) {
    if (runtime.isGuardValid(guard)) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (runtime.isGuardValid(guard)) sessionActionBusy.value = false;
  }
}

async function toggleArchiveSession() {
  const s = activeSession.value;
  if (!s || sessionActionBusy.value) return;
  const guard = runtime.captureGuard();
  sessionActionBusy.value = true;
  try {
    const updated = await websiteAssistantService.updateSession(s.id, {
      version: s.version,
      archived: !s.archived,
    });
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== s.id) return;
    activeSession.value = { ...s, ...updated };
    if (updated.archived) {
      isSelectingDraft.value = false;
      selectedDraftIds.value = [];
    }
    await loadSessions(true, guard);
    ElMessage.success(
      updated.archived ? t("websiteAssistant.archivedSuccess") : t("websiteAssistant.restoredSuccess"),
    );
  } catch (cause) {
    if (runtime.isGuardValid(guard)) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (runtime.isGuardValid(guard)) sessionActionBusy.value = false;
  }
}

async function openDeleteImpact() {
  const id = activeSession.value?.id;
  if (!id) return;
  await loadSessionDetail(id);
  if (activeSession.value?.id === id && !detailError.value) deleteDialogVisible.value = true;
}

async function confirmDeleteSession() {
  const s = activeSession.value;
  if (!s || s.tasks.length > 0 || sessionActionBusy.value) return;
  const guard = runtime.captureGuard();
  sessionActionBusy.value = true;
  try {
    await websiteAssistantService.deleteSession(s.id, {
      version: s.version,
      confirm: true,
      references: [...s.references],
    });
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== s.id) return;
    deleteDialogVisible.value = false;
    runtime.setDraft(s.id, "");
    referenceTitles.value.delete(s.id);
    runtime.setTempRefs(s.id, []);
    activeSession.value = null;
    runtime.state.selectedSessionId = "";
    ElMessage.success(t("common.deleteSuccess"));
    await loadSessions(true, guard);
  } catch (cause) {
    if (!runtime.isGuardValid(guard)) return;
    if (isApiError(cause) && cause.status === 409) {
      await loadSessionDetail(s.id, guard);
    }
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (runtime.isGuardValid(guard)) sessionActionBusy.value = false;
  }
}

function addTempRef(refId: string): boolean {
  if (!refId || !activeSessionId.value) return false;
  const current = runtime.getTempRefs(activeSessionId.value);
  if (effectiveRefs.value.remainingSlots <= 0) {
    ElMessage.warning(t("websiteAssistant.maxRefsReached"));
    return false;
  }
  if (!current.includes(refId)) {
    runtime.setTempRefs(activeSessionId.value, [...current, refId]);
  }
  return true;
}

function removeTempRef(refId: string) {
  if (!activeSessionId.value) return;
  runtime.setTempRefs(
    activeSessionId.value,
    runtime.getTempRefs(activeSessionId.value).filter((id) => id !== refId),
  );
}

// 候选按本人全部会话查询，独立于侧栏的归档状态、关键词和分页。
function resetMentionResults() {
  mentionSeq++;
  mentionPage = 0;
  mentionCandidates.value = [];
  mentionActiveId.value = "";
  mentionLoading.value = false;
  mentionHasMore.value = false;
  mentionError.value = false;
}

const mentionSearch = useDebouncedSearch({
  onInput: () => {
    resetMentionResults();
    mentionLoading.value = true;
  },
  search: () => void loadMentionPage(),
  active: () => props.modelValue && mentionMenuOpen.value,
});

function closeMentionMenu() {
  mentionSearch.cancel();
  mentionMatch.value = null;
  resetMentionResults();
}

async function loadMentionPage(advance = false) {
  const match = mentionMatch.value;
  if (!match || !mentionMenuOpen.value) return;
  const seq = ++mentionSeq;
  const guard = runtime.captureGuard();
  const currentId = activeSessionId.value;
  const valid = () => seq === mentionSeq && runtime.isGuardValid(guard) && activeSessionId.value === currentId;
  mentionLoading.value = true;
  mentionError.value = false;
  try {
    const result = await websiteAssistantService.sessions({
      keyword: match.query.slice(0, 100) || undefined,
      page: mentionPage + 1,
      pageSize: 20,
    });
    if (!valid()) return;
    const seen = new Set(mentionCandidates.value.map((item) => item.id));
    const added = result.list.filter((item) => item.id !== currentId && !seen.has(item.id));
    mentionCandidates.value.push(...added);
    for (const item of added) {
      if (effectiveRefs.value.allRefs.includes(item.id)) referenceTitles.value.set(item.id, item.title);
    }
    mentionPage = result.page;
    mentionHasMore.value = result.page * result.pageSize < result.total;
    if (advance) focusMention(added.find((item) => canMention(item.id)));
  } catch {
    if (valid()) mentionError.value = true;
  } finally {
    if (valid()) mentionLoading.value = false;
  }
}

function focusMention(item?: AssistantSession) {
  if (!item) return;
  mentionActiveId.value = item.id;
  void nextTick(() => {
    mentionList.value?.querySelector?.(".is-active")?.scrollIntoView?.({ block: "nearest" });
  });
}

function selectMentionCandidate(candidate: AssistantSession) {
  const match = mentionMatch.value;
  if (!match || !activeSessionId.value || !canMention(candidate.id)) return;
  if (!addTempRef(candidate.id)) {
    closeMentionMenu();
    return;
  }
  const title = candidate.title || t("websiteAssistant.untitledSession");
  referenceTitles.value.set(candidate.id, title);
  const nextDraft = applySessionMention(currentDraft.value, match, title);
  runtime.setDraft(activeSessionId.value, nextDraft);
  closeMentionMenu();
}

function updateDraft(value: string) {
  if (activeSession.value?.id !== activeSessionId.value) return;
  runtime.setDraft(activeSessionId.value, value);
  const s = activeSession.value;
  const match = s && !s.readOnly && !s.archived ? extractSessionMention(value) : null;
  if (!match) {
    closeMentionMenu();
    return;
  }
  mentionMatch.value = match;
  if (match.query) {
    mentionSearch.schedule();
  } else {
    mentionSearch.cancel();
    resetMentionResults();
    void loadMentionPage();
  }
}

function handleComposerKeydown(event: Event | KeyboardEvent) {
  const ke = event as KeyboardEvent;
  const isComposing = ke.isComposing || ke.keyCode === 229;
  if (mentionMenuOpen.value) {
    if (ke.key === "Escape") {
      ke.preventDefault();
      ke.stopPropagation();
      closeMentionMenu();
      return;
    }
    if (isComposing) return;
    if (ke.key === "ArrowDown" || ke.key === "ArrowUp") {
      ke.preventDefault();
      const options = selectableMentions.value;
      const pos = options.findIndex((item) => item.id === activeMention.value?.id);
      if (ke.key === "ArrowDown" && pos === options.length - 1 && mentionHasMore.value) {
        if (!mentionLoading.value) void loadMentionPage(true);
      } else if (options.length) {
        const delta = ke.key === "ArrowDown" ? 1 : -1;
        focusMention(options[(pos + delta + options.length) % options.length]);
      }
      return;
    }
    if (ke.key === "Enter" && !ke.shiftKey && !ke.ctrlKey && !ke.metaKey && !ke.altKey) {
      ke.preventDefault();
      if (mentionError.value) void loadMentionPage();
      else if (activeMention.value) selectMentionCandidate(activeMention.value);
      return;
    }
  }
  // 仅 Cmd+Enter（macOS）/ Ctrl+Enter（Windows/Linux）发送普通聊天消息，绝不触发任何建单接口；Enter 默认换行。
  if (ke.key === "Enter" && (ke.metaKey || ke.ctrlKey) && !ke.shiftKey && !ke.altKey && !isComposing) {
    ke.preventDefault();
    void sendMessage();
  }
}

async function executeTurnRequest(
  sessionId: string,
  payload: { requestId: string; question: string; refs: string[]; intake?: boolean; retry: boolean },
) {
  const guard = runtime.captureGuard();
  const sentDraft = runtime.getDraft(sessionId);
  pendingTurns.value.set(sessionId, { id: payload.requestId, acknowledge });
  let accepted = false;
  const isCurrent = () => runtime.isGuardValid(guard) && activeSessionId.value === sessionId;
  function acknowledge() {
    if (accepted) return;
    accepted = true;
    if (!payload.retry && runtime.isIdentityValid(guard.identity) && runtime.getDraft(sessionId) === sentDraft) {
      runtime.setDraft(sessionId, "");
    }
  }
  pendingScrollOnSend = true;
  scrollMessagesToBottom();
  schedulePolling(sessionId, guard);
  try {
    const detail = await websiteAssistantService.sendTurn(sessionId, payload);
    acknowledge();
    if (!isCurrent()) return;
    ++detailSeq;
    detailLoading.value = false;
    stopPolling();
    const shouldScroll = pendingScrollOnSend || isMessagesNearBottom();
    activeSession.value = detail;
    syncSessionInList(detail);
    if (shouldScroll) {
      scrollMessagesToBottom();
    }
    pendingScrollOnSend = false;
  } catch (cause) {
    if (!isCurrent()) return;
    ++detailSeq;
    detailLoading.value = false;
    stopPolling();
    if (isApiError(cause) && cause.code === ApiErrorCode.REQUEST_TIMEOUT) {
      // 超时先按会话详情回查同一 requestId 是否已被受理或完成。
      try {
        const latest = await websiteAssistantService.sessionDetail(sessionId);
        if (!runtime.isGuardValid(guard) || activeSessionId.value !== sessionId) return;
        const shouldScroll = pendingScrollOnSend || isMessagesNearBottom();
        activeSession.value = latest;
        syncSessionInList(latest);
        if (shouldScroll) {
          scrollMessagesToBottom();
        }
        const found = latest.turns.find((turn) => turn.id === payload.requestId);
        if (found) {
          acknowledge();
          if (found.state === "running") {
            schedulePolling(sessionId, guard);
          } else {
            pendingScrollOnSend = false;
          }
          return;
        }
      } catch {
        // 保留未发草稿并展示超时提示
      }
    }
    pendingScrollOnSend = false;
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (pendingTurns.value.get(sessionId)?.id === payload.requestId) pendingTurns.value.delete(sessionId);
  }
}

async function sendMessage() {
  const s = activeSession.value;
  if (!s || !canSendMessage.value) return;
  const question = currentDraft.value.trim();
  // 已选择的引用以 ID 为准，避免把侧栏同名会话也加进来。
  let unselected = question;
  for (const id of effectiveRefs.value.allRefs) {
    unselected = unselected.replaceAll(`@${sessionTitleById(id).trim()}`, "");
  }
  // 保留手打完整标题的快捷引用。
  for (const candidate of sessions.value) {
    if (effectiveRefs.value.remainingSlots <= 0) break;
    if (!canMention(candidate.id)) continue;
    const title = candidate.title.trim();
    if (title && unselected.includes(`@${title}`)) {
      addTempRef(candidate.id);
    }
  }
  closeMentionMenu();
  const requestId = crypto.randomUUID();
  await executeTurnRequest(s.id, {
    requestId,
    question,
    refs: [...effectiveRefs.value.allRefs],
    ...(isIntake.value && { intake: true }),
    retry: false,
  });
}

function canRetryTurn(turn: AssistantTurn): boolean {
  const s = activeSession.value;
  if (!s || s.readOnly || s.archived || sending.value || !serviceEnabled.value) return false;
  if (turn.kind !== "chat" || isSelectingDraft.value || formPanelOpen.value) return false;
  if (!["failed", "stopped"].includes(turn.state)) return false;
  return turn.seq === s.rounds && turn.attempts < 4;
}

async function retryTurn(turn: AssistantTurn) {
  const s = activeSession.value;
  if (!s || !canRetryTurn(turn)) return;
  await executeTurnRequest(s.id, {
    requestId: turn.id,
    question: turn.question,
    refs: [...turn.refs],
    ...(turn.metrics?.intake && { intake: true }),
    retry: true,
  });
}

async function stopTurn(turnId: string) {
  const s = activeSession.value;
  if (!s || stoppingTurnId.value) return;
  const guard = runtime.captureGuard();
  stoppingTurnId.value = turnId;
  try {
    await websiteAssistantService.stopTurn(s.id, turnId);
    if (!runtime.isGuardValid(guard) || activeSessionId.value !== s.id) return;
    stopPolling();
    await loadSessionDetail(s.id, guard);
  } catch (cause) {
    if (runtime.isGuardValid(guard)) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    if (runtime.isGuardValid(guard)) stoppingTurnId.value = "";
  }
}

async function submitFeedback(turn: AssistantTurn, value: Exclude<AssistantFeedback, null>) {
  const s = activeSession.value;
  if (!s) return;
  const next: AssistantFeedback = turn.feedback === value ? null : value;
  const guard = runtime.captureGuard();
  try {
    const res = await websiteAssistantService.feedbackTurn(s.id, turn.id, next);
    if (!runtime.isGuardValid(guard)) return;
    turn.feedback = res.feedback;
  } catch (cause) {
    if (runtime.isGuardValid(guard)) ElMessage.error(websiteErrorMessage(cause));
  }
}

const TURN_AVATARS = {
  search: { animated: assistantAvatarTurn, reduced: assistantAvatarReading },
  answer: { animated: assistantAvatarWrite, reduced: assistantAvatarWriting },
  idle: { animated: assistantAvatarStill, reduced: assistantAvatarStill },
} as const;

function getTurnAvatar(turn: AssistantTurn) {
  if (turn.state !== "running") return TURN_AVATARS.idle;
  return turn.metrics?.stage === "answer" ? TURN_AVATARS.answer : TURN_AVATARS.search;
}

function statusBadges(turn: AssistantTurn): { key: string; label: string; type: "info" | "warning" | "danger" }[] {
  const m = turn.metrics;
  if (!m || m.entry) return [];
  const badges: { key: string; label: string; type: "info" | "warning" | "danger" }[] = [];
  if (m.resources === "empty") badges.push({ key: "res-empty", label: t("websiteAssistant.retrievalStatus.resourcesEmpty"), type: "info" });
  if (m.resources === "inapplicable") badges.push({ key: "res-inapp", label: t("websiteAssistant.retrievalStatus.resourcesInapplicable"), type: "warning" });
  if (m.resources === "failed") badges.push({ key: "res-fail", label: t("websiteAssistant.retrievalStatus.resourcesFailed"), type: "danger" });
  if (m.resources === "forbidden") badges.push({ key: "res-forb", label: t("websiteAssistant.retrievalStatus.resourcesForbidden"), type: "info" });

  if (m.knowledge === "empty") badges.push({ key: "kb-empty", label: t("websiteAssistant.retrievalStatus.knowledgeEmpty"), type: "info" });
  if (m.knowledge === "inapplicable") badges.push({ key: "kb-inapp", label: t("websiteAssistant.retrievalStatus.knowledgeInapplicable"), type: "warning" });
  if (m.knowledge === "failed") badges.push({ key: "kb-fail", label: t("websiteAssistant.retrievalStatus.knowledgeFailed"), type: "danger" });
  if (m.knowledge === "forbidden") badges.push({ key: "kb-forb", label: t("websiteAssistant.retrievalStatus.knowledgeForbidden"), type: "info" });

  if (m.semantic && m.semantic !== "ok") {
    badges.push({
      key: `sem-${m.semantic}`,
      label: t(`websiteAssistant.retrievalStatus.semantic_${m.semantic}`),
      type: "warning",
    });
  }
  if (m.partial) {
    badges.push({ key: "partial", label: m.partial, type: "warning" });
  }
  return badges;
}

function citedSources(turn: AssistantTurn): AssistantTurnSource[] {
  return (turn.sources ?? []).filter((src) => src.cited);
}

function citationTarget(src: AssistantTurnSource, turn: AssistantTurn) {
  return getCitationTarget(src, turn, userStore.userInfo.perms ?? []);
}

function formatCitationLabel(src: AssistantTurnSource): string {
  const parts = [src.title];
  if (src.checkedOn) parts.push(t("websiteAssistant.checkedOnShort", { date: src.checkedOn }));
  if (src.validFrom || src.validTo) {
    parts.push(`${src.validFrom || "..."} ~ ${src.validTo || "..."}`);
  }
  if (!src.verified) parts.push(t("websiteAssistant.unverifiedShort"));
  return parts.join(" | ");
}

function openCitation(src: AssistantTurnSource, turn: AssistantTurn) {
  const target = citationTarget(src, turn);
  if (!target) return;
  openInNewTab(target);
}

function canSelectTurnForForm(turn: AssistantTurn, role: AssistantFormMessage["role"]): boolean {
  return (
    canStartForm.value &&
    turn.kind === "chat" &&
    turn.state !== "running" &&
    (role === "user" ? Boolean(turn.question.trim()) : turn.state === "done" && !turn.metrics?.previewHint && Boolean(turn.answer.trim()) && !isTurnInvalidated(turn)) &&
    !activeSession.value?.readOnly &&
    !activeSession.value?.archived
  );
}

function toggleDraftSelection(key: string, checked: boolean) {
  if (checked) {
    if (!selectedDraftIds.value.includes(key) && selectedDraftIds.value.length < MAX_DRAFT_MESSAGES) {
      selectedDraftIds.value = [...selectedDraftIds.value, key];
    }
  } else {
    selectedDraftIds.value = selectedDraftIds.value.filter((id) => id !== key);
  }
}

function selectMessageForForm(turn: AssistantTurn, role: AssistantFormMessage["role"]) {
  if (!canChooseMessages.value || !canSelectTurnForForm(turn, role)) return;
  enterDraftSelection();
  toggleDraftSelection(turn.id + ":" + role, true);
  const selector = role === "user" ? ".assistant-row--user.is-selected" : ".assistant-row--user";
  void nextTick(() => messagesContainer.value?.querySelector?.(selector)?.scrollIntoView?.({ block: "start" }));
}

function enterDraftSelection() {
  const s = activeSession.value;
  if (!canStartForm.value || !s || s.readOnly || s.archived || hasRunningTurn.value || !hasSelectableDraftTurns.value) {
    return;
  }
  closeMentionMenu();
  isSelectingDraft.value = true;
  selectedDraftIds.value = [];
  formPanelOpen.value = false;
}

function cancelDraftSelection() {
  isSelectingDraft.value = false;
  selectedDraftIds.value = [];
}

function openFormFromSelected() {
  if (!canStartForm.value || !selectedDraftMessages.value.length || hasRunningTurn.value) return;
  activeFormTask.value = null;
  isSelectingDraft.value = false;
  formPanelOpen.value = true;
}

function closeFormPanel() {
  formPanelOpen.value = false;
  if (!activeFormTask.value) {
    isSelectingDraft.value = true;
  } else {
    scrollMessagesToBottom();
  }
}

function handleFormTaskUpdated(task: AssistantFormTask | null) {
  if (task && task.session_id !== activeSessionId.value) return;
  const previous = activeFormTask.value;
  activeFormTask.value = task;
  if (formPanelOpen.value && task?.payload && previous?.id === task.id &&
    task.payload.corrections.length > (previous.payload?.corrections.length ?? 0)) {
    scrollMessagesToBottom();
  }
  if (task && (task.state === "created" || task.state === "cancelled")) {
    isSelectingDraft.value = false;
    selectedDraftIds.value = [];
    if (task.state === "cancelled") ElMessage.success(t("websiteAssistant.form.cancelledNotice"));
    closeFormPanel();
  }
}

watch(formPanelOpen, (open) => {
  if (open && messagesContainer.value) messagesContainer.value.scrollTop = 0;
}, { flush: "post" });

// 会话列表、搜索、续聊都能改变选择。同步撤下旧详情，避免旧操作读到新草稿。
watch(activeSessionId, () => {
  recordsVisible.value = false;
  ++detailSeq;
  stopPolling();
  closeMentionMenu();
  activeSession.value = null;
  activeFormTask.value = null;
  formPanelOpen.value = false;
  isSelectingDraft.value = false;
  selectedDraftIds.value = [];
  renameDialogVisible.value = false;
  deleteDialogVisible.value = false;
  detailLoading.value = false;
  detailError.value = "";
  pendingScrollOnSend = false;
}, { flush: "sync" });

watch(
  () => runtime.identityGeneration.value,
  () => {
    stopPolling();
    activeSession.value = null;
    sessions.value = [];
    hasMoreSessions.value = false;
    searchKeyword.value = "";
    appliedKeyword.value = "";
    sessionSearch.cancel();
    pendingTurns.value.clear();
    referenceTitles.value.clear();
    closeMentionMenu();
    activeFormTask.value = null;
    formPanelOpen.value = false;
    isSelectingDraft.value = false;
    selectedDraftIds.value = [];
  },
);

onBeforeUnmount(() => {
  closeMentionMenu();
  stopPolling();
  pendingScrollOnSend = false;
  sessionSearch.cancel();
});
</script>

<style scoped lang="scss">
.assistant-chat-shell {
  display: flex;
  gap: 16px;
  height: 100%;
  min-height: 0;
}

:global(.el-dialog.assistant-chat-dialog) {
  height: calc(100dvh - 40px);
}

@media (max-width: 1279px) {
  .assistant-chat-shell.has-form .assistant-sidebar {
    display: none;
  }
}

@media (max-width: 1023px) {
  .assistant-chat-shell.has-form .assistant-main {
    display: none;
  }
}

.assistant-sidebar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 264px;
  min-height: 0;
  padding-right: 16px;
  border-right: 1px solid var(--divider-color);
  flex-shrink: 0;
}

.assistant-mobile-only {
  display: none;
}

.assistant-new-session.el-button {
  flex: 1;
  justify-content: flex-start;
  padding-inline: 10px;
  font-weight: 600;
  &:enabled {
    color: var(--el-text-color-primary);
  }

  &:enabled:hover {
    background: var(--surface-hover);
  }
}

.assistant-search :deep(.el-input__wrapper) {
  background: var(--surface-muted);
  border-radius: 12px;

  &:not(.is-focus, :hover) {
    box-shadow: none;
  }
}

.assistant-filter {
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 999px;

  &:hover {
    background: var(--surface-hover);
  }

  &[aria-pressed="true"] {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

@media (max-width: 767px) {
  .assistant-mobile-only {
    display: inline-flex;
  }

  .assistant-chat-shell {
    position: relative;
  }

  .assistant-sidebar {
    position: absolute;
    inset: 0 auto 0 0;
    z-index: 10;
    width: min(272px, 85vw);
    padding: 12px;
    background: var(--content-bg);
    border-right: 1px solid var(--divider-color);
    box-shadow: var(--overlay-shadow);
    visibility: hidden;
    transform: translateX(-110%);
    transition: transform 0.2s ease;

    &.is-open {
      visibility: visible;
      transform: translateX(0);
    }
  }
}

.assistant-session-item {
  padding: 9px 10px;
  cursor: pointer;
  border-radius: var(--custom-radius);
  background: var(--content-bg);

  &:hover {
    background: var(--surface-hover);
  }

  &.is-active {
    background: var(--el-color-primary-light-9);
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }
}

.assistant-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;

  &--user {
    justify-content: flex-end;
  }

  &.is-selecting {
    justify-content: flex-start;
    padding: 6px;
    border-radius: var(--custom-radius);
  }

  &.is-selected {
    background: var(--el-color-primary-light-9);
    box-shadow: inset 0 0 0 1px var(--el-color-primary-light-5);
  }

  &--assistant {
    justify-content: flex-start;
  }
}

.assistant-avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-top: 0;
  pointer-events: none;

  &__img {
    display: block;
    width: 40px;
    height: 40px;
    object-fit: contain;
    pointer-events: none;
    user-select: none;
  }
}

.assistant-bubble {
  width: fit-content;
  min-width: 0;

  &--user {
    max-width: min(76%, 640px);
    padding: 12px 16px;
    background: #f6f1e9;
    border: 0;
    border-radius: 16px 16px 4px 16px;
  }

  &--assistant {
    max-width: min(86%, 740px);
    padding: 2px 0;
    background: transparent;
    border: 0;
  }
}

:global(html.dark .assistant-bubble--user) {
  background: var(--surface-muted);
}

.assistant-status-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 10px;
  align-items: center;
  min-height: 36px;
}

.assistant-running-status {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  line-height: 20px;
  color: var(--el-text-color-secondary);
  background: linear-gradient(
    90deg,
    var(--el-text-color-secondary) 0%,
    var(--el-text-color-secondary) 35%,
    color-mix(in srgb, var(--el-text-color-secondary) 32%, transparent) 50%,
    var(--el-text-color-secondary) 65%,
    var(--el-text-color-secondary) 100%
  );
  background-clip: text;
  background-size: 220% 100%;
  -webkit-text-fill-color: transparent;
  animation: assistant-status-shimmer 2s linear infinite;
}

.assistant-status-detail {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  line-height: 20px;
  color: var(--el-text-color-placeholder);
}

@keyframes assistant-status-shimmer {
  0% {
    background-position: 100% 0;
  }

  100% {
    background-position: -100% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .assistant-running-status {
    background: none;
    background-clip: border-box;
    -webkit-text-fill-color: currentcolor;
    animation: none;
  }
}

.assistant-failed-text,
.assistant-stopped-text {
  display: inline-flex;
  align-items: center;
  font-size: 13px;
  line-height: 20px;
}

.assistant-failed-text {
  color: color-mix(in srgb, var(--el-color-danger) 76%, var(--el-text-color-secondary));
}

.assistant-stopped-text {
  color: var(--el-text-color-secondary);
}

.assistant-status-note {
  display: inline-flex;
  gap: 6px;
  align-items: center;

  &__dot {
    flex-shrink: 0;
    width: 5px;
    height: 5px;
    background: var(--el-text-color-placeholder);
    border-radius: 9999px;
  }

  &.is-warning &__dot {
    background: color-mix(in srgb, var(--el-color-warning) 75%, var(--el-text-color-placeholder));
  }

  &.is-danger &__dot {
    background: color-mix(in srgb, var(--el-color-danger) 75%, var(--el-text-color-placeholder));
  }
}

.assistant-answer-section {
  &--fact {
    padding-left: 8px;
    border-left: 2px solid color-mix(in srgb, var(--el-color-primary) 42%, transparent);
  }

  &--experience {
    padding-left: 8px;
    border-left: 2px solid color-mix(in srgb, var(--el-color-success) 42%, transparent);
  }

  &--pending {
    padding-left: 8px;
    border-left: 2px solid color-mix(in srgb, var(--el-color-warning) 48%, transparent);
  }
}

.assistant-citation-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  height: auto;
  min-height: 32px;
  padding: 5px 14px;
  font-size: var(--el-font-size-base);
  overflow-wrap: anywhere;
  line-height: 1.4;
  color: #6e5b4e;
  text-align: left;
  white-space: normal;
  background: var(--content-bg);
  border: 1px solid #e7dfd4;
  border-radius: 8px;
  transition:
    color 0.15s ease,
    border-color 0.15s ease,
    background-color 0.15s ease;

  &.is-clickable {
    cursor: pointer;

    &:hover {
      color: #811e21;
      background: rgb(129 30 33 / 4%);
      border-color: rgb(129 30 33 / 35%);
    }

    &:focus-visible {
      outline: 2px solid #811e21;
      outline-offset: 2px;
    }
  }

  &.is-disabled {
    color: var(--el-text-color-placeholder);
    border-color: var(--divider-color);
  }
}

:global(html.dark .assistant-citation-chip) {
  color: var(--el-text-color-regular);
  border-color: var(--divider-color);
}

.assistant-composer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px 10px;
  background: var(--content-bg);
  border: 1px solid var(--border-color);
  border-radius: 18px;
  box-shadow: 0 2px 10px rgb(15 23 42 / 5%);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;

  &:focus-within {
    border-color: var(--el-color-primary);
    box-shadow: 0 2px 12px color-mix(in srgb, var(--el-color-primary) 16%, transparent);
  }
}

.assistant-composer__input {
  :deep(.el-textarea__inner) {
    min-height: 78px !important;
    padding: 0;
    font-size: 14px;
    line-height: 1.6;
    background: transparent;
    border: 0;
    box-shadow: none !important;
  }
}

.assistant-composer__footer {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}

.assistant-send-btn {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  padding: 0;

  :deep(.el-icon) {
    margin: 0;
  }

  :deep([class*="el-icon"] + span) {
    display: none;
    margin-left: 0;
  }
}

.assistant-mention-popover {
  position: absolute;
  right: 0;
  bottom: calc(100% + 8px);
  left: 0;
  z-index: 20;
  max-height: 240px;
  overflow-y: auto;
  background: var(--content-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--custom-radius);
  box-shadow: var(--overlay-shadow);
}

.assistant-mention-item {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 32px;
  padding: 6px 14px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;

  &:disabled {
    cursor: not-allowed;
  }

  &:enabled:hover,
  &.is-active {
    background: var(--surface-hover);
  }
}
</style>
