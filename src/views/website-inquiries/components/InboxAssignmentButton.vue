<template>
  <el-tooltip
    :disabled="canAssign || !hint"
    :content="hint"
    :trigger="['hover', 'focus']"
    placement="top"
  >
    <span
      :class="['inline-flex', { 'cursor-not-allowed': !canAssign }]"
      :tabindex="!canAssign && hint ? 0 : undefined"
      :role="!canAssign && hint ? 'button' : undefined"
      :aria-disabled="!canAssign && hint ? 'true' : undefined"
      :aria-label="!canAssign && hint ? label : undefined"
      :aria-description="!canAssign && hint ? hint : undefined"
    >
      <el-button
        type="primary"
        :disabled="!canAssign"
        :class="{ 'pointer-events-none': !canAssign }"
        @click="emit('assign')"
      >
        {{ label }}
      </el-button>
    </span>
  </el-tooltip>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { MailDetail } from "@/types/mail";
import type { WhatsappConversationCapabilities } from "@/types/whatsapp";

const props = defineProps<{
  ownerId: string | null;
  canAssign: boolean;
  reason: MailDetail["assignmentBlockedReason"] | WhatsappConversationCapabilities["assignmentBlockedReason"];
}>();
const emit = defineEmits<{ assign: [] }>();
const { t } = useI18n();
const label = computed(() => t(props.ownerId ? "whatsapp.reassign" : "whatsapp.assign"));
const hint = computed(() => props.reason ? t(`inboxAssignment.${props.reason}`) : "");
</script>
