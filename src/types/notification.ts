import type { PageResult } from "@/types/common";

/** 飞书通知业务类型，与后端 feishu_notification_settings 一致。 */
export const FEISHU_NOTIFICATION_TYPES = [
  "whatsapp_unassigned",
  "mail_unassigned",
  "mail_reply",
  "mail_no_reply",
  "mail_assignment",
  "whatsapp_message",
  "whatsapp_no_reply",
  "whatsapp_assignment",
  "linxi_ledger_review",
  "linxi_ledger_operate",
  "website_ledger_review",
  "website_ledger_operate",
  "inquiry_follow_up",
  "trip_card",
] as const;

export type NotificationType = (typeof FEISHU_NOTIFICATION_TYPES)[number];

/** 通知每日发送时段（北京时间 HH:mm，含 start 不含 end，start > end 表示跨午夜）。 */
export interface NotificationSendWindow {
  start: string;
  end: string;
}

/** 单类通知配置；enabled 仅表示允许发送，不代表凭证、绑定或实际投递成功。 */
export interface NotificationSetting {
  type: NotificationType;
  name: string;
  enabled: boolean;
  sendWindow: NotificationSendWindow | null;
  version: number;
  updatedAt: string;
}

export interface NotificationSettingForm {
  enabled: boolean;
  version: number;
  /** 省略时保留原时段；传 null 恢复全天；传完整对象整体替换。 */
  sendWindow?: NotificationSendWindow | null;
}

export const NOTIFICATION_STATUSES = ["pending", "sending", "sent", "failed", "unknown", "skipped", "cancelled"] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];
export type NotificationMode = "direct" | "digest";

export interface NotificationRecord {
  id: string;
  type: NotificationType;
  recipientName: string | null;
  username: string | null;
  createdAt: string;
  sentAt: string | null;
  status: NotificationStatus;
  mode: NotificationMode;
  reference: string;
  errorCode: string | null;
}

export type NotificationRecordQuery = {
  page: number;
  pageSize: number;
  type?: NotificationType;
  start?: string;
  end?: string;
  status?: NotificationStatus;
  mode?: NotificationMode;
  recipient?: string;
  keyword?: string;
};

export type NotificationRecordPage = PageResult<NotificationRecord>;
