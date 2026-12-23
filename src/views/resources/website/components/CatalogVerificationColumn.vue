<template>
  <el-table-column :label="$t('websiteConfig.catalog.evidence.checkedOn')" width="210">
    <template #default="{ row }">
      <div class="flex items-center gap-1.5 whitespace-nowrap">
        <span v-if="row[source]?.evidence?.checkedOn" class="tabular-nums">
          {{ row[source].evidence.checkedOn }}
        </span>
        <span v-else-if="!row[source]?.evidence?.pending" class="text-muted">-</span>
        <el-tag v-if="row[source]?.evidence?.pending" size="small" type="warning">
          {{ $t("websiteConfig.catalog.evidence.pendingTag") }}
        </el-tag>
        <el-tooltip v-if="row.warnings.length" :content="row.warnings.join('；')" placement="top">
          <el-icon
            class="shrink-0 text-[var(--el-color-danger)]"
            tabindex="0"
            role="img"
            :aria-label="$t('websiteConfig.catalog.warningsCount', { count: row.warnings.length })"
          >
            <Warning />
          </el-icon>
        </el-tooltip>
      </div>
    </template>
  </el-table-column>
</template>

<script setup lang="ts">
import { Warning } from "@element-plus/icons-vue";

defineProps<{ source: "profile" | "record" }>();
</script>
