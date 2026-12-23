import { ApiError, request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type {
  CatalogCopyResponse,
  CatalogDetailResponse,
  CatalogGroup,
  CatalogListQuery,
  CatalogPage,
  CatalogProfile,
  CatalogTrainBatchInput,
  WebsiteBusinessUnit,
  WebsiteConfig,
  WebsiteConfigGroup,
  WebsiteConfigListQuery,
  WebsiteConfigOption,
  WebsiteConfigPage,
  WebsiteInquiry,
  WebsiteInquiryInput,
  WebsiteInquiryLog,
  WebsiteInquiryLogOperator,
  WebsiteInquiryLogReport,
  WebsiteItinerary,
  WebsiteItineraryInput,
  WebsitePreview,
  WebsiteQuotation,
  WebsiteResourceGroup,
  WebsiteResourceRecord,
} from "@/types/website";

export function websiteErrorMessage(cause: unknown): string {
  if (cause instanceof ApiError) {
    const base = cause.serverMessage || cause.message;
    const issues = Array.isArray(cause.details?.issues)
      ? (cause.details.issues as Array<{ field?: unknown; message?: unknown }>)
        .map((issue) => {
          const field = typeof issue.field === "string" && issue.field ? issue.field : "";
          const message = typeof issue.message === "string" && issue.message ? issue.message : "";
          return field && message ? `${field}: ${message}` : message || field;
        })
        .filter(Boolean)
      : [];
    return issues.length ? `${base} (${issues.slice(0, 5).join("; ")})` : base;
  }
  return cause instanceof Error ? cause.message : String(cause);
}

export function isWebsiteVersionConflict(cause: unknown): boolean {
  return cause instanceof ApiError && (cause.status === 409 || cause.code === "CONFLICT");
}

export interface WebsiteOwnerOption {
  id: string;
  name: string;
  username: string;
}
export interface WebsiteResourceOption {
  id: string;
  name: string;
  city?: string;
  address?: string;
  seats?: number;
}
export type WebsiteResourceKind = "city" | "attraction" | "hotel" | "restaurant" | "transport";
/** 公共资源详情：按公共资源 UUID 精确读取，含已停用主体，供已有引用核对。 */
export interface WebsiteResourceDetail {
  id: string;
  name: string;
  status: "enabled" | "disabled";
  /** hotel/restaurant 所在城市名称，attraction 为 area；可能为空 */
  city?: string | null;
  /** hotel/attraction 详细地址；可能为空 */
  address?: string;
  seats?: number;
}
/** 公共资源查询；city 为公共城市名称，只适用于 hotel / restaurant / attraction。 */
export interface WebsiteResourceQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  city?: string;
}
export interface WebsiteInquiryQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: WebsiteInquiry["status"] | "";
  ownerId?: string;
  businessUnit?: WebsiteBusinessUnit;
}

/** 独立站询盘汇总查询；可选条件为空时由页面省略，不接受 keyword。 */
export interface WebsiteInquiryLogQuery {
  page: number;
  pageSize: number;
  businessUnit?: WebsiteBusinessUnit;
  inquiryId?: string;
  inquiryCode?: string;
  operatorId?: string;
  action?: string;
  from?: string;
  to?: string;
}

export function websiteInquiryInput(record: WebsiteInquiryInput): WebsiteInquiryInput {
  return {
    businessUnit: record.businessUnit,
    countryItemId: record.countryItemId,
    customerName: record.customerName,
    plannedDays: record.plannedDays,
    requirements: record.requirements,
    ownerId: record.ownerId,
    contactInfo: record.contactInfo,
    receivedAt: record.receivedAt,
    contactChannel: record.contactChannel,
    whatsappSourceId: record.whatsappSourceId,
    websiteInquiryNo: record.websiteInquiryNo,
    landingPage: record.landingPage,
    acquisitionSource: record.acquisitionSource,
    startDate: record.startDate,
    // undefined 不进入请求体：更新时省略即保留原清单；显式 null 切回连续模式。
    serviceDates: record.serviceDates && [...record.serviceDates],
    pax: record.pax,
    destinations: [...record.destinations],
    internalRemark: record.internalRemark,
    status: record.status,
    lostReason: record.lostReason,
  };
}

