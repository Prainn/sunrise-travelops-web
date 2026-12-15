<template>
  <RowActions v-hasPerm="'sys:account-link:manage'">
    <el-button
      type="primary"
      link
      @click="emit('edit', group)"
    >
      {{ $t("common.edit") }}
    </el-button>
    <el-button
      class="account-unlink"
      :icon="Link"
      link
      @click="emit('unlink', group)"
    >
      {{ $t("accountLink.unlink") }}
    </el-button>
  </RowActions>
</template>

<script setup lang="ts">
import { Link } from "@element-plus/icons-vue";
import RowActions from "@/components/RowActions/index.vue";
import type { AccountLink } from "@/types/account-link";

defineProps<{ group: AccountLink }>();
const emit = defineEmits<{ edit: [group: AccountLink]; unlink: [group: AccountLink] }>();
</script>

<style scoped lang="scss">
.account-unlink.el-button.is-link {
  color: var(--el-text-color-secondary);

  &:hover, &:focus-visible {
    color: var(--el-color-danger);
  }
}
</style>
