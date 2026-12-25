<template>
  <el-select
    class="w-full"
    :model-value="modelValue"
    autocomplete="new-password"
    :multiple="multiple"
    :disabled="disabled"
    :clearable="clearable"
    :placeholder="showAll ? $t('common.all') : placeholder"
    :value-on-clear="nullable ? null : ''"
    :empty-values="[null, undefined, '']"
    filterable
    remote
    remote-show-suffix
    :debounce="300"
    :remote-method="searchOptions"
    :loading="loading && !items.length"
    :loading-text="$t('common.loading')"
    :no-match-text="$t('remoteSelect.empty')"
    @visible-change="handleVisibleChange"
    @end-reached="loadNextPage"
    @update:model-value="updateValue"
  >
    <el-option v-if="showAll" value="" :label="$t('common.all')" />
    <el-option
      v-for="option in selectedOptions"
      :key="option.id"
      :value="option.value"
      :label="option.label"
      :disabled="isRetainedDisabled(option.value)"
    >
      <span>{{ option.label }}</span>
      <span v-if="isRetainedDisabled(option.value)" class="ml-2 text-xs text-[var(--el-color-warning)]">
        {{ $t("websiteConfig.catalog.disabledRefHint") }}
      </span>
    </el-option>
    <el-option
      v-for="option in items"
      :key="option.id"
      :value="option.value"
      :label="option.label"
    />
  </el-select>
</template>

<script setup lang="ts" generic="T extends string | string[] | null | undefined">
import { computed, onScopeDispose, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { useRemoteOptions } from "@/composables/useRemoteOptions";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type {
  CatalogGroup,
  CatalogPlaceType,
  CatalogTravelMode,
  TransportMode,
  WebsiteBusinessUnit,
  WebsiteConfigOption,
} from "@/types/website";

const props = withDefaults(defineProps<{
  showAll?: boolean;
  modelValue: T;
  group: CatalogGroup;
  version?: number;
  businessUnit: WebsiteBusinessUnit;
  labels: Record<string, string>;
  cityId?: string;
  fromCityId?: string;
  toCityId?: string;
  type?: CatalogPlaceType;
  mode?: CatalogTravelMode | TransportMode;
  parentId?: string;
  excludeId?: string;
  linkId?: string;
  day?: string;
  multiple?: boolean;
  clearable?: boolean;
  nullable?: boolean;
  disabled?: boolean;
  placeholder?: string;
}>(), { clearable: true });

const emit = defineEmits<{
  "update:modelValue": [value: T];
  labels: [labels: Record<string, string>];
}>();

const visible = ref(false);
const hasLoadedFirstPage = ref(false);
const cachedLabels = ref<Record<string, string>>({});
const contextKey = computed(() => JSON.stringify([
  props.group,
  props.businessUnit,
  props.version,
  props.cityId,
  props.fromCityId,
  props.toCityId,
  props.type,
  props.mode,
  props.parentId,
  props.excludeId,
  props.linkId,
  props.day,
]));
let disposed = false;
onScopeDispose(() => { disposed = true; });

const { items, loading, hasMore, search: searchOptions, loadMore, reset } = useRemoteOptions<WebsiteConfigOption>(
  async (query) => {
    const context = contextKey.value;
    try {
      const result = await websiteService.catalogOptions(props.group, {
        ...query,
        version: props.version,
        businessUnit: props.businessUnit,
        cityId: props.cityId || undefined,
        fromCityId: props.fromCityId || undefined,
        toCityId: props.toCityId || undefined,
        type: props.type || undefined,
        mode: props.mode || undefined,
        parentId: props.parentId || undefined,
        excludeId: props.excludeId || undefined,
        linkId: props.linkId || undefined,
        day: props.day || undefined,
      });
      if (!disposed && context === contextKey.value) {
        hasLoadedFirstPage.value = true;
        const labels = Object.fromEntries(result.list.map((option) => [option.value, option.label]));
        Object.assign(cachedLabels.value, labels);
        emit("labels", labels);
      }
      return result;
    } catch (cause) {
      if (!disposed && context === contextKey.value) ElMessage.error(websiteErrorMessage(cause));
      throw cause;
    }
  },
  () => {},
);

const selectedOptions = computed(() => {
  const values = Array.isArray(props.modelValue)
    ? props.modelValue
    : props.modelValue
      ? [props.modelValue]
      : [];
  return values
    .filter((value) => !items.value.some((option) => option.value === value))
    .map((value) => ({
      id: value,
      value,
      label: cachedLabels.value[value] ?? props.labels[value] ?? value,
    }));
});

function updateValue(value: string | string[] | null | undefined) {
  emit("update:modelValue", (props.multiple ? value ?? [] : value ?? (props.nullable ? null : "")) as T);
}

function handleVisibleChange(value: boolean) {
  visible.value = value;
  if (value && !items.value.length) void searchOptions("");
}

function loadNextPage(direction: string) {
  if (direction === "bottom" && hasMore.value && !loading.value) void loadMore();
}

function isRetainedDisabled(value: string) {
  return hasLoadedFirstPage.value && !hasMore.value && !items.value.some((option) => option.value === value);
}

watch(contextKey, () => {
  hasLoadedFirstPage.value = false;
  cachedLabels.value = {};
  reset();
  if (visible.value) void searchOptions("");
});
</script>
