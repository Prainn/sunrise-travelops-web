import { request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type { LanguageQuery, LanguageRecord, LanguageTaskResult, LanguageTask, LanguageTools } from "@/types/language-tools";

export const languageToolsService = {
  availability() {
    return request.get<LanguageTools>("/website/language-tools", { cache: "no-store" });
  },
  submit(task: LanguageTask) {
    return request.post<{ id: string }>("/website/language-tasks", task, { userAction: true });
  },
  result(id: string) {
    return request.get<LanguageTaskResult>(`/website/language-tasks/${encodeURIComponent(id)}`, { cache: "no-store" });
  },
  list(query: LanguageQuery) {
    return request.get<PageResult<LanguageRecord>>("/website/language-records", { params: { ...query }, cache: "no-store" });
  },
};
