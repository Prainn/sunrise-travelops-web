<template>
  <div
    v-loading="loading"
    class="trip-card-editor isolate flex flex-col gap-3 flex-auto min-w-0 [overflow-anchor:none]"
    :style="{ '--trip-card-header': `${headerHeight}px` }"
  >
    <input
      ref="photoPicker"
      type="file"
      hidden
      accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
      @change="handlePhoto"
    >
    <header ref="header" class="trip-card-header sticky top-0 shrink-0 bg-[var(--page-bg)]">
      <SectionCard padding="compact">
        <el-page-header @back="goBack">
          <template #content>
            <div v-if="detail" class="flex flex-wrap items-center gap-2">
              <el-tag size="small">
                {{ $t("websiteWorkspace.businessLabel") }}
              </el-tag>
              <strong class="text-[15px] text-strong truncate max-w-full" :title="detail.customerName">{{ detail.customerName }}</strong>
              <span class="text-xs text-muted">{{ detail.cardCode }}</span>
              <el-tag :type="TRIP_CARD_STATUS_TAG_TYPES[detail.status]" size="small">
                {{ $t(`tripCard.statusLabels.${detail.status}`) }}
              </el-tag>
              <el-tag v-if="detail.publishing || polling" type="primary" size="small">
                {{ $t("tripCard.publishing") }}
              </el-tag>
              <el-tag
                v-if="detail.status === 'draft' && detail.live"
                type="warning"
                size="small"
                effect="plain"
              >
                {{ $t("tripCard.liveOldVersion") }}
              </el-tag>
              <el-tag v-if="dirty" type="warning" size="small">
                {{ $t("tripCard.banners.unsavedNotice") }}
              </el-tag>
            </div>
          </template>
          <template #extra>
            <div v-if="detail" class="flex flex-wrap items-center gap-2">
              <el-button
                v-if="can('website:itinerary:update') && isEditable"
                :loading="generatingScope === 'all'"
                :disabled="isBusy"
                @click="generateAll"
              >
                {{ $t("tripCard.actions.generateAll") }}
              </el-button>
              <el-button :disabled="loading" @click="openPreview">
                {{ $t("tripCard.actions.preview") }}
              </el-button>
              <el-button
                v-if="can('website:itinerary:update') && isEditable"
                type="primary"
                plain
                :loading="saving"
                :disabled="isBusy"
                @click="saveDraft"
              >
                {{ $t("tripCard.actions.saveDraft") }}
              </el-button>
              <el-button
                v-if="can('website:itinerary:confirm') && isEditable"
                type="primary"
                :loading="publishSubmitting || detail.publishing || polling"
                :disabled="isBusy"
                @click="handlePublish"
              >
                {{ $t(detail.live ? "tripCard.actions.republish" : "tripCard.actions.publish") }}
              </el-button>
              <el-button
                v-if="detail.live"
                type="success"
                plain
                @click="qrDialogVisible = true"
              >
                {{ $t("tripCard.actions.qrAndLink") }}
              </el-button>
              <el-button
                v-if="can('website:itinerary:confirm') && detail.live"
                type="danger"
                plain
                :loading="revoking"
                :disabled="isBusy"
                @click="handleRevoke"
              >
                {{ $t("tripCard.actions.revoke") }}
              </el-button>
            </div>
          </template>
        </el-page-header>
        <el-collapse-transition>
          <div v-if="detail" v-show="!isOverviewCollapsed" class="flow-root">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mt-3 py-3 border-y border-y-solid border-[var(--divider-color)]">
              <h2 class="m-0 text-base font-semibold text-strong [overflow-wrap:anywhere]">
                {{ detail.itineraryTitle }}
              </h2>
              <span v-if="detail.startDate" class="text-sm text-muted">
                {{ detail.startDate }}{{ detail.endDate && detail.endDate !== detail.startDate ? ` ~ ${detail.endDate}` : "" }}
              </span>
              <el-tag
                v-if="detail.pax !== null"
                size="small"
                type="info"
                effect="plain"
              >
                {{ detail.pax }} PAX
              </el-tag>
              <span class="ml-auto text-xs text-muted">v{{ detail.version }}</span>
            </div>
            <div class="grid grid-cols-2 md:grid-cols-[2fr_1fr_1fr_1fr] gap-x-4 gap-y-2 pt-3 text-xs text-muted">
              <span class="truncate col-span-2 md:col-span-1" :title="detail.route.join(' → ')">
                {{ $t("tripCard.route") }}<span class="ml-2 text-strong">{{ detail.route.join(" → ") || "-" }}</span>
              </span>
              <span class="truncate" :title="detail.owner || undefined">
                {{ $t("tripCard.receptionOwner") }}<span class="ml-2 text-strong">{{ detail.owner || "-" }}</span>
              </span>
              <span class="truncate" :title="detail.operator || undefined">
                {{ $t("tripCard.operationOwner") }}<span class="ml-2 text-strong">{{ detail.operator || "-" }}</span>
              </span>
              <span>
                {{ $t("inquiry.plannedDays") }}<span class="ml-2 text-strong">{{ $t("websiteInquiry.dayCount", { days: detail.duration }, detail.duration) }}</span>
              </span>
            </div>
          </div>
        </el-collapse-transition>
      </SectionCard>
    </header>

    <!-- Status & Error Banners -->
    <el-alert
      v-if="loadError"
      type="error"
      :title="loadError"
      :closable="false"
      class="w-fit! max-w-full"
    >
      <el-button size="small" :loading="loading" @click="loadDetail">
        {{ $t("common.retry") }}
      </el-button>
    </el-alert>

    <template v-if="detail && draft">
      <el-alert
        v-if="detail.publishing || polling"
        type="info"
        :closable="false"
        :title="$t('tripCard.banners.publishingNotice')"
        class="w-fit! max-w-full"
      />
      <el-alert
        v-else-if="detail.failure"
        type="error"
        :closable="false"
        :title="$t('tripCard.banners.failureNotice', { reason: detail.failure })"
        class="w-fit! max-w-full"
      />
      <el-alert
        v-if="detail.status === 'draft' && detail.live"
        type="warning"
        :closable="false"
        :title="$t('tripCard.banners.liveDraftNotice')"
        class="w-fit! max-w-full"
      />
      <el-alert
        v-if="detail.status === 'revoked'"
        type="error"
        :closable="false"
        :title="$t('tripCard.banners.revokedNotice')"
        class="w-fit! max-w-full"
      />
      <el-alert
        v-else-if="detail.status === 'expired'"
        type="info"
        :closable="false"
        :title="$t('tripCard.banners.expiredNotice')"
        class="w-fit! max-w-full"
      />

      <!-- Main Split Workspace: Sticky Left Rail + Right Editor -->
      <div class="grid grid-cols-[216px_minmax(0,1fr)] gap-3 flex-auto max-[960px]:grid-cols-1">
        <!-- Sticky Left Rail: Actions + Navigation + Pending Issues -->
        <aside class="trip-card-rail min-w-0 self-start sticky top-[calc(var(--trip-card-header)+12px)] flex flex-col gap-3 max-h-[calc(100dvh-var(--navbar-height)-var(--trip-card-header)-24px)] overflow-y-auto max-[960px]:static max-[960px]:max-h-none">
          <SectionCard class="trip-card-nav" padding="compact">
            <div
              class="mb-3 pb-3 border-b border-[var(--divider-color)] border-b-solid grid gap-2"
              :class="can('website:itinerary:update') && isEditable ? 'grid-cols-2' : 'grid-cols-1'"
            >
              <el-button
                size="small"
                class="ml-0! w-full min-w-0 px-1!"
                :title="$t('tripCard.actions.preview')"
                :disabled="loading"
                @click="openPreview"
              >
                {{ $t("tripCard.actions.preview") }}
              </el-button>
              <el-button
                v-if="can('website:itinerary:update') && isEditable"
                size="small"
                type="primary"
                plain
                class="ml-0! w-full min-w-0 px-1!"
                :title="$t('tripCard.actions.saveDraft')"
                :loading="saving"
                :disabled="isBusy"
                @click="saveDraft"
              >
                {{ $t("tripCard.actions.saveDraft") }}
              </el-button>
            </div>
            <nav class="flex flex-col gap-1" aria-label="Card Sections">
              <button
                v-for="section in navSections"
                :key="section.key"
                type="button"
                class="trip-card-nav__item"
                :class="{ 'is-active': activeSection === section.key }"
                @click="activeSection = section.key"
              >
                <span class="truncate" :title="section.label">{{ section.label }}</span>
                <span v-if="sectionIssueCount(section.key)" class="trip-card-nav__dot" />
              </button>
              <div class="my-1.5 border-t border-[var(--divider-color)] border-t-solid" />
              <button
                v-for="(day, idx) in draft.days"
                :key="day.id"
                type="button"
                class="trip-card-nav__item"
                :class="{ 'is-active': activeSection === `day-${idx}` }"
                @click="activeSection = `day-${idx}`"
              >
                <div class="min-w-0 flex-1 text-left">
                  <div class="flex items-center gap-1.5">
                    <strong class="text-xs">D{{ idx + 1 }}</strong>
                    <span
                      class="text-xs truncate"
                      :title="day.date || $t('tripCard.datePending')"
                      :class="day.date ? 'text-muted' : 'text-[var(--el-color-warning)]'"
                    >
                      {{ day.date || $t("tripCard.datePending") }}
                    </span>
                  </div>
                  <div class="text-[11px] text-muted truncate mt-0.5" :title="dayRoutes[idx]">
                    {{ dayRoutes[idx] }}
                  </div>
                </div>
                <span v-if="sectionIssueCount(`day-${idx}`)" class="trip-card-nav__dot" />
              </button>
            </nav>
          </SectionCard>

          <!-- Sticky Pending Issues Checklist -->
          <div
            v-if="activeIssues.length && isEditable"
            class="rounded-xl border border-[var(--el-color-warning-light-5)] border-solid bg-[var(--el-color-warning-light-9)] p-3 flex flex-col gap-2"
          >
            <div class="text-xs font-semibold text-[var(--el-color-warning-dark-2)]">
              {{ $t("tripCard.issues.title", { count: activeIssues.length }) }}
            </div>
            <ul class="m-0 p-0 list-none flex flex-col gap-1.5">
              <li v-for="(issue, idx) in activeIssues" :key="`${issue.field}-${idx}`">
                <button
                  type="button"
                  class="trip-card-issue-btn w-full rounded-lg border-0 bg-white/75 px-2.5 py-1.5 text-left text-xs leading-5 cursor-pointer transition-colors"
                  @click="locateIssue(issue)"
                >
                  <div v-if="issue.dayNumber" class="font-semibold text-[var(--el-color-warning-dark-2)]">
                    {{ $t("tripCard.issues.dayPrefix", { day: issue.dayNumber }) }}{{ issue.date ? ` ${issue.date}` : "" }}
                  </div>
                  <div class="flex items-center justify-between gap-2 text-[var(--el-text-color-regular)]">
                    <span class="min-w-0 break-words">{{ issue.message }}</span>
                    <span class="shrink-0 font-medium text-[var(--el-color-primary)]">
                      {{ $t("tripCard.issues.locate") }}
                    </span>
                  </div>
                </button>
              </li>
            </ul>
          </div>
        </aside>

        <!-- Right Editor Pane -->
        <SectionCard ref="editorPaneRef">
          <!-- Section 1: Basic Info -->
          <div v-if="activeSection === 'basics'" class="flex flex-col gap-4">
            <FormSection :title="$t('tripCard.nav.basics')">
              <el-form label-position="top" :disabled="editorDisabled">
                <el-form-item :label="$t('tripCard.basics.title')" data-issue-field="title">
                  <el-input
                    v-model="draft.title"
                    maxlength="300"
                    show-word-limit
                    :placeholder="$t('tripCard.basics.titlePlaceholder')"
                  />
                </el-form-item>
                <el-form-item :label="$t('tripCard.basics.summary')" data-issue-field="summary">
                  <el-input
                    v-model="draft.summary"
                    type="textarea"
                    :rows="4"
                    maxlength="2000"
                    show-word-limit
                    :placeholder="$t('tripCard.basics.summaryPlaceholder')"
                  />
                </el-form-item>
                <el-form-item :label="$t('tripCard.basics.help')" data-issue-field="help">
                  <el-input
                    v-model="draft.help"
                    type="textarea"
                    :rows="4"
                    maxlength="3000"
                    show-word-limit
                    :placeholder="$t('tripCard.basics.helpPlaceholder')"
                  />
                </el-form-item>
              </el-form>
            </FormSection>

            <FormSection :title="$t('tripCard.basics.contactSection')">
              <el-form label-position="top" :disabled="editorDisabled" class="grid grid-cols-2 gap-x-4 max-[900px]:grid-cols-1">
                <el-form-item :label="$t('tripCard.basics.contact')" data-issue-field="contact">
                  <el-input
                    v-model="draft.contact"
                    type="textarea"
                    :rows="3"
                    maxlength="500"
                    :placeholder="$t('tripCard.basics.contactPlaceholder')"
                  />
                </el-form-item>
                <el-form-item :label="$t('tripCard.basics.emergency')" data-issue-field="emergency">
                  <el-input
                    v-model="draft.emergency"
                    type="textarea"
                    :rows="3"
                    maxlength="500"
                    :placeholder="$t('tripCard.basics.emergencyPlaceholder')"
                  />
                </el-form-item>
              </el-form>
            </FormSection>
          </div>

          <!-- Section 2: Guest Verification Names -->
          <div v-else-if="activeSection === 'guests'" class="flex flex-col gap-4" data-issue-field="guests">
            <FormSection :title="$t('tripCard.guests.title')">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p class="m-0 text-xs text-muted leading-5 max-w-[680px]">
                  {{ $t("tripCard.guests.hint") }}
                </p>
                <el-button
                  v-if="!editorDisabled"
                  type="primary"
                  plain
                  size="small"
                  @click="addGuest"
                >
                  + {{ $t("tripCard.guests.add") }}
                </el-button>
              </div>

              <el-alert
                v-if="invalidGuestIds.size"
                type="warning"
                :closable="false"
                class="w-fit! max-w-full mb-3!"
                :title="$t('tripCard.guests.duplicateWarning')"
              />

              <el-empty v-if="!draft.guests.length" :description="$t('tripCard.guests.empty')" :image-size="56" />
              <div v-else class="flex flex-col gap-2.5">
                <div
                  v-for="(guest, idx) in draft.guests"
                  :key="guest.id"
                  class="flex items-center gap-2.5"
                  :data-issue-field="`guests.${idx}.name`"
                >
                  <span class="w-8 text-xs text-muted text-right tabular-nums">#{{ idx + 1 }}</span>
                  <el-input
                    v-model="guest.name"
                    :disabled="editorDisabled"
                    maxlength="150"
                    :placeholder="$t('tripCard.guests.namePlaceholder')"
                    class="max-w-[420px]"
                    :class="{ 'is-invalid-input': invalidGuestIds.has(guest.id) }"
                  />
                  <el-button
                    v-if="!editorDisabled"
                    type="danger"
                    link
                    @click="removeGuest(idx)"
                  >
                    {{ $t("common.remove") }}
                  </el-button>
                </div>
              </div>
            </FormSection>
          </div>

          <!-- Section 3: Cities Overview -->
          <div v-else-if="activeSection === 'overview'" class="flex flex-col gap-4">
            <div class="flex flex-wrap items-center gap-3">
              <h3 class="m-0 text-[16px] font-semibold text-strong">
                {{ $t("tripCard.cities.title") }}
              </h3>
              <template v-if="can('website:itinerary:update') && isEditable">
                <el-button
                  size="small"
                  :disabled="isBusy || editorDisabled"
                  :loading="photoAction === 'sync:city'"
                  @click="changeCityImages({ action: 'sync' })"
                >
                  {{ $t("tripCard.cities.syncPhotos") }}
                </el-button>
              </template>
            </div>
            <div
              v-for="(city, cIdx) in draft.cities"
              :key="city.id"
              class="rounded-lg border border-[var(--el-border-color)] border-solid p-4 flex flex-col gap-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-3">
                  <el-image
                    v-if="detail.images[city.id]"
                    :src="tripCardThumbnail(detail.images[city.id])"
                    loading="lazy"
                    :preview-src-list="[detail.images[city.id]!]"
                    preview-teleported
                    fit="cover"
                    class="h-12 w-18 rounded cursor-pointer"
                  />
                  <div>
                    <strong class="text-[15px] text-strong">{{ city.name }}</strong>
                    <div class="text-xs text-muted mt-0.5">
                      {{ detail.images[city.id] ? $t("tripCard.cities.photo") : $t("tripCard.cities.noPhoto") }}
                    </div>
                  </div>
                  <div v-if="can('website:itinerary:update') && isEditable" class="inline-flex flex-wrap items-center gap-y-1">
                    <el-button
                      size="small"
                      type="primary"
                      link
                      :disabled="isBusy || editorDisabled"
                      :loading="photoAction === `upload:${city.id}`"
                      @click="selectCityPhoto(city.id)"
                    >
                      {{ $t("tripCard.resource.uploadPhoto") }}
                    </el-button>
                    <el-button
                      v-if="detail.customCityIds.includes(city.id)"
                      size="small"
                      link
                      :disabled="isBusy || editorDisabled"
                      :loading="photoAction === `reset:${city.id}`"
                      @click="changeCityImages({ action: 'reset', targetId: city.id })"
                    >
                      {{ $t("tripCard.cities.resetPhoto") }}
                    </el-button>
                  </div>
                </div>
                <el-button
                  v-if="can('website:itinerary:update') && isEditable"
                  size="small"
                  :loading="generatingScope === `city:${city.id}`"
                  :disabled="isBusy"
                  @click="generateCity(city.id)"
                >
                  {{ $t("tripCard.actions.generateCity") }}
                </el-button>
              </div>

              <el-form label-position="top" :disabled="editorDisabled">
                <el-form-item :label="$t('tripCard.cities.intro')" :data-issue-field="`cities.${cIdx}.intro`">
                  <el-input
                    v-model="city.intro"
                    type="textarea"
                    :rows="2"
                    maxlength="500"
                    :placeholder="$t('tripCard.cities.introPlaceholder')"
                  />
                </el-form-item>
                <div class="grid grid-cols-2 gap-x-4 max-[900px]:grid-cols-1">
                  <el-form-item :data-issue-field="`cities.${cIdx}.seasonal`">
                    <template #label>
                      <span class="inline-flex items-center gap-1.5">
                        <span>{{ $t("tripCard.cities.seasonal") }}</span>
                        <el-tag size="small" type="info" effect="plain">
                          {{ $t("tripCard.cities.seasonalBadge") }}
                        </el-tag>
                      </span>
                    </template>
                    <el-input
                      v-model="city.seasonal"
                      type="textarea"
                      :rows="3"
                      maxlength="500"
                      :placeholder="$t('tripCard.cities.seasonalPlaceholder')"
                    />
                  </el-form-item>
                  <el-form-item :label="$t('tripCard.cities.outfit')" :data-issue-field="`cities.${cIdx}.outfit`">
                    <el-input
                      v-model="city.outfit"
                      type="textarea"
                      :rows="3"
                      maxlength="500"
                      :placeholder="$t('tripCard.cities.outfitPlaceholder')"
                    />
                  </el-form-item>
                </div>
              </el-form>
            </div>
          </div>

          <!-- Section 4: Specific Day Editor -->
          <TripCardDayEditor
            v-else-if="selectedDayIndex >= 0 && draft.days[selectedDayIndex]"
            v-model:day="draft.days[selectedDayIndex]!"
            :day-index="selectedDayIndex"
            :cities="draft.cities"
            :guests="draft.guests"
            :images="detail.images"
            :disabled="editorDisabled"
            :can-update="can('website:itinerary:update') && isEditable"
            :generating="generatingScope === `day:${selectedDayIndex + 1}`"
            @generate-day="generateDay"
          >
            <template #sync-visit-photos>
              <el-button
                v-if="can('website:itinerary:update') && isEditable"
                size="small"
                :disabled="isBusy || editorDisabled"
                :loading="photoAction === 'sync:visit'"
                @click="changeVisitImages({ action: 'sync' })"
              >
                {{ $t("tripCard.day.syncPhotos") }}
              </el-button>
            </template>
            <template #visit-photo="{ eventId }">
              <div v-if="can('website:itinerary:update') && isEditable" class="inline-flex flex-wrap items-center gap-y-1">
                <el-button
                  size="small"
                  type="primary"
                  link
                  :disabled="isBusy || editorDisabled"
                  :loading="photoAction === `upload:${eventId}`"
                  @click="selectVisitPhoto(eventId)"
                >
                  {{ $t("tripCard.resource.uploadPhoto") }}
                </el-button>
                <el-button
                  v-if="detail.customVisitIds.includes(eventId)"
                  size="small"
                  link
                  :disabled="isBusy || editorDisabled"
                  :loading="photoAction === `reset:${eventId}`"
                  @click="changeVisitImages({ action: 'reset', targetId: eventId })"
                >
                  {{ $t("tripCard.cities.resetPhoto") }}
                </el-button>
              </div>
            </template>
          </TripCardDayEditor>
        </SectionCard>
      </div>
    </template>

    <!-- Actual Mobile Component Preview Dialog -->
    <AppDialog
      v-model="previewVisible"
      :title="$t('tripCard.actions.preview')"
      size="md"
      body-class="flex flex-col items-center gap-3"
      destroy-on-close
    >
      <template v-if="draft && detail">
        <div v-if="draft.guests.length > 1" class="flex shrink-0 items-center gap-2 self-stretch justify-center">
          <span class="text-xs text-muted">{{ $t("tripCard.nav.guests") }}：</span>
          <el-select
            v-model="previewGuestId"
            size="small"
            autocomplete="new-password"
            class="w-[220px]!"
          >
            <el-option
              v-for="g in draft.guests"
              :key="g.id"
              :value="g.id"
              :label="g.name || '未命名客人'"
            />
          </el-select>
        </div>
        <div class="w-[390px] max-w-full h-[740px] min-h-0 overflow-hidden rounded-[28px] border-2 border-[#D8CEBE] border-solid shadow-xl bg-[#FAF6F0] flex flex-col">
          <GuestTripShell
            :zh="previewContent"
            :en="previewContent"
            :images="detail.images"
            :read-image="readPreviewImage"
            :updated-at="detail.publishedAt"
            lang="zh"
            preview-mode
            @copy="logPreviewAction('copy', $event)"
            @download="logPreviewAction('download', $event)"
          />
        </div>
      </template>
      <template #footer>
        <el-button @click="previewVisible = false">
          {{ $t("common.close") }}
        </el-button>
      </template>
    </AppDialog>

    <!-- QR Code & Link Dialog -->
    <TripCardQrDialog
      v-model="qrDialogVisible"
      :card="detail"
      :can-revoke="can('website:itinerary:confirm')"
      :revoking="revoking"
      @revoke="handleRevoke"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { onBeforeRouteLeave } from "vue-router";
