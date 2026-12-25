import { onActivated, onDeactivated, onMounted, onScopeDispose, readonly, ref, watch, type Ref } from "vue";
import { useElementSize, useEventListener } from "@vueuse/core";

/** 行程和卡片共用布局滚动区。向下滚动收起概览，向上滚动展开。 */
export function useWorkspaceHeader(options: {
  header: Ref<HTMLElement | undefined>;
  isLocked?: () => boolean;
  onScroll?: () => void;
}) {
  const { height: headerHeight } = useElementSize(options.header, undefined, { box: "border-box" });
  const scrollContainer = ref<HTMLElement>();
  const isOverviewCollapsed = ref(false);
  let frame = 0;
  let previousScrollTop = 0;
  let previousScrollRange = 0;
  let scrollTravel = 0;

  function resetOverview() {
    isOverviewCollapsed.value = false;
    resetScrollTracking();
  }

  function attach() {
    scrollContainer.value = options.header.value?.closest?.<HTMLElement>(".layout-content") ?? undefined;
    resetOverview();
    options.onScroll?.();
  }

  function detach() {
    if (frame) cancelAnimationFrame(frame);
    scrollContainer.value = undefined;
  }

  function resetScrollTracking() {
    const container = scrollContainer.value;
    previousScrollTop = Math.max(0, container?.scrollTop ?? 0);
    previousScrollRange = container ? container.scrollHeight - container.clientHeight : 0;
    scrollTravel = 0;
  }

  // 折叠动画逐帧改变高度，及时重设基准，让动画后的首次反向滚动即可展开。
  watch(headerHeight, resetScrollTracking, { flush: "post" });

  function syncOverviewVisibility() {
    const container = scrollContainer.value;
    if (!container) return;
    const top = Math.max(0, container.scrollTop);
    const range = container.scrollHeight - container.clientHeight;
    const delta = top - previousScrollTop;
    // 内容变短时浏览器会把滚动位置拉回底部，切换到较长的栏目则要响应首次下滚。
    const clamped = range < previousScrollRange && top >= range - 1 && delta < 0;
    if (top <= 8) {
      isOverviewCollapsed.value = false;
      scrollTravel = 0;
    } else if (clamped || options.isLocked?.()) {
      scrollTravel = 0;
    } else {
      if (delta * scrollTravel < 0) scrollTravel = 0;
      scrollTravel += delta;
      // 略过触控板的小幅抖动，页面顶部保留完整概览。
      if (Math.abs(scrollTravel) >= 16) {
        isOverviewCollapsed.value = scrollTravel > 0 && top > 64;
        scrollTravel = 0;
      }
    }
    previousScrollTop = top;
    previousScrollRange = range;
  }

  useEventListener(scrollContainer, "scroll", () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      syncOverviewVisibility();
      options.onScroll?.();
    });
  }, { passive: true });

  onMounted(attach);
  onActivated(attach);
  onDeactivated(detach);
  onScopeDispose(detach);

  return { headerHeight, scrollContainer, isOverviewCollapsed: readonly(isOverviewCollapsed), resetOverview };
}
