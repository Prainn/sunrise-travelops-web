<template>
  <div lang="en" class="flex max-w-full items-stretch bg-white font-serif text-[#111111] leading-normal">
    <div class="flex shrink-0 items-center border-r border-r-solid border-[#997b3a] pr-[14px]">
      <img
        :src="card.logoUrl"
        :alt="card.brand"
        width="100"
        class="block w-[100px] max-w-none h-auto sm:w-[90px]"
      >
    </div>
    <div class="min-w-0 pl-[16px] [overflow-wrap:anywhere]">
      <div class="text-[26px] leading-[1.1] font-bold">
        {{ card.name }}
      </div>
      <div class="mt-[4px] text-[16px] text-[#1e1e1e]">
        {{ card.role }} <span aria-hidden="true" class="inline-block mx-1 align-middle rounded-full size-[3px] bg-current" /> <strong class="text-[#1a1210]">{{ card.brand }}</strong>
      </div>
      <div class="mt-[3px] text-[14px] text-[#262626]">
        {{ card.description }}
      </div>
      <div class="mt-[8px] flex flex-col items-start sm:flex-row sm:flex-wrap sm:items-center text-[13px] font-sans leading-[1.5]">
        <template v-for="(contact, index) in card.contacts" :key="contact.href">
          <span v-if="index" aria-hidden="true" class="hidden sm:block mx-1 rounded-full size-[3px] bg-[#c7b692]" />
          <a
            :href="contact.href"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex max-w-full items-center align-middle gap-1 text-[#111111] no-underline hover:underline"
          >
            <img
              :src="contact.iconUrl"
              alt=""
              width="14"
              height="14"
              class="block shrink-0"
            >
            <span>{{ contact.label }}</span>
          </a>
        </template>
      </div>
      <div class="mt-[6px] border-t border-t-solid border-[#e3dac8] pt-[5px] text-[11px] text-[#4d4036]">
        {{ card.footer }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { MailSignatureCard } from "@/types/mail";

defineProps<{ card: MailSignatureCard }>();
</script>
