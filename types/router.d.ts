import type { LocationQueryRaw } from "vue-router";
import type { LoginScope } from "../src/types/auth";

declare module "vue-router" {
  /**
   * 项目路由元信息扩展
   */
  interface RouteMeta {
    title?: string;
    type?: string;
    icon?: string;
    hidden?: boolean;
    alwaysShow?: boolean;
    affix?: boolean;
    keepAlive?: boolean;
    breadcrumb?: boolean;
    activeMenu?: string;
    /** 菜单导航使用的 query 参数。 */
    params?: LocationQueryRaw;
    externalUrl?: string;
    roles?: string[];
    perms?: string[];
    scopes?: LoginScope[];
    menuKey?: string;
    inquiryWorkspace?: boolean;
    /** 仅 query 变化时复用页面实例，不重建页面也不播放切换动画。 */
    reuseOnQueryChange?: boolean;
    /** 公开页面（如客人 My Trip），不走后台登录与菜单权限校验。 */
    public?: boolean;
  }
}
