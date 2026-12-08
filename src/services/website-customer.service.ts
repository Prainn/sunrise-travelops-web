import { request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type {
  WebsiteCustomerItem,
  WebsiteCustomerQueryParams,
  WebsiteCustomerSourceUpdateInput,
  WebsiteCustomerUpdateInput,
  WebsiteCustomerVersionResult,
} from "@/types/website-customer";

const BASE_URL = "/website/customers";
const action = { userAction: true };
const noStore = { cache: "no-store" as const };

export const websiteCustomerService = {
  list(query: WebsiteCustomerQueryParams) {
    return request.get<PageResult<WebsiteCustomerItem>>(BASE_URL, {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        keyword: query.keyword?.trim() || undefined,
      },
      ...noStore,
    });
  },
  update(id: string, input: WebsiteCustomerUpdateInput) {
    return request.put<WebsiteCustomerVersionResult>(
      `${BASE_URL}/${encodeURIComponent(id)}`,
      input,
      action,
    );
  },
  updateMailSource(id: string, messageId: string, input: WebsiteCustomerSourceUpdateInput) {
    return request.put<WebsiteCustomerVersionResult>(
      `${BASE_URL}/${encodeURIComponent(id)}/sources/mail/${encodeURIComponent(messageId)}`,
      input,
      action,
    );
  },
  updateWhatsappSource(id: string, conversationId: string, input: WebsiteCustomerSourceUpdateInput) {
    return request.put<WebsiteCustomerVersionResult>(
      `${BASE_URL}/${encodeURIComponent(id)}/sources/whatsapp/${encodeURIComponent(conversationId)}`,
      input,
      action,
    );
  },
};