export function websiteItineraryInput(record: WebsiteItineraryInput): WebsiteItineraryInput {
  return {
    title: record.title,
    ...(record.reorderDraft !== undefined ? { reorderDraft: record.reorderDraft } : {}),
    duration: record.duration,
    startDate: record.startDate,
    ...(record.serviceDates !== undefined ? { serviceDates: record.serviceDates } : {}),
    pax: record.pax,
    configVersion: record.configVersion,
    days: record.days,
    ...(record.deletedDays !== undefined ? { deletedDays: record.deletedDays } : {}),
    // 白名单映射：不回传 plan、includesDriver/includesGuide 等只读字段；缺失可选字段不补默认值。
    ...(record.hotelPricingMode !== undefined ? { hotelPricingMode: record.hotelPricingMode } : {}),
    ...(record.nightlyShowHotelPrice !== undefined
      ? { nightlyShowHotelPrice: record.nightlyShowHotelPrice }
      : {}),
    ...(record.nightlyVehiclePrices !== undefined
      ? { nightlyVehiclePrices: record.nightlyVehiclePrices.map(priceInput) }
      : {}),
    vehiclePrices: record.vehiclePrices.map(priceInput),
  };
}

function priceInput(price: WebsiteItineraryInput["vehiclePrices"][number]) {
  return {
    vehicleType: price.vehicleType,
    hotelTier: price.hotelTier,
    unitPrice: price.unitPrice,
    priceComponents: (price.priceComponents ?? []).map((component) => ({
      category: component.category,
      unitPrice: component.unitPrice,
      showInPdf: component.showInPdf,
    })),
  };
}

function configRecordBody(
  version: number,
  record: WebsiteResourceRecord,
  businessUnit: WebsiteBusinessUnit,
  profile?: CatalogProfile,
) {
  if (businessUnit === "website" && "chargeable" in record) {
    const { price: _price, ...attraction } = record;
    return { version, record: attraction, profile };
  }
  return { version, record, profile };
}

