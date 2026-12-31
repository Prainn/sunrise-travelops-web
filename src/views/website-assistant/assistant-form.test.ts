import { describe, expect, it } from "vitest";
import type { AssistantFormDay, AssistantFormPreview, AssistantFormTask } from "@/types/website-assistant";
import { letterPreview, letterSources, locateLetter, sourceOffset, textareaOffset } from "./assistant-letter";
import { changeStatus, copyDayForChanges, formChanges, restoreChange, textDifference } from "./assistant-changes";
import { moveServiceToTransport, confirmLocalCar, dayTimeline, groupFormIssues, localCarCity, moveDayEvent, repeatedNights, stayProgress } from "./assistant-form";

function day(number: number, overnight: string): AssistantFormDay {
  return {
    number, overnight, depart: "成都", end: "重庆", via: [], guide: "英语", internal: "",
    hotels: [{ name: "江畔酒店", room: "双床房", tier: "B", breakfast: true }],
    transport: [
      { name: "高铁二等座", from: "成都", to: "重庆", mode: "hsr", order: 1, fee: "UNKNOWN", pickup: false, dropoff: false },
      { name: "接站", from: "重庆", to: "重庆", mode: "private_vehicle", order: 3, fee: "UNKNOWN", pickup: false, dropoff: false },
    ],
    visits: [
      { name: "人民公园", fee: "UNKNOWN", order: 2, show: false, manual: false, description: "" },
      { name: "洪崖洞", fee: "UNKNOWN", order: 4, show: false, manual: false, description: "" },
    ],
    services: [], meals: [],
  };
}

describe("核对询盘和行程", () => {
  it("同城专车须经计调确认才补齐起终点和顺序，异地、接送机和多段交通不提供这个选项", () => {
    const d = day(2, "成都");
    d.depart = "";
    d.end = "成都";
    expect(localCarCity(d)).toBeUndefined();
    d.transport = [{ ...d.transport[1]!, name: "上午从酒店出发，下午回酒店", from: "", to: "" }];
    expect(localCarCity(d)).toBe("成都");
    expect(d.depart).toBe("");
    const leg = d.transport[0]!;
    leg.pickup = true;
    expect(localCarCity(d)).toBeUndefined();
    leg.pickup = false;
    leg.from = "重庆";
    confirmLocalCar(d);
    expect(d.depart).toBe("");
    leg.from = "";
    confirmLocalCar(d);
    expect([d.depart, d.end, leg.from, leg.to]).toEqual(Array(4).fill("成都"));
    expect(dayTimeline(d)[0]?.item).toBe(leg);
    expect(localCarCity(d)).toBeUndefined();
  });

  it("住宿只统计匹配或已选的酒店。仅填了住宿城市、写错名字和不住宿分开计算", () => {
    const days = [day(1, "重庆"), day(2, "重庆"), day(3, "重庆"), day(4, "重庆")];
    days[0]!.hotels[0]!.name = "";
    days[1]!.hotels[0]!.breakfast = undefined;
    days[3]!.noStay = true;
    const plan = [{ dayNumber: 2, hotels: [{ nameZh: "江畔酒店", configHotelId: "id" }] }] as AssistantFormPreview["plan"]["days"];
    expect(stayProgress(days, plan)).toEqual({ count: 3, selected: 1 });
    days[0]!.hotels = [];
    days[2]!.hotels[0]!.refId = "manual";
    expect(stayProgress(days, plan)).toEqual({ count: 2, selected: 2 });
    expect(stayProgress(days.map(d => ({ ...d, hotels: [] })), plan)).toEqual({ count: 0, selected: 0 });
  });

  it("交通和景点使用同一顺序，移动和删除后能按当前下标修改", () => {
    const d = day(3, "重庆");
    const summary = () => dayTimeline(d).map(({ item }) => item.name);
    moveDayEvent(d, 1, 0);
    expect(summary()).toEqual(["人民公园", "高铁二等座", "接站", "洪崖洞"]);
    moveDayEvent(d, 3, 0);
    expect(summary()).toEqual(["洪崖洞", "人民公园", "高铁二等座", "接站"]);
    expect(d.visits.map(v => v.order)).toEqual([1, 2]);
    const event = dayTimeline(d)[0]!;
    d[event.type].splice(event.index, 1);
    moveDayEvent(d, 2, 1);
    expect(summary()).toEqual(["人民公园", "接站", "高铁二等座"]);
    expect(d.transport.map(v => v.order)).toEqual([2, 3]);
    moveDayEvent(d, 0, -1);
    expect(dayTimeline(d)[0]?.item.name).toBe("人民公园");
  });
  it("连住仅覆盖同一城市的相邻夜晚，遇到不住宿、缺日或换城市就停", () => {
    const d = day(1, "成都");
    const days = new Map([d,day(2, "成都"),day(3, "重庆"),day(4, "成都")].map(item => [item.number, item]));
    expect(repeatedNights(d, days)).toEqual([2]);
    expect(repeatedNights(d, days, ["2027-04-30", "2027-05-01", "2027-05-02"])).toEqual([2]);
    expect(repeatedNights(d, days, ["2027-05-03", "2027-05-06", "2027-05-07"])).toEqual([]);
    days.get(2)!.noStay = true;
    expect(repeatedNights(d, days)).toEqual([]);
    days.delete(2);
    expect(repeatedNights(d, days)).toEqual([]);
    days.set(2,day(2,"成都"));
    d.hotels=[];
    expect(repeatedNights(d, days)).toEqual([]);
  });
  it("合并跨日重复问题，保留同一天不同酒店和未定位的说明", () => {
    const issues = ["D1 请确认早餐","D2 请确认早餐","请说明住宿偏好"];
    const preview = {
      issues,
      locations: [
        {message: issues[0], field: "hotels", day: 1,index: 0},
        {message: issues[0], field: "hotels", day: 1,index: 1},
        {message: issues[1], field: "hotels", day: 2,index: 0},
      ],
    } as AssistantFormPreview;
    const groups = groupFormIssues(preview);
    expect(groups.map(g=>g.label)).toEqual(["请确认早餐","请说明住宿偏好"]);
    expect(groups[0]?.targets).toEqual(preview.locations);
    expect(groups[1]?.targets[0]?.field).toBe("note");
  });
});

