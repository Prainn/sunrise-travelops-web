<template>
  <div :class="['layout-toolbar', toolbarToneClass]">
    <router-link
      v-if="mailUnread.canView"
      :to="{ name: 'MailInbox' }"
      class="toolbar-icon"
      :title="mailLabel"
      :aria-label="mailLabel"
    >
      <el-icon aria-hidden="true">
        <Message />
      </el-icon>
      <el-badge
        v-if="mailUnread.count"
        class="toolbar-counter"
        :value="mailUnread.count"
        :max="99"
        aria-hidden="true"
      />
    </router-link>
    <router-link
      v-if="notifications.canView"
      to="/whatsapp/inbox"
      class="toolbar-icon"
      :title="whatsappLabel"
      :aria-label="whatsappLabel"
    >
      <el-icon><ChatDotRound /></el-icon>
      <WhatsappBadges />
    </router-link>
    <DensitySelect v-if="isDesktop" />
    <ThemeSwitch />
    <LangSelect />

    <div class="layout-toolbar__profile">
      <el-dropdown trigger="click" @visible-change="handleDropdownVisible">
        <div class="layout-user">
          <div class="layout-user__avatar">
            <img :src="userStore.businessAvatar" class="layout-user__avatar-img" />
          </div>
          <span class="layout-user__name">
            <span class="truncate font-semibold">{{ userStore.userInfo.nickname }}</span>
            <span class="truncate text-[12px] text-[var(--el-text-color-secondary)]">{{ departmentOrRole }}</span>
          </span>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item @click="handleProfileClick">
              {{ t("navbar.profile") }}
            </el-dropdown-item>
            <el-dropdown-item v-if="canSwitchAccount" @click="switchVisible = true">
              {{ t("navbar.switchAccount") }}
            </el-dropdown-item>
            <el-dropdown-item divided @click="logout">
              {{ t("navbar.logout") }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <SwitchAccountDialog
      v-model="switchVisible"
      :accounts="linkedAccounts"
      @failed="loadLinkedAccounts"
    />
  </div>
</template>

<script setup lang="ts">
import { openUserPage } from "@/utils/user-interaction";
import { ChatDotRound, Message } from "@element-plus/icons-vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { DeviceEnum, SidebarColor, ThemeMode, LayoutMode } from "@/enums/settings";
import { useAppStore } from "@/stores/app";
import { useSettingsStore } from "@/stores/settings";
import { useUserStore } from "@/stores/user";
import { authService } from "@/services";
import type { LinkedAccount } from "@/types/account-link";

import { useWhatsappNotificationsStore } from "@/stores/whatsapp-notifications";
import { useMailUnreadStore } from "@/stores/mail-unread";
import WhatsappBadges from "./WhatsappBadges.vue";
import DensitySelect from "@/components/DensitySelect/index.vue";
import ThemeSwitch from "@/components/ThemeSwitch/index.vue";
import LangSelect from "@/components/LangSelect/index.vue";
import SwitchAccountDialog from "./SwitchAccountDialog.vue";

const { t, te } = useI18n();
const appStore = useAppStore();
const settingStore = useSettingsStore();
const userStore = useUserStore();
const departmentOrRole = computed(() => {
  const { deptName, roles, scopeName } = userStore.userInfo;
  if (deptName) return deptName;
  return roles.map((role) => "menuPermission.roles." + role)
    .filter((key) => te(key)).map((key) => t(key)).join(" / ") || scopeName;
});
const notifications = useWhatsappNotificationsStore();
const mailUnread = useMailUnreadStore();
const mailLabel = computed(() => mailUnread.count == null
  ? t("route.mailInbox")
  : t("mail.toolbarUnread", { count: mailUnread.count }));
const whatsappLabel = computed(() => {
  if (notifications.hasError) {
    return `${t("route.whatsappInbox")}: ${t("whatsapp.notifications.unavailable")}`;
  }
  const parts: string[] = [];
  if (notifications.counts?.unreadCount) {
    parts.push(t("whatsapp.notifications.unread", { count: notifications.counts.unreadCount }));
  }
  if (notifications.counts?.unassignedCount) {
    parts.push(t("whatsapp.notifications.unassigned", { count: notifications.counts.unassignedCount }));
  }
  return parts.length
    ? `${parts.join(", ")} - ${t("whatsapp.notifications.hint")}`
    : t("whatsapp.notifications.hint");
});

const router = useRouter();

const isDesktop = computed(() => appStore.device === DeviceEnum.DESKTOP);

/**
 * 打开个人中心页面
 */
function handleProfileClick() {
  openUserPage(router, { name: "Profile" });
}

const linkedAccounts = ref<LinkedAccount[]>([]);
const switchVisible = ref(false);
/** 仅存在当前账号以外的可切换目标时显示入口。 */
const canSwitchAccount = computed(() => linkedAccounts.value.some((account) => !account.current));

/** 加载失败时隐藏入口，不影响其他菜单。 */
async function loadLinkedAccounts(): Promise<void> {
  try {
    linkedAccounts.value = await authService.getLinkedAccounts();
  } catch {
    linkedAccounts.value = [];
  }
}

function handleDropdownVisible(open: boolean): void {
  if (open) void loadLinkedAccounts();
}

onMounted(loadLinkedAccounts);

const toolbarToneClass = computed(() => {
  const { resolvedTheme, sidebarColorScheme, layout } = settingStore;

  if (resolvedTheme === ThemeMode.DARK) {
    return "layout-toolbar--light";
  }

  const isHeaderMenuLayout = layout === LayoutMode.TOP || layout === LayoutMode.MIX;
  if (isHeaderMenuLayout && sidebarColorScheme === SidebarColor.CLASSIC_BLUE) {
    return "layout-toolbar--light";
  }

  return "layout-toolbar--dark";
});

/**
 * 退出登录
 */
async function logout() {
  try {
    await ElMessageBox.confirm(t("navbar.logoutConfirm"), t("common.tip"), {
      confirmButtonText: t("common.confirm"),
      cancelButtonText: t("common.cancel"),
      type: "warning",
      lockScroll: false,
    });
  } catch {
    return;
  }

  try {
    await userStore.logout();
  } catch {
    // The store clears local credentials even when the server call fails.
  } finally {
    await router.push("/login");
  }
}
</script>

<style lang="scss" scoped>
.layout-toolbar {
  @apply 'flex gap-[10px] items-center min-h-[48px]';

  &__profile {
    @apply 'flex items-center cursor-pointer px-1';

    :deep(.el-dropdown) {
      color: var(--toolbar-icon-color);
    }
  }

  :deep(.toolbar-counter) {
    position: absolute;
    display: inline-flex;
    top: -6px;
    right: -6px;
    line-height: 1;
    pointer-events: none;
  }

  :deep(.toolbar-counter--split) {
    top: -7px;
    right: auto;
    left: 50%;
    transform: translateX(-50%);
  }

  :deep(.toolbar-counter .el-badge__content) {
    height: 16px;
    min-width: 16px;
    padding: 0 4px;
    font-size: 10px;
    font-weight: 600;
    border-color: var(--content-bg);
  }
}

.layout-user {
  @apply 'flex items-center justify-center h-[32px] p-[0_6px_0_2px]';

  &__avatar {
    @apply 'shrink-0 w-[28px] h-[28px] overflow-hidden rounded-[50%]';
  }

  &__avatar-img {
    @apply 'w-full h-full object-contain [object-position:center]';
  }

  &__name {
    @apply 'hidden sm:flex flex-col ml-2 max-w-[min(16vw,180px)] text-left leading-[18px] text-[14px] text-[currentColor] whitespace-nowrap [transition:color_0.16s]';
  }
}

.layout-toolbar--light {
  --toolbar-icon-color: var(--el-text-color-regular);
  --toolbar-icon-hover-color: var(--el-color-primary);
  --toolbar-icon-hover-bg: var(--el-color-primary-light-9);

  .layout-user__name {
    @apply 'text-[currentColor]';
  }
}

.layout-toolbar--dark {
  --toolbar-icon-color: var(--el-text-color-secondary);
  --toolbar-icon-hover-color: var(--el-color-primary);
  --toolbar-icon-hover-bg: var(--el-fill-color-light);

  .layout-user__name {
    @apply 'text-[var(--el-text-color-regular)]';
  }
}

::v-deep(.el-dropdown-menu) {
  [class*="i-svg:"] {
    color: var(--el-text-color-regular) !important;

    &:hover {
      color: var(--el-color-primary) !important;
    }
  }
}
</style>
