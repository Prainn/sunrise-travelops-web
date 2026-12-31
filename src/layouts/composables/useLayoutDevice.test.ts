import { describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, reactive, ref } from "vue";
import { useLayoutDevice } from "./useLayoutDevice";

const width = ref(1011);
const route = reactive({ fullPath: "/" });
const sidebar = reactive({ opened: false });
const app = {
  sidebar,
  toggleDevice: vi.fn(),
  openSidebar: () => { sidebar.opened = true; },
  closeSidebar: () => { sidebar.opened = false; },
};
vi.mock("vue-router", () => ({ useRoute: () => route }));
vi.mock("@vueuse/core", () => ({ useWindowSize: () => ({ width }) }));
vi.mock("@/stores/app", () => ({ useAppStore: () => app }));

describe("询盘列表和行程工作区的侧栏", () => {
  it("桌面切页保留展开状态，移动端切页收起遮罩，窄桌面仍可手动展开", async () => {
    const scope = effectScope();
    try {
      scope.run(useLayoutDevice);
      expect(app.toggleDevice).toHaveBeenLastCalledWith("desktop");
      route.fullPath = "/website-inquiries";
      await nextTick();
      expect(sidebar.opened).toBe(true);
      width.value = 390;
      await nextTick();
      expect(app.toggleDevice).toHaveBeenLastCalledWith("mobile");
      expect(sidebar.opened).toBe(false);
      app.openSidebar();
      await nextTick();
      expect(sidebar.opened).toBe(true);
      route.fullPath = "/";
      await nextTick();
      expect(sidebar.opened).toBe(false);
      width.value = 840;
      await nextTick();
      app.openSidebar();
      route.fullPath = "/website-inquiries";
      await nextTick();
      expect(sidebar.opened).toBe(true);
    } finally {
      scope.stop();
    }
  });
});
