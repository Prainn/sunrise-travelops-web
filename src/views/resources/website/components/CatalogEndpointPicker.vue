<template>
  <div class="grid grid-cols-3 gap-2 w-full max-[768px]:grid-cols-1">
    <WebsiteCatalogSelect
      :model-value="modelValue.cityId"
      group="cities"
      :version="version"
      :business-unit="businessUnit"
      :labels="labels"
      :disabled="disabled"
      :placeholder="$t('common.cityRegion')"
      @update:model-value="handleCityChange"
      @labels="emit('labels', $event)"
    />
    <el-select
      :model-value="modelValue.kind"
      autocomplete="new-password"
      :disabled="disabled || !modelValue.cityId"
      @update:model-value="handleKindChange"
    >
      <el-option value="city" :label="$t('websiteConfig.catalog.endpointKinds.city')" />
      <el-option value="place" :label="$t('websiteConfig.catalog.endpointKinds.place')" />
      <el-option value="attraction" :label="$t('websiteConfig.catalog.endpointKinds.attraction')" />
      <el-option value="hotel" :label="$t('websiteConfig.catalog.endpointKinds.hotel')" />
    </el-select>
    <WebsiteCatalogSelect
      v-if="modelValue.kind !== 'city'"
      :model-value="modelValue.id"
      :group="targetGroup"
      :version="version"
      :business-unit="businessUnit"
      :labels="labels"
      :city-id="modelValue.cityId"
      :disabled="disabled || !modelValue.cityId"
      :placeholder="$t(`websiteConfig.catalog.endpointKinds.${modelValue.kind}`)"
      @update:model-value="handleTargetChange"
      @labels="emit('labels', $event)"
    />
    <span v-else class="flex items-center text-xs text-muted px-2">
      {{ $t("websiteConfig.catalog.endpointKinds.city") }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import type { CatalogEndpoint, WebsiteBusinessUnit } from "@/types/website";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = defineProps<{
  modelValue: CatalogEndpoint;
  version?: number;
  businessUnit: WebsiteBusinessUnit;
  labels: Record<string, string>;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: CatalogEndpoint];
  labels: [labels: Record<string, string>];
}>();

const { t } = useI18n();

const targetGroup = computed(() => {
  if (props.modelValue.kind === "place") return "places";
  if (props.modelValue.kind === "hotel") return "hotels";
  return "attractions";
});

async function handleCityChange(nextCityId: string) {
  const current = props.modelValue;
  if (nextCityId === current.cityId) return;
  if (current.kind !== "city" && current.id) {
    const targetName = props.labels[current.id] ?? current.id;
    try {
      await ElMessageBox.confirm(
        t("websiteConfig.catalog.journeys.changeCityConfirm", { name: targetName }),
        t("common.tip"),
        { type: "warning" },
      );
    } catch {
      return;
    }
    emit("update:modelValue", { cityId: nextCityId || "", kind: "city" });
    return;
  }
  emit("update:modelValue", { cityId: nextCityId || "", kind: "city" });
}

function handleKindChange(nextKind: CatalogEndpoint["kind"]) {
  if (nextKind === "city") {
    emit("update:modelValue", { cityId: props.modelValue.cityId, kind: "city" });
  } else {
    emit("update:modelValue", { cityId: props.modelValue.cityId, kind: nextKind, id: "" });
  }
}

function handleTargetChange(nextId: string) {
  if (props.modelValue.kind === "city") return;
  emit("update:modelValue", {
    cityId: props.modelValue.cityId,
    kind: props.modelValue.kind,
    id: nextId || "",
  });
}
</script>
