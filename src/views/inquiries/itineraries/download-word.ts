export interface ItineraryWordDocument {
  blob: Blob;
  fileName: string;
}

export function downloadWordDocument(file: ItineraryWordDocument) {
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
