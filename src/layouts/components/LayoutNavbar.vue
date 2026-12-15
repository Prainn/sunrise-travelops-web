<template>
  <div class="layout-navbar" :class="{ 'is-fullscreen': fullscreen }">
    <div v-show="!fullscreen" class="flex-y-center gap-2">
      <Hamburger
        role="button"
        tabindex="0"
        :aria-label="sidebarState.opened ? $t('navbar.collapseMenu') : $t('navbar.expandMenu')"
        :aria-expanded="sidebarState.opened"
        :is-active="sidebarState.opened"
        @toggle-click="sidebarState.toggle"
        @keydown.enter.prevent="sidebarState.toggle"
        @keydown.space.prevent="sidebarState.toggle"
      />
      <CommandPalette v-if="appStore.device === DeviceEnum.DESKTOP" />
    </div>

    <slot />
    <div v-show="!fullscreen" class="layout-navbar__actions">
      <LayoutToolbar />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAppStore } from "@/stores/app";
import Hamburger from "@/components/Hamburger/index.vue";
import { DeviceEnum } from "@/enums/settings";
import CommandPalette from "@/components/CommandPalette/index.vue";

const props = withDefaults(
  defineProps<{
    fullscreen?: boolean;
    toggleTarget?: "primary" | "secondary";
  }>(),
  {
    toggleTarget: "primary",
  },
);

const appStore = useAppStore();

const sidebarState = computed(() =>
  props.toggleTarget === "secondary"
    ? {
      opened: appStore.secondarySidebar?.opened ?? true,
      toggle: () => appStore.toggleSecondarySidebar(),
    }
    : { opened: appStore.sidebar.opened, toggle: () => appStore.toggleSidebar() },
);
</script>

<style lang="scss" scoped>
.layout-navbar {
  @apply 'flex shrink-0 flex-wrap items-center';
  min-height: $navbar-height;
  padding-inline: 8px var(--page-padding);
  background: var(--page-bg);

  &.is-fullscreen {
    min-height: 0;
  }

  &__actions {
    @apply 'flex items-center ml-auto';
  }

  :deep(.layout-tabs) {
    @apply 'min-w-0 flex-1';
  }

  @media (width <= 1060px) {
    :deep(.layout-tabs) {
      order: 1;
      flex-basis: 100%;
      padding-inline: 0;
    }
  }
}
</style>
