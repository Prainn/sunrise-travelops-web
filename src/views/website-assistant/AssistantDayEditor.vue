<template>
  <el-form
    class="assistant-correction flex flex-col gap-3 min-w-0 p-3 bg-[var(--surface-muted)]"
    label-position="top"
    size="default"
    :aria-label="$t('websiteAssistant.form.editDay', { day: day.number })"
    :disabled="disabled"
    @submit.prevent
  >
    <div class="flex flex-wrap gap-3">
      <el-form-item data-field="depart" class="flex-1 basis-36" :label="$t('websiteItineraryUi.departureCity')">
        <AssistantCitySelect v-model="day.depart" :version="version" />
      </el-form-item>
      <el-form-item data-field="end" class="flex-1 basis-36" :label="$t('websiteItineraryUi.arrivalCity')">
        <AssistantCitySelect v-model="day.end" :version="version" />
      </el-form-item>
    </div>
    <div v-for="(_, i) in day.via" :key="i" class="flex items-end gap-2">
      <el-form-item
        data-field="via"
        :data-index="i"
        class="flex-1"
        :label="$t('websiteAssistant.form.stopNumber', { index: i + 1 })"
      >
        <AssistantCitySelect
          :model-value="day.via[i] ?? ''"
          :version="version"
          @update:model-value="day.via[i] = $event"
        />
      </el-form-item>
      <el-button
        link
        type="danger"
        :aria-label="$t('websiteAssistant.form.removeStop', { index: i + 1 })"
        @click="day.via.splice(i, 1)"
      >
        {{ $t("common.delete") }}
      </el-button>
    </div>
    <div class="flex flex-wrap items-center gap-3">
      <el-button link type="primary" @click="day.via.push('')">
        {{ $t("websiteAssistant.form.addVia") }}
      </el-button>
      <el-button
        v-if="day.depart && !day.end"
        link
        type="primary"
        @click="day.end = day.depart"
      >
        {{ $t("websiteAssistant.form.sameCity", { city: day.depart }) }}
      </el-button>
    </div>
    <el-form-item data-field="overnight" :label="$t('websiteAssistant.records.labels.overnight')">
      <AssistantCitySelect v-model="day.overnight" :version="version" />
    </el-form-item>
  </el-form>
</template>

<script setup lang="ts">
import type { AssistantFormDay } from "@/types/website-assistant";
import AssistantCitySelect from "./AssistantCitySelect.vue";

const day = defineModel<AssistantFormDay>({ required: true });
defineProps<{ version: number; disabled: boolean }>();
</script>
