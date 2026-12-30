<template>
  <el-input
    v-if="!hasPerm('website:config:list')"
    :model-value="modelValue"
    :maxlength="150"
    @update:model-value="emit('update:modelValue', $event)"
  />
  <el-select
    v-else
    :model-value="value"
    filterable
    remote
    remote-show-suffix
    clearable
    autocomplete="new-password"
    popper-class="use-app-theme"
    :placeholder="$t('websiteAssistant.form.searchResource')"
    :remote-method="search"
    :debounce="300"
    :loading="loading && !items.length"
    :no-data-text="$t('remoteSelect.empty')"
    @visible-change="(visible: boolean) => { if (visible) void search(''); }"
    @end-reached="(direction: string) => { if (direction === 'bottom' && hasMore) void loadMore(); }"
    @update:model-value="choose"
  >
    <template #label>
      {{ modelValue }}
    </template>
    <el-option
      v-for="item in items"
      :key="item.id"
      :value="item.id"
      :label="item.name"
    >
      <span>{{ item.name }}</span>
      <span v-if="item.context" class="ml-2 text-xs text-muted">{{ item.context }}</span>
    </el-option>
  </el-select>
</template>

<script setup lang="ts">
import { computed, watch } from "vue";
import { ElMessage } from "element-plus";
import { useRemoteOptions } from "@/composables/useRemoteOptions";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import { hasPerm } from "@/utils/auth";

const props = defineProps<{
  modelValue: string;
  selectionId?: string;
  group: "cities" | "hotels" | "attractions";
  cityId?: string;
  version: number;
}>();
const emit = defineEmits<{
  "update:modelValue": [name: string];
  "update:selectionId": [id: string | undefined];
}>();

const { items, search, reset, hasMore, loadMore, loading } = useRemoteOptions(
  async (query) => {
    const page = await websiteService.configRecords(props.group, {
      ...query, version: props.version, status: "enabled", businessUnit: "website",
      cityId: props.cityId || undefined,
    });
    return {
      total: page.total,
      list: page.list.flatMap((r) => "nameZh" in r ? [{
        id: r.id, name: r.nameZh,
        context: ["cityId" in r ? page.references[r.cityId] : "", r.nameEn, "address" in r ? r.address : ""].filter(Boolean).join(" / "),
      }] : []),
    };
  },
  (error) => ElMessage.error(websiteErrorMessage(error)),
);
// Use the selected name as a label even when its option is outside the current page.
const value = computed(() => {
  if (props.selectionId) return props.selectionId;
  if (!props.modelValue) return undefined;
  const matches = items.value.filter((item) => item.name === props.modelValue);
  return matches.length === 1 ? matches[0]!.id : props.modelValue;
});
watch(() => [props.version, props.cityId, props.group], () => reset());
function choose(id: string | undefined) {
  const selected = items.value.find((r) => r.id === id);
  emit("update:modelValue", selected?.name ?? "");
  emit("update:selectionId", selected?.id);
}
</script>
