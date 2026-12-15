<template>
  <PageShell v-loading="loading" aside-width="220px">
    <template v-if="!isNarrow" #aside>
      <SectionCard :title="$t('menuPermission.targets')" padding="compact" body-class="overflow-y-auto">
        <div class="grid gap-1" role="group" :aria-label="$t('menuPermission.targets')">
          <button
            v-for="role in roles"
            :key="role.code"
            type="button"
            class="role-item"
            :aria-pressed="selected?.code === role.code"
            :disabled="saving"
            @click="selectRole(role.code)"
          >
            <el-icon :size="17">
              <component :is="roleIcons[role.code] ?? User" />
            </el-icon>
            <span class="min-w-0 flex-1">{{ $t(`menuPermission.roles.${role.code}`) }}</span>
            <el-icon v-if="role.locked" :aria-label="$t('menuPermission.readOnly')">
              <Lock />
            </el-icon>
            <el-icon v-else-if="selected?.code === role.code">
              <ArrowRight />
            </el-icon>
          </button>
        </div>
      </SectionCard>
    </template>

    <SectionCard fill class="permissions">
      <TableToolbar :refreshing="loading" @refresh="reload">
        <el-select
          v-if="isNarrow"
          class="role-select"
          autocomplete="new-password"
          :aria-label="$t('menuPermission.targets')"
          :model-value="selected?.code"
          :disabled="saving"
          @change="selectRole"
        >
          <el-option
            v-for="role in roles"
            :key="role.code"
            :value="role.code"
            :label="$t(`menuPermission.roles.${role.code}`)"
          />
        </el-select>
        <h2 v-else-if="selected" class="m-0 text-[18px] font-semibold text-strong">
          {{ $t(`menuPermission.roles.${selected.code}`) }}
        </h2>
        <span v-if="selected" class="text-[13px] text-muted">
          {{ $t("menuPermission.selected", { count: checked.size }) }}
        </span>
        <template #right>
          <el-button text :disabled="!collapsed.size" @click="collapsed.clear()">
            {{ $t('menuPermission.expand') }}
          </el-button>
          <el-button text :disabled="collapsed.size === groups.length" @click="collapseAll">
            {{ $t('menuPermission.collapse') }}
          </el-button>
        </template>
      </TableToolbar>
      <el-alert
        v-if="error"
        :title="error"
        type="error"
        :closable="false"
      />
      <div class="permission-grid min-h-0 flex-1 overflow-y-auto" :inert="saving">
        <div class="permission-grid__head">
          <span>{{ $t('menuPermission.group') }}</span>
          <span class="flex flex-wrap items-center justify-between gap-2">
            <span class="permission-grid__pages">{{ $t('menuPermission.pages') }}</span>
            <span v-if="hasUnavailable" class="inline-flex items-center gap-1 text-xs font-normal">
              <el-icon><Lock /></el-icon>
              {{ $t('menuPermission.unavailableLabel') }}
            </span>
          </span>
        </div>
        <section v-for="group in nodes" :key="group.key" class="permission-group">
          <div class="permission-group__heading">
            <el-checkbox
              :aria-label="$t('menuPermission.toggleGroup', { name: $t(`route.${group.title}`) })"
              :model-value="group.all"
              :indeterminate="group.partial"
              :disabled="!canEdit || !group.keys.length"
              @change="changeSelection(group.keys, $event)"
            />
            <button
              class="group-toggle"
              type="button"
              :aria-expanded="!collapsed.has(group.key)"
              @click="toggleGroup(group.key)"
            >
              <span>{{ $t(`route.${group.title}`) }}</span>
              <el-icon class="text-muted">
                <ArrowRight v-if="collapsed.has(group.key)" /><ArrowDown v-else />
              </el-icon>
            </button>
          </div>
          <div v-if="!collapsed.has(group.key)" class="permission-group__items">
            <template v-for="item in group.children" :key="item.key">
              <span
                v-if="!allowed.has(item.menuKey)"
                class="unavailable-menu"
                :title="$t('menuPermission.unavailable')"
              >
                <el-icon><Lock /></el-icon>
                <span>{{ $t(`route.${item.title}`) }}</span>
                <span class="sr-only">{{ $t("menuPermission.unavailable") }}</span>
              </span>
              <el-checkbox
                v-else
                :model-value="checked.has(item.menuKey)"
                :disabled="!canEdit"
                @change="changeSelection([item.menuKey], $event)"
              >
                {{ $t(`route.${item.title}`) }}
              </el-checkbox>
            </template>
          </div>
          <span v-else class="text-[13px] text-muted">
            {{ $t("menuPermission.selected", { count: group.selected }) }}
          </span>
        </section>
      </div>
      <template #footer>
        <div v-if="selected" class="mr-auto flex-1 min-w-0 text-[13px] leading-5 text-muted">
          <span v-if="selected.locked">{{ $t(selected.code === "BOSS" ? "menuPermission.bossLocked" : "menuPermission.rootLocked") }}</span>
          <span v-else-if="!canEdit">{{ $t("menuPermission.readOnly") }}</span>
          <span v-else>{{ $t("menuPermission.loginNotice") }}</span>
          {{ $t('menuPermission.scopeNotice') }}
        </div>
        <template v-if="dirty">
          <span class="text-[13px] text-[var(--el-color-warning-dark-2)]">
            {{ $t('menuPermission.changed') }}
          </span>
          <el-button :disabled="saving" @click="cancel">
            {{ $t('common.cancel') }}
          </el-button>
        </template>
        <el-button
          v-if="canEdit"
          v-has-perm="'sys:menu-permission:update'"
          type="primary"
          :disabled="!dirty"
          :loading="saving"
          @click="save"
        >
          {{ $t('common.save') }}
        </el-button>
      </template>
    </SectionCard>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, type Component } from "vue";
