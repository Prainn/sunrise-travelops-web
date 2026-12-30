<template>
  <AppDialog
    v-model="visible"
    :title="initial?.originalId ? $t('mail.replyToCustomer', { customer: customerLabel }) : $t('mail.compose')"
    :busy="busy"
    :before-close="handleClose"
    size="lg"
    append-to-body
  >
    <el-form
      ref="formRef"
      :model="{ subject }"
      label-position="top"
      :disabled="busy"
    >
      <div class="mb-4 flex flex-wrap items-center gap-x-3">
        <span class="text-muted">{{ $t("mail.from") }}</span>
        <span>{{ mailbox }}</span>
        <LanguageTools :email-body="body" />
      </div>
      <div class="grid gap-x-4 sm:grid-cols-2">
        <el-form-item :label="$t('mail.to')">
          <el-input v-model="to" :placeholder="$t('mail.addressHint')" />
        </el-form-item>
        <el-form-item :label="$t('mail.cc')">
          <el-input v-model="cc" :placeholder="$t('mail.addressHint')" />
        </el-form-item>
      </div>
      <el-form-item
        prop="subject"
        :label="$t('mail.subject')"
        :rules="{ required: true, transform: subjectText, message: $t('mail.subjectRequired') }"
      >
        <el-input
          ref="subjectInput"
          v-model="subject"
          maxlength="998"
          aria-required="true"
        />
      </el-form-item>
      <el-form-item :label="$t('mail.body')">
        <MailReplyEditor
          :body="body"
          :content="content"
          :disabled="busy"
          @change="updateBody"
        >
          <MailSignature v-if="signature" :card="signature" />
          <el-alert
            v-else
            type="warning"
            :closable="false"
            :title="$t('mail.noEnglishName')"
          />
        </MailReplyEditor>
        <span v-if="bodyTooLong" class="text-xs text-[var(--el-color-danger)]" role="alert">{{ $t('mail.format.tooLong') }}</span>
      </el-form-item>
      <el-form-item :label="$t('mail.attachments')">
        <div class="w-full">
          <input
            ref="picker"
            hidden
            type="file"
            multiple
            :accept="`${IMAGE_ACCEPT},.pdf,application/pdf`"
            @change="handleFiles"
          >
          <div class="flex flex-wrap items-center gap-2">
            <el-button @click="picker?.click()">
              {{ $t("mail.addFiles") }}
            </el-button>
            <el-button
              v-if="canUseVehicles"
              :loading="pendingAction === 'vehicle'"
              :aria-busy="pendingAction === 'vehicle'"
              @click="openVehiclePicker"
            >
              {{ $t("resource.vehicleModel") }}
            </el-button>
            <span class="text-xs text-muted">{{ $t("mail.attachmentLimitHint") }}</span>
          </div>
          <p v-if="hasUnsupportedAttachments" class="text-sm text-[var(--el-color-warning)]" role="status">
            {{ $t("mail.unsupportedAttachment") }}
          </p>
          <div v-for="file in attachments" :key="file.id" class="flex items-center gap-2 mt-1">
            <span class="break-all">{{ file.fileName }} ({{ formatFileSize(file.sizeBytes) }})</span>
            <el-button link type="danger" @click="handleRemove(file.id)">
              {{ $t("common.remove") }}
            </el-button>
          </div>
        </div>
      </el-form-item>
    </el-form>
    <p v-if="sendBlockedReason" class="text-[12px] text-[var(--el-color-warning)]" role="status">
      {{ $t(sendBlockedReason === "send_paused" ? "integration.sendPaused" : "mail.integration.notConfigured") }}
    </p>
    <template #footer>
      <el-button v-if="dirty()" :disabled="busy" @click="handleDiscard">
        {{ $t("mail.discardChanges") }}
      </el-button>
      <el-button
        v-if="draft?.state === 'draft' || draft?.state === 'failed'"
        type="danger"
        plain
        :disabled="busy"
        @click="confirmDelete = true"
      >
        {{ $t("mail.deleteDraft") }}
      </el-button>
      <el-button :disabled="busy || (!draft && !dirty())" @click="handleSave">
        {{ $t("mail.saveDraft") }}
      </el-button>
      <el-button
        type="primary"
        :loading="busy"
        :disabled="bodyTooLong || hasUnsupportedAttachments || !!sendBlockedReason || !signature || !parsedTo().length || (!body.trim() && !attachments.length)"
        @click="handleSend()"
      >
        {{ $t("common.send") }}
      </el-button>
    </template>
  </AppDialog>
  <VehiclePicker
    v-if="visible && canUseVehicles && vehicleOpen"
    v-model="vehicleOpen"
    channel="mail"
    :disabled="busy"
    @confirm="attachVehicle"
  />
  <AppDialog
    v-model="confirmNew"
    :title="$t('mail.recipientsChanged')"
    size="sm"
    align-center
    append-to-body
    :busy="busy"
    @opened="backToEdit?.ref?.focus()"
  >
    <p class="m-0 [overflow-wrap:anywhere]">
      {{ $t("mail.separateReply", { customer: customerLabel }) }}
    </p>
    <p class="mt-3 mb-0 [overflow-wrap:anywhere]">
      {{ $t("mail.to") }} {{ to.trim() }}
    </p>
    <p v-if="cc.trim()" class="mt-1 mb-0 [overflow-wrap:anywhere]">
      {{ $t("mail.cc") }} {{ cc.trim() }}
    </p>
    <template #footer>
      <el-button
        ref="backToEdit"
        autofocus
        :disabled="busy"
        @click="confirmNew = false"
      >
        {{ $t("mail.backToEdit") }}
      </el-button>
      <el-button type="primary" :loading="busy" @click="handleSend(true)">
        {{ $t("mail.sendAsNew") }}
      </el-button>
    </template>
  </AppDialog>
  <AppDialog
    v-model="confirmDelete"
    :title="$t('mail.deleteDraft')"
    size="sm"
    align-center
    append-to-body
    :show-close="false"
    :busy="busy"
    @opened="cancelDelete?.ref?.focus()"
  >
    <p class="m-0 [overflow-wrap:anywhere]">
      {{ $t("mail.deleteDraftConfirm", { subject: subject.trim() || $t("mail.noSubject") }) }}
    </p>
    <p v-if="to.trim() || customerLabel" class="mt-2 mb-0 text-muted [overflow-wrap:anywhere]">
      {{ $t("mail.to") }} {{ to.trim() || customerLabel }}
    </p>
    <template #footer>
      <el-button
        ref="cancelDelete"
        autofocus
        :disabled="busy"
        @click="confirmDelete = false"
      >
        {{ $t("common.cancel") }}
      </el-button>
      <el-button type="danger" :loading="busy" @click="handleDeleteDraft">
        {{ $t("mail.deleteDraft") }}
      </el-button>
    </template>
  </AppDialog>
