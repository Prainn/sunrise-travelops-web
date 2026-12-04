<!-- 用户列表 -->
<template>
  <PageShell aside-width="224px">
    <template #aside>
      <SectionCard
        fill
        padding="compact"
        :title="$t('common.department')"
        body-class="overflow-y-auto"
      >
        <el-tree
          :data="departmentTree"
          node-key="key"
          :current-node-key="params.deptId ?? params.scope ?? 'all'"
          default-expand-all
          highlight-current
          :expand-on-click-node="false"
          @node-click="handleDepartmentClick"
        />
      </SectionCard>
    </template>

    <FilterBar ref="filterBarRef" :model="params" @reset="handleResetQuery">
      <el-form-item :label="$t('common.keywords')" prop="keyword" class="filter-bar__wide">
        <el-input
          v-model="params.keyword"
          :placeholder="$t('user.searchPlaceholder')"
          clearable
        />
      </el-form-item>

      <el-form-item :label="$t('common.status')" prop="status">
        <el-select
          v-model="params.status"
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          clearable
        >
          <el-option :label="$t('common.normal')" :value="CommonStatus.ENABLED" />
          <el-option :label="$t('common.disabled')" :value="CommonStatus.DISABLED" />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('common.roles')" prop="roleId">
        <el-select
          v-model="params.roleId"
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          clearable
        >
          <el-option
            v-for="item in roleOptions"
            :key="item.value"
            :label="userRoleLabel(item.label, item.code)"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="$t('common.createdAt')" prop="createTime" class="filter-bar__wide">
        <el-date-picker
          v-model="params.createTime"
          :editable="false"
          type="daterange"
          range-separator="~"
          :start-placeholder="$t('common.startDate')"
          :end-placeholder="$t('common.endDate')"
          value-format="YYYY-MM-DD"
        />
      </el-form-item>
    </FilterBar>

    <SectionCard fill>
      <TableToolbar :refreshing="loading" @refresh="fetchData">
        <el-button v-hasPerm="['sys:user:create']" type="primary" @click="handleCreateClick">
          {{ $t("common.create") }}
        </el-button>
        <el-button
          v-hasPerm="'sys:user:delete'"
          type="danger"
          :disabled="!hasSelection || deleting"
          @click="handleDelete()"
        >
          {{ $t("common.delete") }}
        </el-button>
      </TableToolbar>

      <DataTable
        fill
        :error="error"
        :loading="loading || removing"
        :inert="deleting"
        :data="list"
        :filtered="hasActiveFilters"
        highlight-current-row
        row-key="id"
        @selection-change="handleSelectionChange"
        @retry="fetchData"
      >
        <el-table-column
          type="selection"
          :selectable="(row: UserItem) => !row.readOnly"
          width="42"
          fixed="left"
          align="center"
          :show-overflow-tooltip="false"
        />
        <el-table-column
          :label="$t('user.nickname')"
          min-width="240"
          fixed="left"
          :show-overflow-tooltip="false"
        >
          <template #default="scope">
            <div class="inline-flex items-center gap-2">
              <el-avatar v-if="scope.row.avatar" :src="scope.row.avatar" :size="24" />
              <span
                v-else
                class="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--el-color-primary-light-9)] text-sm font-medium text-[var(--el-color-primary)]"
              >
                {{ getAvatarText(scope.row as UserItem) }}
              </span>
              <span>{{ scope.row.nickname || "-" }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          prop="englishName"
          :label="$t('common.englishName')"
          min-width="120"
        />
        <el-table-column prop="tourCode" :label="$t('user.tourCode')" width="110" />
        <el-table-column
          :label="$t('common.username')"
          min-width="120"
          prop="username"
          show-overflow-tooltip
        />
        <el-table-column :label="$t('common.status')" align="center" width="80">
          <template #default="scope">
            <el-tag
              :type="scope.row.status === CommonStatus.ENABLED ? 'success' : 'danger'"
              size="small"
            >
              {{
                scope.row.status === CommonStatus.ENABLED
                  ? $t("common.normal")
                  : $t("common.disabled")
              }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.gender')" align="center" width="70">
          <template #default="scope">
            <el-tag
              v-if="
                scope.row.gender === UserGender.MALE || scope.row.gender === UserGender.FEMALE
              "
              :type="scope.row.gender === UserGender.MALE ? 'primary' : 'danger'"
              size="small"
            >
              <el-icon>
                <Male v-if="scope.row.gender === UserGender.MALE" />
                <Female v-else />
              </el-icon>
              <span>
                {{ scope.row.gender === UserGender.MALE ? $t("user.male") : $t("user.female") }}
              </span>
            </el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.department')" min-width="220">
          <template #default="{ row }">
            <div
              v-for="identity in row.identities"
              :key="identity.scope"
              class="flex items-center gap-2"
            >
              <el-tag size="small">
                {{ loginScopeName(identity.scope) }}
              </el-tag>
              <span>{{ departmentLabel(identity.deptId, identity.deptName) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column
          v-if="showCoordinatorDuty"
          :label="$t('coordinatorDuty.label')"
          min-width="130"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <!-- 仅单一身份计调可单项设置分工；其他账号只读，不猜测历史混合身份。 -->
            <el-select
              v-if="canEditDuty(row as UserItem)"
              :model-value="row.identities[0].coordinatorDuty ?? undefined"
              autocomplete="new-password"
              size="small"
              :placeholder="$t('coordinatorDuty.selectPlaceholder')"
              :disabled="dutyUpdatingId === row.id"
              :loading="dutyUpdatingId === row.id"
              @update:model-value="handleDutyChange(row as UserItem, $event)"
            >
              <el-option
                v-for="duty in COORDINATOR_DUTIES"
                :key="duty"
                :value="duty"
                :label="$t(`coordinatorDuty.${duty}`)"
              />
            </el-select>
            <span v-else>{{ dutyText(row as UserItem) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.roles')" prop="roleNames" width="400">
          <template #default="scope">
            <el-tag
              v-for="role in userRoleLabels(scope.row.roleNames, roleOptions)"
              :key="role"
              size="small"
              class="mr-2"
            >
              {{ role }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('user.feishu')" width="200" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="flex items-center gap-2">
              <el-tag :type="row.feishuOpenId ? 'success' : 'info'" size="small">
                {{ $t(row.feishuOpenId ? "user.feishuConnected" : "user.feishuNotConnected") }}
              </el-tag>
              <el-button
                v-if="!row.readOnly"
                v-hasPerm="'sys:user:update'"
                link
                type="primary"
                size="small"
                :disabled="!row.feishuOpenId || row.status !== CommonStatus.ENABLED || !!feishuTestingId"
                :loading="feishuTestingId === row.id"
                @click="openFeishuTest(row as UserItem)"
              >
                {{ $t("user.feishuTest") }}
              </el-button>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="$t('user.mobile')" prop="mobile" width="130" />
        <el-table-column
          :label="$t('common.email')"
          prop="email"
          min-width="180"
          show-overflow-tooltip
        />
        <el-table-column
          :label="$t('common.createdAt')"
          prop="createTime"
          :formatter="(row) => formatDateTime(row.createTime)"
          width="160"
          show-overflow-tooltip
        />
        <el-table-column
          :label="$t('common.actions')"
          fixed="right"
          width="200"
          :show-overflow-tooltip="false"
        >
          <template #default="scope">
            <el-button
              v-for="identity in scope.row.identities"
              :key="identity.id"
              v-hasPerm="'sys:identity-access:manage'"
              link
              type="primary"
              size="small"
              @click="openIdentityAccess(scope.row as UserItem, identity)"
            >
              {{ $t("identityAccess.title") }}{{ scope.row.identities.length > 1 ? ` (${loginScopeName(identity.scope)})` : "" }}
            </el-button>
            <RowActions
              v-if="!scope.row.readOnly"
              :hide-more="!canResetPassword && !canDeleteUser"
              :more-icon-label="$t('user.moreActionsFor', { username: scope.row.username })"
            >
              <el-button
                v-hasPerm="'sys:user:update'"
                type="primary"
                size="small"
                link
                @click="handleEditClick(scope.row.id)"
              >
                {{ $t("common.edit") }}
              </el-button>
              <el-button
                v-hasPerm="'sys:user:reset-password'"
                type="primary"
                size="small"
                link
                :disabled="!!signingOutUserId"
                :loading="signingOutUserId === scope.row.id"
                @click="handleForceLogout(scope.row as UserItem)"
              >
                {{ $t("user.forceLogout") }}
              </el-button>
              <template #more>
                <el-dropdown-item
                  v-if="canResetPassword"
                  @click="openResetPasswordDialog(scope.row as UserItem)"
                >
                  {{ $t("user.resetPassword") }}
                </el-dropdown-item>
                <el-dropdown-item
                  v-if="canDeleteUser"
                  :disabled="deleting"
                  @click="handleDelete(scope.row.id)"
                >
                  {{ $t("common.delete") }}
                </el-dropdown-item>
              </template>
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

    <!-- 用户表单 -->
    <AppDrawer
      v-model="dialogState.visible"
      :title="t(dialogState.titleKey)"
      append-to-body
      :size="drawerSize"
      :busy="isSubmitting"
      destroy-on-close
      @close="closeDialog"
    >
      <el-form
        ref="userFormRef"
        :model="formData"
        :rules="rules"
        :validate-on-rule-change="false"
        label-width="auto"
      >
        <h4 class="mt-0 mb-5 text-base font-semibold leading-6">
          {{ $t("user.basicInfo") }}
        </h4>
        <el-form-item :label="$t('common.username')" prop="username">
          <el-input
            v-model.trim="formData.username"
            :readonly="!!formData.id"
            :placeholder="$t('user.usernamePlaceholder')"
          />
        </el-form-item>

        <el-form-item :label="$t('user.nickname')" prop="nickname">
          <el-input v-model="formData.nickname" :placeholder="$t('profile.nicknamePlaceholder')" />
        </el-form-item>

        <el-form-item :label="$t('common.englishName')" prop="englishName">
          <el-input v-model="formData.englishName" maxlength="100" />
        </el-form-item>

        <el-form-item v-if="needsTourCode" :label="$t('user.tourCode')" prop="tourCode">
          <el-input
            v-model="formData.tourCode"
            maxlength="10"
            :placeholder="$t('user.tourCodeHint')"
            @input="tourCodeSuggestion.markManual"
          />
          <div v-if="dialogState.mode === DialogMode.CREATE" class="text-xs text-[var(--el-text-color-secondary)]">
            {{ tourCodeSuggestion.errorMessage.value || $t(tourCodeSuggestionHint) }}
          </div>
        </el-form-item>

        <el-form-item :label="$t('common.gender')" prop="gender">
          <DictSelect v-model="formData.gender" code="gender" :style="{ width: '100%' }" />
        </el-form-item>

        <UserIdentityFields
          v-model="formData.identities"
          :roles="roleOptions"
          :departments="localizedDepartmentOptions"
        />

        <el-form-item :label="$t('user.mobile')" prop="mobile">
          <el-input
            v-model="formData.mobile"
            :placeholder="$t('user.mobilePlaceholder')"
            maxlength="11"
          />
        </el-form-item>

        <el-form-item :label="$t('user.feishuOpenId')" prop="feishuOpenId">
          <el-input
            v-model.trim="formData.feishuOpenId"
            maxlength="100"
            :placeholder="$t('user.feishuOpenIdHint')"
            clearable
          />
        </el-form-item>

        <el-form-item :label="$t('common.email')" prop="email">
          <el-input
            v-model="formData.email"
            :placeholder="$t('user.emailPlaceholder')"
            maxlength="50"
          />
        </el-form-item>

        <el-form-item :label="$t('common.status')" prop="status">
          <el-switch
            v-model="formData.status"
            inline-prompt
            :active-text="$t('common.normal')"
            :inactive-text="$t('common.disabled')"
            :active-value="CommonStatus.ENABLED"
            :inactive-value="CommonStatus.DISABLED"
          />
        </el-form-item>
      </el-form>

      <el-alert
        v-if="impact"
        :title="$t('identity.impact', impact)"
        :type="impact.unfinished ? 'warning' : 'info'"
        :closable="false"
      />

      <template #footer>
        <el-button :disabled="isSubmitting" @click="closeDialog">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="isSubmitting"
          :disabled="tourCodeSuggestion.status.value === 'loading'"
          @click="handleSubmit"
        >
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDrawer>

    <!-- 重置密码 -->
    <AppDialog
      v-model="resetPasswordDialog.visible"
      :title="$t('user.resetPassword')"
      size="sm"
      :busy="resetPasswordSubmitting"
      append-to-body
      destroy-on-close
      @closed="resetResetPasswordForm"
    >
      <el-form
        ref="resetPasswordFormRef"
        :model="resetPasswordForm"
        :rules="resetPasswordRules"
        label-width="84px"
      >
        <el-form-item :label="$t('identity.scope')">
          <div class="flex flex-col gap-2">
            <div
              v-for="identity in resetPasswordDialog.identities"
              :key="identity.scope"
              class="flex items-center gap-2"
            >
              <el-tag size="small">
                {{ loginScopeName(identity.scope) }}
              </el-tag>
              <span>{{ identity.deptName }}</span>
            </div>
          </div>
        </el-form-item>
        <el-form-item :label="$t('user.nickname')">
          <el-input :model-value="resetPasswordDialog.nickname" readonly />
        </el-form-item>
        <el-form-item :label="$t('common.username')">
          <el-input :model-value="resetPasswordDialog.username" readonly />
        </el-form-item>

        <el-form-item :label="$t('user.newPassword')" prop="password">
          <el-input
            v-model="resetPasswordForm.password"
            type="password"
            show-password
            autocomplete="new-password"
            :placeholder="$t('user.newPasswordPlaceholder')"
            @keyup.enter="handleResetPasswordSubmit"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button :disabled="resetPasswordSubmitting" @click="closeResetPasswordDialog">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="resetPasswordSubmitting"
          @click="handleResetPasswordSubmit"
        >
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>
    <AppDialog
      v-model="feishuTestVisible"
      :title="$t('user.feishuTestTitle')"
      size="sm"
      :busy="!!feishuTestingId"
      append-to-body
    >
      <p class="mb-4">
        {{ $t("user.feishuTestHint", { name: feishuTestUser?.nickname }) }}
      </p>
      <el-radio-group
        v-model="feishuTestTemplate"
        class="w-full flex-col !items-start"
        :disabled="!!feishuTestingId"
        :aria-label="$t('user.feishuTestTemplate')"
      >
        <el-radio
          v-for="template in FEISHU_NOTIFICATION_TYPES"
          :key="template"
          :value="template"
          class="!mr-0 min-h-8 !h-auto !whitespace-normal"
        >
          {{ $t(feishuTestLabel(template)) }}
        </el-radio>
      </el-radio-group>
      <template #footer>
        <el-button :disabled="!!feishuTestingId" @click="feishuTestVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          v-hasPerm="'sys:user:update'"
          type="primary"
          :loading="!!feishuTestingId"
          @click="sendFeishuTest"
        >
          {{ $t("common.send") }}
        </el-button>
      </template>
    </AppDialog>
    <IdentityAccessDialog
      v-if="accessTarget"
      :key="accessTarget.id"
      :target="accessTarget"
      @close="accessTarget = undefined"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { recordClientOperation } from "@/utils/client-operation-log";
import { COORDINATOR_DUTIES, isCoordinatorIdentity } from "@/constants/coordinator-duty";
import { loginScopeName } from "@/constants/identity";
import { formatDateTime } from "@/utils";
import { hasUserPermission } from "@/utils/permission";
import { requestErrorMessage } from "@/utils/version-conflict";
import { isApiError } from "@/api/request";
import { ApiErrorCode } from "@/api/error-code";
import { userRoleLabel, userRoleLabels } from "@/utils/user-role";
import { h } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import { CopyDocument, Female, Male } from "@element-plus/icons-vue";

import IdentityAccessDialog from "./components/IdentityAccessDialog.vue";
import UserIdentityFields from "./components/UserIdentityFields.vue";
import { useTourCodeSuggestion } from "./useTourCodeSuggestion";
import type {
  FeishuTestTemplate,
  CoordinatorDuty,
  IdentityRoleOption,
  DepartmentOption,
  UserForm,
  UserItem,
  UserQueryParams,
} from "@/types/user";
import { FEISHU_NOTIFICATION_TYPES } from "@/types/notification";
import { userService } from "@/services";
import { useAppStore } from "@/stores/app";
import { useUserStore } from "@/stores/user";
import { usePageTable, useTableSelection } from "@/composables";
import { CommonStatus, DeviceEnum, DialogMode, UserGender } from "@/enums";
import AppDialog from "@/components/AppDialog/index.vue";
import AppDrawer from "@/components/AppDrawer/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useResourceFormSubmit } from "@/views/resources/useResourceFormSubmit";

defineOptions({
  name: "User",
  inheritAttrs: false,
});

const accessTarget = ref<{id:string;name:string}>();
function openIdentityAccess(row: UserItem, identity: UserItem["identities"][number]) {
  if (identity.id) accessTarget.value = { id: identity.id, name: (row.nickname || row.username) + " / " + loginScopeName(identity.scope) };
}
const appStore = useAppStore();
const userStore = useUserStore();
const canResetPassword = computed(() => hasUserPermission(userStore.userInfo, "sys:user:reset-password"));
const canDeleteUser = computed(() => hasUserPermission(userStore.userInfo, "sys:user:delete"));
const signingOutUserId = ref("");
const { t } = useI18n();

const filterBarRef = ref<InstanceType<typeof FilterBar>>();
const userFormRef = ref<FormInstance>();
const { isSubmitting, submitForm } = useResourceFormSubmit(userFormRef);
const resetPasswordFormRef = ref<FormInstance>();

/** 分页表格数据管理 */
const { loading, list, total, error, params, fetchData, handleQuery, resetParams } = usePageTable<
  UserItem,
  UserQueryParams
>({
  initialParams: {
    page: 1,
    pageSize: 20,
    deptId: undefined,
    scope: undefined,
  },
  request: (query) => userService.getPage({ ...query, view: "management" }),
});

// FilterBar 的 resetFields 需要与 params 同一个响应式对象
const requestRows = useDebounceFn(handleQuery, 300);
const hasActiveFilters = computed(
  () =>
    Boolean(params.keyword || params.createTime?.length) ||
    [params.status, params.roleId, params.deptId, params.scope].some(
      (value) => value !== undefined && value !== null && value !== "",
    ),
);

watch(
  [
    () => params.keyword,
    () => params.status,
    () => params.roleId,
    () => params.createTime,
    () => params.deptId,
    () => params.scope,
  ],
  () => {
    params.page = 1;
    requestRows();
  },
);

function handleResetQuery(): void {
  filterBarRef.value?.form?.resetFields();
  resetParams();
  requestRows();
}

const { selectedIds, hasSelection, handleSelectionChange } = useTableSelection<UserItem>();

const dialogState = reactive({
  visible: false,
  titleKey: "user.createTitle",
  mode: DialogMode.CREATE,
});

const feishuTestingId = ref("");
const feishuTestVisible = ref(false);
const feishuTestUser = ref<UserItem>();
const feishuTestTemplate = ref<FeishuTestTemplate>("linxi_ledger_review");
function feishuTestLabel(template: FeishuTestTemplate): string {
  if (template === "whatsapp_unassigned") return "user.feishuUnassignedTemplate";
  if (template === "whatsapp_message") return "notificationSettings.types.whatsapp_message";
  return `notificationSettings.types.${template}`;
}
function openFeishuTest(row: UserItem): void {
  if (feishuTestingId.value) return;
  feishuTestUser.value = row;
  feishuTestTemplate.value = "linxi_ledger_review";
  feishuTestVisible.value = true;
}
async function sendFeishuTest(): Promise<void> {
  const row = feishuTestUser.value;
  if (!row || feishuTestingId.value) return;
  feishuTestingId.value = row.id;
  try {
    await userService.testFeishu(row.id, feishuTestTemplate.value);
    ElMessage.success(t("user.feishuTestSent"));
    feishuTestVisible.value = false;
  } catch (error) {
    ElMessage.error(requestErrorMessage(error) || t("user.feishuTestFailed"));
  } finally {
    feishuTestingId.value = "";
  }
}

const resetPasswordSubmitting = ref(false);

const impact = ref<{ total: number; unfinished: number }>();
const initialFormData: UserForm = {
  feishuOpenId: "",
  identities: [{ scope: userStore.userInfo.scope ?? "shengxu", roleIds: [] }],
  status: CommonStatus.ENABLED,
};

const formData = reactive<UserForm>(structuredClone(initialFormData));
const needsTourCode = computed(() => formData.identities?.[0]?.scope !== "headquarters");
const tourCodeSuggestion = useTourCodeSuggestion({
  form: formData,
  enabled: () => dialogState.visible && dialogState.mode === DialogMode.CREATE && needsTourCode.value,
  suggest: userService.suggestTourCode,
});
const tourCodeSuggestionHint = computed(() => ({
  idle: "user.tourCodeAutoHint",
  loading: "user.tourCodeGenerating",
  unavailable: "user.tourCodeManualHint",
  failed: "user.tourCodeGenerateFailed",
})[tourCodeSuggestion.status.value]);

type ResetPasswordForm = {
  password: string;
};

const resetPasswordDialog = reactive({
  identities: [] as UserItem["identities"],
  visible: false,
  userId: "",
  username: "",
  nickname: "",
});

const resetPasswordForm = reactive<ResetPasswordForm>({
  password: "",
});

const roleOptions = ref<IdentityRoleOption[]>([]);
const departmentOptions = ref<DepartmentOption[]>([]);
const BOSS_DEPARTMENT_ID = 4;
function departmentLabel(deptId: number | null | undefined, label: string): string {
  return deptId === BOSS_DEPARTMENT_ID ? t("user.bossDepartment") : label;
}
const localizedDepartmentOptions = computed(() =>
  departmentOptions.value.map((dept) => ({ ...dept, label: departmentLabel(dept.value, dept.label) })),
);
const showCoordinatorDuty = computed(() => {
  const department = departmentOptions.value.find((dept) => dept.value === params.deptId);
  return (department?.scope ?? params.scope ?? userStore.userInfo.scope) !== "shengxu";
});

type DepartmentTreeNode = {
  key: string | number;
  label: string;
  deptId?: number;
  scope?: UserQueryParams["scope"];
  children?: DepartmentTreeNode[];
};
const departmentTree = computed<DepartmentTreeNode[]>(() => [
  {
    key: "all",
    label: t("common.all"),
    children: [...new Set(departmentOptions.value.map((dept) => dept.scope))].map((scope) => ({
      key: scope,
      scope,
      label: loginScopeName(scope),
      children: departmentOptions.value
        .filter((dept) => dept.scope === scope)
        .map((dept) => ({
          key: dept.value,
          label: departmentLabel(dept.value, dept.label),
          deptId: dept.value,
          scope,
        })),
    })),
  },
]);

function handleDepartmentClick(node: DepartmentTreeNode): void {
  params.scope = node.scope;
  params.deptId = node.deptId;
}

const drawerSize = computed(() => (appStore.device === DeviceEnum.DESKTOP ? "600px" : "90%"));

const rules = computed<FormRules<UserForm>>(() => ({
  username: [
    { required: true, message: t("user.usernamePlaceholder"), trigger: "blur" },
    {
      pattern: /^[a-z][a-z0-9_.-]{2,79}$/,
      message: t("user.usernameInvalid"),
      trigger: "blur",
    },
  ],
  nickname: [{ required: true, message: t("profile.nicknamePlaceholder"), trigger: "blur" }],
  englishName: [{ required: true, whitespace: true, message: t("user.englishNameRequired"), trigger: "blur" }],
  tourCode: needsTourCode.value ? [
    { required: true, message: t("user.tourCodeRequired"), trigger: "blur" },
    { pattern: /^[A-Za-z0-9]{1,10}$/, message: t("user.tourCodeInvalid"), trigger: "blur" },
  ] : [],
  feishuOpenId: [{ pattern: /^(?:|ou_[A-Za-z0-9_-]{1,97})$/, message: t("user.feishuOpenIdInvalid"), trigger: "blur" }],
  email: [{ type: "email", message: t("user.emailInvalid"), trigger: "blur" }],
  mobile: [{ pattern: /^1[3-9]\d{9}$/, message: t("user.mobileInvalid"), trigger: "blur" }],
}));

const resetPasswordRules = computed<FormRules<ResetPasswordForm>>(() => ({
  password: [
    { required: true, message: t("user.newPasswordPlaceholder"), trigger: "blur" },
    { min: 6, message: t("service.user.passwordMin"), trigger: "blur" },
  ],
}));

/**
 * 取昵称/用户名首字母作为头像占位文本。
 *
 * @param row 用户行数据
 */
function getAvatarText(row: UserItem): string {
  const text = row.nickname || row.username || "?";
  return text.slice(0, 1).toUpperCase();
}

async function showTemporaryPassword(password: string): Promise<void> {
  await ElMessageBox.alert(
    h("div", { class: "temporary-password-message" }, [
      h("div", { class: "temporary-password-message__tip" }, t("user.temporaryPasswordTip")),
      h("div", { class: "temporary-password-message__value" }, [
        h("span", password),
        h(
          "button",
          {
            class: "temporary-password-message__copy",
            type: "button",
            title: t("user.copyPassword"),
            "aria-label": t("user.copyPassword"),
            onClick: async () => {
              try {
                await navigator.clipboard.writeText(password);
                recordClientOperation({ page: "User", action: "copy", result: "success" });
                ElMessage.success(t("user.passwordCopied"));
              } catch {
                recordClientOperation({ page: "User", action: "copy", result: "failure" });
                ElMessage.error(t("user.passwordCopyFailed"));
              }
            },
          },
          [h(CopyDocument)],
        ),
      ]),
    ]),
    t("user.temporaryPasswordTitle"),
    {
      confirmButtonText: t("common.confirm"),
      customClass: "temporary-password-box",
    },
  ).catch(() => {
    // 右上角关闭与确认同样表示已查看，不作为错误处理。
  });
}

/**
 * 加载用户角色选项。
 */
async function loadFormOptions(): Promise<void> {
  [roleOptions.value, departmentOptions.value] = await Promise.all([
    userService.getRoleOptions(),
    userService.getDepartmentOptions(),
  ]);
}

/**
 * 打开用户表单弹窗。
 */
function openDialog(): void {
  dialogState.visible = true;
}

/**
 * 关闭用户表单弹窗并清理临时状态。
 */
function closeDialog(): void {
  dialogState.visible = false;
  resetForm();
}

/**
 * 重置表单数据和验证状态。
 */
function resetForm(): void {
  tourCodeSuggestion.reset();
  userFormRef.value?.resetFields();
  userFormRef.value?.clearValidate();
  Object.keys(formData).forEach((key) => {
    delete (formData as Record<string, unknown>)[key];
  });
  Object.assign(formData, structuredClone(initialFormData));
  impact.value = undefined;
}

/**
 * 打开新增弹窗。
 */
async function handleCreateClick(): Promise<void> {
  dialogState.titleKey = "user.createTitle";
  dialogState.mode = DialogMode.CREATE;
  try {
    await loadFormOptions();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : t("request.failed"));
    return;
  }
  const department = departmentOptions.value.find((dept) => dept.value === params.deptId);
  if (department)
    formData.identities = [{ scope: department.scope, deptId: department.value, roleIds: [] }];
  else if (params.scope)
    formData.identities = [{ scope: params.scope, roleIds: [] }];
  openDialog();
}

/**
 * 打开编辑弹窗并回填数据。
 */
async function handleEditClick(id: string): Promise<void> {
  dialogState.titleKey = "user.editTitle";
  dialogState.mode = DialogMode.EDIT;
  try {
    await loadFormOptions();
    const data = await userService.getFormData(id);
    Object.assign(formData, data);
    impact.value = await userService.inquiryImpact(id);
    openDialog();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : t("request.failed"));
  }
}

const dutyUpdatingId = ref("");

function canEditDuty(row: UserItem): boolean {
  return (
    !row.readOnly &&
    row.identities.length === 1 &&
    row.identities[0]!.scope !== "shengxu" &&
    isCoordinatorIdentity(row.identities[0]!, roleOptions.value) &&
    hasUserPermission(userStore.userInfo, "sys:user:update")
  );
}

function dutyText(row: UserItem): string {
  const duties = row.identities
    .filter((identity) => identity.scope !== "shengxu")
    .map((identity) => identity.coordinatorDuty)
    .filter((duty): duty is CoordinatorDuty => Boolean(duty));
  return duties.length ? duties.map((duty) => t(`coordinatorDuty.${duty}`)).join(" / ") : "—";
}

/** 单项更新分工，只提交 version 与分工；冲突提示刷新，不自动重试。 */
async function handleDutyChange(row: UserItem, duty: CoordinatorDuty): Promise<void> {
  if (!canEditDuty(row) || dutyUpdatingId.value || duty === row.identities[0]?.coordinatorDuty) return;
  dutyUpdatingId.value = row.id;
  try {
    const updated = await userService.updateCoordinatorDuty(row.id, {
      version: row.version,
      coordinatorDuty: duty,
    });
    const index = list.value.findIndex((item) => item.id === row.id);
    if (index >= 0) list.value[index] = updated;
    ElMessage.success(t("user.updateSuccess"));
  } catch (error) {
    ElMessage.error(requestErrorMessage(error));
  } finally {
    dutyUpdatingId.value = "";
  }
}

/** 关联账号改业务范围或删除前须先调整/解除关联；后端以无 details 的 CONFLICT 表示。 */
function userConflictMessage(error: unknown, linkMessageKey: string): string {
  if (isApiError(error) && error.code === ApiErrorCode.CONFLICT && !error.details && !error.serverMessage)
    return t(linkMessageKey);
  return requestErrorMessage(error);
}

/**
 * 校验并提交用户表单。
 */
function handleSubmit(): Promise<void> {
  if (tourCodeSuggestion.status.value === "loading") return Promise.resolve();
  return submitForm(async () => {
    let temporaryPassword: string | undefined;
    try {
      if (formData.id) {
        await userService.update(formData.id, formData);
        ElMessage.success(t("user.updateSuccess"));
      } else {
        const created = await userService.create(formData);
        ElMessage.success(t("user.createSuccess"));
        temporaryPassword = created.temporaryPassword;
      }
    } catch (error) {
      ElMessage.error(userConflictMessage(error, "user.linkedScopeChange"));
      return;
    }
    // 用户已保存，先关闭表单并刷新，避免临时密码框的关闭被当成保存失败或再次提交。
    closeDialog();
    handleQuery();
    if (temporaryPassword) await showTemporaryPassword(temporaryPassword);
  });
}

/**
 * 删除单个或批量用户。
 *
 * 安全检查：禁止删除当前登录用户。
 *
 * @param id 指定时删除单个用户；不指定时删除表格勾选项
 */
// 影响检查与确认前即占用，删除结束前工具栏与行内删除都不可再次触发。
const deleting = ref(false);
// 仅删除请求进行中显示表格加载，确认框打开期间不遮罩。
const removing = ref(false);
async function handleDelete(id?: string): Promise<void> {
  if (deleting.value) return;
  deleting.value = true;
  try {
    await confirmAndDelete(id);
  } finally {
    deleting.value = false;
  }
}
async function confirmAndDelete(id?: string): Promise<void> {
  const userIds = id ?? selectedIds.value.join(",");
  if (!userIds) {
    ElMessage.warning(t("common.selectDeleteItem"));
    return;
  }

  // 安全检查：防止删除当前登录用户
  const currentUserId = userStore.userInfo?.userId;
  if (currentUserId) {
    const isCurrentUserInList = id
      ? id === currentUserId
      : selectedIds.value.some((selectedId) => String(selectedId) === currentUserId);
    if (isCurrentUserInList) {
      ElMessage.error(t("user.cannotDeleteCurrent"));
      return;
    }
  }

  // 影响检查失败须如实提示，只有用户关闭确认框才算取消。
  try {
    const impacts = await Promise.all(
      userIds.split(",").map((value) => userService.inquiryImpact(value)),
    );
    if (impacts.some((value) => value.unfinished > 0)) {
      ElMessage.warning(t("identity.transferFirst"));
      return;
    }
  } catch (error) {
    ElMessage.error(requestErrorMessage(error));
    return;
  }
  try {
    await ElMessageBox.confirm(t("user.deleteConfirm"), t("common.warning"), {
      confirmButtonText: t("common.confirm"),
      cancelButtonText: t("common.cancel"),
      type: "warning",
    });
  } catch {
    ElMessage.info(t("common.deleteCancelled"));
    return;
  }

  removing.value = true;
  try {
    await userService.deleteByIds(userIds);
    ElMessage.success(t("common.deleteSuccess"));
    await handleQuery();
  } catch (error) {
    ElMessage.error(userConflictMessage(error, "user.linkedDelete"));
  } finally {
    removing.value = false;
  }
}

let confirmingForceLogout = false;

async function handleForceLogout(row: UserItem): Promise<void> {
  if (confirmingForceLogout || signingOutUserId.value) return;
  confirmingForceLogout = true;
  let confirmed: boolean;
  try {
    confirmed = await ElMessageBox.confirm(
      t("user.forceLogoutConfirm", { name: row.nickname, username: row.username }),
      t("user.forceLogout"),
      {
        type: "warning",
        confirmButtonText: t("user.forceLogout"),
        cancelButtonText: t("common.cancel"),
      },
    ).then(() => true, () => false);
  } finally {
    confirmingForceLogout = false;
  }
  if (!confirmed || signingOutUserId.value) return;
  signingOutUserId.value = row.id;
  try {
    await userService.forceLogout(row.id);
    ElMessage.success(t("user.forceLogoutSuccess", { username: row.username }));
  } catch (error) {
    ElMessage.error(requestErrorMessage(error));
  } finally {
    signingOutUserId.value = "";
  }
}

/**
 * 打开重置密码弹窗。
 *
 * @param row 用户行数据
 */
function openResetPasswordDialog(row: UserItem): void {
  resetPasswordDialog.identities = row.identities;
  resetPasswordDialog.userId = row.id;
  resetPasswordDialog.username = row.username ?? "";
  resetPasswordDialog.nickname = row.nickname ?? "";
  resetPasswordDialog.visible = true;

  nextTick(() => {
    resetPasswordFormRef.value?.clearValidate();
  });
}

/**
 * 关闭重置密码弹窗。
 */
function closeResetPasswordDialog(): void {
  resetPasswordDialog.visible = false;
}

/**
 * 重置密码表单状态。
 */
function resetResetPasswordForm(): void {
  resetPasswordFormRef.value?.resetFields();
  resetPasswordFormRef.value?.clearValidate();
  resetPasswordForm.password = "";
  resetPasswordDialog.identities = [];
  resetPasswordDialog.userId = "";
  resetPasswordDialog.username = "";
  resetPasswordDialog.nickname = "";
}

/**
 * 提交重置密码。
 */
const handleResetPasswordSubmit = useDebounceFn(async () => {
  if (resetPasswordSubmitting.value) return;
  const valid = await resetPasswordFormRef.value?.validate().then(
    () => true,
    () => false,
  );
  if (!valid || !resetPasswordDialog.userId) return;

  resetPasswordSubmitting.value = true;
  try {
    await userService.resetPassword(resetPasswordDialog.userId, resetPasswordForm.password);
    ElMessage.success(t("user.passwordResetSuccess"));
    closeResetPasswordDialog();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : t("request.failed"));
  } finally {
    resetPasswordSubmitting.value = false;
  }
}, 300);

onMounted(() => {
  // 角色选项决定“分工”列能否编辑，加载失败要提示而不是静默变成只读。
  loadFormOptions().catch((error: unknown) => ElMessage.error(requestErrorMessage(error)));
  handleQuery();
});
</script>

<style lang="scss" scoped>
:global(.temporary-password-box .el-message-box__message) {
  width: 100%;
}

:global(.temporary-password-message) {
  width: 100%;
}

:global(.temporary-password-message__tip) {
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}

:global(.temporary-password-message__value) {
  position: relative;
  display: flex;
  justify-content: center;
  margin-top: 12px;
  padding: 12px 48px;
  color: var(--el-text-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
  text-align: center;
  overflow-wrap: anywhere;
  background: var(--el-fill-color-light);
  border-radius: var(--el-border-radius-base);
}

:global(.temporary-password-message__copy) {
  position: absolute;
  right: 8px;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 0;
  background: transparent;
  color: var(--el-text-color-regular);
  cursor: pointer;
  transform: translateY(-50%);
}

:global(.temporary-password-message__copy:hover) {
  color: var(--el-color-primary);
}

:global(.temporary-password-message__copy svg) {
  width: 16px;
  height: 16px;
}
</style>
