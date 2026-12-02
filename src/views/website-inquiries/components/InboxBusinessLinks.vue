<template>
  <h4 class="mt-[16px] mb-[8px] text-[14px] text-strong font-600">
    {{ $t("whatsapp.business") }}
  </h4>
  <el-descriptions :column="1" size="small" border>
    <el-descriptions-item :label="$t('whatsapp.inquiry')">
      <div class="flex flex-wrap items-center gap-x-[8px] gap-y-[4px]">
        <el-button
          v-if="inquiryId && canOpenInquiry"
          link
          size="small"
          type="primary"
          @click="emit('view-inquiry', inquiryId)"
        >
          {{ inquiryCode || $t("whatsapp.viewInquiry") }}
        </el-button>
        <span v-else-if="inquiryId && canViewInquiry && inquiryCode">{{ inquiryCode }}</span>
        <span v-else-if="inquiryId">{{ $t("whatsapp.inquiryLinked") }}</span>
        <template v-else>
          <span>{{ $t("whatsapp.noInquiry") }}</span>
          <el-button
            v-if="mayCreateInquiry"
            link
            size="small"
            type="primary"
            :disabled="!canCreateInquiry"
            :loading="busy"
            @click="emit('create-inquiry')"
          >
            {{ $t("websiteInquiry.log.actions.inquiry_created") }}
          </el-button>
          <el-button
            v-if="canLinkInquiry"
            link
            size="small"
            type="primary"
            :disabled="busy"
            @click="emit('link-inquiry')"
          >
            {{ $t("inboxBusinessLink.linkExistingInquiry") }}
          </el-button>
          <div v-if="mayCreateInquiry && needsOwner" class="w-full text-[var(--el-color-warning)]">
            {{ $t("whatsapp.assignBeforeInquiry") }}
          </div>
        </template>
      </div>
    </el-descriptions-item>
    <el-descriptions-item :label="$t('whatsapp.ledger')">
      <div class="flex flex-wrap items-center gap-x-[8px] gap-y-[4px]">
        <span v-if="!canViewLedger" class="text-muted">
          {{ $t("inboxBusinessLink.noLedgerPermission") }}
        </span>
        <el-button
          v-else-if="visibleLedger && canOpenLedger"
          link
          size="small"
          type="primary"
          @click="emit('view-ledger', visibleLedger.orderNo)"
        >
          {{ visibleLedger.orderNo }}
        </el-button>
        <span v-else-if="visibleLedger">{{ visibleLedger.orderNo }}</span>
        <template v-else>
          <span>{{ $t("whatsapp.noLedger") }}</span>
          <el-button
            v-if="canOpenLedger && mayCreateLedger"
            link
            size="small"
            type="primary"
            :disabled="!inquiryId || !canCreateLedger"
            @click="inquiryId && emit('create-ledger', inquiryId)"
          >
            {{ $t("whatsapp.createLedger") }}
          </el-button>
          <el-button
            v-if="canLinkLedger"
            link
            size="small"
            type="primary"
            :disabled="busy"
            @click="emit('link-ledger')"
          >
            {{ $t("inboxBusinessLink.linkExistingLedger") }}
          </el-button>
        </template>
      </div>
    </el-descriptions-item>
  </el-descriptions>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useUserStore } from "@/stores/user";
import { hasUserPermission } from "@/utils/permission";

const props = defineProps<{
  mayCreateInquiry: boolean;
  inquiryId: string | null;
  inquiryCode?: string | null;
  ledger: { orderNo: string } | null;
  canCreateInquiry: boolean;
  canLinkInquiry?: boolean;
  canViewInquiry: boolean;
  canCreateLedger: boolean;
  canLinkLedger?: boolean;
  needsOwner: boolean;
  busy: boolean;
}>();

const emit = defineEmits<{
  "create-inquiry": [];
  "link-inquiry": [];
  "view-inquiry": [id: string];
  "create-ledger": [id: string];
  "link-ledger": [];
  "view-ledger": [orderNo: string];
}>();

const user = useUserStore();
const canViewLedger = computed(() => hasUserPermission(user.userInfo, "ledger:direct:list"));
const visibleLedger = computed(() => (canViewLedger.value ? props.ledger : null));
const canOpenInquiry = computed(
  () => props.canViewInquiry && Boolean(user.userInfo.allowedRoutes?.includes("WebsiteInquiryList")),
);
const canOpenLedger = computed(
  () => canViewLedger.value && Boolean(user.userInfo.allowedRoutes?.includes("WebsiteLedger")),
);
const mayCreateLedger = computed(() => hasUserPermission(user.userInfo, "ledger:direct:create"));
</script>
