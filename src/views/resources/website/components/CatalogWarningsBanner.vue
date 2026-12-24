<template>
  <div v-if="warnings.length" class="mb-3 flex flex-col gap-1.5">
    <el-alert
      v-for="warning in warnings"
      :key="warning"
      type="warning"
      :title="warning"
      :closable="false"
      show-icon
    />
  </div>
</template>

<script setup lang="ts">
defineProps<{ warnings: string[] }>();
</script>
