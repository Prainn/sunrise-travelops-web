import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type { VehicleForm, VehicleGalleryRow, VehiclePhoto, VehicleUnit } from "@/types/vehicle-gallery";
import { imageFormData } from "./oss.service";

const BASE_URL = "/website/vehicle-galleries";
const galleryUrl = (id: string) => BASE_URL + "/" + encodeURIComponent(id);

export const vehicleGalleryService = {
  list(params: { page: number; pageSize: number; keyword: string; channel?: "whatsapp" | "mail" }) {
    return request.get<PageResult<VehicleGalleryRow> & { units?: VehicleUnit[] }>(BASE_URL, { params });
  },
  upload(file: File, onUploadProgress: (fraction: number) => void) {
    return request.post<VehiclePhoto>(BASE_URL + "/photos", imageFormData(file), {
      userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS, onUploadProgress,
    });
  },
  save({ id, version, photos, name, seats, serviceLevel, unit, phone, remark, status }: VehicleForm) {
    const data = {
      name, seats, serviceLevel, unit, phone, remark, status,
      photos: photos.map(({ assetId, description }) => ({ assetId, description })),
    };
    return id
      ? request.put<VehicleGalleryRow>(galleryUrl(id), { ...data, version }, { userAction: true })
      : request.post<VehicleGalleryRow>(BASE_URL, data, { userAction: true });
  },
  photo(id: string, assetId: string, version: string) {
    return request.getBlob(galleryUrl(id) + "/photos/" + encodeURIComponent(assetId), { params: { version }, timeoutMs: LONG_REQUEST_TIMEOUT_MS, cache: "no-store" });
  },
};
