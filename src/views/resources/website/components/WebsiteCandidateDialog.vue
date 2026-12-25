<template>
  <AppDialog
    v-model="visible"
    size="lg"
    :title="$t(isSplit ? 'websiteKnowledge.imports.splitTitle' : 'websiteKnowledge.imports.editTitle')"
    :busy="saving"
    destroy-on-close
    append-to-body
  >
    <details v-if="source" class="mb-4 text-sm">
      <summary class="cursor-pointer text-[var(--el-color-primary)]">
        {{ $t("websiteKnowledge.imports.viewSource") }}
      </summary>
      <div class="mt-2 max-h-40 overflow-auto rounded bg-[var(--surface-muted)] p-3 whitespace-pre-wrap break-words leading-6">
        {{ source }}
      </div>
    </details>
    <el-form
      :id="formId"
      ref="formRef"
      :model="form"
      label-position="top"
      :disabled="saving"
      @submit.prevent="handleSubmit"
    >
      <section
        v-for="({ id, item }, index) in form.rows"
        :id="`${formId}-entry-${id}`"
        :key="id"
        :class="{ 'border-0 border-t border-solid border-[var(--divider-color)] pt-4': index > 0 }"
      >
        <div v-if="isSplit" class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <strong class="text-base text-strong">
            {{ $t("websiteKnowledge.imports.entryNumber", { number: index + 1 }) }}
          </strong>
          <el-button
            v-if="index > 0"
            link
            type="primary"
            @click="mergeBack(index)"
          >
            {{ $t("websiteKnowledge.imports.mergeBack") }}
          </el-button>
        </div>
        <el-form-item :label="$t('websiteKnowledge.imports.destination')">
          <el-radio-group v-model="item.kind" :aria-describedby="`${formId}-hint-${id}`">
            <el-radio v-for="kind in kinds" :key="kind" :value="kind">
              {{ $t(`websiteKnowledge.imports.kinds.${kind}`) }}
            </el-radio>
          </el-radio-group>
          <div :id="`${formId}-hint-${id}`" class="w-full text-[13px] leading-5 text-muted">
            {{ $t(`websiteKnowledge.imports.kindHints.${item.kind}`) }}
          </div>
        </el-form-item>
        <el-form-item
          :label="$t('websiteKnowledge.fields.title')"
          :prop="`rows.${index}.item.title`"
          :rules="titleRules"
        >
          <el-input
            :id="`${formId}-title-${id}`"
            v-model="item.title"
            :maxlength="200"
            aria-required="true"
            :placeholder="$t('websiteKnowledge.imports.titleHint')"
          />
        </el-form-item>
        <el-form-item
          :label="$t('websiteKnowledge.imports.body')"
          :prop="`rows.${index}.item.body`"
          :rules="bodyRules"
        >
          <el-input
            :id="`${formId}-body-${id}`"
            v-model="item.body"
            type="textarea"
            :autosize="{ minRows: 4, maxRows: 9 }"
            :maxlength="20000"
            aria-required="true"
          />
        </el-form-item>
        <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5 text-muted">
          <template v-if="form.rows.length < MAX_ENTRIES">
            <span>{{ $t("websiteKnowledge.imports.splitHint") }}</span>
            <el-button
              link
              type="primary"
              @mousedown.prevent
              @click="splitSelection(index)"
            >
              {{ $t("websiteKnowledge.imports.splitSelection") }}
            </el-button>
          </template>
          <span v-else>{{ $t("websiteKnowledge.imports.splitLimit", { count: MAX_ENTRIES }) }}</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-x-3">
          <el-form-item :label="$t('websiteKnowledge.fields.category')">
            <CatalogPresetInput
              v-model="item.category"
              preset="knowledgeCategories"
              show-all-on-focus
              :maxlength="100"
              :disabled="saving"
            />
          </el-form-item>
          <el-form-item class="md:col-span-2" :label="$t('websiteKnowledge.fields.conditions')">
            <el-input v-model="item.conditions" />
          </el-form-item>
        </div>
        <component
          :is="item.kind === 'resource' ? 'div' : 'details'"
          v-if="item.kind === 'resource' || item.target || item.field || item.value"
          class="mb-3"
        >
          <summary v-if="item.kind !== 'resource'" class="cursor-pointer text-muted text-[13px] mb-2">
            {{ $t("websiteKnowledge.imports.resourceDetails") }}
          </summary>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-x-3">
            <el-form-item :label="$t('websiteKnowledge.imports.resourceName')">
              <el-input v-model.trim="item.target" :placeholder="$t('websiteKnowledge.imports.nameExample')" />
            </el-form-item>
            <el-form-item :label="$t('websiteKnowledge.imports.field')">
              <el-input v-model.trim="item.field" :placeholder="$t('websiteKnowledge.imports.fieldExample')" />
            </el-form-item>
            <el-form-item :label="$t('websiteKnowledge.imports.suggestedValue')">
              <el-input v-model.trim="item.value" :placeholder="$t('websiteKnowledge.imports.valueExample')" />
            </el-form-item>
          </div>
        </component>
      </section>
    </el-form>
    <template #footer>
      <span class="mr-auto text-left text-[13px] text-muted leading-5">
        {{ $t(isSplit ? "websiteKnowledge.imports.splitNotice" : "websiteKnowledge.imports.editNotice") }}
      </span>
      <el-button :disabled="saving" @click="visible = false">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="saving"
        native-type="submit"
        :form="formId"
      >
        {{ isSplit ? $t("websiteKnowledge.imports.saveSplit", { count: form.rows.length }) : $t("common.save") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage, ElMessageBox, type FormInstance, type FormItemRule } from "element-plus";
import type { ImportCandidateKind, ImportSuggestion } from "@/types/website-assistant";
import CatalogPresetInput from "./CatalogPresetInput.vue";
import AppDialog from "@/components/AppDialog/index.vue";

interface Entry {
  id: number;
  item: ImportSuggestion;
  split?: { original: string; remaining: string; moved: string };
}

const props = defineProps<{
  initial?: ImportSuggestion;
  source: string | null;
  kinds: readonly ImportCandidateKind[];
  saving: boolean;
}>();
const visible = defineModel<boolean>({ required: true });
const emit = defineEmits<{ submit: [values: ImportSuggestion[]] }>();

const MAX_ENTRIES = 30;
const { t } = useI18n();
const formId = useId();
const formRef = ref<FormInstance>();
const form = reactive<{ rows: Entry[] }>({ rows: [] });
let nextId = 0;

const isSplit = computed(() => form.rows.length > 1);
const titleRules = computed<FormItemRule[]>(() => [
  { required: true, whitespace: true, message: t("websiteKnowledge.validation.titleRequired"), trigger: "blur" },
]);
const bodyRules = computed<FormItemRule[]>(() => [
  { required: true, whitespace: true, message: t("websiteKnowledge.imports.bodyRequired"), trigger: "blur" },
  { max: 20000, message: t("websiteKnowledge.imports.bodyLimit"), trigger: "blur" },
]);

watch(visible, (open) => {
  if (open && props.initial) {
    form.rows = [{ id: nextId++, item: { ...props.initial } }];
  }
}, { immediate: true });

async function splitSelection(index: number) {
  const row = form.rows[index];
  if (!row || props.saving || form.rows.length >= MAX_ENTRIES) return;
  const input = document.getElementById(`${formId}-body-${row.id}`) as HTMLTextAreaElement;
  const { selectionStart: start, selectionEnd: end, value: original } = input;
  const moved = original.slice(start, end).trim();
  const remaining = (original.slice(0, start) + original.slice(end)).trim();
  if (!moved || !remaining) {
    ElMessage.warning(t("websiteKnowledge.imports.selectPart"));
    input.focus();
    return;
  }

  const { kind, category, target } = row.item;
  const id = nextId++;
  row.item.body = remaining;
  form.rows.splice(index + 1, 0, {
    id,
    item: { kind, category, target: kind === "resource" ? target : "", title: "", body: moved, conditions: "", field: "", value: "" },
    split: { original, remaining, moved },
  });
  await nextTick();
  document.getElementById(`${formId}-entry-${id}`)?.scrollIntoView({ block: "start" });
  document.getElementById(`${formId}-title-${id}`)?.focus({ preventScroll: true });
}

async function mergeBack(index: number) {
  const row = form.rows[index];
  const previous = form.rows[index - 1];
  if (!row || !previous || props.saving) return;
  const { split, item } = row;
  if (item.title.trim() || item.conditions || item.field || item.value
    || item.category !== previous.item.category || item.kind !== previous.item.kind
    || (item.target && item.target !== previous.item.target)) {
    try {
      await ElMessageBox.confirm(
        t("websiteKnowledge.imports.mergeNotice", { number: index + 1 }),
        t("websiteKnowledge.imports.mergeBack"),
        { confirmButtonText: t("common.confirm"), cancelButtonText: t("common.cancel") },
      );
    } catch {
      return;
    }
  }
  // 没有改过正文时恢复原来的选区位置，否则保留两边的最新文字。
  previous.item.body = split && previous.item.body === split.remaining && item.body === split.moved
    ? split.original
    : [previous.item.body, item.body].filter(Boolean).join("\n");
  form.rows.splice(index, 1);
  await nextTick();
  document.getElementById(`${formId}-body-${previous.id}`)?.focus();
}

async function handleSubmit() {
  if (!formRef.value || props.saving || !form.rows.length) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) {
    document.getElementById(formId)?.querySelector<HTMLElement>(".is-error input, .is-error textarea")?.focus();
    return;
  }
  emit("submit", form.rows.map(({ item }) => ({ ...item, title: item.title.trim(), body: item.body.trim() })));
}
</script>
