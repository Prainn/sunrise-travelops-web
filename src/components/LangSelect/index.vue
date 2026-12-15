<template>
  <el-dropdown trigger="click" @command="handleLanguageChange">
    <button
      type="button"
      class="toolbar-icon"
      :aria-label="$t('navbar.language')"
      :title="$t('navbar.language')"
    >
      <span class="i-svg:language" aria-hidden="true" />
    </button>
    <template #dropdown>
      <el-dropdown-menu>
        <el-dropdown-item
          v-for="item in langOptions"
          :key="item.value"
          :disabled="appStore.language === item.value"
          :command="item.value"
        >
          {{ item.label }}
        </el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>

<script setup lang="ts">
import { useAppStore } from "@/stores/app";
import { LanguageEnum } from "@/enums/settings";
import { recordClientOperation } from "@/utils/client-operation-log";

const appStore = useAppStore();
const { locale, t } = useI18n();
const langOptions = computed(() => [
  { label: t("language.chinese"), value: LanguageEnum.ZH_CN },
  { label: t("language.english"), value: LanguageEnum.EN },
]);

/**
 * 处理语言切换
 *
 * @param lang  语言（zh-cn、en�?
 */
function handleLanguageChange(lang: string) {
  locale.value = lang;
  appStore.changeLanguage(lang);
  recordClientOperation({
    action: "language",
    result: "success",
    value: lang === LanguageEnum.EN ? "en" : "zh-cn",
  });

  ElMessage.success(t("langSelect.message.success"));
}
</script>
