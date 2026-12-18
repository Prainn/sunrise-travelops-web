import { LONG_REQUEST_TIMEOUT_MS, request } from "@/api/request";
import type { PageResult } from "@/types/common";
import type { VehicleGallery, VehicleGalleryRow, VehiclePhoto } from "@/types/vehicle-gallery";
import { imageFormData } from "./oss.service";

const BASE_URL = "/website/vehicle-galleries";
const galleryUrl = (id: string) => BASE_URL + "/" + encodeURIComponent(id);

export const vehicleGalleryService = {
  list(params: { page: number; pageSize: number; keyword: string; channel?: "whatsapp" | "mail" }) {
    return request.get<PageResult<VehicleGalleryRow>>(BASE_URL, { params });
  },
  upload(id: string, file: File) {
    return request.post<VehiclePhoto>(galleryUrl(id) + "/photos", imageFormData(file), { userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS });
  },
  save({ id, version, photos }: VehicleGallery) {
    return request.put<VehicleGalleryRow>(galleryUrl(id), {
      version, photos: photos.map(({ assetId, description }) => ({ assetId, description })),
    }, { userAction: true });
  },
  photo(id: string, assetId: string, version: string) {
    return request.getBlob(galleryUrl(id) + "/photos/" + encodeURIComponent(assetId), { params: { version }, timeoutMs: LONG_REQUEST_TIMEOUT_MS, cache: "no-store" });
  },
};
