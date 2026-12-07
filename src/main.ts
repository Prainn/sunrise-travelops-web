import { createApp } from "vue";
import App from "./App.vue";

import "element-plus/theme-chalk/dark/css-vars.css";
import "@/styles/index.scss";
import "uno.css";

import { setupDirective } from "@/directives";
import { registerRouteIcons } from "@/router/route-icons";
import router, { setupRouter } from "@/router";
import { setupStore } from "@/stores/store";
import { useUserStoreHook } from "@/stores/user";
import { refreshAccessToken } from "@/api/request";
import { setupI18n } from "@/lang";
import { setupOperationNavigation } from "@/utils/user-interaction";
import { setupPermissionGuard } from "@/router/guards/permission";
import { setupPageUnloadConfirmation } from "@/utils/page-lifecycle";
import { setupAuthSessionSync } from "@/utils/auth-storage";
import { setupAccountSwitchSync } from "@/utils/account-switch-runtime";
import { resolveClientPage, setupClientOperationLogLifecycle } from "@/utils/client-operation-log";

const app = createApp(App);

setupPageUnloadConfirmation();
setupAuthSessionSync();

setupDirective(app);
setupStore(app);
setupI18n(app);
setupOperationNavigation(router);
setupRouter(app);
setupAccountSwitchSync();
setupClientOperationLogLifecycle({
  getCurrentPage: () => resolveClientPage(router.currentRoute.value),
  getActorId: () => {
    const info = useUserStoreHook().userInfo;
    return info?.identityId ?? info?.userId;
  },
  refreshToken: (staleToken) => refreshAccessToken(staleToken),
});

registerRouteIcons(app);

setupPermissionGuard();

app.mount("#app");
