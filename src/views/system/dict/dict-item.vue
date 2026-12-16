<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="'sys:dict-item:create'"
        type="primary"
        :icon="Plus"
        @click="handleCreateClick()"
      >
        {{ $t("common.create") }}
      </el-button>
    </template>
    <FilterBar ref="filterBarRef" :model="params" @reset="handleResetQuery">
      <el-form-item :label="$t('common.keywords')" prop="keyword" class="filter-bar__wide">
        <el-input
          v-model="params.keyword"
          :placeholder="$t('dictionary.optionSearchPlaceholder')"
          clearable
          @update:model-value="itemSearch.schedule"
          @keydown.enter="runOnEnter($event, handleQuery)"
        />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="fetchData" />
      </template>
    </FilterBar>

    <SectionCard fill>
      <DataTable
        fill
        :error="error"
        :loading="loading || removing"
        :inert="deleting"
        highlight-current-row
        :data="list"
        row-key="id"
        @retry="fetchData"
      >
        <el-table-column :label="$t('businessCategory.optionName')" prop="label" />
        <el-table-column :label="$t('dictionary.optionValue')" prop="value" />
        <el-table-column :label="$t('common.sort')" prop="sort" />
        <el-table-column :label="$t('common.status')">
          <template #default="scope">
            <el-tag :type="scope.row.status === CommonStatus.ENABLED ? 'success' : 'info'">
              {{
                scope.row.status === CommonStatus.ENABLED
                  ? $t("common.enabled")
                  : $t("common.disabled")
              }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column
          fixed="right"
          :label="$t('common.actions')"
          align="center"
          width="160"
          :show-overflow-tooltip="false"
        >
          <template #default="scope">
            <RowActions>
              <el-button
                v-has-perm="'sys:dict-item:update'"
                type="primary"
                link
                size="small"
                @click.stop="handleEditClick(scope.row as DictItem)"
              >
                {{ $t("common.edit") }}
              </el-button>
              <el-button
                v-has-perm="'sys:dict-item:delete'"
                type="danger"
                link
                size="small"
                :disabled="deleting"
                @click.stop="handleDelete(scope.row as DictItem)"
              >
                {{ $t("common.delete") }}
              </el-button>
            </RowActions>
          </template>
        </el-table-column>
      </DataTable>

      <Pagination
        v-if="total > 0"
        v-model:page="params.page"
        v-model:limit="params.pageSize"
        :total="total"
        @pagination="fetchData"
      />
    </SectionCard>

    <AppDialog
      v-model="dialogState.visible"
      :title="t(dialogState.titleKey)"
      size="md"
      :busy="isSubmitting"
      destroy-on-close
      @close="closeDialog"
    >
      <el-form
        ref="dictItemFormRef"
        :model="formData"
        :rules="rules"
        label-width="100px"
      >
        <el-form-item :label="$t('businessCategory.optionName')" prop="label">
          <el-input
            v-model="formData.label"
            :placeholder="$t('businessCategory.optionNameRequired')"
          />
        </el-form-item>
        <el-form-item :label="$t('dictionary.optionValue')" prop="value">
          <el-input
            v-model="formData.value"
            :placeholder="$t('dictionary.optionValuePlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="$t('common.status')">
          <el-radio-group v-model="formData.status">
            <el-radio :value="CommonStatus.ENABLED">
              {{ $t("common.enabled") }}
            </el-radio>
            <el-radio :value="CommonStatus.DISABLED">
              {{ $t("common.disabled") }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('common.sort')" prop="sort">
          <el-input-number
            v-model="formData.sort"
            :min="SORT_MIN"
            :max="SORT_MAX"
            :precision="0"
            :value-on-clear="null"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item>
          <template #label>
            {{ $t("dictionary.displayStyle") }}
          </template>
          <el-select
            v-model="formData.tagType"
            autocomplete="new-password"
            :placeholder="$t('dictionary.tagTypePlaceholder')"
            clearable
            @clear="formData.tagType = ''"
          >
            <template #label="{ value }">
              <el-tag v-if="value" :type="value">
                {{ formData.label ? formData.label : $t("businessCategory.optionName") }}
              </el-tag>
            </template>
            <el-option
              v-for="type in tagTypeOptions"
              :key="type"
              :label="type"
              :value="type"
            >
              <div flex-y-center gap-10px>
                <el-tag :type="type as any">
                  {{ formData.label ?? $t("businessCategory.optionName") }}
                </el-tag>
                <span>{{ type }}</span>
              </div>
            </el-option>
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button :disabled="isSubmitting" @click="closeDialog">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button type="primary" :loading="isSubmitting" @click="handleSubmit">
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>
  </PageShell>
</template>

<script setup lang="ts">
import { Plus } from "@element-plus/icons-vue";
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from "element-plus";

import { formatDeleteLabel } from "@/utils/delete-confirmation";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { usePageTable } from "@/composables";
import { CommonStatus } from "@/enums";
import { dictionaryService } from "@/services";
import { useDictStore } from "@/stores/dict";
import type { DictItem, DictItemForm, DictItemQueryParams } from "@/types/dictionary";
import { runOnEnter } from "@/utils";
import { useResourceFormSubmit } from "@/views/resources/useResourceFormSubmit";

defineOptions({
  name: "DictItem",
  inheritAttrs: false,
});

const route = useRoute();

// 当前字典编码，由路由 query 传入。
const dictCode = ref(String(route.query.dictCode ?? ""));

const filterBarRef = ref<InstanceType<typeof FilterBar>>();
const dictItemFormRef = ref<FormInstance>();
const { isSubmitting, submitForm } = useResourceFormSubmit(dictItemFormRef);
const dictStore = useDictStore();
const { t } = useI18n();

// 标签类型可选项。
const tagTypeOptions: NonNullable<DictItemForm["tagType"]>[] = [
  "primary",
  "success",
  "info",
  "warning",
  "danger",
];

/** 分页表格数据管理 */
const { loading, list, total, error, params, fetchData, handleQuery, handleResetQuery } = usePageTable<
  DictItem,
  DictItemQueryParams
>({
  initialParams: {
    page: 1,
    pageSize: 10,
    dictCode: dictCode.value,
    keyword: "",
  },
  request: (query) => {
    itemSearch.cancel();
    return dictionaryService.getDictItemPage(dictCode.value, query);
  },
  onBeforeReset: () => filterBarRef.value?.form?.resetFields(),
});

const itemSearch = useDebouncedSearch({
  search: handleQuery,
  onInput: () => { params.page = 1; },
});

const dialogState = reactive({
  titleKey: "businessCategory.createOptionTitle",
  visible: false,
});

const initialFormData: DictItemForm = {
  dictCode: dictCode.value,
  sort: 1,
  status: CommonStatus.ENABLED,
  tagType: "",
};

const formData = reactive<DictItemForm>({ ...initialFormData });

// 与后端 DictionaryItemInput.sort 一致：必填 int32 整数，允许负数。
const SORT_MIN = -2147483648;
const SORT_MAX = 2147483647;

const rules = computed<FormRules<DictItemForm>>(() => ({
  value: [{ required: true, message: t("dictionary.optionValuePlaceholder"), trigger: "blur" }],
  label: [{ required: true, message: t("businessCategory.optionNameRequired"), trigger: "blur" }],
  sort: [
    {
      required: true,
      type: "integer",
      min: SORT_MIN,
      max: SORT_MAX,
      message: t("common.invalidNumber", { min: SORT_MIN, max: SORT_MAX, precision: 0 }),
      trigger: "change",
    },
  ],
}));

/**
 * 重置表单数据和验证状态
 */
function resetForm(): void {
  dictItemFormRef.value?.resetFields();
  dictItemFormRef.value?.clearValidate();
  Object.keys(formData).forEach((key) => {
    delete (formData as Record<string, unknown>)[key];
  });
  Object.assign(formData, initialFormData);
}

/**
 * 打开表单弹窗。
 */
function openDialog(): void {
  dialogState.visible = true;
}

/**
 * 关闭表单弹窗并清理临时状态
 */
function closeDialog(): void {
  dialogState.visible = false;
  resetForm();
}

/**
 * 打开新增字典项弹窗
 */
function handleCreateClick(): void {
  dialogState.titleKey = "businessCategory.createOptionTitle";
  openDialog();
}

/**
 * 打开编辑字典项弹窗并回填数据
 *
 * @param row 当前字典项行
 */
async function handleEditClick(row: DictItem): Promise<void> {
  if (!row.id) return;
  dialogState.titleKey = "businessCategory.editOptionTitle";
  try {
    const data = await dictionaryService.getDictItemFormData(dictCode.value, row.id);
    Object.assign(formData, data);
    openDialog();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : t("request.failed"));
  }
}

/**
 * 校验并提交字典项表单。
 */
function handleSubmit(): Promise<void> {
  return submitForm(async () => {
    formData.dictCode = dictCode.value;
    const id = formData.id;

    try {
      if (id) {
        await dictionaryService.updateDictItem(dictCode.value, id, formData);
        ElMessage.success(t("common.updateSuccess"));
      } else {
        await dictionaryService.createDictItem(dictCode.value, formData);
        ElMessage.success(t("common.createSuccess"));
      }
      dictStore.removeDictItem(dictCode.value);
      closeDialog();
      handleQuery();
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : t("common.saveFailed"));
    }
  });
}