import { recordClientOperation } from "@/utils/client-operation-log";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import AppDialog from "@/components/AppDialog/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import { useAccountSwitchGuard } from "@/composables/useAccountSwitchGuard";
import { isApiError } from "@/api/request";
import { tripCardService } from "@/services/trip-card.service";
import { websiteErrorMessage } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type { CardImageChange, TripCardDetail, TripCardDraft, TripCardIssue } from "@/types/trip-card";
import { clonePlainData } from "@/utils";
import { hasUserPermission } from "@/utils/permission";
import { useWorkspaceHeader } from "@/views/inquiries/itineraries/useWorkspaceHeader";
import GuestTripShell from "@/views/my-trip/components/GuestTripShell.vue";
import {
  applyGeneratedContent,
  draftToPreviewContent,
  findInvalidGuestIds,
  hasManualContentInScope,
  parseIssueSection,
  TRIP_CARD_STATUS_TAG_TYPES,
  type EditorSectionKey,
} from "../helpers";
import TripCardDayEditor from "./TripCardDayEditor.vue";
import TripCardQrDialog from "./TripCardQrDialog.vue";

function readPreviewImage(imageKey: string) {
  return tripCardService.previewImage(props.cardId, imageKey);
}

const props = defineProps<{
  cardId: string;
}>();

