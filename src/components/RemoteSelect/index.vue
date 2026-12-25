<template>
  <el-select
    autocomplete="new-password"
    :model-value="modelValue"
    :disabled="disabled"
    :placeholder="showAll ? $t('common.all') : placeholder"
    :clearable="clearable"
    :allow-create="allowCreate"
    :default-first-option="allowCreate"
    filterable
    remote
    remote-show-suffix
    :debounce="300"
    :remote-method="search"
    :loading-text="$t('common.loading')"
    :no-match-text="emptyText || $t('remoteSelect.empty')"
    :loading="loading && !items.length"
    @visible-change="handleVisibleChange"
    @end-reached="loadNextPage"
    @update:model-value="select($event || '')"
  >
    <el-option v-if="showAll" value="" :label="$t('common.all')" />
    <el-option
      v-if="modelValue && !items.some((item) => item.id === modelValue)"
      :value="modelValue"
      :label="selected?.id === modelValue ? selected.label : selectedLabel || modelValue"
    />

    <el-option
      v-for="item in items"
      :key="item.id"
      :value="item.id"
      :label="item.label"
      :disabled="item.disabled"
    >
      <div class="remote-select-option flex justify-between gap-[16px]">
        <span>{{ item.label }}</span>

        <strong v-if="item.description" class="font-500 text-[var(--el-color-primary)]">
          {{ item.description }}
        </strong>
      </div>
    </el-option>

    <template #empty>
      <p class="el-select-dropdown__empty">
        {{ loading ? $t("common.loading") : emptyText || $t("remoteSelect.empty") }}
      </p>
    </template>
  </el-select>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { requestErrorMessage } from "@/utils/version-conflict";
import {
  useRemoteOptions,
  type RemoteOptionsPage,
  type RemoteOptionsQuery,
} from "@/composables/useRemoteOptions";
import type { RemoteSelectOption } from "./types";

const props = withDefaults(
  defineProps<{
    showAll?: boolean;
    modelValue: string;
    loadOptions: (query: RemoteOptionsQuery) => Promise<RemoteOptionsPage<RemoteSelectOption>>;
    queryKey?: string;
    selectedLabel?: string;
    disabled?: boolean;
    placeholder?: string;
    clearable?: boolean;
    allowCreate?: boolean;
    /** 无选项时的业务提示，默认“无匹配选项”。 */
    emptyText?: string;
  }>(),
  {
    disabled: undefined,
    clearable: true,
    queryKey: "",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: string];
}>();

const visible = ref(false);
const selected = ref<RemoteSelectOption>();

const {
  items,
  loading,
  hasMore,
  search: searchOptions,
  loadMore,
  reset,
} = useRemoteOptions(
  (query) => props.loadOptions(query),
  (error) => ElMessage.error(requestErrorMessage(error)),
);

function select(value: string) {
  selected.value =
    items.value.find((item) => item.id === value) ??
    (selected.value?.id === value ? selected.value : undefined);

  emit("update:modelValue", value);
}

function handleVisibleChange(value: boolean) {
  visible.value = value;

  if (value && !loading.value && !items.value.length) {
    void searchOptions("");
  }
}

function search(value: string) {
  if (!visible.value) {
    return;
  }

  void searchOptions(value);
}

function loadNextPage(direction: string) {
  if (direction === "bottom" && visible.value && hasMore.value && !loading.value) {
    void loadMore();
  }
}

watch(
  () => props.queryKey,
  () => {
    reset();

    if (visible.value) {
      void searchOptions("");
    }
  },
);
</script>

<style scoped>
.remote-select-option {
  width: 100%;
}
</style>
