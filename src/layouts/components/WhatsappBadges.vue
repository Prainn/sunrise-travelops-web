<template>
  <span
    v-if="notifications.canView && hasBadge"
    class="toolbar-counter whatsapp-badges"
    :class="{ 'toolbar-counter--split whatsapp-badges--split': isSplit }"
    aria-live="polite"
  >
    <span
      v-if="unreadCount"
      class="whatsapp-badges__item whatsapp-badges__item--unread"
      :aria-label="t('whatsapp.notifications.unread', { count: unreadCount })"
    >
      {{ formatCount(unreadCount) }}
    </span>
    <span
      v-if="unassignedCount"
      class="whatsapp-badges__item whatsapp-badges__item--unassigned"
      :aria-label="t('whatsapp.notifications.unassigned', { count: unassignedCount })"
    >
      {{ formatCount(unassignedCount) }}
    </span>
    <span
      v-if="notifications.hasError"
      class="whatsapp-badges__item whatsapp-badges__item--error"
      :aria-label="t('whatsapp.notifications.unavailable')"
    >
      !
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useWhatsappNotificationsStore } from "@/stores/whatsapp-notifications";

const MAX_COUNT = 99;
const { t } = useI18n();
const notifications = useWhatsappNotificationsStore();

const unreadCount = computed(() => notifications.counts?.unreadCount ?? 0);
const unassignedCount = computed(() => notifications.counts?.unassignedCount ?? 0);
const isSplit = computed(() => unreadCount.value > 0 && unassignedCount.value > 0);
const hasBadge = computed(() => unreadCount.value > 0 || unassignedCount.value > 0 || notifications.hasError);

function formatCount(count: number): string {
  return count > MAX_COUNT ? `${MAX_COUNT}+` : String(count);
}
</script>

<style lang="scss" scoped>
.whatsapp-badges {
  @apply 'inline-flex items-center overflow-hidden rounded-full';
  border: 1.5px solid var(--content-bg);

  &__item {
    @apply 'inline-flex items-center justify-center h-[15px] min-w-[15px] px-[4px] text-[10px] font-semibold leading-none whitespace-nowrap text-[var(--el-color-white)]';
    font-variant-numeric: tabular-nums;

    & + & {
      border-left: 1px solid var(--content-bg);
    }

    &--unread {
      background-color: var(--el-color-danger);
    }

    &--unassigned,
    &--error {
      background-color: var(--el-color-warning);
    }
  }

  &--split &__item:first-child {
    padding-right: 4px;
    padding-left: 5px;
  }

  &--split &__item:last-child {
    padding-right: 5px;
    padding-left: 4px;
  }
}
</style>