export const websiteService = {
  validateItinerary(record: WebsiteItinerary) {
    return request.post<WebsitePreview>(`/website/itineraries/${encodeURIComponent(record.id)}/validate`, { ...websiteItineraryInput(record), version: record.version }, { userAction: true });
  },
  guideLanguages(query: { page: number; pageSize: number; keyword?: string }) {
    return request.get<PageResult<{ id: string; name: string; englishName: string }>>("/website/guide-languages", { params: { ...query } });
  },
  inquiries(query: WebsiteInquiryQuery) {
    return request.get<PageResult<WebsiteInquiry>>("/website/inquiries", { params: { ...query } });
  },
  inquiry(id: string) {
    return request.get<WebsiteInquiry>(`/website/inquiries/${encodeURIComponent(id)}`);
  },
  createInquiry(input: WebsiteInquiryInput) {
    return request.post<WebsiteInquiry>("/website/inquiries", websiteInquiryInput(input), { userAction: true });
  },
  updateInquiry(id: string, input: WebsiteInquiryInput, version: number) {
    return request.put<WebsiteInquiry>(`/website/inquiries/${encodeURIComponent(id)}`, {
      ...websiteInquiryInput(input),
      ownerId: undefined,
      businessUnit: undefined,
      version,
    }, { userAction: true });
  },
  owners(businessUnit?: WebsiteBusinessUnit) {
    return request.get<WebsiteOwnerOption[]>("/website/owners", {params: {businessUnit}});
  },
  transfer(id: string, version: number, ownerId: string, reason: string) {
    return request.post<WebsiteInquiry>(`/website/inquiries/${encodeURIComponent(id)}/transfer`, {
      version,
      ownerId,
      reason,
    }, { userAction: true });
  },
  deleteInquiry(id: string, version: number) {
    return request.delete<void>(`/website/inquiries/${encodeURIComponent(id)}`, { userAction: true, body: { version } });
  },
  archive(id: string, version: number) {
    return request.post<WebsiteInquiry>(`/website/inquiries/${encodeURIComponent(id)}/archive`, {
      version,
    }, { userAction: true });
  },
  inquiryLogs(query: WebsiteInquiryLogQuery) {
    return request.get<PageResult<WebsiteInquiryLog>>("/website/inquiry-logs", {
      params: { ...query },
    });
  },
  inquiryLogReport(query: WebsiteInquiryLogQuery) {
    return request.get<WebsiteInquiryLogReport>("/website/inquiry-logs/report", {
      params: { ...query },
    });
  },
  inquiryLogOperators(query: WebsiteInquiryLogQuery) {
    return request.get<WebsiteInquiryLogOperator[]>("/website/inquiry-logs/operators", {
      params: { ...query, operatorId: undefined },
    });
  },
  itineraries(inquiryId: string) {
    return request.get<WebsiteItinerary[]>(
      `/website/inquiries/${encodeURIComponent(inquiryId)}/itineraries`,
    );
  },
  itinerary(id: string) {
    return request.get<WebsiteItinerary>(`/website/itineraries/${encodeURIComponent(id)}`);
  },
  createItinerary(inquiryId: string, input: WebsiteItineraryInput & { inquiryVersion: number }) {
    return request.post<WebsiteItinerary>(
      `/website/inquiries/${encodeURIComponent(inquiryId)}/itineraries`,
      {
        ...websiteItineraryInput({
          ...input,
          reorderDraft: input.reorderDraft ?? null,
          deletedDays: input.deletedDays ?? [],
          hotelPricingMode: input.hotelPricingMode ?? "tiered",
          nightlyShowHotelPrice: input.nightlyShowHotelPrice ?? false,
          nightlyVehiclePrices: input.nightlyVehiclePrices ?? [],
        }),
        inquiryVersion: input.inquiryVersion,
      }, { userAction: true },
    );
  },
  saveItinerary(record: WebsiteItinerary) {
    return request.put<WebsiteItinerary>(`/website/itineraries/${encodeURIComponent(record.id)}`, {
      ...websiteItineraryInput(record),
      version: record.version,
    }, { userAction: true });
  },
  copyItinerary(id: string, version: number) {
    return request.post<WebsiteItinerary>(`/website/itineraries/${encodeURIComponent(id)}/copy`, {
      version,
    }, { userAction: true });
  },
  generateItinerary(id: string, version: number, skeletonId: string) {
    return request.post<WebsiteItinerary>(
      `/website/itineraries/${encodeURIComponent(id)}/generate`,
      { version, skeletonId }, { userAction: true },
    );
  },
  preview(id: string, includeNoShopping = true) {
    return request.get<WebsitePreview>(`/website/itineraries/${encodeURIComponent(id)}/preview`, {
      params: { includeNoShopping },
    });
  },
  confirm(preview: WebsitePreview, acknowledgedWarnings: string[]) {
    return request.post<WebsiteQuotation>(
      `/website/itineraries/${encodeURIComponent(preview.itineraryId)}/confirm`,
      {
        version: preview.sourceVersion,
        inquiryVersion: preview.inquiryVersion,
        includeNoShopping: preview.includeNoShopping ?? true,
        acknowledgedWarnings,
      }, { userAction: true },
    );
  },
  async recordDownload(id: string) {
    await request.post(`/website/itineraries/${encodeURIComponent(id)}/download-click`, undefined, { userAction: true });
  },
  quotation(id: string) {
    return request.get<WebsiteQuotation>(
      `/website/itineraries/${encodeURIComponent(id)}/quotation`,
    );
  },
  config(version?: number, businessUnit?: WebsiteBusinessUnit) {
    return request.get<WebsiteConfig>("/website/config", { params: { version, businessUnit } });
  },
  configRecords(group: WebsiteConfigGroup, query: WebsiteConfigListQuery) {
    return request.get<WebsiteConfigPage>(`/website/config/${group}`, { params: { ...query } });
  },
  configOptions(group: WebsiteConfigGroup, query: WebsiteConfigListQuery) {
    return request.get<PageResult<WebsiteConfigOption> & { version: number }>(
      `/website/config/${group}/options`, { params: { ...query } },
    );
  },
  catalogRecords<TRecord = WebsiteResourceRecord, TProfile = CatalogProfile>(
    group: CatalogGroup,
    query: CatalogListQuery,
  ) {
    return request.get<CatalogPage<TRecord, TProfile>>(`/website/catalog/${group}`, { params: { ...query } });
  },
  catalogOptions(group: CatalogGroup, query: CatalogListQuery) {
    return request.get<PageResult<WebsiteConfigOption> & { version: number }>(
      `/website/catalog/${group}`,
      { params: { ...query, view: "options" } },
    );
  },
  catalogDetail<TRecord = WebsiteResourceRecord, TProfile = CatalogProfile>(
    group: CatalogGroup,
    id: string,
    query?: { businessUnit?: WebsiteBusinessUnit; version?: number; day?: string },
  ) {
    return request.get<CatalogDetailResponse<TRecord, TProfile>>(
      `/website/catalog/${group}/${encodeURIComponent(id)}`,
      { params: { ...query } },
    );
  },
  catalogCopy<TRecord = WebsiteResourceRecord>(
    group: "journeys" | "trains",
    id: string,
    query?: { businessUnit?: WebsiteBusinessUnit; version?: number },
  ) {
    return request.get<CatalogCopyResponse<TRecord>>(
      `/website/catalog/${group}/${encodeURIComponent(id)}`,
      { params: { ...query, view: "copy" } },
    );
  },
  batchUpdateTrains(input: CatalogTrainBatchInput, businessUnit: WebsiteBusinessUnit) {
    return request.put<{ version: number; ids: string[]; group: "trains" }>(
      "/website/catalog/trains/batch",
      input,
      { userAction: true, params: { businessUnit } },
    );
  },
  createConfigRecord(
    group: WebsiteResourceGroup,
    version: number,
    record: WebsiteResourceRecord,
    businessUnit: WebsiteBusinessUnit,
    profile?: CatalogProfile,
  ) {
    const body = configRecordBody(version, record, businessUnit, profile);
    return request.post<{ version: number }>(`/website/config/${group}`, body, { userAction: true, params: { businessUnit } });
  },
  updateConfigRecord(
    group: WebsiteResourceGroup,
    version: number,
    record: WebsiteResourceRecord,
    businessUnit: WebsiteBusinessUnit,
    profile?: CatalogProfile,
  ) {
    const body = configRecordBody(version, record, businessUnit, profile);
    return request.put<{ version: number }>(`/website/config/${group}/${encodeURIComponent(record.id)}`, body, { userAction: true, params: { businessUnit } });
  },
  deleteConfigRecord(group: WebsiteResourceGroup, id: string, version: number, businessUnit: WebsiteBusinessUnit) {
    return request.delete<{ version: number }>(`/website/config/${group}/${encodeURIComponent(id)}`, { userAction: true, body: { version }, params: { businessUnit } });
  },
  resource(kind: WebsiteResourceKind, id: string) {
    return request.get<WebsiteResourceDetail>(`/website/resources/${kind}/${encodeURIComponent(id)}`);
  },
  resources(kind: WebsiteResourceKind, query: WebsiteResourceQuery) {
    const city = kind === "city" || kind === "transport" ? undefined : query.city?.trim();
    return request.get<PageResult<WebsiteResourceOption>>(`/website/resources/${kind}`, {
      params: {
        page: query.page,
        pageSize: query.pageSize,
        keyword: query.keyword?.trim() || undefined,
        city: city || undefined,
      },
    });
  },
};