const deleting = ref(false);
// 仅删除请求进行中显示表格加载，确认框打开期间不遮罩。
const removing = ref(false);
async function handleDelete(row: DictItem): Promise<void> {
  if (deleting.value) return;
  deleting.value = true;
  try {
    await confirmAndDelete(row);
  } finally {
    deleting.value = false;
  }
}
async function confirmAndDelete(row: DictItem): Promise<void> {
  const { id } = row;
  const name = formatDeleteLabel(row.label, row.value) || id;
  const message = t("common.deleteConfirm", { type: t("route.dictionaryOptions"), name });
  const code = dictCode.value;
  try {
    await ElMessageBox.confirm(message, t("common.warning"), {
      confirmButtonText: t("common.confirm"),
      cancelButtonText: t("common.cancel"),
      type: "warning",
    });
  } catch {
    return;
  }

  removing.value = true;
  try {
    await dictionaryService.deleteDictItem(code, id);
    dictStore.removeDictItem(code);
    ElMessage.success(t("common.deleteSuccess"));
    // 保留筛选与页码；删空末页时 Pagination 会把页码夹回有效范围。
    await fetchData();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : t("common.deleteFailed"));
  } finally {
    removing.value = false;
  }
}

onMounted(() => {
  handleQuery();
});
</script>
