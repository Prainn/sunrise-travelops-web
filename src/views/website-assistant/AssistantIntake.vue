<template>
  <div class="flex flex-col flex-1 min-w-0 min-h-0">
    <div ref="feed" class="flex-1 min-h-0 overflow-y-auto px-3 py-4">
      <div class="mx-auto max-w-[800px] flex flex-col gap-4 text-sm leading-6">
        <div class="flex gap-3">
          <img
            :src="avatar"
            alt=""
            width="40"
            height="40"
            class="shrink-0"
          />
          <div class="min-w-0">
            <p class="my-1">
              {{ $t("websiteAssistant.form.intakeIntro") }}
            </p>
            <div v-if="!readOnly && !active && !busy" class="flex items-center flex-wrap gap-2 mt-3">
              <el-button v-if="canChat" :icon="ChatDotRound" @click="openWhatsApp">
                {{ $t("websiteAssistant.intake.whatsapp") }}
              </el-button>
              <el-button
                v-if="canMail"
                :icon="Message"
                class="!ml-0"
                @click="openMail"
              >
                {{ $t("websiteAssistant.form.channelMail") }}
              </el-button>
            </div>
          </div>
        </div>
        <article v-for="turn in turns" :key="turn.id" class="flex flex-col gap-3">
          <div class="self-end max-w-[90%] rounded-[var(--custom-radius)] bg-[var(--surface-muted)] px-4 py-2 whitespace-pre-wrap break-words">
            {{ turn.question }}
          </div>
          <div v-if="turn !== turns.at(-1) || (!completed && !task?.payload)" class="flex items-start gap-3">
            <img
              :src="avatar"
              alt=""
              width="36"
              height="36"
              class="shrink-0"
            />
            <div class="min-w-0 pt-1 whitespace-pre-wrap break-words">
              {{ turn.state === "running" ? $t("websiteAssistant.intake.updating") : turn.answer || $t("websiteAssistant.turnStates.stopped") }}
            </div>
          </div>
        </article>
        <div v-if="pending" role="status" class="text-muted">
          {{ $t("websiteAssistant.intake.updating") }}
        </div>
        <AssistantIntakeCard
          v-if="task?.payload && !completed"
          :task="task"
          :reply="turns.at(-1)?.answer"
          :busy="busy || !!draft.trim() || hasPendingEdit"
          :read-only="readOnly"
          @edit="emit('edit')"
          @confirm="confirm"
        />
        <div v-if="completed && !results.length" role="status" class="text-muted">
          {{ $t("websiteAssistant.intake.completed") }}
        </div>
        <AssistantFormResultCard v-for="result in results" :key="result.itineraryId" :result="result" />
      </div>
    </div>
    <div v-if="active?.state === 'invalidated' && !readOnly" role="alert" class="flex flex-wrap items-center justify-between gap-2 mt-2 text-sm">
      {{ error || $t("websiteAssistant.intake.unavailable") }}
      <el-button :disabled="busy" @click="resetSource">
        {{ $t("websiteAssistant.intake.retrySource") }}
      </el-button>
    </div>
    <div v-else-if="!readOnly" class="mt-2 shrink-0 mx-auto w-full max-w-[800px]">
      <div v-if="error" role="alert" class="text-sm text-danger mb-2">
        {{ error }}
      </div>
      <div v-if="draft.trim() && active?.state === 'ready'" class="text-muted text-xs mb-2">
        {{ $t("websiteAssistant.intake.unsubmitted") }}
      </div>
      <div v-if="hasPendingEdit" class="mb-2 flex items-center justify-between gap-2 text-sm text-muted">
        {{ $t("websiteAssistant.form.pendingRefresh") }}
        <el-button type="primary" plain @click="emit('edit')">
          {{ $t("websiteAssistant.form.reopenTaskPreview") }}
        </el-button>
      </div>
      <div v-if="source && task?.payload" class="flex items-center gap-2 mb-2 text-sm">
        <span class="truncate">
          {{ $t(source.channel === "mail" ? "websiteAssistant.form.channelMail" : "websiteAssistant.intake.whatsapp") }}
          <span class="ml-2">{{ task.payload.fields.customerName || task.payload.fields.contactInfo }}</span>
        </span>
        <el-button text :disabled="busy" @click="resetSource">
          {{ $t("websiteAssistant.intake.remove") }}
        </el-button>
      </div>
      <div v-else-if="needsOwner" class="flex flex-wrap gap-2 items-center mb-2">
        <el-select
          v-model="ownerId"
          autocomplete="new-password"
          popper-class="use-app-theme"
          :disabled="busy"
          class="!w-60 !max-w-full"
          :loading="loadingOwners"
          filterable
          :placeholder="$t('websiteAssistant.form.chooseOwner')"
          :aria-label="$t('websiteAssistant.form.chooseOwner')"
          @visible-change="open => open && loadOwners()"
        >
          <el-option
            v-for="owner in owners"
            :key="owner.id"
            :label="owner.name"
            :value="owner.id"
          />
        </el-select>
      </div>
      <div class="border border-solid border-[var(--divider-color)] focus-within:border-[var(--el-color-primary)] rounded-[var(--custom-radius)] px-3 py-2">
        <el-input
          type="textarea"
          resize="none"
          class="intake-message"
          :model-value="draft"
          :maxlength="20000"
          :disabled="busy || hasPendingEdit"
          :autosize="{ minRows: 2, maxRows: 6 }"
          :placeholder="$t('websiteAssistant.form.intakePlaceholder')"
          :aria-label="$t('websiteAssistant.form.intakePlaceholder')"
          @update:model-value="runtime.setDraft(session.id, $event)"
          @keydown="handleKeydown"
        />
        <div class="flex gap-2 items-center justify-between">
          <el-checkbox v-if="!active" v-model="asOriginal" :disabled="busy">
            {{ $t("websiteAssistant.intake.asOriginal") }}
          </el-checkbox>
          <el-button
            v-else
            text
            :disabled="busy"
            @click="emit('edit')"
          >
            {{ $t("websiteAssistant.intake.view") }}
          </el-button>
          <el-button
            type="primary"
            circle
            :icon="Top"
            :loading="pending"
            :disabled="!canSend"
            :aria-label="$t('websiteAssistant.send')"
            @click="send()"
          />
        </div>
      </div>
    </div>
    <AssistantIntakeSource
      v-if="picker"
      :channel="picker"
      @close="picker = null"
      @select="send"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { ChatDotRound, Message, Top } from "@element-plus/icons-vue";
import { ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { isApiError } from "@/api/request";
import avatar from "@/assets/images/assistant/xiaoxi.webp";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage, websiteService, type WebsiteOwnerOption } from "@/services/website.service";
import { useUserStore } from "@/stores/user";
import type { AssistantFormOrigin, AssistantFormTask, AssistantSessionDetail } from "@/types/website-assistant";
import { hasPerm } from "@/utils/auth";
import { hasAllWebsiteCandidateScope } from "@/utils/permission";
import { assistantInquiryRevision, useAssistantRuntime } from "./assistant-runtime";
import AssistantFormResultCard from "./AssistantFormResultCard.vue";
import AssistantIntakeCard from "./AssistantIntakeCard.vue";
import AssistantIntakeSource from "./AssistantIntakeSource.vue";

const props = defineProps<{ session: AssistantSessionDetail; task: AssistantFormTask | null; disabled: boolean; loading: boolean }>();
const emit = defineEmits<{ edit: []; update: [task: AssistantFormTask]; refresh: [] }>();
const { t } = useI18n();
const runtime = useAssistantRuntime();
const user = useUserStore();
const feed = ref<HTMLElement>();
const picker = ref<AssistantFormOrigin["channel"] | null>(null);
const ownerId = ref("");
const owners = ref<WebsiteOwnerOption[]>([]);
const loadingOwners = ref(false);
const asOriginal = ref(false);
const pending = ref(false);
const error = ref("");
let disposed = false;
let attempt: { key: string; id: string } | undefined;
const canChat = computed(() => hasPerm("website:inquiry:create") && hasPerm("whatsapp:conversation:list") && hasPerm("whatsapp:inquiry:create"));
const canMail = computed(() => hasPerm("website:inquiry:create") && hasPerm("mail:thread:list") && hasPerm("mail:inquiry:create"));
const draft = computed(() => runtime.getDraft(props.session.id));
const results = computed(() => props.task?.result ? [props.task.result] : props.session.results ?? []);
const completed = computed(() => !!results.value.length || props.session.intakeClosed);
const readOnly = computed(() => !!completed.value || props.disabled || props.session.readOnly || props.session.archived);
const active = computed(() => props.task?.state === "cancelled" ? null : props.task);
const source = computed(() => active.value?.payload?.start.source);
const turns = computed(() => {
  const all = props.session.turns.filter(turn => turn.kind === "form");
  const id = active.value?.id ?? (completed.value ? all.at(-1)?.metrics?.formId : undefined);
  return all.filter(turn => turn.state === "running" || (id && turn.metrics?.formId === id));
});
const hasPendingEdit = computed(() => !!active.value && runtime.hasFormEdit(active.value));
const needsOwner = computed(() => !active.value && hasAllWebsiteCandidateScope(user.userInfo));
const busy = computed(() => pending.value || props.loading || active.value?.state === "processing" || (props.session.tasks.length > 0 && !active.value));
const canSend = computed(() => !readOnly.value && !busy.value && !hasPendingEdit.value && !!draft.value.trim() && (!needsOwner.value || !!ownerId.value));

