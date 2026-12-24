import { describe, expect, it, vi } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import InboxSearchText from "./index.vue";
import MailThreadList from "@/views/mail-inbox/MailThreadList.vue";
import MessageText from "@/views/whatsapp/components/MessageText.vue";
import ConversationList from "@/views/whatsapp/components/ConversationList.vue";
import type { WhatsappConversationItem } from "@/types/whatsapp";

vi.mock("@/views/whatsapp/drafts", () => ({ useWhatsappDrafts: () => ({ get: () => "local draft" }) }));
vi.mock("@/views/whatsapp/message-utils", () => ({ STATE_TAG_TYPES: { open: "success" } }));

function renderListApp(app: ReturnType<typeof createSSRApp>) {
  app.config.globalProperties.$t = (key: string) => key;
  app.component("ElTag", () => null);
  app.component("ElBadge", () => null);
  app.directive("loading", {});
  return renderToString(app);
}

const renderText = (text: string, keyword: string, preview = false) =>
  renderToString(h(InboxSearchText, { text, keyword, preview }));
const marked = (html: string) => Array.from(html.matchAll(/<mark[^>]*>(.*?)<\/mark>/gs), m => m[1]);

describe("inbox keyword highlighting", () => {
  it("preserves spelling, spacing and punctuation while matching literally", async () => {
    const text = "Hello, if you need help… HELLO, IF";
    expect(marked(await renderText(text, " hello, if "))).toEqual(["Hello, if", "HELLO, IF"]);
    expect(marked(await renderText(text, "   "))).toEqual([]);
    const literal = "丽江 50%_Off + (A.*)[?]\\";
    expect(marked(await renderText(literal, literal))).toEqual([literal]);
  });

  it("keeps literal HTML inert and clips only the preview, without splitting emoji", async () => {
    const text = "Long title 🌄1234567<img src=x>";
    const preview = await renderText(text, "<img", true);
    expect(preview).toContain("…🌄1234567");
    expect(marked(preview)).toEqual(["&lt;img"]);
    expect(preview).not.toContain("<img");
    expect(await renderText(text, "<img")).toContain("Long title");
    expect(await renderText(text, "", true)).toContain("Long title");
  });

  it("marks matches in formatted WhatsApp text and code", async () => {
    const html = await renderToString(h(MessageText, {
      text: "*Hello, if*\n```\nhello, IF\n```",
      keyword: "hello, if",
    }));
    expect(marked(html)).toEqual(["Hello, if", "hello, IF"]);
    expect(html).toContain("<strong>");
    expect(html).toContain("<code>");
  });

  it("shows the matching WhatsApp text ahead of a draft, then restores the draft", async () => {
    const item = {
      id: "chat", title: "Guest", ownerName: "Agent", ownerId: "1", state: "open",
      lastMessageText: "Something else", searchSnippet: "Hello, if you have any concerns",
    } as WhatsappConversationItem;
    const renderList = (keyword: string) => renderListApp(createSSRApp({
      render: () => h(ConversationList, { items: [item], keyword, selectedId: "", busy: false, loading: false,
        hasMore: false, loadingMore: false, error: "", loadMoreError: "" }),
    }));
    const result = await renderList("hello, if");
    expect(marked(result)).toEqual(["Hello, if"]);
    expect(result).not.toContain("local draft");
    const cleared = await renderList("");
    expect(cleared).toContain("local draft");
    expect(marked(cleared)).toEqual([]);
  });

  it("keeps the mail subject and shows a matching address, excerpt and owner only during search", async () => {
    const thread = {
      id: "1", subject: "Travel plan", mailbox: "office@example.test", customerEmail: "alice@example.test",
      customerName: "Guest", lastAt: "2026-12-23T08:00:00Z", unreadCount: 0, ownerId: "2",
      ownerName: "ALICE", inquiryId: null, sourceMessageId: null, archived: false, version: 1,
      searchSnippet: "…contact Alice tomorrow",
    };
    const renderList = (keyword: string) => renderListApp(createSSRApp({
      render: () => h(MailThreadList, { threads: [thread], keyword, showMailbox: false }),
    }));
    const result = await renderList("alice");
    expect(marked(result)).toEqual(["alice", "Alice", "ALICE"]);
    expect(result).toContain("Travel plan");
    const cleared = await renderList("");
    expect(marked(cleared)).toEqual([]);
    expect(cleared).not.toContain("…contact");
  });
});
