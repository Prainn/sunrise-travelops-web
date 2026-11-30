/** 共用工作台按模块选择后端返回的页面标识。 */
export function hasServerRoute(allowed: string[] | undefined, name: unknown, module?: unknown): boolean {
  if (typeof name !== "string") return false;
  if (name !== "InquiryItineraries") return Boolean(allowed?.includes(name));
  if (module !== undefined && module !== "website") return false;
  return Boolean(allowed?.includes(module === "website" ? "InquiryItineraries:website" : name));
}
