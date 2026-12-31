import { afterEach, describe, expect, it, vi } from "vitest";
import { useOpenInNewTab } from "./useOpenInNewTab";

vi.mock("@/utils/user-interaction", () => ({ isUserInput: () => false }));
vi.mock("@/utils/client-operation-log", () => ({recordClientOperation:vi.fn(),resolveClientPage:vi.fn()}));
vi.mock("vue-router", () => ({ useRouter: () => ({ resolve: (href: string) => ({ href }) }) }));

describe("从助手打开保存记录", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("双击或重复打开同一草稿只聚焦，不刷新编辑页；跳走或关掉后可再打开", () => {
    const opened = {closed:false,location:{href:"about:blank"},focus:vi.fn()};
    const open=vi.fn(()=>opened);
    vi.stubGlobal("window",{open,location:{href:"http://localhost:3012/website-inquiries"}});
    const go=useOpenInNewTab();
    const href="/inquiries/1/itineraries?module=website&itineraryId=1";
    go(href,{reuse:true});
    go(href,{reuse:true});
    opened.location.href="http://localhost:3012"+href;
    go(href,{reuse:true});
    expect(open).toHaveBeenCalledTimes(1);
    expect(opened.focus).toHaveBeenCalledTimes(2);
    opened.location.href="http://localhost:3012/dashboard";
    go(href,{reuse:true});
    expect(open).toHaveBeenCalledTimes(2);
    opened.closed=true;
    go(href,{reuse:true});
    expect(open).toHaveBeenCalledTimes(3);
  });
  it("不接管已跳到其他域的标签页，不改变普通业务跳转", () => {
    const opened={closed:false,get location():never {throw new Error("cross-origin");}};
    const open=vi.fn(()=>opened);
    vi.stubGlobal("window",{open,location:{href:"http://localhost:3012/"}});
    const go=useOpenInNewTab();
    go("/website-inquiries",{reuse:true});
    go("/website-inquiries",{reuse:true});
    go("/website-inquiries");
    expect(open).toHaveBeenCalledTimes(3);
  });
});