import { onBeforeRouteLeave } from "vue-router";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox } from "element-plus";
import { ArrowDown, ArrowRight, Briefcase, Key, Lock, OfficeBuilding, Setting, Suitcase, User } from "@element-plus/icons-vue";
import { useMediaQuery } from "@vueuse/core";
import type { MenuGroup, RoleMenuConfig } from "@/types/menu-permissions";
import PageShell from "@/components/PageShell/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useUserStore } from "@/stores/user";
import { hasUserPermission } from "@/utils/permission";
import { menuPermissionsService } from "@/services/menu-permissions.service";
import { getMenuGroups, setMenuSelection } from "./menu-selection";

defineOptions({ name: "MenuPermissions" });
const { t } = useI18n();
const user = useUserStore();
const isNarrow = useMediaQuery("(max-width: 900px)");
const roleIcons: Record<string, Component> = {
  ROOT: Key,
  ADMIN: Setting,
  BOSS: Briefcase,
  BUSINESS_MANAGER: OfficeBuilding,
  COORDINATOR: User,
  RESOURCE_MANAGER: Suitcase,
};
const roles = ref<RoleMenuConfig[]>([]);
const groups = ref<MenuGroup[]>([]);
const selected = ref<RoleMenuConfig>();
const checked = ref(new Set<string>());
const collapsed = ref(new Set<string>());
const loading = ref(false);
const saving = ref(false);
const error = ref("");
const canEdit = computed(() => !!selected.value && !selected.value.locked && hasUserPermission(user.userInfo, "sys:menu-permission:update"));
const allowed = computed(() => new Set(selected.value?.allowedMenuKeys));
const nodes = computed(() => getMenuGroups(groups.value, allowed.value, checked.value));
const hasUnavailable = computed(() => nodes.value.some(group => group.keys.length < group.children.length));
const dirty = computed(() => {
  const originalKeys = selected.value?.menuKeys;
  return !!originalKeys && (checked.value.size !== originalKeys.length || originalKeys.some(key => !checked.value.has(key)));
});

onMounted(reload);
onBeforeRouteLeave(() => saving.value ? false : discard());

async function discard() {
  if (!dirty.value) return true;
  try {
    await ElMessageBox.confirm(t("menuPermission.discard"), t("common.tip"), { confirmButtonText: t("common.confirm"), cancelButtonText: t("common.cancel"), type: "warning" });
    return true;
  } catch { return false; }
}
async function selectRole(code: string) {
  const role = roles.value.find(item => item.code === code);
  if (!role || saving.value || code === selected.value?.code || !await discard()) return;
  selected.value = role;
  cancel();
}

function cancel() {
  checked.value = new Set(selected.value?.menuKeys ?? []);
}

