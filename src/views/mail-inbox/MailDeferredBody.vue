<template>
  <div>
    <div v-if="error" role="alert" class="flex items-center gap-2 text-muted">
      {{ error }}
      <el-button link type="primary" @click="loadBody">
        {{ $t("common.retry") }}
      </el-button>
    </div>
    <span v-else-if="!result" role="status" class="text-muted">{{ $t("common.loading") }}</span>
    <MailFormattedBody v-else-if="result.replyContent?.length" :content="result.replyContent" />
    <div v-else class="whitespace-pre-wrap break-words">
      {{ result.body || $t("mail.noBody") }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { MailBody } from "@/types/mail";
import { websiteErrorMessage } from "@/services/website.service";

const props = defineProps<{ load: () => Promise<MailBody> }>();
const MailFormattedBody = defineAsyncComponent(() => import("./MailFormattedBody.vue"));
const { t } = useI18n();
const result = ref<MailBody>();
const error = ref("");

onMounted(loadBody);

async function loadBody() {
  error.value = "";
  try {
    result.value = await props.load();
  } catch (cause) {
    error.value = websiteErrorMessage(cause) || t("common.loadFailed");
  }
}
</script>
