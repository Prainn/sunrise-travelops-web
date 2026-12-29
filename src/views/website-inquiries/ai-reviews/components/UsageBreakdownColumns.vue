<template>
  <el-table-column :label="$t('websiteAssistant.usage.hitRate')" align="right" min-width="208">
    <template #default="{ row }">
      <span class="tabular-nums">{{ formatHitRate(row.cacheHitRate) }}</span>
      <div v-if="row.cacheMiss != null" class="text-xs text-muted tabular-nums">
        {{ $t("websiteAssistant.usage.cacheCounts", {
          hit: formatCountOrMissing(calls ? row.hits : row.cacheHit),
          miss: formatCountOrMissing(row.cacheMiss),
        }) }}
      </div>
    </template>
  </el-table-column>
  <el-table-column
    v-for="field in costFields"
    :key="field"
    :label="$t('websiteAssistant.usage.' + field)"
    align="right"
    min-width="130"
  >
    <template #default="{ row }">
      <el-tooltip v-if="row[field] != null" :content="formatCnyCost(row[field]).exact ?? undefined" placement="top">
        <span class="tabular-nums">{{ formatCnyCost(row[field]).display }}</span>
      </el-tooltip>
      <span v-else>-</span>
      <div v-if="field === 'outputCost' && row.outputCost != null" class="text-xs text-muted tabular-nums">
        {{ $t("websiteAssistant.usage.outputShare", { share: formatOutputShare(row) }) }}
      </div>
    </template>
  </el-table-column>
</template>

<script setup lang="ts">
import { computed } from "vue";
import {
  formatCnyCost,
  formatCountOrMissing,
  formatHitRate,
  formatOutputShare,
} from "@/views/website-assistant/assistant-helpers";

const props = defineProps<{ calls?: boolean; hasUnallocated: boolean }>();
const costFields = computed(() =>
  props.hasUnallocated ? ["inputCost", "outputCost", "unallocatedCost"] : ["inputCost", "outputCost"],
);
</script>