function changeSelection(keys: string[], value: string | number | boolean) {
  if (saving.value || !canEdit.value) return;
  checked.value = setMenuSelection(checked.value, allowed.value, keys, value === true);
}

function toggleGroup(key: string) {
  if (!collapsed.value.delete(key)) collapsed.value.add(key);
}

function collapseAll() {
  collapsed.value = new Set(groups.value.map(group => group.key));
}

async function reload() {
  if (loading.value || saving.value || !await discard()) return;
  loading.value = true;
  error.value = "";
  try {
    const result = await menuPermissionsService.list();
    groups.value = result.groups;
    roles.value = result.roles;
    selected.value = result.roles.find((role) => role.code === selected.value?.code) ?? result.roles[0];
    cancel();
  } catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause); }
  finally { loading.value = false; }
}
async function save() {
  if (!selected.value || !canEdit.value || saving.value || !dirty.value) return;
  saving.value = true;
  try {
    const saved = await menuPermissionsService.save(selected.value, [...checked.value]);
    roles.value = roles.value.map((role) => role.code === saved.code ? saved : role);
    selected.value = saved;
    cancel();
    ElMessage.success(t("menuPermission.saved"));
  } catch (cause) { ElMessage.error(cause instanceof Error ? cause.message : String(cause)); }
  finally { saving.value = false; }
}
</script>

<style scoped lang="scss">
.role-item,
.group-toggle {
  @apply 'flex items-center border-0 cursor-pointer text-left bg-transparent';
  font-family: inherit;
  color: var(--el-text-color-regular);

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: -2px;
  }
}

.role-item {
  @apply 'w-full gap-3 py-3 px-3.5 leading-5 text-[14px]';
  border-radius: var(--custom-radius);

  &:hover { background: var(--surface-hover); }

  &[aria-pressed="true"] {
    font-weight: 600;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
}

.permissions {
  :deep(.role-select) { width: min(184px, 100%); }

  :deep(.el-checkbox) {
    @apply 'm-0 min-w-0 h-auto';
    min-height: 32px;
    white-space: normal;
  }

  :deep(.el-checkbox__label) {
    @apply 'leading-5 font-normal';
    overflow-wrap: anywhere;
  }

  :deep(.el-checkbox__input.is-checked + .el-checkbox__label) {
    color: var(--el-text-color-primary);
  }

  :deep(.el-checkbox:not(.is-disabled):hover .el-checkbox__label) {
    color: var(--el-color-primary);
  }
}

.permission-grid {
  --group-width: clamp(182px, 13vw, 220px);
  container-type: inline-size;
  scroll-padding-top: 48px;
}

.permission-grid__head,
.permission-group {
  @apply 'grid items-center gap-x-6 px-4';
  grid-template-columns: var(--group-width) minmax(0, 1fr);
}

.permission-grid__head {
  @apply 'sticky top-0 text-[13px] text-muted font-semibold py-3';
  z-index: var(--el-index-normal);
  background: var(--surface-muted);
  border-radius: var(--custom-radius);
}

.permission-group {
  @apply 'py-3';
  border-bottom: 1px solid var(--divider-color);

  &:last-child { border-bottom: none; }

  &__heading { @apply 'flex items-center gap-2.5 self-start'; }

  &__items {
    @apply 'grid items-center gap-x-4 gap-y-1';
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 168px), 1fr));
  }
}

.group-toggle {
  @apply 'flex-1 gap-2 min-h-8 p-0';
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);

  &:hover { color: var(--el-color-primary); }
}

.unavailable-menu { @apply 'flex items-center gap-2 text-[14px] text-muted min-h-8 leading-5'; }

@container (width < 720px) {
  .permission-grid__head {
    @apply 'flex justify-between gap-2 px-3';
    .permission-grid__pages { display: none; }
  }

  .permission-group {
    @apply 'flex flex-col gap-2 px-2 items-stretch';
    &__heading { @apply 'self-stretch'; }
    &__items { @apply 'pl-6'; }
  }

  .group-toggle { justify-content: space-between; }
}

@media (width <= 680px) {
  .permissions {
    :deep(.section-card__footer > div) { flex: 1 0 100%; }
    :deep(.table-toolbar__right) { gap: 0; }
  }
}
</style>
