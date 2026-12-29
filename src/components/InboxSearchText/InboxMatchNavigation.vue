<template>
  <div v-if="total && index >= 0" class="inline-flex shrink-0 items-center gap-2 tabular-nums">
    <el-button
      link
      type="primary"
      size="small"
      :disabled="index <= 0"
      @click="emit('select', index - 1)"
    >
      {{ $t("common.previousMatch") }}
    </el-button>
    <span aria-live="polite" aria-atomic="true">
      <el-button
        text
        size="small"
        :title="$t('common.locateMatch')"
        :aria-label="$t('common.locateMatch') + ' ' + (index + 1) + '/' + total"
        @click="emit('select', index)"
      >
        {{ index + 1 }}/{{ total }}
      </el-button>
    </span>
    <el-button
      link
      type="primary"
      size="small"
      :disabled="index >= total - 1"
      @click="emit('select', index + 1)"
    >
      {{ $t("common.nextMatch") }}
    </el-button>
  </div>
</template>

<script setup lang="ts">
defineProps<{ index: number; total: number }>();
const emit = defineEmits<{ select: [index: number] }>();
</script>
