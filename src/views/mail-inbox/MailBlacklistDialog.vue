<template>
  <AppDialog
    :model-value="modelValue"
    :title="$t('mail.blacklist.title')"
    size="lg"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-sm font-500 text-strong break-all">
          {{ $t("mail.blacklist.mailboxLabel", { mailbox: mailbox || "-" }) }}
        </span>
        <TableToolbar :refreshing="loading" @refresh="fetchBlacklist" />
      </div>

      <DataTable
        row-key="id"
        :data="rows"
        :loading="loading"
        :error="error"
        :empty-text="$t('mail.blacklist.empty')"
        @retry="fetchBlacklist"
      >
        <el-table-column
          prop="sender"
          :label="$t('mail.blacklist.sender')"
          min-width="240"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <span class="break-all font-mono text-strong">{{ row.sender }}</span>
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('mail.blacklist.blockedAt')"
          width="180"
        >
          <template #default="{ row }">
            <span class="tabular-nums">{{ formatShanghaiDateTime(row.blockedAt) }}</span>
          </template>
        </el-table-column>

        <el-table-column
          :label="$t('common.actions')"
          width="100"
          fixed="right"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <RowActions>
              <el-button
                link
                type="danger"
                :loading="removingIds.has(row.id)"
                :disabled="removingIds.has(row.id)"
                @click="handleRemove(row as MailBlacklistItem)"
              >
                {{ $t("common.remove") }}
              </el-button>
            </RowActions>
          </template>
        </el-table-column>
      </DataTable>

      <Pagination
        v-if="total > 0"
        :page="page"
        :limit="pageSize"
        :total="total"
        @update:page="handlePageChange"
        @update:limit="handlePageSizeChange"
      />
    </div>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { ApiError } from "@/api/request";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { mailService } from "@/services/mail.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { MailBlacklistItem } from "@/types/mail";
import { formatShanghaiDateTime } from "@/utils/format";

const props = defineProps<{
  modelValue: boolean;
  mailbox: string;
}>();

const emit = defineEmits<{
  "update:modelValue": [visible: boolean];
}>();

const { t } = useI18n();
const rows = ref<MailBlacklistItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const loading = ref(false);
const error = ref("");
const removingIds = ref(new Set<string>());
let loadSeq = 0;

function resetList() {
  loadSeq += 1;
  rows.value = [];
  total.value = 0;
  page.value = 1;
  error.value = "";
  loading.value = false;
}

async function fetchBlacklist() {
  const targetMailbox = props.mailbox;
  if (!targetMailbox || !props.modelValue) {
    resetList();
    return;
  }
  const seq = ++loadSeq;
  loading.value = true;
  error.value = "";
  try {
    const result = await mailService.blacklist({
      mailbox: targetMailbox,
      page: page.value,
      pageSize: pageSize.value,
    });
    if (seq !== loadSeq || targetMailbox !== props.mailbox || !props.modelValue) return;
    if (result.list.length === 0 && page.value > 1) {
      const nextPage = result.total > 0
        ? Math.min(page.value - 1, Math.max(1, Math.ceil(result.total / pageSize.value)))
        : 1;
      if (nextPage < page.value) {
        page.value = nextPage;
        void fetchBlacklist();
        return;
      }
    }
    rows.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (seq !== loadSeq || targetMailbox !== props.mailbox || !props.modelValue) return;
    error.value = websiteErrorMessage(cause);
    rows.value = [];
    total.value = 0;
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

function handlePageChange(next: number) {
  page.value = next;
  void fetchBlacklist();
}

function handlePageSizeChange(next: number) {
  pageSize.value = next;
  page.value = 1;
  void fetchBlacklist();
}

async function handleRemove(row: MailBlacklistItem) {
  if (removingIds.value.has(row.id)) return;
  const targetMailbox = props.mailbox;
  try {
    await ElMessageBox.confirm(
      t("mail.blacklist.removeConfirm", { sender: row.sender, mailbox: targetMailbox }),
      t("mail.blacklist.removeConfirmTitle"),
      {
        type: "warning",
        confirmButtonType: "danger",
        confirmButtonText: t("common.remove"),
        cancelButtonText: t("common.cancel"),
      },
    );
  } catch {
    return;
  }

  removingIds.value = new Set(removingIds.value).add(row.id);
  try {
    await mailService.removeBlacklist(row.id);
    if (targetMailbox !== props.mailbox || !props.modelValue) return;
    ElMessage.success(t("mail.blacklist.removed"));
    await fetchBlacklist();
  } catch (cause) {
    if (targetMailbox !== props.mailbox || !props.modelValue) return;
    if (cause instanceof ApiError && cause.status === 404) {
      ElMessage.info(cause.serverMessage || t("mail.blacklist.alreadyRemoved"));
      await fetchBlacklist();
    } else {
      ElMessage.error(websiteErrorMessage(cause));
    }
  } finally {
    const next = new Set(removingIds.value);
    next.delete(row.id);
    removingIds.value = next;
  }
}

watch(
  () => props.mailbox,
  () => {
    resetList();
    if (props.modelValue && props.mailbox) {
      void fetchBlacklist();
    }
  },
);

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      page.value = 1;
      void fetchBlacklist();
    } else {
      loadSeq += 1;
      loading.value = false;
    }
  },
);
</script>
