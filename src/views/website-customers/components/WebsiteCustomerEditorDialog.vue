<template>
  <AppDialog
    v-model="visible"
    :title="$t('websiteCustomer.editTitle')"
    size="md"
    :busy="saving"
    destroy-on-close
  >
    <el-alert
      v-if="conflictMessage"
      type="warning"
      :closable="false"
      show-icon
      :title="conflictMessage"
      :description="$t('websiteCustomer.conflictRefreshHint')"
      class="mb-[12px]!"
    />
    <el-form
      :key="formSession"
      ref="formRef"
      :model="form"
      :rules="rules"
      :disabled="saving"
      label-position="top"
      @submit.prevent
    >
      <el-form-item :label="$t('websiteCustomer.name')" prop="name">
        <el-input
          v-model="form.name"
          :maxlength="CUSTOMER_NAME_MAX_LENGTH"
          show-word-limit
          :placeholder="$t('websiteCustomer.namePlaceholder')"
        />
      </el-form-item>
      <el-form-item prop="preferences">
        <template #label>
          <div class="flex w-full items-center justify-between gap-[8px]">
            <span>{{ $t("websiteCustomer.preferences") }}</span>
            <el-button
              v-if="form.preferences"
              link
              type="primary"
              size="small"
              :disabled="saving"
              @click="clearPreferences"
            >
              {{ $t("websiteCustomer.clearPreferences") }}
            </el-button>
          </div>
        </template>
        <el-input
          v-model="form.preferences"
          type="textarea"
          :rows="4"
          :maxlength="CUSTOMER_PREFERENCES_MAX_LENGTH"
          show-word-limit
          :placeholder="$t('websiteCustomer.preferencesPlaceholder')"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="saving"
        :disabled="saving"
        @click="handleSubmit"
      >
        {{ $t("common.save") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import { websiteCustomerService } from "@/services/website-customer.service";
import type { WebsiteCustomerItem } from "@/types/website-customer";
import {
  CUSTOMER_NAME_MAX_LENGTH,
  CUSTOMER_PREFERENCES_MAX_LENGTH,
  customerErrorMessage,
  isCustomerConflictError,
} from "../customer-helpers";

const props = defineProps<{
  modelValue: boolean;
  customer: WebsiteCustomerItem | null;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  saved: [];
}>();

const { t } = useI18n();
const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit("update:modelValue", value),
});

const formRef = ref<FormInstance>();
const formSession = ref(0);
const saving = ref(false);
const conflictMessage = ref("");
const form = reactive({
  name: "",
  preferences: "",
});

const rules = computed<FormRules>(() => ({
  name: [
    {
      required: true,
      whitespace: true,
      message: t("websiteCustomer.nameRequired"),
      trigger: "blur",
    },
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
        (value ?? "").trim().length > CUSTOMER_NAME_MAX_LENGTH
          ? callback(new Error(t("websiteCustomer.nameTooLong")))
          : callback(),
      trigger: "blur",
    },
  ],
  preferences: [
    {
      validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
        (value ?? "").trim().length > CUSTOMER_PREFERENCES_MAX_LENGTH
          ? callback(new Error(t("websiteCustomer.preferencesTooLong")))
          : callback(),
      trigger: "blur",
    },
  ],
}));

function clearPreferences() {
  form.preferences = "";
}

function resetFromCustomer() {
  conflictMessage.value = "";
  form.name = props.customer?.name ?? "";
  form.preferences = props.customer?.preferences ?? "";
}

async function handleSubmit() {
  const current = props.customer;
  if (!current || saving.value) return;
  const valid = await formRef.value?.validate().then(
    () => true,
    () => false,
  );
  if (!valid) return;
  saving.value = true;
  try {
    await websiteCustomerService.update(current.id, {
      name: form.name.trim(),
      preferences: form.preferences.trim(),
      version: current.version,
    });
    ElMessage.success(t("common.updateSuccess"));
    visible.value = false;
    emit("saved");
  } catch (error) {
    // 409 冲突时保留当前输入并提示刷新，禁止沿用旧版本自动重试。
    const message = customerErrorMessage(error);
    if (isCustomerConflictError(error)) conflictMessage.value = message;
    ElMessage.error(message);
  } finally {
    saving.value = false;
  }
}

watch(
  visible,
  (opened) => {
    if (!opened) return;
    resetFromCustomer();
    formSession.value++;
  },
  { immediate: true },
);
</script>
