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
