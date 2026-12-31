<template>
  <AppDialog
    :model-value="true"
    size="md"
    :title="$t(channel === 'mail' ? 'websiteAssistant.intake.pickMail' : 'websiteAssistant.intake.pickChat')"
    append-to-body
    modal-class="use-app-theme"
    @update:model-value="emit('close')"
  >
    <el-input
      v-model="keyword"
      :maxlength="100"
      :prefix-icon="Search"
      :placeholder="placeholder"
      :aria-label="placeholder"
      clearable
      :disabled="selecting"
      @update:model-value="search.schedule"
      @keydown.enter="runOnEnter($event, () => load())"
      @clear="load()"
    />
    <p class="mt-2 text-xs text-muted">
      {{ $t("websiteAssistant.intake.sourceHint") }}
    </p>
    <div v-if="error" role="alert" class="flex items-center gap-2 text-danger text-sm">
      {{ error }}
      <el-button text type="primary" @click="load()">
        {{ $t("common.retry") }}
      </el-button>
    </div>
    <div v-loading="loading" class="min-h-32 max-h-[46dvh] overflow-y-auto">
      <el-empty v-if="!loading && !error && !items.length" :description="$t('websiteAssistant.intake.empty')" />
      <el-radio-group
        v-model="selected"
        :disabled="selecting"
        class="w-full"
        :aria-label="placeholder"
      >
        <div v-for="item in items" :key="item.id" class="grid grid-cols-[minmax(0,1fr)_auto] w-full items-center gap-2 py-2 border-b border-b-solid border-[var(--divider-color)]">
          <el-radio
            :value="item.id"
            :disabled="!!item.inquiryId"
            class="intake-choice min-w-0 !h-auto !mr-0 overflow-hidden"
          >
            <span class="block truncate font-600">{{ item.name }}</span>
            <span class="block truncate text-xs text-muted mt-1">{{ item.summary }}</span>
          </el-radio>
          <el-button
            v-if="item.inquiryId"
            text
            type="primary"
            size="small"
            @click="openInNewTab({ name: 'WebsiteInquiryList', query: { inquiryId: item.inquiryId } }, { reuse: true })"
          >
            {{ $t("websiteAssistant.form.openBoundInquiry") }}
          </el-button>
          <span v-else class="text-xs text-muted">{{ formatDateTime(item.date) }}</span>
        </div>
      </el-radio-group>
    </div>
    <el-pagination
      v-if="total > PAGE_SIZE"
      class="mt-2 justify-end"
      layout="prev, pager, next"
      :pager-count="5"
      :current-page="page"
      :page-size="PAGE_SIZE"
      :total="total"
      :disabled="loading || selecting"
      @current-change="load"
    />
    <template #footer>
      <el-button @click="emit('close')">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="selecting"
        :disabled="!selected || loading"
        @click="choose"
      >
        {{ $t("websiteAssistant.intake.select") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { Search } from "@element-plus/icons-vue";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import { useOpenInNewTab } from "@/composables";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { mailService } from "@/services/mail.service";
import { websiteErrorMessage } from "@/services/website.service";
import { whatsappService } from "@/services/whatsapp.service";
import { useUserStore } from "@/stores/user";
import type { AssistantFormOrigin } from "@/types/website-assistant";
import { formatDateTime, runOnEnter } from "@/utils";

const props = defineProps<{ channel: AssistantFormOrigin["channel"] }>();
const emit = defineEmits<{ close: []; select: [source: AssistantFormOrigin] }>();
const { t } = useI18n();
const openInNewTab = useOpenInNewTab();
const user = useUserStore();
const PAGE_SIZE = 12;
const items = ref<{
  id: string; name: string; summary: string; date: string; version: number; inquiryId: string | null;
}[]>([]);
const selected = ref("");
const keyword = ref("");
const loading = ref(false);
const selecting = ref(false);
const page = ref(1);
const total = ref(0);
const error = ref("");
let sequence = 0;
const placeholder = computed(() => t(props.channel === "mail" ? "websiteAssistant.intake.searchMail" : "websiteAssistant.intake.searchChat"));
const search = useDebouncedSearch({
  search: () => load(),
  onInput: () => {
    sequence++;
    selected.value = "";
    items.value = [];
    total.value = 0;
    loading.value = true;
  },
});
onMounted(() => load());
onBeforeUnmount(() => { sequence++; });

async function load(next = 1) {
  search.cancel();
  const current = ++sequence;
  loading.value = true;
  error.value = "";
  selected.value = "";
  items.value = [];
  const query = { page: next, pageSize: PAGE_SIZE, keyword: keyword.value.trim() || undefined, view: "mine" as const };
  try {
    const owner = user.userInfo.userId;
    if (props.channel === "mail") {
      const result = await mailService.list(query);
      if (current !== sequence) return;
      items.value = result.list.filter(row => owner && row.ownerId === owner).map(row => ({
        id: row.id, version: row.version, inquiryId: row.inquiryId, name: row.customerName || row.customerEmail,
        summary: row.subject || row.customerEmail, date: row.lastAt,
      }));
      total.value = result.total;
    } else {
      const result = await whatsappService.conversations(query);
      if (current !== sequence) return;
      items.value = result.list.filter(row => owner && row.ownerId === owner && row.state !== "archived").map(row => ({
        id: row.id, version: row.version, inquiryId: row.inquiryId, name: row.name || row.title || row.phone || "-",
        summary: row.lastMessageText || row.phone || "-", date: row.lastMessageAt || row.updatedAt,
      }));
      total.value = result.total;
    }
    page.value = next;
  } catch (cause) {
    if (current === sequence) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === sequence) loading.value = false;
  }
}

async function choose() {
  const item = items.value.find(row => row.id === selected.value);
  if (!item || item.inquiryId || selecting.value || loading.value) return;
  const { id, version } = item;
  if (props.channel === "whatsapp") {
    emit("select", { channel: "whatsapp", id, version });
    return;
  }
  const current = ++sequence;
  selecting.value = true;
  error.value = "";
  try {
    const thread = await mailService.detail(id);
    if (current !== sequence) return;
    const incoming = thread.messages.filter(m => m.direction === "inbound" && m.state === "received");
    const latest = incoming.sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))[0];
    if (!thread.canCreateInquiry || !latest || thread.ownerId !== user.userInfo.userId || thread.version !== version) {
      error.value = t("websiteAssistant.intake.unavailable");
      return;
    }
    emit("select", { channel: "mail", id, version, messageId: latest.id });
  } catch (cause) {
    if (current === sequence) error.value = websiteErrorMessage(cause);
  } finally {
    selecting.value = false;
  }
}
</script>

<style scoped>
.intake-choice :deep(.el-radio__label) {
  flex: 1;
  min-width: 0;
}
</style>
