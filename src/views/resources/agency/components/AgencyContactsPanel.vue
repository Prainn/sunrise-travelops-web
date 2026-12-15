<template>
  <div class="agency-info">
    <div class="flex items-start gap-3">
      <el-icon class="shrink-0 rounded-lg bg-[var(--el-color-primary-light-9)] p-2" :size="34" color="var(--el-color-primary)">
        <Promotion />
      </el-icon>
      <div class="min-w-0">
        <strong class="text-strong">{{ agency.name }}</strong>
        <p class="m-0 mt-1 text-xs text-muted">
          {{ agency.code }}
        </p>
      </div>
      <el-tag class="ml-auto shrink-0" :type="agency.status === 'enabled' ? 'success' : 'info'">
        {{ $t("common." + agency.status) }}
      </el-tag>
    </div>
    <dl>
      <template v-if="agency.parentName">
        <dt>{{ $t("resource.agencyParent") }}</dt><dd>{{ agency.parentName }}</dd>
      </template>
      <dt>{{ $t("common.countryOrRegion") }}</dt><dd>{{ agency.countryOrRegion || "—" }}</dd>
      <dt>{{ $t("common.cityRegion") }}</dt><dd>{{ agency.city || "—" }}</dd>
      <dt>{{ $t("resource.agencyCoordinator") }}</dt><dd>{{ agency.coordinatorName || "—" }}</dd>
      <dt>{{ $t("resource.agencyEmail") }}</dt><dd>{{ agency.email || "—" }}</dd>
      <template v-if="agency.remark">
        <dt>{{ $t("common.remark") }}</dt><dd>{{ agency.remark }}</dd>
      </template>
    </dl>
    <div class="agency-contacts-heading">
      <h3 class="m-0 text-[15px] text-strong">
        {{ $t("resource.contacts") }}
      </h3>
      <el-button
        v-has-perm="permissions.create"
        type="primary"
        :icon="Plus"
        :disabled="loading"
        link
        @click="emit('create')"
      >
        {{ $t("resource.createContactTitle") }}
      </el-button>
    </div>
    <el-skeleton
      v-if="loading"
      :rows="2"
      animated
      class="mt-4"
    />
    <ul v-else-if="agency.contacts.length" class="m-0 list-none p-0">
      <li v-for="contact in agency.contacts" :key="contact.id">
        <div class="min-w-0">
          <strong class="font-medium text-strong">{{ contact.name }}</strong>
          <div v-if="contact.phone" class="mt-1 text-[13px] text-muted tabular-nums">
            <span class="sr-only">{{ $t("resource.phone") }}</span>{{ contact.phone }}
          </div>
        </div>
        <div class="shrink-0">
          <el-button
            v-has-perm="permissions.update"
            type="primary"
            link
            @click="emit('edit', contact)"
          >
            {{ $t("common.edit") }}
          </el-button>
          <el-button
            v-has-perm="permissions.delete"
            type="danger"
            link
            @click="emit('delete', contact)"
          >
            {{ $t("common.delete") }}
          </el-button>
        </div>
      </li>
    </ul>
    <p v-else class="text-muted text-[13px]">
      {{ $t("resource.noContacts") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { Promotion, Plus } from "@element-plus/icons-vue";
import type { ResourcePermissionSet } from "@/constants";
import type { AgencyContactRecord, AgencyRecord } from "@/types/resource";

defineProps<{
  loading?: boolean;
  agency: AgencyRecord;
  permissions: ResourcePermissionSet;
}>();

const emit = defineEmits<{
  create: [];
  edit: [contact: AgencyContactRecord];
  delete: [contact: AgencyContactRecord];
}>();
</script>

<style scoped lang="scss">
.agency-info {
  @apply 'text-[14px] leading-5';
  overflow-wrap: anywhere;
  dl {
    @apply 'grid gap-3 my-5';
    grid-template-columns: minmax(74px, 30%) 1fr;
  }
  dt { @apply 'text-muted text-[13px]'; }
  dd { @apply 'm-0 whitespace-pre-wrap'; }
  .agency-contacts-heading, li {
    @apply 'flex items-center justify-between gap-3 py-3';
    border-top: 1px solid var(--divider-color);
  }
}
</style>
