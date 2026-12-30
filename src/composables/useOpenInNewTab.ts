import { isUserInput } from "@/utils/user-interaction";
import { recordClientOperation, resolveClientPage } from "@/utils/client-operation-log";
import { useRouter, type RouteLocationRaw } from "vue-router";

const reusableTabs = new Map<string, Window>();

function focusExistingTab(href: string) {
  const opened = reusableTabs.get(href);
  if (!opened || opened.closed) return false;
  try {
    // Never reload an editor or take over a tab the user has navigated away from.
    const current = opened.location.href;
    // A fast second click can arrive before the first tab has committed navigation.
    if (current !== "about:blank" && current !== new URL(href, window.location.href).href) return false;
    opened.focus();
    return true;
  } catch {
    return false;
  }
}

/**
 * 业务页面间跳转统一在浏览器新标签页打开；菜单、页签和面包屑仍在当前标签页切换。
 *
 * 不传 noopener：未勾选“记住我”时凭证在 sessionStorage，保留 opener 才会复制到新标签页。
 */
export function useOpenInNewTab() {
  const router = useRouter();

  return (to: RouteLocationRaw, options?: { reuse?: boolean }) => {
    const target = router.resolve(to);
    if (options?.reuse && focusExistingTab(target.href)) return;
    const opened = window.open(target.href, "_blank");
    if (options?.reuse && opened) {
      for (const [href, tab] of reusableTabs) if (tab.closed) reusableTabs.delete(href);
      reusableTabs.set(target.href, opened);
    }
    if (isUserInput()) recordClientOperation({
      page: resolveClientPage(target), action: "navigate", result: opened ? "success" : "unknown",
    });
  };
}
