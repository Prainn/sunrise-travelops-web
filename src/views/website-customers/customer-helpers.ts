import type { RouteLocationRaw } from "vue-router";
import { ApiError } from "@/api/request";
import { translate } from "@/lang/utils";
import type {
  WebsiteCustomerItem,
  WebsiteCustomerSource,
} from "@/types/website-customer";
import { formatShanghaiDateTime } from "@/utils/format";
import { requestErrorMessage } from "@/utils/version-conflict";

export const CUSTOMER_NAME_MAX_LENGTH = 200;
export const CUSTOMER_PREFERENCES_MAX_LENGTH = 2000;
export const CUSTOMER_EMPTY_CELL = "—";

/**
 * 格式化客户列表的日期时间，统一按项目时区 Asia/Shanghai 展示；空值或非法值显示「—」。
 */
export function formatCustomerDateTime(input: string | null | undefined): string {
  if (!input) return CUSTOMER_EMPTY_CELL;
  const formatted = formatShanghaiDateTime(input);
  return formatted === "-" ? CUSTOMER_EMPTY_CELL : formatted;
}

/**
 * 展示客户文本字段，空值显示「—」。
 */
export function formatCustomerText(value: string | null | undefined): string {
  return value && value.trim() ? value : CUSTOMER_EMPTY_CELL;
}

/**
 * 历史空名称客户回退显示「未命名客户」。
 */
export function customerDisplayName(name: string | null | undefined, unnamedLabel: string): string {
  return name && name.trim() ? name : unnamedLabel;
}

/**
 * 计算来源跳转目标；不可打开、缺少定位 ID 或无对应工作台路由权限时返回 null。
 *
 * 邮件沿用服务端返回的 `id`（定位原信）与 `threadId`（会话），不改写定位。
 */
export function customerSourceRoute(
  source: WebsiteCustomerSource,
  allowedRoutes?: readonly string[],
): RouteLocationRaw | null {
  if (!source.canOpen || !source.id) return null;
  if (source.channel === "mail") {
    if (!source.threadId) return null;
    if (allowedRoutes !== undefined && !allowedRoutes.includes("MailInbox")) return null;
    return {
      name: "MailInbox",
      query: { thread: source.threadId, message: source.id },
    };
  }
  if (allowedRoutes !== undefined && !allowedRoutes.includes("WhatsappInbox")) return null;
  return {
    name: "WhatsappInbox",
    query: { conversationId: source.id },
  };
}

/**
 * 按渠道分组来源，保留各自服务端顺序以便表格区分渠道并在同渠道多条时选中具体项。
 */
export function groupCustomerSources(sources: readonly WebsiteCustomerSource[]): {
  mail: WebsiteCustomerSource[];
  whatsapp: WebsiteCustomerSource[];
} {
  const mail: WebsiteCustomerSource[] = [];
  const whatsapp: WebsiteCustomerSource[] = [];
  for (const source of sources) {
    if (source.channel === "mail") mail.push(source);
    else whatsapp.push(source);
  }
  return { mail, whatsapp };
}

export function isCustomerConflictError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 409 || error.code === "CONFLICT");
}

/**
 * 客户接口错误文案：优先后端明确原因；无后端 message 的 409 回退为刷新提示。
 */
export function customerErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.serverMessage) return error.serverMessage;
  if (isCustomerConflictError(error)) return translate("common.versionConflict");
  return requestErrorMessage(error);
}

/**
 * 成团表单选择已有客户时的辅助区分信息：国家/地区、成团数与最近成团时间。
 */
export function customerOptionDescription(
  item: Pick<WebsiteCustomerItem, "countryName" | "tourCount" | "lastBookedAt">,
  t: (key: string, named?: Record<string, unknown>) => string,
): string {
  const parts: string[] = [];
  if (item.countryName) parts.push(item.countryName);
  parts.push(t("websiteCustomer.tourCountLabel", { count: item.tourCount }));
  parts.push(
    item.lastBookedAt
      ? t("websiteCustomer.lastBookedSummary", { time: formatCustomerDateTime(item.lastBookedAt) })
      : t("websiteCustomer.noBookings"),
  );
  return parts.join(t("websiteCustomer.summarySeparator"));
}

/**
 * 提取邮件正文摘要，用于选信列表中区分同会话内的不同来信。
 */
export function mailBodyPreview(body: string | null | undefined, maxLength = 120): string {
  const normalized = (body ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) return "";
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}…` : normalized;
}
