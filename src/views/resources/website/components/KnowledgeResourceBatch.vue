<template>
  <AppDialog
    :model-value="true"
    :title="$t('websiteKnowledge.imports.commitResourcesTitle')"
    size="xl"
    :busy="busy"
    append-to-body
    @update:model-value="emit('close')"
  >
    <div class="flex flex-col gap-4">
      <el-alert :closable="false" type="info" :title="label('batchHint', { version: baseVersion })" />
      <el-alert
        v-if="conflict"
        :closable="false"
        type="warning"
        :title="label('conflict')"
      />
      <el-alert
        v-if="error"
        :closable="false"
        type="error"
        :title="error"
      />
      <section
        v-for="(row, index) in rows"
        :key="row.candidates[0]!.id"
        class="rounded border border-solid border-[var(--divider-color)] p-4 flex flex-col gap-3"
      >
        <strong>{{ index + 1 }}. {{ targetName(row) }}</strong>
        <div v-for="item in row.candidates" :key="item.id" class="text-sm break-words">
          {{ item.content.title }} / {{ item.content.body }}
          <div v-if="item.content.conditions" class="text-xs text-muted">
            {{ item.content.conditions }}
          </div>
        </div>
        <el-alert
          v-if="row.candidates[0]!.comparison === 'ambiguous'"
          type="warning"
          :closable="false"
          :title="label('ambiguous')"
        />
        <div v-if="!row.original && row.candidates[0]!.current?.length" class="flex flex-wrap gap-2">
          <el-button
            v-for="match in row.candidates[0]!.current"
            :key="match.record.id"
            :disabled="busy || conflict"
            @click="choose(row, match)"
          >
            {{ groupLabel(match.group) }} / {{ resourceName(match) }} / {{ match.record.address || match.record.nameEn || match.record.id }}
          </el-button>
        </div>
        <div class="flex gap-2 flex-wrap items-center">
          <el-select
            autocomplete="new-password"
            :model-value="row.group"
            :placeholder="label('resourceType')"
            :aria-label="label('resourceType')"
            class="max-w-48"
            :disabled="busy || conflict"
            @change="(group) => changeGroup(row, group)"
          >
            <el-option
              v-for="group in RESOURCE_GROUPS"
              :key="group"
              :value="group"
              :label="groupLabel(group)"
            />
          </el-select>
          <div v-if="row.group" class="min-w-48 flex-1">
            <WebsiteCatalogSelect
              :model-value="row.targetId"
              :group="row.group"
              :labels="row.original ? { [row.targetId]: resourceName(row.original) } : {}"
              :version="baseVersion"
              :disabled="busy || conflict"
              business-unit="website"
              :placeholder="label('chooseTarget')"
              @update:model-value="(id) => loadTarget(row, id)"
            />
          </div>
          <el-button v-if="row.group && !row.targetId && !row.change" :disabled="busy || conflict" @click="edit(row)">
            {{ label("createResource") }}
          </el-button>
          <el-button v-if="row.change" :disabled="busy || conflict" @click="edit(row)">
            {{ label("editResource") }}
          </el-button>
        </div>
        <div v-if="row.change" class="flex flex-col gap-2">
          <span class="text-sm font-500">{{ row.targetId ? $t("common.edit") : $t("common.create") }} / {{ resourceName(row.change) }}</span>
          <div v-for="item in row.candidates" :key="item.id" class="grid grid-cols-1 md:grid-cols-4 gap-3 items-start bg-[var(--surface-muted)] p-3 rounded text-sm">
            <el-form-item class="min-w-0 !mb-0" label-position="top" :label="label('field')">
              <el-select
                autocomplete="new-password"
                :model-value="selected[item.id]"
                :disabled="busy || conflict"
                :placeholder="label('manualField')"
                clearable
                @change="(key) => pickField(row, item.id, key)"
              >
                <el-option
                  v-for="field in fields(row)"
                  :key="field.key"
                  :label="fieldLabel(field)"
                  :value="field.key"
                />
              </el-select>
            </el-form-item>
            <el-form-item class="min-w-0 !mb-0" label-position="top" :label="label('currentValue')">
              <div class="min-h-8 flex flex-col justify-center leading-5 break-words">
                <span>{{ originalValue(row, item) || "-" }}</span>
                <div v-if="extractedValue(row, item)" class="mt-1 text-xs text-muted">
                  {{ label("originalSnapshot", { version: item.config_version }) }} {{ extractedValue(row, item) }}
                </div>
              </div>
            </el-form-item>
            <el-form-item class="min-w-0 !mb-0" label-position="top" :label="label('suggestedValue')">
              <div class="min-h-8 flex flex-wrap items-center gap-x-2 gap-y-1 leading-5 break-words">
                <span>{{ selected[item.id] === item.content.field ? "" : item.content.field }} {{ item.content.value || item.content.body }}</span>
                <el-button
                  v-if="item.content.value && selected[item.id]"
                  link
                  type="primary"
                  :disabled="busy || conflict"
                  @click="applySuggestion(row, item)"
                >
                  {{ label("adopt") }}
                </el-button>
              </div>
            </el-form-item>
            <el-form-item class="min-w-0 !mb-0" label-position="top" :label="label('finalValue')">
              <el-input
                v-if="selected[item.id]"
                :model-value="fieldFor(row, item)?.value"
                :disabled="busy || conflict"
                @update:model-value="(value) => writeValue(row, item, value)"
              />
              <span v-else class="min-h-8 inline-flex items-center text-muted">{{ label("manualField") }}</span>
            </el-form-item>
          </div>
          <el-alert
            v-if="!changed(row)"
            :closable="false"
            type="warning"
            :title="label('unchanged')"
          />
          <el-checkbox v-model="row.confirmed" :disabled="busy || conflict || !changed(row)">
            {{ label("checked") }}
          </el-checkbox>
        </div>
        <div v-if="conflict" class="text-sm">
          <strong>{{ label("latest") }}</strong>
          <div v-for="old in row.candidates" :key="old.id">
            {{ latestValue(row, old) }}
          </div>
        </div>
      </section>
    </div>
    <template #footer>
      <el-button :disabled="busy" @click="emit('close')">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        v-if="conflict"
        type="primary"
        :loading="busy"
        @click="restart"
      >
        {{ label("restart") }}
      </el-button>
      <el-button
        v-else
        type="primary"
        :loading="busy"
        :disabled="!ready"
        @click="submit"
      >
        {{ label("confirmBatchCommit") }}
      </el-button>
    </template>
  </AppDialog>
  <component
    :is="editors[editing.group]"
    v-if="editing?.group"
    :ref="openForm"
    class="hidden"
    v-bind="editorProps"
  >
    <template #suggestions>
      <div class="max-h-28 overflow-auto shrink-0 text-sm px-3 py-2 bg-[var(--surface-muted)]">
        <div v-for="{ id, content } in editing.candidates" :key="id">
          {{ content.title }} / {{ content.field }} {{ content.value || content.body }} {{ content.conditions }}
        </div>
        <span class="text-xs text-muted">{{ label("staged") }}</span>
      </div>
    </template>
  </component>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, shallowRef } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage } from "element-plus";
