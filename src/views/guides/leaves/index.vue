<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="RESOURCE_PERMISSIONS.guide.create"
        type="primary"
        :icon="Plus"
        @click="openCreate"
      >
        {{ $t("common.create") }}
      </el-button>
    </template>
    <FilterBar @reset="resetQuery">
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="keyword"
          :placeholder="$t('guideLeave.searchPlaceholder')"
          clearable
        />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="load" />
      </template>
    </FilterBar>
    <SectionCard fill>
      <DataTable
        fill
        :loading="loading"
        :data="rows"
        :error="loadError"
        :filtered="Boolean(keyword)"
        row-key="id"
        @retry="load"
      >
        <el-table-column prop="guideName" :label="$t('guideLeave.guide')" min-width="140" />
        <el-table-column prop="startDate" :label="$t('common.startDate')" min-width="120" />
        <el-table-column prop="endDate" :label="$t('common.endDate')" min-width="120" />
        <el-table-column
          prop="reason"
          :label="$t('guideLeave.reason')"
          min-width="160"
          show-overflow-tooltip
        />
        <el-table-column
          prop="remark"
          :label="$t('common.remark')"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column
          :label="$t('common.actions')"
          width="150"
          fixed="right"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <RowActions>
              <el-button
                v-has-perm="RESOURCE_PERMISSIONS.guide.update"
                link
                type="primary"
                :disabled="isPending(row.id)"
                @click="openEdit(row as GuideLeaveRecord)"
              >
                {{ $t("common.edit") }}
              </el-button>
              <el-button
                v-has-perm="RESOURCE_PERMISSIONS.guide.delete"
                link
                type="danger"
                :disabled="isPending(row.id)"
                @click="remove(row as GuideLeaveRecord)"
              >
                {{ $t("guideLeave.cancelLeave") }}
              </el-button>
            </RowActions>
          </template>
        </el-table-column>
      </DataTable>
      <Pagination
        v-if="total > 0"
        v-model:page="pageNum"
        v-model:limit="pageSize"
        :total="total"
        @pagination="load"
      />
    </SectionCard>

    <AppDialog
      v-model="dialogVisible"
      :title="$t(editing ? 'guideLeave.editTitle' : 'guideLeave.createTitle')"
      size="md"
      :busy="saving"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        :disabled="saving"
        label-width="auto"
      >
        <el-form-item :label="$t('guideLeave.guide')" prop="guidePersonId">
          <el-select
            v-model="form.guidePersonId"
            autocomplete="new-password"
            filterable
            remote
            :remote-method="loadGuides"
            :disabled="Boolean(editing)"
            class="w-full"
          >
            <el-option
              v-for="guide in guideOptions"
              :key="guide.id"
              :value="guide.id"
              :label="`${guide.name} (${guide.code})`"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('guideLeave.period')" prop="startDate">
          <el-date-picker
            v-model="range"
            type="daterange"
            value-format="YYYY-MM-DD"
            :start-placeholder="$t('common.startDate')"
            :end-placeholder="$t('common.endDate')"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="$t('guideLeave.reason')">
          <el-input v-model.trim="form.reason" maxlength="200" />
        </el-form-item>
        <el-form-item :label="$t('common.remark')">
          <el-input
            v-model.trim="form.remark"
            type="textarea"
            :rows="3"
            maxlength="2000"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="dialogVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="requesting"
          :disabled="saving"
          @click="save"
        >
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>
  </PageShell>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import { usePendingActions } from "@/composables";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { RESOURCE_PERMISSIONS } from "@/constants";
import { resourceService } from "@/services/resource.service";
import { tourService } from "@/services/tour.service";
import type { GuidePersonRecord } from "@/types/resource";
import type { GuideLeaveInput, GuideLeaveRecord } from "@/types/tour";
import { requestErrorMessage } from "@/utils/version-conflict";
import { useResourcePagination } from "@/views/resources/useResourcePagination";

defineOptions({ name: "GuideLeaves" });

