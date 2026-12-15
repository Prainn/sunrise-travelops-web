<template>
  <div
    class="page-shell"
    :class="{
      'page-shell--flow': !fill,
      'page-shell--split': $slots.aside,
    }"
  >
    <header v-if="heading && route?.meta.title && !route.meta.inquiryWorkspace" class="page-shell__header">
      <div class="min-w-0">
        <Breadcrumb v-if="route.matched.filter(item => item.meta.title && item.meta.breadcrumb !== false).length > 1" />
        <h1 class="page-shell__title">
          {{ translateRouteTitle(route.meta.title) }}
        </h1>
      </div>
      <div v-if="$slots.actions" class="page-shell__actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="page-shell__body">
      <aside
        v-if="$slots.aside"
        class="page-shell__aside"
        :style="{ '--page-shell-aside-width': asideWidth }"
      >
        <slot name="aside" />
      </aside>
      <div class="page-shell__main">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";
import { translateRouteTitle } from "@/lang/utils";
import Breadcrumb from "@/components/Breadcrumb/index.vue";

const route = useRoute();

/**
 * 页面外壳：统一页面内边距、区块间距和滚动归属。
 *
 * fill 模式占满内容区高度，内部区块（通常是表格）自行滚动；flow 模式按内容自然增高，由布局内容区滚动。
 */
withDefaults(
  defineProps<{
    /** 占满可视高度，适用于筛选 + 表格页面；详情、工作台等长页面传 false */
    fill?: boolean;
    heading?: boolean;
    /** 侧栏宽度，任意 CSS 长度 */
    asideWidth?: string;
  }>(),
  { fill: true, heading: true, asideWidth: "260px" },
);
</script>

<style lang="scss">
.page-shell {
  display: flex;
  flex-direction: column;
  gap: var(--page-gap);
  height: 100%;
  min-height: 0;
  padding: 8px var(--page-padding) var(--page-padding);
  background: var(--page-bg);

  &__header {
    @apply 'flex flex-wrap items-end justify-between gap-3';
    flex-shrink: 0;

    .el-breadcrumb {
      @apply 'mb-2 flex-wrap text-[13px] leading-5';
    }

    .el-breadcrumb__inner,
    .el-breadcrumb__inner a {
      color: var(--el-text-color-secondary);
      font-weight: 400;
    }
  }

  &__title {
    @apply 'm-0 text-[clamp(20px,1.6vw,26px)] font-bold leading-[1.35]';
    color: var(--el-text-color-primary);
  }

  &__actions {
    @apply 'flex flex-wrap items-center min-w-0 max-w-full gap-2';

    > .el-button--primary:not(.is-link, .is-text, .el-button--small) {
      min-height: 38px;
      padding-inline: 18px;
    }

    .el-button + .el-button {
      margin-left: 0;
    }
  }

  &__body {
    @apply 'flex flex-1 min-w-0 min-h-0';
    gap: var(--page-gap);
  }

  &--flow &__body {
    flex-basis: auto;
  }

  &__main {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    gap: var(--page-gap);
    min-width: 0;
    min-height: 0;
  }

  // 相邻筛选和列表共用一个面板，保留各自的滚动和表单边界。
  &__main > .filter-bar--default:has(+ .section-card--fill) {
    border-bottom: 0;
    border-radius: var(--card-radius) var(--card-radius) 0 0;
    box-shadow: none;

    + .section-card--fill {
      margin-top: calc(-1 * var(--page-gap));
      border-top: 0;
      border-radius: 0 0 var(--card-radius) var(--card-radius);

      > .section-card__body:first-child {
        padding-top: 0;
      }
    }
  }

  &--flow {
    height: auto;
    min-height: 100%;
  }

  &__aside {
    display: flex;
    flex: 0 0 var(--page-shell-aside-width);
    flex-direction: column;
    width: var(--page-shell-aside-width);
    min-width: 0;
    min-height: 0;
  }
}

@media (width <= 900px) {
  .page-shell--split {
    flex-direction: column;
    height: auto;
    min-height: 100%;

    .page-shell__body {
      flex-direction: column;
      flex-basis: auto;
    }

    .page-shell__aside {
      flex-basis: auto;
      width: 100%;
      max-height: 50vh;
    }

    .page-shell__main {
      min-height: 70vh;
    }
  }
}
</style>
