import { request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type {
  GuideLeaveInput,
  GuideLeaveRecord,
  RatingField,
  TourBusinessUnit,
  TourCreateRequest,
  TourFlightOption,
  TourGuideAvailability,
  TourGuideQuery,
  TourLinkedSourceModule,
  TourRatingRow,
  TourRecord,
  TourSource,
  TourUpdateRequest,
} from "@/types/tour";

export interface TourListQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  businessUnit?: TourBusinessUnit;
  status?: "active" | "cancelled";
  from?: string;
  to?: string;
  collectCoordinatorId?: string;
  operatorId?: string;
  agencyName?: string;
  /** 询盘关联团列表（系列询盘可有多个团）。 */
  inquiryId?: string;
}

export interface PagedKeywordQuery {
  page: number;
  pageSize: number;
  keyword?: string;
}

function clean<T extends object>(query: T) {
  return Object.fromEntries(
    Object.entries(query).map(([key, value]) => [
      key,
      typeof value === "string" ? value.trim() || undefined : value,
    ]),
  );
}

export const tourService = {
  list(query: TourListQuery) {
    return request.get<PageResult<TourRecord>>("/tours", {
      params: { ...clean(query), agencyName: query.agencyName },
    });
  },
  filterOptions(
    query: PagedKeywordQuery & {
      businessUnit?: TourBusinessUnit;
      kind: "collectCoordinator" | "operator" | "agency";
    },
  ) {
    return request.get<PageResult<{ id: string; name: string }>>("/tours/filter-options", {
      params: clean(query),
    });
  },
  previewNumber(query: {
    businessUnit: TourBusinessUnit;
    startDate: string;
    numberCoordinatorId?: string;
  } & ({ countryItemId: string } | { countryCode: string })) {
    return request.get<{ tourNo: string }>("/tours/number-preview", { params: query });
  },
  sources(sourceModule: TourLinkedSourceModule, keyword?: string) {
    return request.get<TourSource[]>("/tours/sources", {
      params: clean({ sourceModule, keyword }),
    });
  },
  operators(businessUnit: TourBusinessUnit) {
    return request.get<Array<{ id: string; name: string }>>("/tours/operators", {
      params: { businessUnit },
    });
  },
  flights(query: PagedKeywordQuery & { businessUnit: TourBusinessUnit }) {
    return request.get<PageResult<TourFlightOption>>("/tours/flights", {
      params: clean(query),
    });
  },
  guideLanguages(query: PagedKeywordQuery) {
    return request.get<PageResult<{ id: string; name: string }>>("/tours/guide-languages", {
      params: clean(query),
    });
  },
  availableGuideBatch(queries: TourGuideQuery[]) {
    return request.post<TourGuideAvailability[]>("/tours/available-guides/batch", { queries });
  },
  availableGuides(params: TourGuideQuery) {
    return request.post<TourGuideAvailability>("/tours/available-guides", params);
  },
  create(body: TourCreateRequest) {
    return request.post<TourRecord>("/tours", body, { userAction: true });
  },
  update(id: string, body: TourUpdateRequest) {
    return request.put<TourRecord>(`/tours/${encodeURIComponent(id)}`, body, { userAction: true });
  },
  cancel(id: string, version: number, reason: string) {
    return request.post<TourRecord>(`/tours/${encodeURIComponent(id)}/cancel`, {
      version,
      reason,
    }, { userAction: true });
  },
  ratings(query: PagedKeywordQuery) {
    return request.get<PageResult<TourRatingRow>>("/tours/ratings", { params: clean(query) });
  },
  saveRating(
    tourId: string,
    guideId: string,
    version: number,
    patch: Partial<Record<RatingField, number | null>>,
  ) {
    return request.put<TourRatingRow>(
      `/tours/${encodeURIComponent(tourId)}/ratings/${encodeURIComponent(guideId)}`,
      { ...patch, version }, { userAction: true },
    );
  },
  leaves(query: PagedKeywordQuery) {
    return request.get<PageResult<GuideLeaveRecord>>("/resources/guide-leaves", {
      params: clean(query),
    });
  },
  createLeave(input: GuideLeaveInput) {
    return request.post<GuideLeaveRecord>("/resources/guide-leaves", {
      ...input,
    }, { userAction: true });
  },
  updateLeave(id: string, version: number, input: GuideLeaveInput) {
    return request.put<GuideLeaveRecord>(`/resources/guide-leaves/${encodeURIComponent(id)}`, {
      ...input,
      version,
    }, { userAction: true });
  },
  async deleteLeave(id: string) {
    await request.delete<void>(`/resources/guide-leaves/${encodeURIComponent(id)}`, { userAction: true });
  },
};
