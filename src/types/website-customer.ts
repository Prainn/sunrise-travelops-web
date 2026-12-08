import type { BaseQueryParams } from "@/types/common";

export type WebsiteCustomerSourceChannel = "mail" | "whatsapp";

/**
 * 独立站客户来源项。
 *
 * 邮件 `id` 指向具体来信，`threadId` 用于定位会话；WhatsApp `id` 指向会话，`threadId` 为 null。
 * `canOpen=false` 时服务端只返回渠道，两个 ID 均为 null。
 */
export interface WebsiteCustomerSource {
  channel: WebsiteCustomerSourceChannel;
  id: string | null;
  threadId: string | null;
  canOpen: boolean;
}

/** 独立站客户列表项。 */
export interface WebsiteCustomerItem {
  id: string;
  name: string;
  countryName: string | null;
  tourCount: number;
  sources: WebsiteCustomerSource[];
  lastContactAt: string | null;
  lastBookedAt: string | null;
  lastDepartureDate: string | null;
  preferences: string;
  lastFollowerName: string | null;
  canEdit: boolean;
  version: number;
}

export interface WebsiteCustomerQueryParams extends BaseQueryParams {
  keyword?: string;
}

export interface WebsiteCustomerUpdateInput {
  name: string;
  preferences: string;
  version: number;
}

export interface WebsiteCustomerSourceUpdateInput {
  included: boolean;
  version: number;
}

export interface WebsiteCustomerVersionResult {
  version: number;
}

/** 独立站成团时的客户归属参数；自动识别省略两项，两者互斥。 */
export type WebsiteCustomerSelection =
  | { customerId: string; newCustomer?: never }
  | { newCustomer: true; customerId?: never }
  | { customerId?: undefined; newCustomer?: undefined };