const { t } = useI18n();
const keyword = ref("");
const loading = ref(false);
const loadError = ref("");
const validating = ref(false);
const requesting = ref(false);
const saving = computed(() => validating.value || requesting.value);
const total = ref(0);
const rows = ref<GuideLeaveRecord[]>([]);
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
const dialogVisible = ref(false);
const editing = ref<GuideLeaveRecord | null>(null);
const formRef = ref<FormInstance>();
const guideOptions = ref<GuidePersonRecord[]>([]);
const form = reactive<GuideLeaveInput>(emptyForm());
const range = computed({
  get: (): string[] | null => (form.startDate && form.endDate ? [form.startDate, form.endDate] : null),
  set: (value: string[] | null) => {
    form.startDate = value?.[0] ?? "";
    form.endDate = value?.[1] ?? "";
  },
});
const rules = computed<FormRules>(() => ({
  guidePersonId: [
    { required: true, message: t("common.selectRequired", { field: t("guideLeave.guide") }), trigger: "change" },
  ],
  startDate: [{ required: true, message: t("guideLeave.periodRequired"), trigger: "change" }],
}));

function emptyForm(): GuideLeaveInput {
  return { guidePersonId: "", startDate: "", endDate: "", reason: "", remark: "" };
}
function message(error: unknown) {
  ElMessage.error(requestErrorMessage(error));
}
let loadVersion = 0;
/** 只有最近一次请求能写入列表、错误与 loading。 */
async function load() {
  const version = ++loadVersion;
  loading.value = true;
  try {
    const result = await tourService.leaves({
      ...paginationQuery(),
      keyword: keyword.value,
    });
    if (version !== loadVersion) return;
    rows.value = result.list;
    total.value = result.total;
    loadError.value = "";
  } catch (error) {
    if (version !== loadVersion) return;
    loadError.value = requestErrorMessage(error);
    message(error);
  } finally {
    if (version === loadVersion) loading.value = false;
  }
}
const reload = useDebounceFn(() => {
  pageNum.value = 1;
  void load();
}, 300);
watch(keyword, reload);
/** 有关键词时只清空，由 watch 统一重载；否则直接回第一页刷新，保证只发一次请求。 */
function resetQuery() {
  if (keyword.value) {
    keyword.value = "";
    return;
  }
  pageNum.value = 1;
  void load();
}
async function loadGuides(keyword = ""): Promise<boolean> {
  try {
    guideOptions.value = (
      await resourceService.guidePersonApi.getPage({ page: 1, pageSize: 100, status: "enabled", keyword })
    ).list;
    return true;
  } catch (error) {
    message(error);
    return false;
  }
}
async function openCreate() {
  editing.value = null;
  Object.assign(form, emptyForm());
  if (!(await loadGuides())) return;
  dialogVisible.value = true;
}
async function openEdit(row: GuideLeaveRecord) {
  editing.value = row;
  Object.assign(form, {
    guidePersonId: row.guidePersonId,
    startDate: row.startDate,
    endDate: row.endDate,
    reason: row.reason,
    remark: row.remark,
  });
  guideOptions.value = [{ id: row.guidePersonId, name: row.guideName, code: row.guideCode } as GuidePersonRecord];
  dialogVisible.value = true;
}
async function save() {
  if (saving.value) return;
  validating.value = true;
  try {
    const valid = await formRef.value?.validate().then(
      () => true,
      () => false,
    );
    if (!valid) return;
    requesting.value = true;
    validating.value = false;
    const current = editing.value;
    if (current) await tourService.updateLeave(current.id, current.version, form);
    else await tourService.createLeave(form);
    dialogVisible.value = false;
    ElMessage.success(t(current ? "common.updateSuccess" : "common.createSuccess"));
    await load();
  } catch (error) {
    message(error);
  } finally {
    requesting.value = false;
    validating.value = false;
  }
}
// 销假（删除请假记录）从确认前占用到列表刷新结束，避免重复提交同一条请假。
const { isPending, run } = usePendingActions();
function remove(row: GuideLeaveRecord) {
  return run(row.id, async () => {
    try {
      await ElMessageBox.confirm(
        t("guideLeave.cancelLeaveConfirm", {
          name: row.guideName,
          startDate: row.startDate,
          endDate: row.endDate,
        }),
        t("common.tip"),
        { type: "warning" },
      );
    } catch {
      return;
    }
    try {
      await tourService.deleteLeave(row.id);
      ElMessage.success(t("guideLeave.cancelLeaveSuccess"));
      await load();
    } catch (error) {
      message(error);
    }
  });
}

onMounted(load);
</script>
