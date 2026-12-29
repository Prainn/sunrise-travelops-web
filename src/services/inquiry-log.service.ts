import { request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type { InquiryLogAction, InquiryLogRecord } from "@/types/inquiry-log";
import type { PersonOption } from "./inquiry.service";
export interface LogQuery {
  businessUnit?: "shengxu" | "linxi" | "website";
  page: number;
  pageSize: number;
  inquiryId?: string;
  inquiryCode?: string;
  operatorId?: string;
  action?: InquiryLogAction | "";
  from?: string;
  to?: string;
}
export interface LogReport {
  totalOperations: number;
  inquiryCount: number;
  operatorCount: number;
  changedFields: number;
  byAction: { action: InquiryLogAction; count: number }[];
}
export const inquiryLogService = {
  list(query: LogQuery) {
    return request.get<PageResult<InquiryLogRecord> & { itineraryDays: { itineraryId: string; id: string; dayNumber: number; date: string }[] }>("/inquiry-logs", { params: { ...query } });
  },
  report(query: LogQuery) {
    return request.get<LogReport>("/inquiry-logs/report", { params: { ...query } });
  },
  operators() {
    return request.get<PersonOption[]>("/inquiry-logs/operators");
  },
};
