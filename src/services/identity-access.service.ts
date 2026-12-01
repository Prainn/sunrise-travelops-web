import { request } from "@/api/request";

export interface AccessItem {
  key: string;
  label?: string;
  title?: string;
  group?: string;
  inherited: boolean;
  effective: boolean;
}

export interface IdentityAccess {
  version: number;
  settings: Record<string, boolean>;
  pages: AccessItem[];
  actions: AccessItem[];
  notifications: AccessItem[];
}

export const identityAccessService = {
  get(id: string) {
    return request.get<IdentityAccess>(`/system/identity-access/${encodeURIComponent(id)}`);
  },
  save(id: string, version: number, settings: Record<string, boolean>) {
    return request.put<IdentityAccess>(`/system/identity-access/${encodeURIComponent(id)}`, { version, settings }, { userAction: true });
  },
};