const emit = defineEmits<{
  back: [];
  changed: [];
}>();

const { t } = useI18n();
const user = useUserStore();

function can(permission: string) {
  return hasUserPermission(user.userInfo, permission);
}

const header = ref<HTMLElement>();
const { headerHeight, isOverviewCollapsed, resetOverview } = useWorkspaceHeader({ header });
const loading = ref(false);
const loadError = ref("");
const detail = ref<TripCardDetail | null>(null);
const draft = ref<TripCardDraft | null>(null);
const baseline = ref("");
const extraIssues = ref<TripCardIssue[]>([]);
const activeSection = ref<EditorSectionKey>("basics");
const editorPaneRef = ref<{ $el?: HTMLElement } | null>(null);

const saving = ref(false);
const photoPicker = ref<HTMLInputElement>();
const photoAction = ref("");
type PhotoKind = "city" | "visit";
let photoTarget: { kind: PhotoKind; id: string; generation: number };
const generatingScope = ref<string | null>(null);
const publishSubmitting = ref(false);
const polling = ref(false);
const revoking = ref(false);

const previewVisible = ref(false);
const previewGuestId = ref("");
const qrDialogVisible = ref(false);

let loadGeneration = 0;
let pollTimer: ReturnType<typeof setTimeout> | undefined;
let expectedPublishedVersion: number | null = null;

