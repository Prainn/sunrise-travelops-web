<template>
  <AppDrawer
    :model-value="modelValue"
    :title="$t('inquiry.inquiryDetail')"
    size="md"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template v-if="record">
      <div class="mb-5 flex flex-wrap items-center gap-3">
        <NameAvatar :name="record.isSeries ? $t('inquiry.series.tag') : record.agencyName" />
        <div class="flex-1 min-w-0 [overflow-wrap:anywhere]">
          <h3 class="m-0 mb-1 text-[18px] text-strong">
            {{ record.isSeries ? $t("inquiry.series.tag") : record.agencyName }}
            <el-tag size="small" type="info">
              {{ businessUnitName(record.businessUnit) }}
            </el-tag>
          </h3>
          <span class="text-muted text-[13px]">{{ record.code }}</span>
        </div>
        <el-tag :type="INQUIRY_STATUS_TAG_TYPES[record.status]">
          {{ $t(`inquiry.statuses.${record.status}`) }}
        </el-tag>
      </div>
      <div class="flex flex-wrap gap-3 items-center rounded-lg bg-[var(--el-color-primary-light-9)] p-4 mb-6">
        <el-icon color="var(--el-color-primary)" :size="22">
          <Clock />
        </el-icon>
        <span>{{ $t("inquiry.nextFollowUpAt") }}</span>
        <strong>{{ record.nextFollowUpAt ? formatDateTime(record.nextFollowUpAt) : $t("common.notSet") }}</strong>
        <el-button class="ml-auto" @click="emit('followUps', record)">
          {{ $t("inquiry.followUp.title") }}
        </el-button>
      </div>
      <FormSection :title="$t('inquiry.contactSection')">
        <el-descriptions :column="narrow ? 1 : 2">
          <el-descriptions-item :label="$t('inquiry.agencyCode')">
            {{ valueOrDash(record.agencyCode) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.contact')">
            {{ record.contactName }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.email')">
            {{ valueOrDash(record.email) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('resource.phone')">
            {{ valueOrDash(record.phone) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.countryOrRegion')">
            {{ valueOrDash(record.countryOrRegion) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('inquiry.sourceChannel')">
            {{ inquirySourceChannelLabel(record.sourceChannel, t) }}
          </el-descriptions-item>
        </el-descriptions>
      </FormSection>
      <FormSection :title="$t('inquiry.infoSection')">
        <el-descriptions :column="narrow ? 1 : 2">
          <el-descriptions-item :label="$t('inquiry.owner')">
            {{ record.owner }}
          </el-descriptions-item>
          <el-descriptions-item v-if="!record.isSeries" :label="$t('inquiry.plannedDays')">
            {{ $t("itinerary.durationDays", { days: record.plannedDays ?? 0 }) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('common.createdAt')">
            {{ formatDateTime(record.createdAt) }}
          </el-descriptions-item>
          <el-descriptions-item :label="$t('inquiry.creator')">
            {{ record.creator }}
          </el-descriptions-item>
          <el-descriptions-item
            v-if="record.status === 'lost'"
            :label="$t('inquiry.lostReason')"
            :span="2"
          >
            {{ record.lostReason }}
          </el-descriptions-item>
        </el-descriptions>
      </FormSection>
      <FormSection :title="$t('inquiry.originalMessage')">
        <p class="m-0 mb-5 text-sm whitespace-pre-wrap break-words leading-6">
          {{ record.originalMessage }}
        </p>
        <div class="surface-muted rounded-lg p-4">
          <strong>{{ $t("inquiry.internalRemark") }}</strong>
          <p class="m-0 mt-2 whitespace-pre-wrap break-words leading-6">
            {{ valueOrDash(record.internalRemark) }}
          </p>
        </div>
      </FormSection>
    </template>
    <template #footer>
      <el-button
        v-if="record?.canEdit"
        class="mr-auto"
        type="primary"
        link
        :disabled="pending"
        @click="emit('edit', record)"
      >
        {{ $t("inquiry.editTitle") }}
      </el-button>
      <el-button @click="emit('update:modelValue', false)">
        {{ $t("common.close") }}
      </el-button>
      <el-button
        v-if="record"
        v-hasPerm="'itinerary:list'"
        type="primary"
        @click="emit('itineraries', record)"
      >
        {{ $t("inquiry.itineraryManagement") }}
      </el-button>
    </template>
  </AppDrawer>
</template>

<script setup lang="ts">
import { Clock } from "@element-plus/icons-vue";
import { useMediaQuery } from "@vueuse/core";
import NameAvatar from "@/components/NameAvatar/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import AppDrawer from "@/components/AppDrawer/index.vue";
import { businessUnitName } from "@/constants/identity";
import { formatDateTime } from "@/utils";
import { useI18n } from "vue-i18n";
import type { InquiryRecord } from "@/types/inquiry";
import { inquirySourceChannelLabel, INQUIRY_STATUS_TAG_TYPES } from "../options";

defineProps<{ modelValue: boolean; record?: InquiryRecord; pending?: boolean }>();
const narrow = useMediaQuery("(max-width: 680px)");
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  edit: [record: InquiryRecord];
  followUps: [record: InquiryRecord];
  itineraries: [record: InquiryRecord];
}>();
const { t } = useI18n();

function valueOrDash(value: string) {
  return value || t("common.notSet");
}
</script>
