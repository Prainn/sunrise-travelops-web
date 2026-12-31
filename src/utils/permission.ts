import type { UserInfo } from "@/types/user";

/** 判断当前用户是否拥有指定按钮权限；仅依据服务端下发的有效权限。 */
export function hasUserPermission(user: UserInfo, permission: string): boolean {
  return Boolean(user.perms?.includes(permission));
}

/** 独立站负责人和总部 mango 的完整管理员身份可管理全站独立站询盘。 */
export function hasAllWebsiteCandidateScope(userInfo: Pick<UserInfo, "username" | "scope" | "roles">): boolean {
  if (userInfo.scope === "website" && userInfo.roles.includes("BUSINESS_MANAGER")) return true;
  return (
    userInfo.username === "mango" &&
    userInfo.scope === "headquarters" &&
    userInfo.roles.includes("ROOT") &&
    !userInfo.roles.includes("BOSS")
  );
}

/** 助手建单可指定计调，不改变收件箱关联询盘的范围。 */
export function canAssignAssistantOwner(user: Pick<UserInfo, "username" | "scope" | "roles">): boolean {
  return hasAllWebsiteCandidateScope(user) ||
    (user.scope === "headquarters" && user.roles.includes("BOSS") &&
      (user.username === "murphy" || user.username === "sunrise"));
}
