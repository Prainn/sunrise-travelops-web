<template>
  <AppDialog
    v-model="visible"
    :title="$t('tripCard.qr.title')"
    size="sm"
    :busy="revoking"
    destroy-on-close
  >
    <div v-if="card" class="flex flex-col items-center gap-4 text-center">
      <div class="text-sm text-strong font-semibold">
        {{ card.customerName }}
        <template v-if="card.cardCode">
          ({{ card.cardCode }})
        </template>
      </div>
      <div v-if="card.qr" class="rounded-xl border border-[var(--el-border-color)] border-solid bg-white p-3">
        <img
          :src="card.qr"
          :alt="card.itineraryTitle"
          class="block h-[220px] w-[220px] object-contain"
        >
      </div>
      <div v-if="card.link" class="w-full rounded-lg bg-[var(--el-fill-color-light)] px-3 py-2 text-left text-xs text-muted break-all select-all">
        {{ card.link }}
      </div>
      <div class="flex flex-wrap justify-center gap-2 w-full">
        <el-button v-if="card.link" type="primary" @click="copyLink">
          {{ $t("tripCard.qr.copyLink") }}
        </el-button>
        <el-button v-if="card.qr" @click="downloadQr">
          {{ $t("tripCard.qr.downloadQr") }}
        </el-button>
        <el-button v-if="card.qr" @click="copyQrImage">
          {{ $t("tripCard.qr.copyQr") }}
        </el-button>
        <el-button v-if="card.link" @click="openGuestLink">
          {{ $t("tripCard.qr.openGuestPage") }}
        </el-button>
      </div>
      <p class="m-0 text-xs text-muted leading-5 text-left w-full">
        {{ $t("tripCard.qr.hint") }}
      </p>
    </div>

    <template #footer>
      <div class="flex items-center justify-between w-full gap-2">
        <el-button
          v-if="canRevoke && card?.live"
          type="danger"
          plain
          :loading="revoking"
          @click="emit('revoke')"
        >
          {{ $t("tripCard.actions.revoke") }}
        </el-button>
        <span v-else />
        <el-button :disabled="revoking" @click="visible = false">
          {{ $t("common.close") }}
        </el-button>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import type { TripCardDetail } from "@/types/trip-card";
import { recordClientOperation } from "@/utils/client-operation-log";
import { copyTextReliable } from "@/views/my-trip/image-export";

const props = defineProps<{
  modelValue: boolean;
  card: TripCardDetail | null;
  canRevoke: boolean;
  revoking?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  revoke: [];
}>();

const { t } = useI18n();
const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

async function copyLink() {
  if (!props.card?.link) return;
  const recordId = props.card.id;
  const ok = await copyTextReliable(props.card.link);
  recordClientOperation({ page: "WebsiteTripCards", action: "copy", value: "trip-link", recordId, result: ok ? "success" : "failure" });
  if (ok) ElMessage.success(t("tripCard.qr.linkCopied"));
  else ElMessage.error(t("tripCard.qr.linkCopyFailed"));
}

function downloadQr() {
  if (!props.card?.qr) return;
  const anchor = document.createElement("a");
  anchor.href = props.card.qr;
  anchor.download = `trip-card-${props.card.cardCode}.png`;
  document.body.appendChild(anchor);
  try {
    anchor.click();
    recordClientOperation({ page: "WebsiteTripCards", action: "download", value: "trip-qr", recordId: props.card.id, result: "unknown" });
  } catch (error) {
    recordClientOperation({ page: "WebsiteTripCards", action: "download", value: "trip-qr", recordId: props.card.id, result: "failure" });
    throw error;
  } finally {
    anchor.remove();
  }
}

async function copyQrImage() {
  if (!props.card?.qr) return;
  const recordId = props.card.id;
  let copied = false;
  try {
    if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
      ElMessage.warning(t("tripCard.qr.qrCopyUnsupported"));
      return;
    }
    const response = await fetch(props.card.qr);
    const blob = await response.blob();
    await navigator.clipboard.write([new ClipboardItem({ [blob.type || "image/png"]: blob })]);
    copied = true;
    ElMessage.success(t("tripCard.qr.qrCopied"));
  } catch {
    ElMessage.warning(t("tripCard.qr.qrCopyUnsupported"));
  } finally {
    recordClientOperation({ page: "WebsiteTripCards", action: "copy", value: "trip-qr", recordId, result: copied ? "success" : "failure" });
  }
}

function openGuestLink() {
  if (!props.card?.link) return;
  window.open(props.card.link, "_blank", "noopener,noreferrer");
}
</script>
