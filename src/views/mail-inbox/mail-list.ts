export function syncNumberWeight(root: HTMLElement) {
  for (const item of root.querySelectorAll('li[data-list="ordered"]')) {
    const marker = item.querySelector(":scope > .ql-ui");
    if (!marker) continue;
    const text = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    let first = text.nextNode();
    while (first && !first.textContent?.trim()) first = text.nextNode();
    marker.classList.toggle("mail-number-bold", Boolean(first?.parentElement?.closest("strong, b")));
  }
}
