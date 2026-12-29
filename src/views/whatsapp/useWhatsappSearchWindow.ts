import { computed, nextTick, onScopeDispose, ref, shallowRef, watch } from "vue";
import { whatsappService } from "@/services/whatsapp.service";
import type { WhatsappConversationDetail, WhatsappMessage } from "@/types/whatsapp";
import { maxSeq, mergeMessages, minSeq } from "./message-utils";

interface HistoryWindow {
  items: WhatsappMessage[];
  hasOlder: boolean;
  hasNewer: boolean;
}

// A direct jump may skip thousands of messages. Keep that window separate from
// the continuous live tail so background sync and read receipts retain their cursors.
export function useWhatsappSearchWindow(options: {
  thread: {
    detail: WhatsappConversationDetail;
    keyword?: string;
    messages: WhatsappMessage[];
    hasOlder: boolean;
    loadOlder: () => Promise<boolean>;
  };
  reveal: (id: string) => boolean;
  unavailable: () => void;
  failed: (cause: unknown) => void;
}) {
  const thread = options.thread;
  const history = shallowRef<HistoryWindow>();
  const selected = ref<string>();
  const busy = ref(false);
  let generation = 0;
  const matches = computed(() => thread.keyword ? thread.detail.searchMatches ?? [] : []);
  const index = computed(() => matches.value.findIndex(match => match.id === selected.value));
  const items = computed(() => history.value?.items ?? thread.messages);
  const hasOlder = computed(() => history.value?.hasOlder ?? thread.hasOlder);
  const hasNewer = computed(() => !!history.value?.hasNewer);

  function resetWindow() {
    generation++;
    busy.value = false;
    history.value = undefined;
  }

  async function select(position: number) {
    const target = matches.value[position];
    if (!target) return;
    const request = ++generation;
    selected.value = target.id;
    busy.value = true;
    try {
      if (thread.messages.some(message => message.id === target.id)) {
        history.value = undefined;
      } else if (!items.value.some(message => message.id === target.id)) {
        const id = thread.detail.id;
        const [before, fromTarget] = await Promise.all([
          whatsappService.messages(id, { page: 1, pageSize: 25, beforeSeq: target.seq }),
          whatsappService.messages(id, { page: 1, pageSize: 25, afterSeq: (BigInt(target.seq) - 1n).toString() }),
        ]);
        if (generation !== request) return;
        if (!fromTarget.list.some(message => message.id === target.id)) {
          options.unavailable();
          return;
        }
        history.value = {
          items: mergeMessages(before.list, fromTarget.list),
          hasOlder: before.total > before.list.length,
          hasNewer: fromTarget.total > fromTarget.list.length,
        };
      }
      await nextTick();
      if (request === generation && !options.reveal(target.id)) options.unavailable();
    } catch (cause) {
      if (request === generation) options.failed(cause);
    } finally {
      if (request === generation) busy.value = false;
    }
  }

  async function extend(older: boolean) {
    const current = history.value;
    if (!current) return older && thread.loadOlder();
    if (busy.value || !(older ? hasOlder.value : hasNewer.value)) return false;
    const cursor = older ? minSeq(current.items) : maxSeq(current.items);
    if (!cursor) return false;
    const request = ++generation;
    busy.value = true;
    try {
      const result = await whatsappService.messages(thread.detail.id, {
        page: 1, pageSize: 50, ...(older ? { beforeSeq: cursor } : { afterSeq: cursor }),
      });
      if (generation !== request) return false;
      history.value = {
        ...current,
        items: mergeMessages(current.items, result.list),
        [older ? "hasOlder" : "hasNewer"]: result.total > result.list.length,
      };
      return result.list.length > 0;
    } catch (cause) {
      if (generation === request) options.failed(cause);
      return false;
    } finally {
      if (generation === request) busy.value = false;
    }
  }

  watch([() => thread.keyword, matches, () => thread.messages.length > 0], ([term, hits, ready], previous) => {
    if (term !== previous[0] || index.value < 0) {
      resetWindow();
      selected.value = undefined;
      if (ready && hits.length) void select(0);
    }
  }, { immediate: true });
  onScopeDispose(resetWindow);

  return {
    items, matches, index, hasOlder, hasNewer,
    isHistory: computed(() => !!history.value),
    isBusy: computed(() => busy.value),
    select, resetWindow,
    loadOlder: () => extend(true),
    loadNewer: () => extend(false),
  };
}
