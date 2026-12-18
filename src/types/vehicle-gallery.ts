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
export interface VehicleGalleryRow extends VehicleGallery {
  code: string;
  seats: number;
  status: "enabled" | "disabled";
}