const navSections = computed(() => [
  { key: "basics", label: t("tripCard.nav.basics") },
  { key: "guests", label: `${t("tripCard.nav.guests")} (${draft.value?.guests.length ?? 0})` },
  { key: "overview", label: `${t("tripCard.nav.overview")} (${draft.value?.cities.length ?? 0})` },
] as const);

const dayRoutes = computed(() => {
  if (!draft.value) return [];
  const names = new Map(draft.value.cities.map(city => [city.id, city.name]));
  return draft.value.days.map(day => day.cityIds.map(id => names.get(id)).filter(Boolean).join(" → "));
});

const isEditable = computed(() =>
  Boolean(detail.value && detail.value.status !== "revoked" && detail.value.status !== "expired"),
);

const isBusy = computed(() =>
  loading.value || saving.value || Boolean(photoAction.value) || Boolean(generatingScope.value) || publishSubmitting.value || polling.value || revoking.value,
);

const editorDisabled = computed(() =>
  saving.value || !can("website:itinerary:update") || !isEditable.value || detail.value?.publishing === true || polling.value,
);

const dirty = computed(() =>
  Boolean(draft.value && JSON.stringify(draft.value) !== baseline.value),
);

const activeIssues = computed<TripCardIssue[]>(() =>
  extraIssues.value.length ? extraIssues.value : (detail.value?.issues ?? []),
);

