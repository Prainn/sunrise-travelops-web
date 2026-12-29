<template>
  <PageShell>
    <template #actions>
      <el-button
        v-hasPerm="'whatsapp:quick-reply:manage'"
        type="primary"
        :icon="Plus"
        @click="edit()"
      >
        {{ $t('common.create') }}
      </el-button>
    </template>
    <FilterBar @reset="resetFilters">
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="keyword"
          clearable
          :placeholder="$t('whatsapp.quickReplies.search')"
          @update:model-value="replySearch.schedule"
          @keydown.enter="runOnEnter($event, search)"
        />
      </el-form-item>
      <el-form-item :label="$t('common.status')">
        <el-select
          :model-value="status ?? ''"
          clearable
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          @update:model-value="status = $event === '' ? undefined : $event"
          @change="search"
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option :label="$t('whatsapp.enabled')" value="enabled" /><el-option :label="$t('whatsapp.disabled')" value="disabled" />
        </el-select>
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="load" />
      </template>
    </FilterBar>
    <SectionCard fill>
      <FeedbackState
        v-if="error"
        type="error"
        :description="error"
        retryable
        @retry="load"
      />
      <DataTable
        v-else
        fill
        :loading="loading"
        :data="rows"
        row-key="id"
        :filtered="!!keyword.trim() || !!status"
      >
        <el-table-column prop="stage" :label="$t('whatsapp.quickReplies.stage')" min-width="140" />
        <el-table-column prop="scenario" :label="$t('whatsapp.quickReplies.scenario')" min-width="160" />
        <el-table-column
          prop="content"
          :label="$t('whatsapp.quickReplies.content')"
          min-width="320"
          show-overflow-tooltip
        />
        <el-table-column :label="$t('common.status')" width="100">
          <template #default="{row}">
            <el-tag :type="row.enabled ? 'success' : 'info'">
              {{ $t(row.enabled ? 'whatsapp.enabled' : 'whatsapp.disabled') }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sortOrder" :label="$t('common.sort')" width="100" />
        <el-table-column :label="$t('common.actions')" width="100" fixed="right">
          <template #default="{row}">
            <el-button
              v-hasPerm="'whatsapp:quick-reply:manage'"
              link
              type="primary"
              @click="edit(row as WhatsappQuickReply)"
            >
              {{ $t('common.edit') }}
            </el-button>
          </template>
        </el-table-column>
      </DataTable>
      <Pagination
        v-model:page="page"
        v-model:limit="pageSize"
        :total="total"
        @pagination="load"
      />
    </SectionCard>
    <AppDialog
      v-model="editing"
      :title="$t('whatsapp.quickReply')"
      :busy="saving"
      @closed="formRef?.clearValidate()"
    >
      <div v-if="hasConflict" class="flex flex-col gap-3 mb-4">
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          :title="$t('whatsapp.quickReplies.conflictTitle')"
          :description="$t('whatsapp.quickReplies.conflictHint')"
        />
        <FeedbackState
          v-if="latestError"
          type="error"
          :description="latestError"
          retryable
          @retry="editor.loadLatest"
        />
        <el-descriptions
          v-if="latest"
          :title="$t('whatsapp.quickReplies.latest')"
          :column="1"
          border
        >
          <el-descriptions-item :label="$t('whatsapp.quickReplies.stage')">
            {{ latest.stage }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('whatsapp.quickReplies.scenario')">
            {{ latest.scenario }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('whatsapp.quickReplies.content')">
            <span class="whitespace-pre-wrap break-words">{{ latest.content }}</span>
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.status')">
            {{ $t(latest.enabled ? 'whatsapp.enabled' : 'whatsapp.disabled') }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.sort')">
            {{ latest.sortOrder }}
          </el-descriptions-item>
        </el-descriptions>
        <div class="flex flex-wrap gap-2">
          <el-button :loading="latestLoading" :disabled="!latest || latestLoading" @click="editor.resolveConflict(true)">
            {{ $t('whatsapp.quickReplies.useLatest') }}
          </el-button>
          <el-button :disabled="!latest || latestLoading" @click="editor.resolveConflict(false)">
            {{ $t('whatsapp.quickReplies.keepInput') }}
          </el-button>
        </div>
      </div>
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
      >
        <el-form-item prop="stage" :label="$t('whatsapp.quickReplies.stage')">
          <el-select
            v-model="form.stage"
            autocomplete="new-password"
            filterable
            :loading="stagesLoading"
            :placeholder="$t('common.selectPlaceholder')"
          >
            <el-option
              v-for="stage in stages"
              :key="stage.id"
              :label="stage.name"
              :value="stage.name"
            />
          </el-select>
        </el-form-item>
        <el-form-item prop="scenario" :label="$t('whatsapp.quickReplies.scenario')">
          <el-input v-model="form.scenario" maxlength="100" />
        </el-form-item>
        <el-form-item prop="content" :label="$t('whatsapp.quickReplies.content')">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="8"
            maxlength="4096"
            show-word-limit
          />
        </el-form-item>
        <el-form-item prop="sortOrder" :label="$t('common.sort')">
          <el-input-number
            v-model="form.sortOrder"
            :min="0"
            :max="10000"
            :precision="0"
          />
        </el-form-item>
        <el-form-item prop="enabled" :label="$t('common.status')">
          <el-switch v-model="form.enabled" :active-text="$t('whatsapp.enabled')" :inactive-text="$t('whatsapp.disabled')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="editing = false">
          {{ $t('common.cancel') }}
        </el-button><el-button
          type="primary"
          :loading="saving"
          :disabled="hasConflict"
          @click="save"
        >
          {{ $t('common.save') }}
        </el-button>
      </template>
    </AppDialog>
  </PageShell>
</template>
<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import { computed, onMounted, ref } from "vue";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import PageShell from "@/components/PageShell/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import AppDialog from "@/components/AppDialog/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { whatsappService } from "@/services/whatsapp.service";
import { businessDictionaryService } from "@/services/business-dictionary.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { BusinessCategoryOptionRecord } from "@/types/resource";
import type { WhatsappQuickReply } from "@/types/whatsapp";
import { useQuickReplyEditor } from "./useQuickReplyEditor";
import { useRefreshOnActivated } from "@/composables";
import { runOnEnter } from "@/utils";
defineOptions({ name: "WhatsappQuickReplies" });
const { t } = useI18n();
const rows = ref<WhatsappQuickReply[]>([]), total = ref(0), page = ref(1), pageSize = ref(20);
const keyword = ref(""), status = ref<"enabled" | "disabled">();
const loading = ref(false), error = ref("");
const editor = useQuickReplyEditor();
const { editing, form, saving, hasConflict, latest, latestLoading, latestError } = editor;
const formRef = ref<FormInstance>();
const stages = ref<BusinessCategoryOptionRecord[]>([]), stagesLoading = ref(false);
const rules = computed<FormRules>(() => Object.fromEntries(["stage","scenario","content"].map(key=>[key,[{required:true,whitespace:true,message:t("whatsapp.quickReplies.required"),trigger:"blur"}]])));
let generation = 0;
const replySearch = useDebouncedSearch({
  search,
  onInput: () => {
    generation++;
    page.value = 1;
  },
});

async function load() {
  replySearch.cancel();
  const current = ++generation; loading.value = true; error.value = "";
  try { const result = await whatsappService.managedQuickReplies({page:page.value,pageSize:pageSize.value,keyword:keyword.value.trim()||undefined,status:status.value}); if (current===generation) {rows.value=result.list;total.value=result.total;} }
  catch(cause){if(current===generation) error.value=websiteErrorMessage(cause);}
  finally{if(current===generation) loading.value=false;}
}
function search(){page.value=1;void load();}
function resetFilters(){keyword.value="";status.value=undefined;search();}
function edit(row?: WhatsappQuickReply) { editor.open(row); void loadStages(); }
async function loadStages() {
  if (stagesLoading.value) return;
  stagesLoading.value = true;
  stages.value = [];
  try {
    stages.value = await businessDictionaryService.getItems("whatsapp-quick-reply-stage", { status: "enabled" });
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    stagesLoading.value = false;
  }
}
async function save() {
  if (!await formRef.value?.validate().catch(() => false)) return;
  try {
    const result = await editor.save();
    if (result === "saved") ElMessage.success(t("common.saveSuccess"));
    if (result) await load();
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  }
}
onMounted(load);useRefreshOnActivated(load);
</script>
