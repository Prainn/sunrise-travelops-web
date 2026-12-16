import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/request";
import { useRuntimeSwitches } from "@/composables/useRuntimeSwitches";
import type { MailRuntime } from "@/types/integration";

vi.mock("@/lang/utils", () => ({ translate: (key: string) => key, translateIfExists: () => undefined }));

const initial: MailRuntime = {
  environment: "dev",
  version: 2,
  inboundAvailable: true,
  outboundAvailable: true,
  sentSyncAvailable: true,
  inboundEnabled: false,
  outboundEnabled: true,
  sentSyncEnabled: false,
};

describe("邮件接入状态", () => {
  it("已发送同步单独保存，保存中禁止改动其他开关", async () => {
    const saved = { ...initial, sentSyncEnabled: true, version: 3 };
    const mail = vi.fn().mockResolvedValue(saved);
    const switches = useRuntimeSwitches(vi.fn(), { mail });
    switches.sync(initial);
    expect(switches.fields).toEqual(["inbound", "sentSync", "outbound"]);
    const saving = switches.toggle("sentSync", true);
    expect(switches.runtime.value).toEqual(initial);
    expect((await switches.toggle("outbound", false)).kind).toBe("skipped");
    expect((await saving).kind).toBe("saved");
    expect(mail).toHaveBeenCalledExactlyOnceWith({ version: 2, sentSyncEnabled: true });
    expect(switches.runtime.value).toEqual(saved);
  });

  it("不可用时不提交，版本冲突后重读全部开关", async () => {
    const mail = vi.fn().mockRejectedValue(new ApiError("conflict", { code: "CONFLICT", status: 409 }));
    const latest = { ...initial, version: 4, outboundEnabled: false, sentSyncEnabled: true };
    const reload = vi.fn(async () => switches.sync(latest));
    const switches = useRuntimeSwitches(reload, { mail });
    switches.sync({ ...initial, sentSyncAvailable: false });
    expect((await switches.toggle("sentSync", true)).kind).toBe("skipped");
    expect(mail).not.toHaveBeenCalled();
    switches.sync(initial);
    expect((await switches.toggle("sentSync", true)).kind).toBe("conflict");
    expect(switches.runtime.value).toEqual(latest);
  });
});
