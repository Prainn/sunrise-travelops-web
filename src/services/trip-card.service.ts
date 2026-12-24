import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import { imageFormData } from "@/services/oss.service";
import type {
  CardImageChange,
  GuestTripData,
  ManualCardInput,
  ManualCardOptions,
  ManualCardResources,
  ManualCardRecord,
  ManualCardUpdate,
  TripCardDetail,
  TripCardDraft,
  TripCardGenerateInput,
  TripCardGenerateResult,
  TripCardListPage,
  TripCardListQuery,
} from "@/types/trip-card";

const BASE_URL = "/website/trip-cards";

function cleanQuery(query: TripCardListQuery) {
  return {
    page: query.page,
    pageSize: query.pageSize,
    keyword: query.keyword?.trim() || undefined,
    status: query.status || undefined,
    from: query.from || undefined,
    to: query.to || undefined,
    ownerId: query.ownerId || undefined,
    operatorId: query.operatorId || undefined,
  };
}

export const tripCardService = {
  manualOptions() {
    return request.get<ManualCardOptions>(`${BASE_URL}/manual-options`, { cache: "no-store" });
  },
  manualRecord(id: string) {
    return request.get<ManualCardRecord>(`${BASE_URL}/${encodeURIComponent(id)}/manual`, { cache: "no-store" });
  },
  updateManual(id: string, input: ManualCardUpdate) {
    return request.put<{ id: string; version: number }>(
      `${BASE_URL}/${encodeURIComponent(id)}/manual`,
      input,
      { userAction: true },
    );
  },
  manualResources(cityId: string) {
    return request.get<ManualCardResources>(`${BASE_URL}/manual-options/${encodeURIComponent(cityId)}`);
  },
  createManual(input: ManualCardInput) {
    return request.post<{ id: string }>(BASE_URL, input, { userAction: true });
  },
  uploadImage(file: File, onUploadProgress?: (fraction: number) => void) {
    return request.post<{ imageId: string; url: string }>(`${BASE_URL}/images`, imageFormData(file), {
      userAction: true,
      timeoutMs: LONG_REQUEST_TIMEOUT_MS,
      onUploadProgress,
    });
  },
  imageUrls(ids: string[]) {
    if (!ids.length) return Promise.resolve<Record<string, string>>({});
    return request.post<Record<string, string>>(`${BASE_URL}/images/urls`, { ids });
  },
  changeImages(id: string, version: number, kind: "city" | "visit", change: CardImageChange) {
    const data = change.action === "upload" ? imageFormData(change.file) : new FormData();
    data.append("version", String(version));
    data.append("action", change.action);
    if (change.action !== "sync") data.append(kind === "city" ? "cityId" : "eventId", change.targetId);
    return request.post<Pick<TripCardDetail, "images" | "customCityIds" | "customVisitIds" | "version"> & { updatedCount: number }>(
      `${BASE_URL}/${encodeURIComponent(id)}/${kind}-images`,
      data,
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
  select(inquiryId: string, itineraryId: string, previousCardId: string | null) {
    return request.post<{ id: string }>(
      `${BASE_URL}/inquiries/${encodeURIComponent(inquiryId)}/select`,
      { itineraryId, previousCardId },
      { userAction: true },
    );
  },
  list(query: TripCardListQuery) {
    return request.get<TripCardListPage>(BASE_URL, {
      params: cleanQuery(query),
      cache: "no-store",
    });
  },
  detail(id: string) {
    return request.get<TripCardDetail>(`${BASE_URL}/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
  },
  save(id: string, version: number, draft: TripCardDraft) {
    return request.put<TripCardDetail>(
      `${BASE_URL}/${encodeURIComponent(id)}`,
      { version, draft },
      { userAction: true },
    );
  },
  generate(id: string, input: TripCardGenerateInput) {
    return request.post<TripCardGenerateResult>(
      `${BASE_URL}/${encodeURIComponent(id)}/generate`,
      input,
      { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS },
    );
  },
  publish(id: string, version: number) {
    return request.post<{ id: string; version: number }>(
      `${BASE_URL}/${encodeURIComponent(id)}/publish`,
      { version },
      { userAction: true },
    );
  },
  revoke(id: string, version: number) {
    return request.post<{ id: string; status: "revoked" }>(
      `${BASE_URL}/${encodeURIComponent(id)}/revoke`,
      { version },
      { userAction: true },
    );
  },
  previewImage(id: string, imageKey: string) {
    return request.getBlob(`${BASE_URL}/${encodeURIComponent(id)}/images/${encodeURIComponent(imageKey)}`, {
      cache: "no-store",
    });
  },
  guestImage(token: string, session: string, imageKey: string) {
    return request.postBlob("/my-trip/image", { token, session, imageKey }, {
      requiresAuth: false,
      handleUnauthorized: false,
      bypassSessionGate: true,
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  },
  /** 客人核验姓名，专用无 JWT 请求，令牌与姓名仅放请求体。 */
  verifyGuest(token: string, name: string) {
    return request.post<GuestTripData>(
      "/my-trip/verify",
      { token, name },
      {
        requiresAuth: false,
        handleUnauthorized: false,
        bypassSessionGate: true,
        cache: "no-store",
      },
    );
  },
  /** 客人凭已验证凭据读取最新行程，专用无 JWT 请求。 */
  readGuest(token: string, session: string) {
    return request.post<GuestTripData>(
      "/my-trip/read",
      { token, session },
      {
        requiresAuth: false,
        handleUnauthorized: false,
        bypassSessionGate: true,
        cache: "no-store",
      },
    );
  },
};
