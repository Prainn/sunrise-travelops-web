<template>
  <AppDialog
    :model-value="modelValue"
    :title="$t('mail.block.title')"
    size="md"
    :busy="submitting"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-2 rounded-[var(--custom-radius)] border border-solid border-[var(--divider-color)] bg-[var(--surface-muted)] px-3.5 py-3 text-sm">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <span class="text-xs text-muted">{{ $t("mail.block.receivingMailbox") }}</span>
          <strong class="break-all font-mono text-strong">{{ detail.mailbox }}</strong>
        </div>
        <div v-if="selectedCandidate" class="flex flex-wrap items-baseline justify-between gap-2">
          <span class="text-xs text-muted">{{ $t("mail.block.senderAddress") }}</span>
          <strong class="break-all font-mono text-[var(--el-color-danger)]">{{ selectedCandidate.sender.email.trim() }}</strong>
        </div>
      </div>

      <div v-if="hasMultipleSenders" class="flex flex-col gap-2">
        <label class="text-xs font-500 text-muted">{{ $t("mail.block.chooseSender") }}</label>
        <el-radio-group
          v-model="selectedMessageId"
          :disabled="submitting"
          class="flex flex-col items-stretch! gap-2"
        >
          <el-radio
            v-for="message in candidates"
            :key="message.id"
            :value="message.id"
            border
            class="mr-0! h-auto! py-2!"
          >
            <div class="flex flex-col gap-0.5 text-left leading-5 whitespace-normal">
              <span class="break-all font-500 text-strong">{{ message.sender.email.trim() }}</span>
              <span class="break-words text-xs text-muted">
                {{ message.subject || $t("mail.noSubject") }}
              </span>
              <span class="text-xs text-faint tabular-nums">
                {{ formatShanghaiDateTime(message.occurredAt) }}
              </span>
            </div>
          </el-radio>
        </el-radio-group>
      </div>

      <div class="flex flex-col gap-1.5 text-sm leading-6">
        <strong class="text-strong">{{ $t("mail.block.impactTitle") }}</strong>
        <ul class="m-0 pl-5 text-[var(--el-text-color-regular)] flex flex-col gap-1">
          <li>{{ $t("mail.block.impactRemoveThread") }}</li>
          <li>{{ $t("mail.block.impactInterceptFuture") }}</li>
          <li>{{ $t("mail.block.impactKeepOthers") }}</li>
        </ul>
      </div>
    </div>

    <template #footer>
      <el-button :disabled="submitting" @click="emit('update:modelValue', false)">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="danger"
        :loading="submitting"
        :disabled="!selectedCandidate || submitting"
        @click="handleConfirm"
      >
        {{ $t("mail.block.confirm") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import AppDialog from "@/components/AppDialog/index.vue";
import { mailService } from "@/services/mail.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { MailBlockSenderResult, MailDetail, MailReadingMessage } from "@/types/mail";
import { formatShanghaiDateTime } from "@/utils/format";
import { hasMultipleBlockSenders } from "./mail-blacklist";

const props = defineProps<{
  modelValue: boolean;
  detail: MailDetail;
  candidates: MailReadingMessage[];
}>();

const emit = defineEmits<{
  "update:modelValue": [visible: boolean];
  blocked: [result: MailBlockSenderResult, inboundMessageIds: string[]];
  conflict: [threadId: string];
  missing: [threadId: string];
}>();

const { t } = useI18n();
const selectedMessageId = ref("");
const submitting = ref(false);

const hasMultipleSenders = computed(() => hasMultipleBlockSenders(props.candidates));
const selectedCandidate = computed(() =>
  props.candidates.find((item) => item.id === selectedMessageId.value) ?? props.candidates[0],
);

watch(
  [() => props.modelValue, () => props.detail.id, () => props.candidates],
  ([open]) => {
    if (!open) return;
    if (!props.candidates.some((item) => item.id === selectedMessageId.value)) {
      selectedMessageId.value = props.candidates[0]?.id ?? "";
    }
  },
  { immediate: true },
);

async function handleConfirm() {
  const target = selectedCandidate.value;
  if (!target || submitting.value) return;
  const threadId = props.detail.id;
  const version = props.detail.version;
  const sender = target.sender.email.trim();
  const inboundIds = props.detail.messages
    .filter((message) => message.direction === "inbound")
    .map((message) => message.id);

  submitting.value = true;
  try {
    const result = await mailService.blockSender(threadId, target.id, { version, sender });
    ElMessage.success(t("mail.block.success", { sender: result.sender }));
    emit("update:modelValue", false);
    emit("blocked", result, inboundIds);
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 409) {
      ElMessage.warning(cause.serverMessage || websiteErrorMessage(cause) || t("mail.block.conflictFallback"));
      emit("conflict", threadId);
      return;
    }
    ElMessage.error(websiteErrorMessage(cause));
    if (cause instanceof ApiError && cause.status === 404) {
      emit("update:modelValue", false);
      emit("missing", threadId);
    }
  } finally {
    submitting.value = false;
  }
}
</script>