watch([() => props.session.rounds, () => props.task?.version, completed, pending], async () => {
  await nextTick();
  if (feed.value) feed.value.scrollTop = feed.value.scrollHeight;
}, { immediate: true });
onBeforeUnmount(() => { disposed = true; });

function openMail() {
  if (canMail.value && !active.value && !busy.value) picker.value = "mail";
}
function openWhatsApp() {
  if (canChat.value && !active.value && !busy.value) picker.value = "whatsapp";
}

async function loadOwners() {
  if (loadingOwners.value || owners.value.length) return;
  loadingOwners.value = true;
  try {
    owners.value = await websiteService.owners("website");
  } catch (cause) {
    error.value = websiteErrorMessage(cause);
  } finally {
    loadingOwners.value = false;
  }
}

function handleKeydown(event: Event | KeyboardEvent) {
  if (event instanceof KeyboardEvent && !event.isComposing && event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    void send();
  }
}

async function submit(id: string, operation: () => Promise<AssistantFormTask>, inputId?: string) {
  const guard = runtime.captureGuard();
  pending.value = true;
  error.value = "";
  try {
    let task: AssistantFormTask;
    try {
      task = await operation();
    } catch (cause) {
      if (isApiError(cause) && cause.status && cause.status < 500 && cause.status !== 409) throw cause;
      const latest = await websiteAssistantService.getForm(id).catch(() => null);
      if (!latest || (inputId ? latest.state !== "processing" && !latest.payload?.requests.includes(inputId) : !["created", "cancelled"].includes(latest.state))) throw cause;
      task = latest;
    }
    if (task.state === "created" && runtime.isIdentityValid(guard.identity)) assistantInquiryRevision.value++;
    if (disposed || !runtime.isGuardValid(guard)) return;
    if (!inputId || !task.payload?.start.source || active.value) runtime.setDraft(props.session.id, "");
    attempt = undefined;
    asOriginal.value = false;
    emit("update", task);
    emit("refresh");
  } catch (cause) {
    if (!disposed && runtime.isGuardValid(guard)) {
      error.value = websiteErrorMessage(cause);
      emit("refresh");
    }
  } finally {
    pending.value = false;
  }
}

async function send(origin?: AssistantFormOrigin) {
  if (busy.value || readOnly.value || (origin ? active.value : !canSend.value)) return;
  picker.value = null;
  const question = draft.value.trim();
  const current = active.value;
  const key = JSON.stringify([current?.id, current?.version, origin, ownerId.value, asOriginal.value, question]);
  if (attempt?.key !== key) attempt = { key, id: crypto.randomUUID() };
  const requestId = attempt.id;
  if (current) {
    await submit(current.id, () => websiteAssistantService.changeForm(current.id, {
      version: current.version, action: "correct", requestId, note: question,
    }), requestId);
  } else {
    const input = origin ? { source: origin } : {
      question, asOriginal: asOriginal.value, ...(needsOwner.value && { ownerId: ownerId.value }),
    };
    await submit(requestId, () => websiteAssistantService.startForm({ sessionId: props.session.id, requestId, ...input }), requestId);
  }
}

async function resetSource() {
  const task = active.value;
  if (!task || busy.value || readOnly.value) return;
  try {
    await ElMessageBox.confirm(t("websiteAssistant.intake.removeHint"), t("websiteAssistant.intake.remove"), {
      modalClass: "use-app-theme", cancelButtonText: t("common.cancel"), confirmButtonText: t("websiteAssistant.intake.remove"),
    });
  } catch { return; }
  if (disposed || task !== active.value || busy.value) return;
  await submit(task.id, () => websiteAssistantService.changeForm(task.id, { version: task.version, action: "cancel" }));
}

async function confirm() {
  const task = active.value;
  if (!task || busy.value || readOnly.value || draft.value.trim() || hasPendingEdit.value || task.state !== "ready") return;
  await submit(task.id, () => websiteAssistantService.confirmForm(task.id, task.version));
}
</script>

<style scoped>
.intake-message :deep(.el-textarea__inner) {
  box-shadow: none;
  padding-inline: 0;
  background-color: transparent;
}
</style>