const invalidGuestIds = computed(() =>
  draft.value ? findInvalidGuestIds(draft.value.guests) : new Set<string>(),
);

const selectedDayIndex = computed(() => {
  const match = activeSection.value.match(/^day-(\d+)$/);
  return match ? Number(match[1]) : -1;
});

const previewContent = computed(() => {
  if (!draft.value) {
    return { title: "", summary: "", help: "", contact: "", emergency: "", cities: [], days: [] };
  }
  return draftToPreviewContent(draft.value, previewGuestId.value);
});

useAccountSwitchGuard({
  dirty: () => dirty.value,
  saving: () => saving.value || Boolean(photoAction.value) || Boolean(generatingScope.value) || publishSubmitting.value,
});

function stopPolling() {
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = undefined;
  }
  polling.value = false;
  expectedPublishedVersion = null;
}

function hydrate(data: TripCardDetail, preserveLocalDraft = false) {
  detail.value = data;
  extraIssues.value = [];
  if (!preserveLocalDraft) {
    draft.value = clonePlainData(data.draft);
    baseline.value = JSON.stringify(data.draft);
  }
  if (data.publishing) {
    startPolling(data.version);
  }
}

async function loadDetail() {
  stopPolling();
  const current = ++loadGeneration;
  loading.value = true;
  loadError.value = "";
  try {
    const data = await tripCardService.detail(props.cardId);
    if (current !== loadGeneration) return;
    hydrate(data);
  } catch (cause) {
    if (current === loadGeneration) loadError.value = websiteErrorMessage(cause);
  } finally {
    if (current === loadGeneration) loading.value = false;
  }
}

