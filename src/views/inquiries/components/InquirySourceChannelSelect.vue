<template>
  <el-select
    v-model="channel"
    autocomplete="new-password"
    :placeholder="showAll ? $t('common.all') : undefined"
    value-on-clear=""
  >
    <el-option v-if="showAll" value="" :label="$t('common.all')" />
    <el-option
      v-for="option in INQUIRY_SOURCE_CHANNEL_OPTIONS"
      :key="option.value"
      :label="$t(option.labelKey)"
      :value="option.value"
    />
  </el-select>
</template>

<script setup lang="ts">
import { INQUIRY_SOURCE_CHANNEL_OPTIONS } from "../options";

defineProps<{ showAll?: boolean }>();
const channel = defineModel<string>({ required: true });
</script>
