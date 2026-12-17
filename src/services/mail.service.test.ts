import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/request", () => ({
  LONG_REQUEST_TIMEOUT_MS: 60_000,
  request: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn(), getBlob: vi.fn() },
}));

import { request } from "@/api/request";
import { mailService } from "./mail.service";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("mailService archive APIs", () => {
  it("forwards archiveStatus along with mailbox, keyword, view, and pagination to GET /mail/threads", async () => {
    vi.mocked(request.get).mockResolvedValueOnce({ list: [], total: 0, page: 2, pageSize: 20 });

    await mailService.list({
      page: 2,
      pageSize: 20,
      mailbox: "biz@lynxtour.cn",
      keyword: "Alice",
      view: "mine",
      archiveStatus: "archived",
    });

    expect(request.get).toHaveBeenCalledWith("/mail/threads", {
      params: {
        page: 2,
        pageSize: 20,
        mailbox: "biz@lynxtour.cn",
        keyword: "Alice",
        view: "mine",
        archiveStatus: "archived",
      },
      cache: "no-store",
    });
  });

  it("sends user-action PUT /mail/threads/:id/archive for archiving and restoring", async () => {
    vi.mocked(request.put)
      .mockResolvedValueOnce({ id: "thread/1", archived: true, version: 3 })
      .mockResolvedValueOnce({ id: "thread-2", archived: false, version: 5 });

    const archived = await mailService.setArchived("thread/1", { version: 2, archived: true });
    const restored = await mailService.setArchived("thread-2", { version: 4, archived: false });

    expect(archived).toEqual({ id: "thread/1", archived: true, version: 3 });
    expect(restored).toEqual({ id: "thread-2", archived: false, version: 5 });
    expect(request.put).toHaveBeenNthCalledWith(
      1,
      "/mail/threads/thread%2F1/archive",
      { version: 2, archived: true },
      { userAction: true },
    );
    expect(request.put).toHaveBeenNthCalledWith(
      2,
      "/mail/threads/thread-2/archive",
      { version: 4, archived: false },
      { userAction: true },
    );
  });
});

describe("mailService blacklist APIs", () => {
  it("calls POST /mail/threads/:id/messages/:source/block with version and sender", async () => {
    vi.mocked(request.post).mockResolvedValueOnce({
      id: "bl-1",
      threadId: "thread/1",
      mailbox: "biz@lynxtour.cn",
      sender: "spam@example.com",
    });

    const result = await mailService.blockSender("thread/1", "msg/2", {
      version: 5,
      sender: "spam@example.com",
    });

    expect(result.id).toBe("bl-1");
    expect(request.post).toHaveBeenCalledWith(
      "/mail/threads/thread%2F1/messages/msg%2F2/block",
      { version: 5, sender: "spam@example.com" },
      { userAction: true },
    );
  });

  it("queries GET /mail/blacklist by mailbox and pagination and deletes without body", async () => {
    vi.mocked(request.get).mockResolvedValueOnce({
      list: [{ id: "bl-1", sender: "spam@example.com", blockedAt: "2026-12-17T02:00:00Z" }],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    vi.mocked(request.delete).mockResolvedValueOnce({ id: "bl-1" });

    await mailService.blacklist({ mailbox: "biz@lynxtour.cn", page: 1, pageSize: 20 });
    await mailService.removeBlacklist("bl/1");

    expect(request.get).toHaveBeenCalledWith("/mail/blacklist", {
      params: { mailbox: "biz@lynxtour.cn", page: 1, pageSize: 20 },
      cache: "no-store",
    });
    expect(request.delete).toHaveBeenCalledWith("/mail/blacklist/bl%2F1", { userAction: true });
  });
});
