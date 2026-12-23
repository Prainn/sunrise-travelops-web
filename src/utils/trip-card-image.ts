/**
 * 行程图片由 MediaService.store 在原图同目录保存静态缩略图。
 * 只在显示时解析，保留快照里的原图地址用于放大和导出。
 */
export function tripCardThumbnail(original: string | undefined): string {
  if (!original) return "";
  return new URL("thumbnail.webp", original).href;
}
