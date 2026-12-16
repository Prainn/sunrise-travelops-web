import { ref, shallowRef } from "vue";
import { ApiError } from "@/api/request";
import { websiteErrorMessage } from "@/services/website.service";
import type { IntegrationRuntime, IntegrationRuntimeInput, MailRuntime, MailRuntimeInput } from "@/types/integration";

export type RuntimeSwitch = "inbound" | "outbound" | "sentSync";

export type RuntimeUpdater =
  | { whatsapp: (input: IntegrationRuntimeInput) => Promise<IntegrationRuntime> }
  | { mail: (input: MailRuntimeInput) => Promise<MailRuntime> };

export type RuntimeSaveResult =
  | { kind: "saved" | "skipped" }
  | { kind: "conflict" }
  | { kind: "failed"; message: string };

/**
 * 接入状态页每次只提交一个开关和当前版本，保存中不允许并发操作。
 * 不做乐观更新，失败时界面保持上次已知状态；409 由调用方重新读取接入状态。
 *
 * @param reload - 重新读取接入状态并回填 runtime。
 * @param update - 当前渠道保存开关的接口。
 * @returns 开关状态与操作。
 */
export function useRuntimeSwitches(
  reload: () => Promise<unknown>,
  update: RuntimeUpdater,
) {
  const runtime = shallowRef<IntegrationRuntime | MailRuntime | null>(null);
  const fields: RuntimeSwitch[] = "whatsapp" in update ? ["inbound", "outbound"] : ["inbound", "sentSync", "outbound"];
  const saving = ref<RuntimeSwitch | null>(null);

  /** 以服务端最新返回回填；缺少 runtime 或读取失败时为 null，开关全部禁用。 */
  function sync(next: IntegrationRuntime | MailRuntime | null | undefined) {
    runtime.value = next ?? null;
  }

  function isAvailable(field: RuntimeSwitch) {
    const current = runtime.value;
    if (!current) return false;
    if (field === "sentSync") return "mail" in update && "sentSyncAvailable" in current && current.sentSyncAvailable;
    return field === "inbound" ? current.inboundAvailable : current.outboundAvailable;
  }

  async function toggle(field: RuntimeSwitch, enabled: boolean): Promise<RuntimeSaveResult> {
    const current = runtime.value;
    if (!current || saving.value || !isAvailable(field)) return { kind: "skipped" };
    saving.value = field;
    try {
      const { version } = current;
      if (field === "sentSync") {
        if (!("mail" in update)) return { kind: "skipped" };
        runtime.value = await update.mail({ version, sentSyncEnabled: enabled });
      } else {
        const save = "mail" in update ? update.mail : update.whatsapp;
        runtime.value = await save(field === "inbound" ? { version, inboundEnabled: enabled } : { version, outboundEnabled: enabled });
      }
      return { kind: "saved" };
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) {
        await reload().catch(() => undefined);
        return { kind: "conflict" };
      }
      return { kind: "failed", message: websiteErrorMessage(cause) };
    } finally {
      saving.value = null;
    }
  }

  return { runtime, fields, saving, sync, isAvailable, toggle };
}
