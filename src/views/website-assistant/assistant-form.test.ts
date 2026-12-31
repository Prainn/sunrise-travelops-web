import { describe, expect, it } from "vitest";
import type { AssistantFormDay, AssistantFormPreview, AssistantFormTask } from "@/types/website-assistant";
import { letterPreview, letterSources, locateLetter, sourceOffset, textareaOffset } from "./assistant-letter";
import { changeStatus, formChanges, restoreChange, textDifference } from "./assistant-changes";
import { acquisitionSourceLocked, cityFields, cityRoute, emptyDay, groupFormIssues } from "./assistant-form";

function day(number: number, overnight: string): AssistantFormDay {
  return { number, overnight, depart: "成都", end: "重庆", via: [] };
}

describe("核对询盘和每日城市", () => {
  it("空白日、同城、起止未定及多段路线有不同的显示", () => {
    expect(cityRoute(emptyDay(2), "待定")).toBe("");
    expect(cityRoute({ ...emptyDay(2), via: [""] }, "待定")).toBe("");
    expect(cityRoute({ ...day(3, ""), end: "成都" }, "待定")).toBe("成都");
    expect(cityRoute({ ...day(1, ""), depart: "" }, "待定")).toBe("待定 → 重庆");
    expect(cityRoute({ ...day(1, ""), via: ["乐山","宜宾"], end: "成都" }, "待定")).toBe("成都 → 乐山 → 宜宾 → 成都");
  });

  it("编辑时只复制城市，不修改原有预览或带入历史明细", () => {
    const previous = { ...day(2, "重庆"), via: ["遂宁"], guide: "英语", transport: [{ name: "专车" }] };
    const typed = cityFields(previous);
    expect(typed).toEqual({ ...day(2, "重庆"), via: ["遂宁"] });
    typed.via.pop();
    expect(previous.via).toEqual(["遂宁"]);
  });

  it("合并跨日重复问题，保留同一天不同途经城市和未定位的说明", () => {
    const issues = ["D1 请核对途经城市","D2 请核对途经城市","请说明服务日期"];
    const preview = {
      issues,
      locations: [
        {message: issues[0], field: "via", day: 1,index: 0},
        {message: issues[0], field: "via", day: 1,index: 1},
        {message: issues[1], field: "via", day: 2,index: 0},
      ],
    } as AssistantFormPreview;
    const groups = groupFormIssues(preview);
    expect(groups.map(g=>g.label)).toEqual(["请核对途经城市","请说明服务日期"]);
    expect(groups[0]?.targets).toEqual(preview.locations);
    expect(groups[1]?.targets[0]?.field).toBe("note");
  });
});

describe("比较更正前后的已有值", () => {
  it("恢复途经城市或撤销恢复都不影响同一天的其他手改，之后手改优先", () => {
    const previous = { ...day(2, "重庆"), via: ["遂宁"] };
    const next = { ...day(2, "成都"), end: "成都" };
    const rows = formChanges({ days: [previous] }, { days: [next] });
    expect(rows).toHaveLength(3);
    const via = rows.find(row => row.field === "via")!;
    expect(via).toMatchObject({ day: 2, kind: "cleared", attention: true });
    const copy = cityFields(next);
    copy.overnight = "乐山";
    expect(restoreChange(via, {}, copy)).toBe(true);
    expect(changeStatus(via, {}, copy).state).toBe("restored");
    expect(copy.via).toEqual(["遂宁"]);
    expect(copy.overnight).toBe("乐山");
    expect(restoreChange(via, {}, copy, true)).toBe(true);
    copy.via = ["宜宾"];
    expect(changeStatus(via, {}, copy).state).toBe("edited");
    expect(restoreChange(via, {}, copy)).toBe(false);
    expect(restoreChange(via, {}, day(1, ""))).toBe(false);
  });

  it("旧录入记录仍按组显示手改和删除的明细", () => {
    const previous = { ...day(2, "重庆"), transport: [{ name: "专车" }, { name: "高铁" }] };
    const next = structuredClone(previous);
    next.transport.shift();
    const rows = formChanges({ days: [previous] }, { days: [next] }, [next]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ field: "transport", before: previous.transport, after: next.transport });
  });

  it("邮件只改最后一行时，折叠内容能看到邮件末尾，展开后原文逐字一致", () => {
    const a = "🚆 Please keep the morning free. ".repeat(14);
    const b = a + "\nclient@example.test";
    const compact = textDifference(a, b, true);
    expect(compact[0]?.head.startsWith("…")).toBe(true);
    expect(compact[1]?.change).toBe("\nclient@example.test");
    const before = "约定🚄到达\n  original";
    const after = "约定🚆到达\n  original";
    expect(textDifference(before, after, false).map(x => x.change)).toEqual(["🚄", "🚆"]);
    for (const [oldText, newText] of [[a,b],[before,after], [b,""],["","已补填"]] as const) {
      const full = textDifference(oldText, newText, false);
      expect(full.map(({ head, change, tail }) => head + change + tail)).toEqual([oldText, newText]);
    }
  });

  it("首轮没有差异，补充后可以单独恢复询盘中的已有值", () => {
    const draft = { title: "新行程", pax: 3 };
    expect(formChanges(undefined, draft)).toEqual([]);
    const rows = formChanges({ title: "原行程", pax: 2 }, draft);
    expect(restoreChange(rows.find(row => row.field === "pax")!, draft)).toBe(true);
    expect(draft).toEqual({ title: "新行程", pax: 2 });
  });

});

