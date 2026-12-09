<template>
  <div lang="en" class="flex max-w-full items-stretch bg-white font-serif text-[#17120e] leading-normal">
    <div class="flex shrink-0 items-center border-r-2 border-r-solid border-[#a47635] pr-[14px]">
      <img
        :src="logo"
        :alt="card.brand"
        width="100"
        class="block w-[100px] max-w-none h-auto sm:w-[90px]"
      >
    </div>
    <div class="min-w-0 pl-[16px] [overflow-wrap:anywhere]">
      <div class="text-[26px] leading-[1.1] font-bold">
        {{ card.name }}
      </div>
      <div class="mt-[4px] text-[16px]">
        {{ card.role }} <span aria-hidden="true" class="inline-block mx-1 align-middle rounded-full size-[3px] bg-current" /> <strong>{{ card.brand }}</strong>
      </div>
      <div class="mt-[3px] text-[14px]">
        {{ card.description }}
      </div>
      <div class="mt-[8px] text-[13px] font-sans leading-[1.5]">
        <template v-for="(contact, index) in card.contacts" :key="contact.href">
          <span v-if="index" aria-hidden="true" class="inline-block mx-1 align-middle rounded-full size-[3px] bg-[#b09369]" />
          <a
            :href="contact.href"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-block text-inherit no-underline hover:underline"
          >
            <img
              :src="contactIcons[contact.icon]"
              alt=""
              width="14"
              height="14"
              class="inline-block align-middle"
            > {{ contact.label }}
          </a>
        </template>
      </div>
      <div class="mt-[6px] border-t border-t-solid border-[#decca9] pt-[5px] text-[11px] text-[#513f2b]">
        {{ card.footer }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { MailSignatureCard } from "@/types/mail";
import logo from "@/assets/images/lynxtour-signature.png";

import whatsapp from "@/assets/images/lynxtour-whatsapp.png";
import email from "@/assets/images/lynxtour-email.png";
import website from "@/assets/images/lynxtour-website.png";

defineProps<{ card: MailSignatureCard }>();
const contactIcons = { whatsapp, email, website };
</script>