</template>
<script setup lang="ts">
import { uploadBatches } from "@/services/batch-upload";
import { MAX_DOCUMENT_BYTES } from "@/constants";
import { type ButtonInstance, ElMessage, ElMessageBox, type FormInstance, type InputInstance } from "element-plus";
import { computed, ref } from "vue";
import { IMAGE_ACCEPT, MAX_IMAGE_BYTES } from "@/utils/image-file";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import type { VehicleGallery } from "@/types/vehicle-gallery";
import VehiclePicker from "@/components/VehicleGallery/VehiclePicker.vue";
import { useUserStore } from "@/stores/user";
import AppDialog from "@/components/AppDialog/index.vue";
import { mailService } from "@/services/mail.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { MailDetail, MailMessage, MailReplyContent } from "@/types/mail";
import { formatFileSize } from "@/utils/format";
import { useAccountSwitchGuard } from "@/composables/useAccountSwitchGuard";
import LanguageTools from "@/layouts/components/LanguageTools.vue";
import MailReplyEditor from "./MailReplyEditor.vue";
import MailSignature from "./MailSignature.vue";
import { findInvalidMailAddresses, parseMailAddresses } from "./mail-addresses";

const props = defineProps<{
  initial?: MailMessage;
  mailbox: string;
  customerLabel?: string;
  signature: MailDetail["signature"];
  sendBlockedReason: MailDetail["sendBlockedReason"];
}>();
const emit = defineEmits<{ updated: []; deleted: [] }>();
const visible = defineModel<boolean>({ required: true });
const { t } = useI18n();
const user = useUserStore();
const canUseVehicles = computed(() => user.userInfo.perms.includes("website:config:list") && user.userInfo.perms.includes("mail:message:send"));
const vehicleOpen = ref(false);
const draft = ref(props.initial);
const attachments = computed(() => draft.value?.attachments ?? []);
const allowedAttachment = /\.(?:pdf|jpe?g|png|webp|gif)$/i;
const hasUnsupportedAttachments = computed(() => attachments.value.some(file => !allowedAttachment.test(file.fileName)));
const to = ref(props.initial?.recipients.map(address => address.email).join(", ") ?? "");
const cc = ref(props.initial?.cc.map(address => address.email).join(", ") ?? "");
const formRef = ref<FormInstance>();
const subjectInput = ref<InputInstance>();
const subject = ref(props.initial?.subject ?? "");
const subjectText = (value: string) => value.trim().replace(/^(?:re\s*:\s*)+/i, "");
const body = ref(props.initial?.body ?? "");
const content = ref(props.initial?.replyContent ?? null);
const bodyTooLong = computed(() => [...body.value].length > 100000);
let savedContent = JSON.stringify(content.value);
function updateBody(text: string, runs: MailReplyContent | null) {
  body.value = text;
  content.value = runs;
}
type MailAction = "vehicle" | "other";
const pendingAction = ref<MailAction>();
const busy = computed(() => !!pendingAction.value);
const confirmNew = ref(false);
const backToEdit = ref<ButtonInstance>();
const confirmDelete = ref(false);
const cancelDelete = ref<ButtonInstance>();
const picker = ref<HTMLInputElement>();
let hasServerChanges = false;
const parsedTo = () => parseMailAddresses(to.value);
const parsedCc = () => parseMailAddresses(cc.value);
function dirty() {
  const saved = draft.value;
  if (!saved) return Boolean(to.value.trim() || cc.value.trim() || subject.value.trim() || body.value.trim());
  return JSON.stringify(content.value) !== savedContent || body.value !== saved.body || subject.value !== saved.subject
    || parsedTo().join(",") !== saved.recipients.map(r => r.email).join(",")
    || parsedCc().join(",") !== saved.cc.map(r => r.email).join(",");
}
useAccountSwitchGuard({ dirty: () => visible.value && (busy.value || dirty()) });
function validateAddresses(): boolean {
  const invalid = findInvalidMailAddresses([...parsedTo(), ...parsedCc()]);
  if (!invalid.length) return true;
  ElMessage.error(t("mail.invalidAddresses", { addresses: invalid.join(t("websiteInquiry.listSeparator")) }));
  return false;
}
async function saveChanges() {
  const current = draft.value;
  if (current && !dirty()) return current;
  if (bodyTooLong.value || !validateAddresses()) return;
  const input = { to: parsedTo(), cc: parsedCc(), subject: subject.value, body: body.value, replyContent: content.value };
  draft.value = current
    ? await mailService.save(current.threadId, current.id, { ...input, version: current.version })
    : await mailService.compose({ ...input, mailbox: props.mailbox });
  savedContent = JSON.stringify(content.value);
  hasServerChanges = true;
  return draft.value;
}
async function run(operation: () => Promise<boolean | void>, action: MailAction = "other"): Promise<boolean> {
  if (busy.value) return false;
  pendingAction.value = action;
  try {
    return (await operation()) !== false;
  } catch (error) {
    if (error instanceof ApiError && error.details?.reason === "OUTBOUND_PAUSED") emit("updated");
    const reason = error instanceof ApiError ? error.details?.reason : undefined;
    if (reason === "MAIL_IMAGE_DIMENSIONS") ElMessage.error(t("mail.imageDimensions"));
    else if (reason === "MAIL_IMAGE_INVALID") ElMessage.error(t("mail.imageInvalid"));
    else ElMessage.error(websiteErrorMessage(error));
    return false;
  } finally {
    pendingAction.value = undefined;
  }
}
function handleDiscard() {
  if (busy.value) return;
  visible.value = false;
  if (hasServerChanges) emit("updated");
}
async function handleClose(done: () => void) {
  if (busy.value) return;
  if (!dirty()) {
    done();
    if (hasServerChanges) emit("updated");
    return;
  }
  const saved = await run(async () => Boolean(await saveChanges()));
  if (saved) {
    done();
    emit("updated");
    return;
  }
  // 保存失败（如地址格式非法或冲突）时允许用户确认放弃未保存改动并关闭，避免被弹窗困住。
  try {
    await ElMessageBox.confirm(t("mail.closeDiscardConfirm"), t("common.warning"), {
      type: "warning",
      confirmButtonText: t("mail.discardChanges"),
      cancelButtonText: t("common.cancel"),
    });
    done();
    if (hasServerChanges) emit("updated");
  } catch { /* 继续留在弹窗修正 */ }
}
async function handleDeleteDraft() {
  await run(async () => {
    if (!draft.value) return false;
    const { threadId, id, version } = draft.value;
    await mailService.deleteDraft(threadId, id, version);
    confirmDelete.value = false;
    visible.value = false;
    if (props.initial) emit("deleted");
    else emit("updated");
    ElMessage.success(t("mail.draftDeleted"));
  });
}
async function handleSave() {
  const saved = await run(async () => Boolean(await saveChanges()));
  if (!saved) return;
  visible.value = false;
  ElMessage.success(t("mail.saved"));
  if (hasServerChanges) emit("updated");
}

