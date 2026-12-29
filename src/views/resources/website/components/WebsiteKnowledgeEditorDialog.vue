<template>
  <AppDialog
    :model-value="modelValue"
    size="lg"
    :title="dialogTitle"
    :busy="saving"
    append-to-body
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="flex flex-col gap-4">
      <slot />
      <KnowledgeSourcePicker
        v-if="modelValue && replaceSource"
        v-model="form.parts"
        @source="(value) => form.source = value"
      />
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.prevent
      >
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <el-form-item :label="$t('websiteKnowledge.fields.title')" prop="title">
            <el-input v-model.trim="form.title" :maxlength="200" :disabled="saving" />
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.category')" prop="category">
            <CatalogPresetInput
              v-model="form.category"
              preset="knowledgeCategories"
              show-all-on-focus
              :maxlength="100"
              :disabled="saving"
            />
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.source')" prop="source">
            <el-input v-model.trim="form.source" :maxlength="500" :disabled="saving" />
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.keywords')" prop="keywordsText">
            <el-input
              v-model="form.keywordsText"
              :disabled="saving"
              :placeholder="$t('websiteKnowledge.fields.keywordsPlaceholder')"
            />
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.checkedOn')" prop="checkedOn">
            <el-date-picker
              v-model="form.checkedOn"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              :disabled="saving"
              class="w-full!"
            />
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.months')" prop="months">
            <el-select
              v-model="form.months"
              multiple
              clearable
              autocomplete="new-password"
              :disabled="saving"
              class="w-full"
            >
              <el-option
                v-for="m in 12"
                :key="m"
                :value="m"
                :label="$t('websiteKnowledge.fields.monthOption', { month: m })"
              />
            </el-select>
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.validFrom')" prop="validFrom">
            <el-date-picker
              v-model="form.validFrom"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              :disabled="saving"
              class="w-full!"
            />
          </el-form-item>

          <el-form-item :label="$t('websiteKnowledge.fields.validTo')" prop="validTo">
            <el-date-picker
              v-model="form.validTo"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              :disabled="saving"
              class="w-full!"
            />
          </el-form-item>
        </div>

        <el-form-item :label="$t('websiteKnowledge.fields.conditions')" prop="conditions">
          <el-input
            v-model="form.conditions"
            type="textarea"
            :rows="2"
            :maxlength="2000"
            :disabled="saving"
          />
        </el-form-item>

        <section v-if="suggestionsToReview.length" class="mb-3 rounded border border-solid border-[var(--divider-color)] p-3">
          <div class="text-sm font-500 text-strong">
            {{ $t("websiteKnowledge.imports.reviewValues") }}
          </div>
          <div class="max-h-36 overflow-y-auto">
            <div v-for="line in suggestionsToReview" :key="line" class="mt-2 flex items-center justify-between gap-3">
              <span class="min-w-0 break-words text-sm">{{ line }}</span>
              <el-button
                size="small"
                type="primary"
                plain
                native-type="button"
                :disabled="saving || appendedBody(line).length > 20000"
                @click="addSuggestion(line)"
              >
                {{ $t("websiteKnowledge.imports.addValue") }}
              </el-button>
            </div>
          </div>
          <div v-if="suggestionsToReview.some((line) => appendedBody(line).length > 20000)" class="mt-2 text-xs text-muted">
            {{ $t("websiteKnowledge.imports.suggestionLimit") }}
          </div>
        </section>
        <el-form-item :label="$t('websiteKnowledge.fields.body')" prop="body">
          <el-input
            v-model="form.body"
            type="textarea"
            :rows="6"
            :maxlength="20000"
            :disabled="saving"
          />
        </el-form-item>

        <el-form-item :label="$t('websiteKnowledge.fields.resources')" prop="resourcesText">
          <el-input
            v-model="form.resourcesText"
            :disabled="saving"
            :placeholder="$t('websiteKnowledge.fields.resourcesPlaceholder')"
          />
        </el-form-item>
      </el-form>
    </div>

    <template #footer>
      <el-button :disabled="saving" @click="emit('update:modelValue', false)">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="saving"
        :disabled="replaceSource && !form.parts.length"
        @click="handleSubmit"
      >
        {{ saveLabel || $t("common.save") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { FormInstance, FormRules } from "element-plus";
import CatalogPresetInput from "./CatalogPresetInput.vue";
import { draftSuggestions } from "../knowledge-draft";
import KnowledgeSourcePicker from "./KnowledgeSourcePicker.vue";
import AppDialog from "@/components/AppDialog/index.vue";
import type { ImportSuggestion, KnowledgeArticle } from "@/types/website-assistant";
import { shanghaiToday } from "@/views/website-assistant/assistant-helpers";

defineOptions({ name: "WebsiteKnowledgeEditorDialog" });

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const props = defineProps<{
  modelValue: boolean;
  title?: string;
  initial?: Partial<KnowledgeArticle> | null;
  saving?: boolean;
  replaceSource?: boolean;
  suggestions?: ImportSuggestion[];
  saveLabel?: string;
}>();

const emit = defineEmits<{
  (event: "update:modelValue", value: boolean): void;
  (event: "submit", article: KnowledgeArticle): void;
}>();

const { t } = useI18n();
const formRef = ref<FormInstance>();

const form = reactive({
  title: "",
  category: "",
  source: "",
  body: "",
  keywordsText: "",
  resourcesText: "",
  conditions: "",
  months: [] as number[],
  checkedOn: "" as string | null,
  validFrom: "" as string | null,
  validTo: "" as string | null,
  parts: [] as string[],
});

const dialogTitle = computed(() => props.title || t("websiteKnowledge.actions.createDraft"));

const suggestionsToReview = computed(() => draftSuggestions(props.suggestions ?? [], form.body, form.conditions));

function appendedBody(line: string) {
  return form.body.trim() ? form.body.trimEnd() + "\n\n" + line : line;
}

function addSuggestion(line: string) {
  if (props.saving || !suggestionsToReview.value.includes(line)) return;
  const next = appendedBody(line);
  if (next.length <= 20000) form.body = next;
}

function resetFromInitial() {
  const src = props.initial;
  form.title = src?.title ?? "";
  form.category = src?.category ?? "";
  form.source = src?.source ?? "";
  form.body = src?.body ?? "";
  form.keywordsText = (src?.keywords ?? []).join(", ");
  form.resourcesText = (src?.resources ?? []).join(", ");
  form.conditions = src?.conditions ?? "";
  form.months = [...(src?.months ?? [])];
  form.checkedOn = src?.checkedOn ?? "";
  form.validFrom = src?.validFrom ?? "";
  form.validTo = src?.validTo ?? "";
  form.parts = props.replaceSource ? [] : [...(src?.parts ?? [])];
  formRef.value?.clearValidate();
}

watch(
  () => [props.modelValue, props.initial] as const,
  ([open]) => {
    if (open) resetFromInitial();
  },
  { immediate: true },
);

const rules = computed<FormRules>(() => ({
  title: [{ required: true, message: t("websiteKnowledge.validation.titleRequired"), trigger: "blur" }],
  category: [{ required: true, message: t("websiteKnowledge.validation.categoryRequired"), trigger: "blur" }],
  source: [{ required: true, message: t("websiteKnowledge.validation.sourceRequired"), trigger: "blur" }],
  body: [{ required: true, message: t("websiteKnowledge.validation.bodyRequired"), trigger: "blur" }],
  checkedOn: [
    {
      validator: (_rule, value: string, callback) => {
        if (value && value > shanghaiToday()) {
          callback(new Error(t("websiteKnowledge.validation.checkedOnFuture")));
          return;
        }
        callback();
      },
      trigger: "change",
    },
  ],
  validTo: [
    {
      validator: (_rule, value: string, callback) => {
        if (value && form.validFrom && value < form.validFrom) {
          callback(new Error(t("websiteKnowledge.validation.validRangeInvalid")));
          return;
        }
        callback();
      },
      trigger: "change",
    },
  ],
  resourcesText: [
    {
      validator: (_rule, value: string, callback) => {
        const items = value
          .split(/[,，\s]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.some((item) => !UUID_REGEX.test(item))) {
          callback(new Error(t("websiteKnowledge.validation.invalidResourceUuid")));
          return;
        }
        callback();
      },
      trigger: "blur",
    },
  ],
}));

async function handleSubmit() {
  if (!formRef.value || props.saving || (props.replaceSource && !form.parts.length)) return;
  const ok = await formRef.value.validate().catch(() => false);
  if (!ok) return;

  const keywords = [
    ...new Set(
      form.keywordsText
        .split(/[,，\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  const resources = [
    ...new Set(
      form.resourcesText
        .split(/[,，\s]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];

  const payload: KnowledgeArticle = {
    title: form.title.trim(),
    category: form.category.trim(),
    source: form.source.trim(),
    body: form.body.trim(),
    keywords,
    resources,
    parts: [...form.parts],
    conditions: form.conditions.trim(),
    months: [...form.months].sort((a, b) => a - b),
    ...(form.checkedOn ? { checkedOn: form.checkedOn } : {}),
    ...(form.validFrom ? { validFrom: form.validFrom } : {}),
    ...(form.validTo ? { validTo: form.validTo } : {}),
  };
  emit("submit", payload);
}
</script>
