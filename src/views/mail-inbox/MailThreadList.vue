<template>
  <ul class="m-0 list-none px-[12px] py-0" role="list" :aria-label="$t('mail.threadList')">
    <li v-for="thread in threads" :key="thread.id">
      <InboxThreadRow
        :selected="thread.id === selected"
        :title="thread.customerName || thread.customerEmail || $t('mail.states.draft')"
        :title-hint="thread.customerEmail"
        :keyword="keyword"
        :contacts="[thread.customerEmail]"
        :time="thread.lastAt"
        shanghai-time
        :unread="thread.unreadCount"
        :owner="thread.ownerName"
        :unassigned="!thread.ownerId"
        :mailbox="showMailbox ? thread.mailbox : undefined"
        @click="emit('select', thread.id)"
      >
        <span :class="{ 'block truncate': keyword && thread.searchSnippet }" :title="thread.subject">
          <InboxSearchText
            v-if="thread.subject"
            :text="thread.subject"
            :keyword="keyword"
            preview
          />
          <template v-else>{{ $t("mail.noSubject") }}</template>
        </span>
        <InboxSearchText v-if="keyword && thread.searchSnippet" :text="thread.searchSnippet" :keyword="keyword" />
      </InboxThreadRow>
    </li>
  </ul>
</template>

<script setup lang="ts">
import InboxSearchText from "@/components/InboxSearchText/index.vue";
import InboxThreadRow from "@/views/website-inquiries/components/InboxThreadRow.vue";
import type { MailThread } from "@/types/mail";

defineProps<{ threads: MailThread[]; keyword?: string; selected?: string; showMailbox: boolean }>();
const emit = defineEmits<{ select: [id: string] }>();
</script>