watch(() => props.cardId, () => {
  resetOverview();
  activeSection.value = "basics";
  void loadDetail();
}, { immediate: true });

function sectionIssueCount(section: EditorSectionKey): number {
  return activeIssues.value.filter((item) => parseIssueSection(item.field) === section).length;
}

async function locateIssue(issue: TripCardIssue) {
  activeSection.value = parseIssueSection(issue.field);
  await nextTick();
  const root = editorPaneRef.value?.$el ?? document;
  const target = root.querySelector<HTMLElement>(`[data-issue-field="${CSS.escape(issue.field)}"]`);
  if (!target) return;
  target.scrollIntoView({ behavior: "smooth", block: "center" });
  const focusable = target.querySelector<HTMLElement>("input, textarea, button");
  focusable?.focus();
}

function addGuest() {
  if (!draft.value || editorDisabled.value) return;
  draft.value.guests.push({ id: crypto.randomUUID(), name: "" });
}

function removeGuest(index: number) {
  if (!draft.value || editorDisabled.value) return;
  const [removed] = draft.value.guests.splice(index, 1);
  if (!removed) return;
  for (const day of draft.value.days) {
    for (const hotel of day.hotels) {
      hotel.guestIds = hotel.guestIds.filter((id) => id !== removed.id);
    }
  }
}

async function persistDraft(silentSuccess = false): Promise<TripCardDetail | null> {
  if (!detail.value || !draft.value || !can("website:itinerary:update") || !isEditable.value) return null;
  saving.value = true;
  try {
    const updated = await tripCardService.save(detail.value.id, detail.value.version, draft.value);
    hydrate(updated);
    emit("changed");
    if (!silentSuccess) ElMessage.success(t("common.saveSuccess"));
    return updated;
  } catch (cause) {
    if (isApiError(cause) && cause.status === 409) {
      ElMessage.warning(t("tripCard.publish.versionConflict"));
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
    return null;
  } finally {
    saving.value = false;
  }
}

async function saveDraft() {
  if (isBusy.value) return;
  await persistDraft(false);
}

function selectCityPhoto(cityId: string) {
  photoTarget = { kind: "city", id: cityId, generation: loadGeneration };
  photoPicker.value?.click();
}

function selectVisitPhoto(eventId: string) {
  photoTarget = { kind: "visit", id: eventId, generation: loadGeneration };
  photoPicker.value?.click();
}

function handlePhoto(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file || photoTarget.generation !== loadGeneration) return;
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
    ElMessage.warning(t("tripCard.resource.photoInvalidType"));
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    ElMessage.warning(t("tripCard.resource.photoTooLarge"));
    return;
  }
  void changeImages(photoTarget.kind, { action: "upload", targetId: photoTarget.id, file });
}

function changeCityImages(change: CardImageChange) {
  return changeImages("city", change);
}