describe("比较更正前后的已有值", () => {
  it("把空栏补填和新增的交通列出来，不为新段提供整组恢复", () => {
    const previous = day(2, "重庆");
    previous.guide = "";
    const next = structuredClone(previous);
    next.guide = "法语";
    next.transport.push({ ...previous.transport[1]!, name: "市内用车", order: 5 });
    const rows = formChanges({ days: [previous] }, { originalMessage: "来信", days: [next] });
    expect(rows.map(row => [row.field, row.index, row.kind])).toEqual([
      ["originalMessage", undefined, "added"], ["guide", undefined, "added"], ["transport", 2, "added"],
    ]);
    expect(rows[2]?.after).toEqual([next.transport[2]]);
    expect(restoreChange(rows[2]!, {}, next)).toBe(false);
    expect(next.transport).toHaveLength(3);
    expect(formChanges({}, { originalMessage: "", serviceDates: [], days: [] })).toEqual([]);
  });

  it("恢复名称与勾选互不影响，撤销恢复只改选中的值，新建的同名行不继承操作", () => {
    const previous = day(3, "重庆");
    previous.transport[1]!.pickup = true;
    const next = structuredClone(previous);
    Object.assign(next.transport[1]!, { name: "改名", pickup: false, fee: "INCLUDED" });
    const rows = formChanges({ days: [previous] }, { days: [next] });
    const name = rows.find(row => row.property === "name")!;
    const pickup = rows.find(row => row.property === "pickup")!;
    const draft = copyDayForChanges(next);
    const item = draft.transport[1]!;
    expect(rows[0]).toMatchObject({ kind: "cleared", property: "pickup" });
    expect(restoreChange(name, {}, draft)).toBe(true);
    expect(restoreChange(pickup, {}, draft)).toBe(true);
    expect(changeStatus(pickup, {}, draft)).toEqual({ state: "restored", value: true });
    expect(item).toMatchObject({ name: "接站", pickup: true, fee: "INCLUDED" });
    expect(restoreChange(name, {}, draft, true)).toBe(true);
    expect(item).toMatchObject({ name: "改名", pickup: true });
    item.name = "计调手填";
    expect(restoreChange(name, {}, draft)).toBe(false);
    expect(restoreChange(name, {}, draft, true)).toBe(false);
    draft.transport[1] = { ...next.transport[1]! };
    expect(restoreChange(pickup, {}, draft)).toBe(false);
  });

  it("历史手改过的同类明细按组展示，避免把删除第一段显示成第一段改名", () => {
    const previous = day(2, "重庆");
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

  it("显示明确取消的接送机和其他方式，只恢复选择的字段，保留同时改过的费用", () => {
    const previous = day(1, "重庆");
    previous.transport[1]!.pickup = true;
    const next = structuredClone(previous);
    Object.assign(next.transport[1]!, { pickup: false, mode: "other", fee: "SELF_PAY" });
    const rows = formChanges({ days: [previous] }, { days: [next] });
    expect(rows.filter(row => row.attention).map(row => row.property)).toEqual(["pickup", "mode"]);
    const draft = structuredClone(next);
    draft.transport[1]!.fee = "OPTIONAL";
    expect(changeStatus(rows[0]!, {}, draft).state).toBe("available");
    expect(restoreChange(rows[0]!, {}, draft)).toBe(true);
    expect(changeStatus(rows[0]!, {}, draft).state).toBe("restored");
    expect(changeStatus(rows[2]!, {}, draft).state).toBe("edited");
    expect(restoreChange(rows[1]!, {}, draft)).toBe(true);
    expect(draft.transport[1]).toEqual({ ...previous.transport[1], fee: "OPTIONAL" });
    expect(restoreChange(rows[2]!, {}, draft)).toBe(false);
    expect(next.transport[1]!.pickup).toBe(false);
  });

  it("按日期核对，能恢复清空的列表，不覆盖新增或调序后的手改项", () => {
    const previous = day(3, "重庆");
    const next = structuredClone(previous);
    next.visits = [];
    next.transport[0]!.mode = "other";
    const rows = formChanges({ days: [previous] }, { days: [day(1, "成都"), next] });
    const draft = structuredClone(next);
    draft.transport.reverse();
    expect(restoreChange(rows.find(row => row.property === "mode")!, {}, draft)).toBe(false);
    const visits = rows.find(row => row.field === "visits")!;
    expect(restoreChange(visits, {}, day(2, "重庆"))).toBe(false);
    expect(restoreChange(visits, {}, draft)).toBe(true);
    expect(draft.visits).toEqual(previous.visits);
    draft.visits[0]!.name = "手填";
    expect(restoreChange(visits, {}, draft)).toBe(false);
    expect(previous.visits[0]!.name).toBe("人民公园");
  });

  it("首轮没有差异，补充后可以单独恢复询盘中的已有值", () => {
    const draft = { title: "新行程", pax: 3 };
    expect(formChanges(undefined, draft)).toEqual([]);
    const rows = formChanges({ title: "原行程", pax: 2 }, draft);
    expect(restoreChange(rows.find(row => row.field === "pax")!, draft)).toBe(true);
    expect(draft).toEqual({ title: "新行程", pax: 2 });
  });

  it("由计调移动服务，不读名称推测城市、方式和接送机，不丢介绍或展示设置", () => {
    const draft = day(1, "重庆");
    draft.services = [
      { name: "机场接送", fee: "SELF_PAY", description: "", show: false, manual: false },
      { name: "专车", fee: "UNKNOWN", description: "保留介绍", show: false, manual: false },
      { name: "导览", fee: "INCLUDED", description: "", show: true, manual: true },
    ];
    expect(moveServiceToTransport(draft, 1)).toBe(false);
    expect(moveServiceToTransport(draft, 2)).toBe(false);
    expect(moveServiceToTransport(draft, 0)).toBe(true);
    expect(draft.transport.at(-1)).toEqual({
      name: "机场接送", from: "", to: "", mode: "other", order: 5, fee: "SELF_PAY", pickup: false, dropoff: false,
    });
    expect(draft.services.map(s => s.name)).toEqual(["专车", "导览"]);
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
