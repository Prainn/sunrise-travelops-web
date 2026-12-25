<template>
  <BaseLayout>
    <div
      v-show="!appStore.contentFullscreen"
      class="layout-sidebar"
      :class="{ 'is-collapsed': !sidebarExpanded, 'is-hover-expanded': isSidebarHoverExpanded }"
      @mouseenter="hovered = true"
      @mouseleave="hovered = false"
    >
      <div :class="{ 'has-logo': showLogo }" class="layout-sidebar__inner">
        <LayoutLogo v-if="showLogo" :collapse="!sidebarExpanded" />
        <el-scrollbar>
          <LayoutSidebar :data="routes" base-path="" :collapse-override="!sidebarExpanded" />
        </el-scrollbar>
      </div>
    </div>

    <div
      class="layout-main"
      :class="{
        'is-collapsed': !isSidebarOpen,
        'is-fullscreen': appStore.contentFullscreen,
      }"
    >
      <LayoutNavbar v-if="!isWorkspaceNavbarHidden" :fullscreen="appStore.contentFullscreen">
        <LayoutTagsView v-if="showTagsView && !isWorkspaceChromeless" />
        <LanguageTools v-else />
      </LayoutNavbar>
      <LayoutMain />
    </div>
  </BaseLayout>
</template>

<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from "vue";
import { useRoute } from "vue-router";
import { useLayout } from "../composables/useLayout";
import { useAppStore } from "@/stores/app";
import BaseLayout from "../BaseLayout.vue";
import LayoutLogo from "../components/LayoutLogo.vue";
import LayoutNavbar from "../components/LayoutNavbar.vue";
import LanguageTools from "../components/LanguageTools.vue";
import LayoutTagsView from "../components/LayoutTagsView.vue";
import LayoutMain from "../components/LayoutMain.vue";
import LayoutSidebar from "../components/LayoutSidebar.vue";

const { showTagsView, showLogo, isMobile, isSidebarOpen, isWorkspaceChromeless, isWorkspaceNavbarHidden, routes } = useLayout();
const appStore = useAppStore();
const route = useRoute();
const isWorkspaceSidebarActive = computed(() => {
  const cardId = route.query.cardId;
  const isTripCard = route.name === "WebsiteTripCards" && typeof cardId === "string" && cardId.trim() !== "";
  return isWorkspaceNavbarHidden.value || (isTripCard && !isMobile.value);
});
const hovered = ref(false);
const sidebarExpanded = computed(() => isSidebarOpen.value || (isWorkspaceSidebarActive.value && hovered.value));
const isSidebarHoverExpanded = computed(() => !isSidebarOpen.value && sidebarExpanded.value);
// 工作区仅在本页收起侧栏，不写入共享的本地偏好，离开时恢复进入前的状态；移动端的侧栏是抽屉，不处理。
let sidebarBeforeWorkspace: boolean | undefined;
function restoreSidebar() {
  if (sidebarBeforeWorkspace === undefined) return;
  if (!isMobile.value) appStore.sidebar.opened = sidebarBeforeWorkspace;
  sidebarBeforeWorkspace = undefined;
}
watch(
  isWorkspaceSidebarActive,
  (inWorkspace) => {
    if (inWorkspace) {
      sidebarBeforeWorkspace ??= appStore.sidebar.opened;
      appStore.sidebar.opened = false;
    } else restoreSidebar();
    hovered.value = false;
  },
  { immediate: true },
);
onBeforeUnmount(restoreSidebar);
</script>

<style lang="scss" scoped>
@use "@/styles/mixins" as *;

.layout-sidebar {
  @apply 'fixed top-0 bottom-0 left-0 z-[999]';
  width: $sidebar-width;
  background-color: $menu-background;
  @apply '[transition:width_0.25s_ease-out]';

  &.is-collapsed {
    width: $sidebar-width-collapsed;
  }

  &__inner {
    @apply 'relative h-full bg-[var(--menu-background)] [border-right:1px_solid_var(--menu-border)] [transition:width_0.25s_ease-out]';

    &.has-logo {
      .el-scrollbar {
        @include sidebar-scroll-height-with-logo;
      }
    }

    :deep(.el-menu) {
      border: none;
    }
  }
}

.layout-main {
  @apply 'relative flex flex-col h-full min-w-0 bg-[var(--page-bg)]';
  margin-left: $sidebar-width;
  @apply 'overflow-y-auto [transition:margin-left_0.25s_ease-out]';

  &.is-collapsed {
    margin-left: $sidebar-width-collapsed;
  }

  &.is-fullscreen {
    margin-left: 0 !important;
  }
}

.is-mobile {
  .layout-sidebar {
    width: $sidebar-width !important;
    @apply '[transition:transform_0.25s_ease-out,_width_0s]';
  }

  &.is-sidebar-collapsed {
    .layout-sidebar {
      transform: translateX(-$sidebar-width);
    }
  }

  &.is-sidebar-open {
    .layout-sidebar {
      @apply '[transform:translateX(0)]';
    }
  }

  .layout-main {
    @apply '!ml-0';
  }
}
</style>
