<template>
  <button
    type="button"
    class="inbox-thread-row"
    :aria-current="selected ? 'true' : undefined"
  >
    <NameAvatar v-if="title" :name="title" />
    <span class="flex flex-1 min-w-0 flex-col gap-1">
      <span class="flex items-center justify-between gap-[8px] leading-[20px]">
        <span class="min-w-0 truncate text-[14px] font-600" :title="titleHint || title">
          <InboxSearchText :text="title" :keyword="keyword" preview />
        </span>
        <span class="flex shrink-0 items-center gap-[6px]">
          <time
            v-if="time"
            class="text-[12px] text-muted"
            :datetime="time"
            :title="fullTime"
          >
            {{ shortTime }}
          </time>
          <el-badge v-if="unread" :value="unread" :max="99" />
        </span>
      </span>
      <span v-if="matchedContact" class="truncate text-[12px] text-muted" :title="matchedContact">
        <InboxSearchText :text="matchedContact" :keyword="keyword" preview />
      </span>
      <span class="line-clamp-2 break-words text-[13px] leading-[20px]"><slot /></span>
      <span class="flex items-center justify-between gap-[8px] text-[12px]">
        <span v-if="owner" class="min-w-0 truncate text-muted">
          <InboxSearchText :text="owner" :keyword="keyword" preview />
        </span>
        <el-tag v-else-if="unassigned" type="warning" size="small">{{ $t("whatsapp.views.unassigned") }}</el-tag>
        <span v-if="$slots.status" class="ml-auto"><slot name="status" /></span>
      </span>
      <span v-if="mailbox" class="truncate text-[12px] text-muted">{{ mailbox }}</span>
    </span>
  </button>
</template>

<script setup lang="ts">
import InboxSearchText from "@/components/InboxSearchText/index.vue";
import { inboxPattern } from "@/components/InboxSearchText/matches";
import NameAvatar from "@/components/NameAvatar/index.vue";
import { computed } from "vue";
import { formatDateTime, formatShanghaiDateTime } from "@/utils/format";

const props = defineProps<{
  title: string;
  keyword?: string;
  contacts?: (string | null)[];
  titleHint?: string;
  time?: string | null;
  unread?: number;
  owner?: string | null;
  unassigned: boolean;
  selected: boolean;
  mailbox?: string;
  shanghaiTime?: boolean;
}>();

const matchedContact = computed(() => {
  const pattern = inboxPattern(props.keyword);
  if (!pattern || props.title.search(pattern) >= 0) return;
  return props.contacts?.find(value => value && value.search(pattern) >= 0);
});

const fullTime = computed(() => (props.shanghaiTime ? formatShanghaiDateTime : formatDateTime)(props.time));
const shortTime = computed(() => {
  const now = (props.shanghaiTime ? formatShanghaiDateTime : formatDateTime)(new Date());
  const value = fullTime.value;
  if (now.slice(0, 10) === value.slice(0, 10)) return value.slice(11);
  return now.slice(0, 4) === value.slice(0, 4) ? value.slice(5, 10) : value.slice(0, 10);
});
</script>

<style scoped lang="scss">
.inbox-thread-row {
  @apply 'relative flex w-full cursor-pointer items-start gap-3 text-left';
  padding: 13px 10px;
  font-family: inherit;
  color: var(--el-text-color-primary);
  background: transparent;
  border: 0;
  border-block-end: 1px solid var(--el-border-color-lighter);
  &:hover { background: var(--el-fill-color-light); }
  &[aria-current="true"] {
    border-radius: var(--custom-radius);
    background: var(--el-color-primary-light-9);

    &::before {
      content: "";
      position: absolute;
      inset: 10px auto 10px 0;
      width: 3px;
      background: var(--el-color-primary);
      border-radius: 2px;
    }

    .line-clamp-2 { color: var(--el-color-primary); }
  }
  &:focus-visible { outline: 2px solid var(--el-color-primary); outline-offset: -2px; }
}
</style>
