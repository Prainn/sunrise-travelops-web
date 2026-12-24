export function inboxPattern(keyword?: string) {
  const term = keyword?.trim();
  if (!term) return;
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(${literal})`, "giu");
}
