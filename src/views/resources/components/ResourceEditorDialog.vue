<template>
  <AppDialog
    v-model="isVisible"
    :title="$t(titleKey)"
    :busy="isSubmitting"
    destroy-on-close
    @closed="resetForm"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      :validate-on-rule-change="false"
      :disabled="isSubmitting"
      label-width="auto"
    >
      <el-form-item v-if="isEditing" :label="$t('resource.code')">
        <el-input v-model="form.code" disabled />
      </el-form-item>
      <el-form-item
        v-for="field in fields"
        :key="field.prop"
        :label="$t(field.labelKey)"
        :prop="field.prop"
      >
        <CitySelect
          v-if="field.prop === 'city'"
          :model-value="String(form[field.prop] ?? '')"
          @update:model-value="form[field.prop] = $event"
        />
        <StrictInputNumber
          v-else-if="field.type === 'number'"
          :model-value="form[field.prop] == null ? null : Number(form[field.prop])"
          :min="field.min ?? 0"
          :max="field.max ?? Infinity"
          :precision="field.precision"
          :value-on-clear="null"
          controls-position="right"
          @update:model-value="updateNumber(field, $event)"
        />
        <el-select
          v-else-if="field.type === 'select'"
          v-model="form[field.prop]"
          autocomplete="new-password"
          :clearable="field.clearable"
          @clear="form[field.prop] = ''"
        >
          <el-option
            v-for="option in field.options"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>
        <el-input
          v-else
          v-model.trim="form[field.prop]"
          :disabled="field.disabled"
          :type="field.type === 'textarea' ? 'textarea' : 'text'"
          :rows="3"
          :maxlength="field.maxlength"
        />
      </el-form-item>
      <el-form-item :label="$t('common.status')">
        <el-radio-group v-model="form.status">
          <el-radio value="enabled">
            {{ $t("common.enabled") }}
          </el-radio>
          <el-radio value="disabled">
            {{ $t("common.disabled") }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="isSubmitting" @click="isVisible = false">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="isSaving"
        :disabled="isSubmitting"
        @click="handleSubmit"
      >
        {{ $t("common.confirm") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import AppDialog from "@/components/AppDialog/index.vue";
import CitySelect from "@/components/CitySelect.vue";
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormItemRule, FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import type { ResourceFormField, ResourceRow } from "../types";
import { useResourceFormSubmit } from "../useResourceFormSubmit";
import { locateValidationError } from "@/utils/validation-error";

const props = defineProps<{
  modelValue: boolean;
  record: ResourceRow;
  /** Resolves with the request error when saving failed (already shown to the user). */
  submit: (record: ResourceRow) => Promise<unknown>;
  fields: ResourceFormField[];
  titleKey: string;
  isEditing: boolean;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

const { t } = useI18n();
const formRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(formRef);
const form = reactive<ResourceRow>({ ...props.record });
const isVisible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});
const rules = computed<FormRules>(() => ({
  ...Object.fromEntries(
    props.fields
      .filter((field) => field.required || field.pairedWith)
      .map((field) => [field.prop, fieldRules(field)]),
  ),
}));

function fieldRules(field: ResourceFormField): FormItemRule[] {
  const message = t("resource.fieldRequired", { field: t(field.labelKey) });
  if (field.required) {
    return [
      {
        required: true,
        ...(field.type === "number" ? { type: "number" as const, min: field.min } : {}),
        message,
        trigger: field.type === "select" ? "change" : "blur",
      },
    ];
  }
  const peer = field.pairedWith!;
  return [
    {
      validator: (_rule, value, callback) => {
        const isPeerFilled = form[peer] != null && form[peer] !== "";
        const isFilled = value != null && value !== "";
        callback(isPeerFilled && !isFilled ? new Error(message) : undefined);
      },
      trigger: "change",
    },
  ];
}

watch(
  () => [props.modelValue, props.record] as const,
  ([visible, record]) => {
    if (!visible) return;
    Object.assign(form, record);
  },
  { deep: true },
);

function updateNumber(field: ResourceFormField, value: number | null | undefined) {
  form[field.prop] = value ?? null;
  // 成对字段任一侧变化都要刷新另一侧的提示，避免同时清空后残留旧错误。
  if (field.pairedWith) void formRef.value?.validateField(field.pairedWith).catch(() => undefined);
}

function resetForm() {
  formRef.value?.clearValidate();
}

async function handleSubmit() {
  await submitForm(async () => {
    const failure = await props.submit({ ...form });
    locateValidationError(formRef.value, failure, props.fields.map((field) => field.prop));
  });
}
</script>
