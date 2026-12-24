<template>
  <div>
    <div v-if="error" role="alert" class="flex items-center gap-2 text-muted">
      {{ error }}
      <el-button link type="primary" @click="loadBody">
        {{ $t("common.retry") }}
      </el-button>
    </div>
    <span v-else-if="!result" role="status" class="text-muted">{{ $t("common.loading") }}</span>
    <MailFormattedBody
      v-else-if="result.replyContent?.length"
      :content="result.replyContent"
      :keyword="keyword"
      @ready="emit('ready', $event)"
    />
    <div v-else class="whitespace-pre-wrap break-words" data-mail-text>
      <InboxSearchText v-if="result.body" :text="result.body" :keyword="keyword" />
      <template v-else>
        {{ $t("mail.noBody") }}
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent, nextTick, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import InboxSearchText from "@/components/InboxSearchText/index.vue";
import type { MailBody } from "@/types/mail";
import { websiteErrorMessage } from "@/services/website.service";

const props = defineProps<{ load: () => Promise<MailBody>; keyword?: string }>();
const emit = defineEmits<{ ready: [formattedTop?: number] }>();
const MailFormattedBody = defineAsyncComponent(() => import("./MailFormattedBody.vue"));
const { t } = useI18n();
const result = ref<MailBody>();
const error = ref("");

onMounted(loadBody);

async function loadBody() {
  error.value = "";
  try {
    result.value = await props.load();
    if (!result.value.replyContent?.length) {
      await nextTick();
      emit("ready");
    }
  } catch (cause) {
    error.value = websiteErrorMessage(cause) || t("common.loadFailed");
  }
}
</script>
