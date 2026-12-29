<template>
  <div class="layout-wrapper">
    <LeftLayout />
    <AssistantFloatingWidget />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from "vue";
import { useMailUnreadStore } from "@/stores/mail-unread";
import { useWhatsappNotificationsStore } from "@/stores/whatsapp-notifications";
import AssistantFloatingWidget from "@/views/website-assistant/AssistantFloatingWidget.vue";
import { useLayoutDevice } from "./composables/useLayoutDevice";
import LeftLayout from "./modes/LeftLayout.vue";

useLayoutDevice();
const notifications = useWhatsappNotificationsStore();
const mailUnread = useMailUnreadStore();
onMounted(mailUnread.start);
onUnmounted(mailUnread.stop);
onMounted(notifications.start);
onUnmounted(notifications.stop);
</script>

<style lang="scss" scoped>
.layout-wrapper {
  @apply 'w-full h-full';
}
</style>