function changeVisitImages(change: CardImageChange) {
  return changeImages("visit", change);
}

async function changeImages(kind: PhotoKind, change: CardImageChange) {
  let card = detail.value;
  if (!card || isBusy.value || editorDisabled.value) return;
  const current = loadGeneration;
  const messages = kind === "city" ? "tripCard.cities" : "tripCard.day";
  const newVisit = kind === "visit" && change.action === "upload"
    && !card.draft.days.some(day => day.events.some(event => event.id === change.targetId && event.kind === "visit"));
  if (change.action === "reset" || newVisit) {
    const name = change.action === "reset" && kind === "city"
      ? card.draft.cities.find(city => city.id === change.targetId)?.name : "";
    try {
      await ElMessageBox.confirm(
        newVisit ? t("tripCard.day.saveBeforePhoto") : t(`${messages}.resetConfirm`, { city: name }),
        newVisit ? t("tripCard.actions.saveDraft") : t("tripCard.cities.resetPhoto"), {
          confirmButtonText: t("common.confirm"),
          cancelButtonText: t("common.cancel"),
          type: "warning",
        });
    } catch {
      return;
    }
    if (current !== loadGeneration || isBusy.value || editorDisabled.value) return;
  }
  photoAction.value = change.action === "sync" ? `sync:${kind}` : `${change.action}:${change.targetId}`;
  try {
    if (newVisit) {
      if (!await persistDraft(true) || current !== loadGeneration || !detail.value) return;
      card = detail.value;
    }
    const result = await tripCardService.changeImages(card.id, card.version, kind, change);
    if (current !== loadGeneration) return;
    if (!result.updatedCount) {
      ElMessage.info(t(`${messages}.photosUnchanged`));
      return;
    }
    // 图片独立保存，保留尚未保存的文案和原有的脏状态。
    card.images = result.images;
    card.customCityIds = result.customCityIds;
    card.customVisitIds = result.customVisitIds;
    card.version = result.version;
    card.status = "draft";
    card.failure = null;
    emit("changed");
    ElMessage.success(t(`${messages}.photosUpdated`, { count: result.updatedCount }));
  } catch (cause) {
    if (current === loadGeneration) ElMessage.error(websiteErrorMessage(cause));
  } finally {
    photoAction.value = "";
  }
}

