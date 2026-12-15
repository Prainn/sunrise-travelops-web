import { h } from "vue";

export function formatDeleteLabel(name: string | undefined, reference: string | undefined) {
  const title = name?.trim();
  const code = reference?.trim();
  return title && code && title !== code ? `${title} (${code})` : title || code || "";
}

export function confirmationList(question: string, labels: string[]) {
  return h("div", [
    h("p", question),
    h("ol", {
      class: "confirmation-list",
      tabindex: 0,
      "aria-label": question,
    }, labels.map(label => h("li", label))),
  ]);
}