import { isApiError } from "@/api/request";
import AppDialog from "@/components/AppDialog/index.vue";
import { websiteAssistantService } from "@/services/website-assistant.service";
import { websiteErrorMessage, websiteService } from "@/services/website.service";
import type { CatalogItemInfo, CatalogProfile, WebsiteConfigEditorProps, WebsiteResourceRecord } from "@/types/website";
import type { ImportCandidate, ImportResourceChange, ImportResourceGroup, ImportResourceMatch } from "@/types/website-assistant";
import {
  cloneImport, importFields, matchingField, normalizedValue, RESOURCE_GROUPS, resourceName, resourceReviews, selectResource,
  type ImportField, type ResourceReview,
} from "../import-resource";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";

const props = defineProps<{
  candidates: ImportCandidate[];
  fileId: string;
  version: number;
  reload: () => Promise<boolean>;
}>();
const emit = defineEmits<{ close: []; saved: [] }>();
const { t } = useI18n();
const label = (key: string, args: Record<string, number> = {}) => t("websiteKnowledge.imports." + key, args);
const editors = {
  cities: defineAsyncComponent(() => import("./WebsiteConfigCities.vue")),
  places: defineAsyncComponent(() => import("./WebsiteCatalogPlaces.vue")),
  hotels: defineAsyncComponent(() => import("./WebsiteConfigHotels.vue")),
  attractions: defineAsyncComponent(() => import("./WebsiteConfigAttractions.vue")),
  routes: defineAsyncComponent(() => import("./WebsiteConfigRoutes.vue")),
  journeys: defineAsyncComponent(() => import("./WebsiteCatalogJourneys.vue")),
  trains: defineAsyncComponent(() => import("./WebsiteCatalogTrains.vue")),
};
const baseVersion = ref(props.version);
const rows = ref<ResourceReview[]>([]);
const selected = ref<Record<string, string>>({});
const editing = shallowRef<ResourceReview>();
const busy = ref(false);
const conflict = ref(false);
const error = ref("");
const references = ref<Record<string, string>>({});
const info = ref<CatalogItemInfo>({});
const opened = ref(false);
const ready = computed(() => !conflict.value && !editing.value && rows.value.length > 0
  && rows.value.every((row) => row.change && row.confirmed && changed(row)));