async function runGenerate(scope: { cityId?: string; dayNumber?: number }, scopeKey: string) {
  if (!detail.value || !draft.value || isBusy.value || !can("website:itinerary:update")) return;
  if (hasManualContentInScope(draft.value, scope)) {
    try {
      await ElMessageBox.confirm(
        t("tripCard.generate.overwriteMessage"),
        t("tripCard.generate.overwriteTitle"),
        {
          type: "warning",
          confirmButtonText: t("common.confirm"),
          cancelButtonText: t("common.cancel"),
        },
      );
    } catch {
      recordClientOperation({ page: "WebsiteTripCards", action: "cancel", value: "trip-generate", result: "cancelled", recordId: props.cardId });
      return;
    }
  }

  // 先保存最新草稿，确保后端按最新中文数据生成建议。
  if (dirty.value) {
    const saved = await persistDraft(true);
    if (!saved) return;
  }

  if (!detail.value || !draft.value) return;
  generatingScope.value = scopeKey;
  try {
    const result = await tripCardService.generate(detail.value.id, {
      version: detail.value.version,
      ...scope,
    });
    draft.value = applyGeneratedContent(draft.value, result);
    ElMessage.success(t("tripCard.generate.applied"));
  } catch (cause) {
    if (isApiError(cause) && cause.status === 409) {
      ElMessage.warning(t("tripCard.publish.versionConflict"));
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
  } finally {
    generatingScope.value = null;
  }
}

function generateAll() {
  void runGenerate({}, "all");
}

function generateCity(cityId: string) {
  void runGenerate({ cityId }, `city:${cityId}`);
}

function generateDay(dayNumber: number) {
  void runGenerate({ dayNumber }, `day:${dayNumber}`);
}

function startPolling(targetVersion: number) {
  stopPolling();
  polling.value = true;
  expectedPublishedVersion = targetVersion;
  const cardId = props.cardId;
  const poll = async () => {
    if (!polling.value || props.cardId !== cardId) return;
    try {
      const latest = await tripCardService.detail(cardId);
      if (!polling.value || props.cardId !== cardId) return;
      detail.value = latest;
      if (!latest.publishing) {
        const expected = expectedPublishedVersion;
        stopPolling();
        emit("changed");
        if (latest.live && (expected === null || latest.publishedVersion === expected)) {
          ElMessage.success(t("tripCard.publish.succeeded"));
          qrDialogVisible.value = true;
        } else if (latest.failure) {
          ElMessage.error(latest.failure);
        }
        return;
      }
    } catch {
      // 网络短暂波动不立即中止轮询，下一周期重试。
    }
    if (polling.value && props.cardId === cardId) {
      pollTimer = setTimeout(() => { void poll(); }, 2500);
    }
  };
  pollTimer = setTimeout(() => { void poll(); }, 2500);
}

async function handlePublish() {
  if (!detail.value || !draft.value || isBusy.value || !can("website:itinerary:confirm")) return;

  if (dirty.value) {
    const saved = await persistDraft(true);
    if (!saved) return;
  }

  if (!detail.value) return;
  if (detail.value.issues.length) {
    ElMessage.warning(t("tripCard.publish.issuesBlocked"));
    return;
  }

  try {
    await ElMessageBox.confirm(
      t("tripCard.publish.confirmMessage"),
      t("tripCard.publish.confirmTitle"),
      {
        type: "info",
        confirmButtonText: t("common.confirm"),
        cancelButtonText: t("common.cancel"),
      },
    );
  } catch {
    recordClientOperation({ page: "WebsiteTripCards", action: "cancel", value: "trip-publish", result: "cancelled", recordId: props.cardId });
    return;
  }

  publishSubmitting.value = true;
  try {
    const accepted = await tripCardService.publish(detail.value.id, detail.value.version);
    ElMessage.info(t("tripCard.publish.submitted"));
    if (detail.value) {
      detail.value = { ...detail.value, publishing: true, failure: null };
    }
    startPolling(accepted.version);
  } catch (cause) {
    if (isApiError(cause)) {
      const returnedIssues = cause.details?.issues;
      if (cause.status === 400 && Array.isArray(returnedIssues)) {
        extraIssues.value = returnedIssues as TripCardIssue[];
        ElMessage.warning(cause.serverMessage || t("tripCard.publish.issuesBlocked"));
        return;
      }
      if (cause.status === 409) {
        ElMessage.warning(t("tripCard.publish.versionConflict"));
        return;
      }
    }
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    publishSubmitting.value = false;
  }
}

async function handleRevoke() {
  if (!detail.value || !detail.value.live || isBusy.value || !can("website:itinerary:confirm")) return;
  try {
    await ElMessageBox.confirm(
      t("tripCard.qr.revokeConfirm"),
      t("common.warning"),
      {
        type: "warning",
        confirmButtonType: "danger",
        confirmButtonText: t("tripCard.actions.revoke"),
        cancelButtonText: t("common.cancel"),
      },
    );
  } catch {
    recordClientOperation({ page: "WebsiteTripCards", action: "cancel", value: "trip-revoke", result: "cancelled", recordId: props.cardId });
    return;
  }
  revoking.value = true;
  try {
    await tripCardService.revoke(detail.value.id, detail.value.version);
    qrDialogVisible.value = false;
    ElMessage.success(t("tripCard.qr.revoked"));
    emit("changed");
    await loadDetail();
  } catch (cause) {
    if (isApiError(cause) && cause.status === 409) {
      ElMessage.warning(t("tripCard.publish.versionConflict"));
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
  } finally {
    revoking.value = false;
  }
}

function logPreviewAction(action: "copy" | "download", ok: boolean) {
  recordClientOperation({
    page: "WebsiteTripCards",
    recordId: props.cardId,
    action,
    result: !ok ? "failure" : action === "download" ? "unknown" : "success",
  });
}

function openPreview() {
  if (!draft.value) return;
  previewGuestId.value = draft.value.guests[0]?.id ?? "";
  previewVisible.value = true;
  recordClientOperation({ page: "WebsiteTripCards", action: "preview", recordId: props.cardId });
}

async function confirmDiscardIfDirty(): Promise<boolean> {
  if (photoAction.value) return false;
  if (!dirty.value) return true;
  try {
    await ElMessageBox.confirm(
      t("websiteWorkspace.discardWarning"),
      t("websiteWorkspace.unsavedChangesTitle"),
      {
        type: "warning",
        confirmButtonText: t("websiteWorkspace.discardAndContinue"),
        cancelButtonText: t("websiteWorkspace.keepEditing"),
      },
    );
    return true;
  } catch {
    return false;
  }
}

async function goBack() {
  if (!(await confirmDiscardIfDirty())) return;
  stopPolling();
  emit("back");
}

onBeforeRouteLeave(async () => {
  if (!(await confirmDiscardIfDirty())) return false;
  stopPolling();
  return true;
});

onBeforeUnmount(() => {
  ++loadGeneration;
  stopPolling();
});
</script>

<style scoped lang="scss">
.trip-card-header {
  z-index: var(--el-index-top);

  > .section-card {
    border-top: 3px solid #f1b92e;
  }

  :deep(.el-page-header__header) {
    @apply 'flex-wrap gap-2';
  }

  :deep(.el-page-header__left) {
    @apply 'min-w-0 mr-0';
  }

  :deep(.el-page-header__back) {
    @apply 'shrink-0 whitespace-nowrap';
  }

  :deep(.el-page-header__content),
  :deep(.el-page-header__extra) {
    @apply 'min-w-0 max-w-full';
  }
}

.trip-card-nav :deep(.el-button > span) {
  @apply 'block min-w-0 truncate';
}

.trip-card-nav__item {
  @apply 'flex items-center justify-between gap-2 w-full rounded-lg border-0 bg-transparent px-3 py-2 text-[13px] text-left text-strong cursor-pointer transition-colors';
  font-family: inherit;

  &:hover {
    background: var(--el-fill-color-light);
  }

  &.is-active {
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    font-weight: 600;
  }
}

.trip-card-nav__dot {
  @apply 'h-2 w-2 shrink-0 rounded-full bg-[var(--el-color-warning)]';
}

.trip-card-issue-btn {
  font-family: inherit;

  &:hover {
    background: var(--el-bg-color);
  }
}

.is-invalid-input :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--el-color-danger) inset;
}
</style>
