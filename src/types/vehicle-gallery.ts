import type { TransportRecord } from "./resource";

export interface VehiclePhoto {
  assetId: string;
  description: string;
  thumbnailUrl: string;
  originalUrl: string;
}
export interface VehicleGallery {
  id: string;
  name: string;
  version: string;
  photos: VehiclePhoto[];
}
export interface VehicleGalleryRow extends VehicleGallery, Pick<TransportRecord, "code" | "seats" | "status"> {
  serviceLevel?: TransportRecord["serviceLevel"];
  unit?: string;
  phone?: string;
  remark?: string;
}
export interface VehicleUnit {
  code: string;
  name: string;
  englishName: string;
}
export type VehicleForm = Omit<Required<VehicleGalleryRow>, "seats"> & { seats: number | null };