const editorProps = computed(() => ({
  businessUnit: "website" as const, version: baseVersion.value, references: references.value, rows: [],
  editable: true, saving: false, saveRecord: stage, deleteRecord: async () => false,
  defaultLinkSource: "routes", batchUpdateTrains: async () => false,
  importReview: { target: editing.value?.candidates[0]?.content.target || "", create: !editing.value?.targetId, close: closeForm },
} satisfies WebsiteConfigEditorProps & { rows: never[]; defaultLinkSource: "routes"; batchUpdateTrains: () => Promise<boolean> }));

initialize();

function initialize() {
  rows.value = resourceReviews(props.candidates);
  baseVersion.value = props.version;
  selected.value = {};
  for (const row of rows.value) mapFields(row);
  error.value = "";
  conflict.value = false;
}

function groupLabel(group: ImportResourceGroup) {
  return t(group === "journeys" ? "websiteConfig.catalog.routeSubTabs.journeys" : "websiteConfig.tabs." + group);
}
function targetName(row: ResourceReview) {
  const first = row.candidates[0]!.content;
  return first.target || first.title;
}
function fields(row: ResourceReview) {
  return row.change ? importFields(row.change) : [];
}
function fieldLabel(field: ImportField) {
  return [t("websiteKnowledge.imports.fields." + field.key.split(".")[0]), field.caption].filter(Boolean).join(" / ");
}
function fieldFor(row: ResourceReview, item: ImportCandidate) {
  return fields(row).find((field) => field.key === selected.value[item.id]);
}
function originalValue(row: ResourceReview, item: ImportCandidate) {
  return row.original && importFields(row.original).find((field) => field.key === selected.value[item.id])?.value;
}
function extractedValue(row: ResourceReview, item: ImportCandidate) {
  const previous = item.original?.find((m) => m.record.id === row.targetId);
  return previous && importFields(previous).find((field) => field.key === selected.value[item.id])?.value;
}
function mapFields(row: ResourceReview) {
  for (const item of row.candidates) selected.value[item.id] = matchingField(fields(row), item.content.field);
}
function pickField(row: ResourceReview, id: string, key?: string) {
  const previous = selected.value[id];
  if (previous && !row.candidates.some((item) => item.id !== id && selected.value[item.id] === previous)) {
    const old = row.original && importFields(row.original).find((f) => f.key === previous);
    const current = fields(row).find((f) => f.key === previous);
    if (old && current && old.value !== current.value) {
      ElMessage.warning(label("resetField"));
      return;
    }
  }
  row.confirmed = false;
  selected.value[id] = key || "";
}
function writeValue(row: ResourceReview, item: ImportCandidate, value: string) {
  const field = fieldFor(row, item);
  if (!field) return;
  row.confirmed = false;
  field.set(value);
}
function applySuggestion(row: ResourceReview, item: ImportCandidate) {
  const field = fieldFor(row, item);
  if (!field) return;
  const value = normalizedValue(field.kind, item.content.value);
  if (!value) return ElMessage.warning(label("invalidValue"));
  writeValue(row, item, value);
}
function changed(row: ResourceReview) {
  if (!row.change) return false;
  if (!row.original) return true;
  const { group, record, profile } = row.change;
  return JSON.stringify(record) !== JSON.stringify(row.original.record)
    || (!["places", "journeys", "trains"].includes(group) && JSON.stringify(profile) !== JSON.stringify(row.original.profile));
}
function changeGroup(row: ResourceReview, group: ImportResourceGroup) {
  selectResource(row);
  row.group = group;
  mapFields(row);
}
function choose(row: ResourceReview, match?: ImportResourceMatch) {
  if (match && rows.value.some((other) => other !== row && other.targetId === match.record.id)) {
    ElMessage.warning(label("sameTarget"));
    return;
  }
  selectResource(row, match);
  mapFields(row);
}
async function loadTarget(row: ResourceReview, id: string) {
  if (!id || !row.group) return choose(row);
  busy.value = true;
  try {
    const detail = await websiteService.catalogDetail(row.group, id, { version: baseVersion.value, businessUnit: "website" });
    choose(row, cloneImport({ group: row.group, record: detail.item.record, profile: detail.item.profile }) as unknown as ImportResourceMatch);
  } catch (cause) {
    await handleFailure(cause);
  } finally {
    busy.value = false;
  }
}

