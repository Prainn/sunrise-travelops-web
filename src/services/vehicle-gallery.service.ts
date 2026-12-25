import { batchForm, type UploadResult } from "./batch-upload";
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
  uploadBatch(files: File[], onUploadProgress: (fraction: number) => void) {
    return request.post<UploadResult<VehiclePhoto>[]>(BASE_URL + "/photos/batch", batchForm(files), {
      userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS, onUploadProgress,
    });
  },
  upload(file: File, onUploadProgress: (fraction: number) => void) {
    return request.post<VehiclePhoto>(BASE_URL + "/photos", imageFormData(file), {
      userAction: true, timeoutMs: LONG_REQUEST_TIMEOUT_MS, onUploadProgress,
    });
  },
  remove(id: string, version: string) {
    return request.delete<void>(galleryUrl(id), { params: { version }, userAction: true });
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
};