describe("从本人消息摘录客户原话", () => {
  it("按原消息编号对照，跳过助手回复，追加行程不能替换原询盘", () => {
    const payload = {
      start: { requestId: "one", sessionId: "test", messages: [
        { turnId: "one", role: "user" }, { turnId: "one", role: "assistant" }, { turnId: "two", role: "user" },
      ] },
      original: ["客户来信", "请补充邮箱", "  Hello\r\nthere  "],
      letterOptions: [
        { id: 2, start: 0, end: 3 }, { id: 3, start: 2, end: 7 }, { id: 3, start: 2, end: 100 },
      ],
      fields: {}, preview: {} as AssistantFormPreview, corrections: [], requests: [],
    } satisfies NonNullable<AssistantFormTask["payload"]>;
    const sources = letterSources(payload);
    expect(sources.map(s => s.id)).toEqual([1, 3]);
    expect(sources[1]?.excerpts).toEqual([{ id: 3, start: 2, end: 7 }]);
    expect(letterSources({ ...payload, start: { ...payload.start, inquiryId: "existing" } })).toEqual([]);
    expect(letterSources(null)).toEqual([]);
  });

  it("定位原信和选取范围时保留换行、空行、重复文字与多字节字符", () => {
    const full = "给同事的说明\r\n🚄 旅客\r\n\r\nHi,\r\nHi,\r\n\r\n客户署名\r\nclient@example.test";
    const selected = "🚄 旅客\r\n\r\nHi,\r\nHi,\r\n\r\n客户署名";
    const pos = locateLetter(full, selected)!;
    const normalized = full.replaceAll("\r\n", "\n");
    const start = normalized.indexOf("🚄");
    const end = normalized.indexOf("\nclient");
    expect(textareaOffset(full, pos.start)).toBe(start);
    expect(textareaOffset(full, pos.end)).toBe(end);
    expect(full.slice(sourceOffset(full, start), sourceOffset(full, end))).toBe(selected);
    expect(locateLetter(full, "Hi,")).toBeUndefined();
    expect(locateLetter(full, "")).toBeUndefined();
    expect(locateLetter(full, "new")).toBeUndefined();
    expect(letterPreview("🚄abcdef🚄", 4)).toBe("🚄a…f🚄");
  });
});

describe("工作台来源", () => {
  it("引导录入只锁定工作台已有的追踪值", () => {
    const source = { channel: "whatsapp" as const, id: "conversation", version: 1 };
    expect(acquisitionSourceLocked({ guided: true, source }, "官网活动")).toBe(true);
    expect(acquisitionSourceLocked({ guided: true, source }, "")).toBe(false);
    expect(acquisitionSourceLocked({ guided: true, source: { channel: "mail", id: "t", messageId: "m", version: 1 } })).toBe(false);
    expect(acquisitionSourceLocked({ source })).toBe(true);
    expect(acquisitionSourceLocked({ guided: true })).toBe(false);
  });
});