async function edit(row: ResourceReview) {
  if (!row.group || busy.value || editing.value) return;
  busy.value = true;
  try {
    references.value = {};
    info.value = {};
    if (row.targetId) {
      const detail = await websiteService.catalogDetail(row.group, row.targetId, { version: baseVersion.value, businessUnit: "website" });
      references.value = detail.references;
      info.value = detail.item.info;
    }
    opened.value = false;
    editing.value = row;
  } catch (cause) {
    await handleFailure(cause);
  } finally {
    busy.value = false;
  }
}
function openForm(instance: unknown) {
  const row = editing.value;
  if (!instance || !row || opened.value) return;
  opened.value = true;
  const editor = instance as { openEditor: (input?: unknown) => void };
  editor.openEditor(row.change ? { ...row.change, info: info.value, warnings: [] } : undefined);
}
function closeForm() {
  editing.value = undefined;
}
async function stage(record: WebsiteResourceRecord, create: boolean, profile?: CatalogProfile) {
  const row = editing.value;
  if (!row?.group) return false;
  const change = cloneImport({ action: create ? "create" : "update", group: row.group, record, profile }) as unknown as ImportResourceChange;
  if (change.group === "attractions") {
    const next = change.profile;
    if (next?.referenceTicketId !== row.original?.profile?.referenceTicketId) {
      ElMessage.warning(label("cannotChangeReferenceTicket"));
      return false;
    }
    const tickets = (next?.tickets ?? []) as { id: string; amount?: string }[];
    change.record.price = tickets.find((ticket) => ticket.id === next?.referenceTicketId)?.amount ?? "0.00";
  }
  const evidence = (change.profile?.evidence ?? change.record.evidence) as { pending?: boolean; checkedOn?: string } | undefined;
  if (create && change.record.status === "enabled" && (evidence?.pending || !evidence?.checkedOn)) {
    ElMessage.warning(label("unverifiedMustStayDisabled"));
    return false;
  }
  row.change = change;
  row.confirmed = false;
  mapFields(row);
  return true;
}

function latestValue(row: ResourceReview, old: ImportCandidate) {
  const latest = props.candidates.find((item) => item.id === old.id);
  if (!latest) return label("invalidCandidate");
  const match = latest.current?.find((m) => m.record.id === row.targetId);
  const field = match && importFields(match).find((f) => f.key === selected.value[old.id]);
  return [latest.content.title, latest.content.value, field?.value || label("manualField")].filter(Boolean).join(" / ");
}
async function handleFailure(cause: unknown) {
  error.value = websiteErrorMessage(cause);
  if (isApiError(cause) && (cause.status === 409 || cause.code === "CONFLICT")) {
    conflict.value = true;
    await props.reload();
  }
}
async function restart() {
  busy.value = true;
  try {
    if (!(await props.reload())) {
      error.value = label("reloadFailed");
      return;
    }
    if (!props.candidates.length) return emit("close");
    initialize();
  } finally {
    busy.value = false;
  }
}
async function submit() {
  if (!ready.value || busy.value) return;
  const items = [];
  for (const row of rows.value) {
    const change = cloneImport(row.change!);
    for (const item of row.candidates) {
      const field = fieldFor(row, item);
      if (field) {
        const value = normalizedValue(field.kind, field.value);
        if (!value) {
          error.value = label("invalidValue");
          return;
        }
        importFields(change).find((f) => f.key === field.key)?.set(value);
      }
      items.push({ id: item.id, version: item.version, change });
    }
  }
  busy.value = true;
  error.value = "";
  try {
    await websiteAssistantService.commitResources(props.fileId, { configVersion: baseVersion.value, items });
    ElMessage.success(label("resourcesCommitted"));
    emit("saved");
  } catch (cause) {
    await handleFailure(cause);
  } finally {
    busy.value = false;
  }
}
</script>
