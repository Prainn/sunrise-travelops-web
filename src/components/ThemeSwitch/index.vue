<template>
  <el-dropdown trigger="click" @command="handleDarkChange">
    <button
      type="button"
      class="toolbar-icon"
      :aria-label="$t('navbar.theme')"
      :title="$t('navbar.theme')"
    >
      <el-icon aria-hidden="true">
        <component :is="currentThemeIcon" />
      </el-icon>
    </button>
    <template #dropdown>
      <el-dropdown-menu>
        <el-dropdown-item
          v-for="item in themeList"
          :key="item.value"
          :command="item.value"
          :disabled="settingsStore.theme === item.value"
        >
          <el-icon>
            <component :is="item.component" />
          </el-icon>
          {{ item.label }}
        </el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>
<script setup lang="ts">
import { useSettingsStore } from "@/stores/settings";
import { ThemeMode } from "@/enums";
import { Moon, Sunny, Monitor } from "@element-plus/icons-vue";
import { recordClientOperation } from "@/utils/client-operation-log";

const { t } = useI18n();
const settingsStore = useSettingsStore();

const themeList = computed(() => [
  { label: t("login.light"), value: ThemeMode.LIGHT, component: Sunny },
  { label: t("login.dark"), value: ThemeMode.DARK, component: Moon },
  { label: t("login.auto"), value: ThemeMode.AUTO, component: Monitor },
]);

const currentThemeIcon = computed(() => {
  if (settingsStore.theme === ThemeMode.AUTO) {
    return Monitor;
  }

  return settingsStore.resolvedTheme === ThemeMode.DARK ? Moon : Sunny;
});

const handleDarkChange = (theme: ThemeMode) => {
  settingsStore.theme = theme;
  recordClientOperation({
    action: "theme",
    result: "success",
    value: theme === ThemeMode.AUTO ? "system" : theme,
  });
};
</script>
