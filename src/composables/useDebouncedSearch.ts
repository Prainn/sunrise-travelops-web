import { getCurrentInstance, onActivated, onDeactivated, onScopeDispose, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";

/** 文本输入共用一个计时器。切离页面时暂停，返回时若列表已刷新则无需补查。 */
export function useDebouncedSearch(options: {
  search: () => void;
  onInput: () => void;
  active?: () => boolean;
}) {
  let pending = false;
  let deactivated = false;
  const request = useDebounceFn(() => {
    pending = false;
    options.search();
  }, 300);

  function schedule() {
    options.onInput();
    pending = true;
    updateTimer();
  }

  function cancel() {
    pending = false;
    request.cancel();
  }

  function updateTimer() {
    if (deactivated || options.active?.() === false) request.cancel();
    else if (pending) void request();
  }

  if (options.active) watch(options.active, updateTimer, { flush: "sync" });
  if (getCurrentInstance()) {
    onDeactivated(() => {
      deactivated = true;
      updateTimer();
    });
    onActivated(() => {
      deactivated = false;
      updateTimer();
    });
  }
  onScopeDispose(cancel);

  return { schedule, cancel, isPending: () => pending };
}
