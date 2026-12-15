<template>
  <section class="form-section min-w-0">
    <h3 class="m-0 mb-4 flex items-center gap-2 text-[16px] font-semibold text-strong">
      <el-icon
        v-if="icon"
        :size="18"
        color="var(--el-color-primary)"
        aria-hidden="true"
      >
        <component :is="icon" />
      </el-icon>
      {{ title }}
    </h3>
    <slot />
  </section>
</template>

<script setup lang="ts">
import type { Component } from "vue";

defineProps<{ title: string; icon?: Component }>();
</script>

<style lang="scss" scoped>
.form-section + .form-section {
  margin-top: 6px;
  padding-top: 20px;
  border-top: 1px solid var(--divider-color);
}
</style>