const isPdfAttachment = /\.pdf$/i;

function validateAttachments(files: File[]): string | null {
  for (const file of files) {
    if (!allowedAttachment.test(file.name)) return t("mail.unsupportedAttachment");
    if (file.size <= 0) return t("mail.attachmentEmpty");
    if (isPdfAttachment.test(file.name)) {
      if (file.size > MAX_DOCUMENT_BYTES) return t("mail.pdfTooLarge");
    } else if (file.size > MAX_IMAGE_BYTES) {
      return t("mail.imageTooLarge");
    }
  }
  return null;
}

async function handleFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = [...(input.files ?? [])];
  input.value = "";
  if (!files.length) return;
  const errorMessage = validateAttachments(files);
  if (errorMessage) {
    ElMessage.error(errorMessage);
    return;
  }
  await run(async () => {
    const saved = await saveChanges();
    if (!saved) return false;
    for (const batch of uploadBatches(files)) {
      draft.value = batch.length === 1
        ? await mailService.attach(saved.threadId, saved.id, batch[0]!)
        : await mailService.attachBatch(saved.threadId, saved.id, batch);
      hasServerChanges = true;
    }
  });
}
function openVehiclePicker() {
  vehicleOpen.value = true;
}
async function attachVehicle(vehicle: VehicleGallery) {
  await run(async () => {
    const saved = await saveChanges();
    if (!saved) return false;
    draft.value = await mailService.attachVehicle(saved.threadId, saved.id, {
      version: saved.version,
      vehicleId: vehicle.id,
      vehicleVersion: vehicle.version,
    });
    hasServerChanges = true;
  }, "vehicle");
}
async function handleRemove(file: string) {
  await run(async () => {
    const saved = await saveChanges();
    if (!saved) return false;
    draft.value = await mailService.remove(saved.threadId, saved.id, file);
    hasServerChanges = true;
  });
}
async function handleSend(asNew = false) {
  if (!await formRef.value?.validateField("subject").catch(() => false)) {
    subjectInput.value?.focus();
    return;
  }
  await run(async () => {
    const saved = await saveChanges();
    if (!saved) return false;
    let result: MailMessage;
    try {
      result = await mailService.send(saved.threadId, saved.id, saved.version, asNew);
    } catch (error) {
      if (!asNew && error instanceof ApiError && error.details?.reason === "MAIL_RECIPIENTS_CHANGED") {
        confirmNew.value = true;
        return false;
      }
      if (asNew) {
        confirmNew.value = false;
        emit("updated");
      }
      throw error;
    }
    confirmNew.value = false;
    draft.value = result;
    hasServerChanges = true;
    if (result.state === "failed") ElMessage.error(t("mail.failed"));
    else if (result.state === "sent") ElMessage.success(t("mail.sent"));
    else ElMessage.warning(t("mail.checkSent"));
    visible.value = false;
    emit("updated");
  });
}
</script>
