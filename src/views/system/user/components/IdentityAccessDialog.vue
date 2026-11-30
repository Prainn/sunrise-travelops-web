<template>
  <AppDialog
    :model-value="true"
    :title="target.name + ' — ' + t('identityAccess.title')"
    size="lg"
    :busy="saving"
    @close="emit('close')"
  >
    <el-alert :title="t('identityAccess.notice')" type="info" :closable="false" />
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    />
    <div v-loading="loading" class="min-h-24">
      <el-tabs v-if="data" v-model="tab">
        <el-tab-pane name="pages" :label="t('identityAccess.pages')" />
        <el-tab-pane name="actions" :label="t('identityAccess.actions')" />
      </el-tabs>
      <section v-for="[group, items] in groups" :key="group">
        <h3>{{ group }}</h3>
        <div v-for="item in items" :key="item.key" class="flex items-center justify-between gap-3 border-b border-[var(--divider-color)] py-2">
          <div>
            <div>{{ item.title ? t('route.' + item.title) : item.label }}</div>
            <small class="text-muted">{{ t('identityAccess.savedResult') }}{{ t(item.effective ? 'identityAccess.on' : 'identityAccess.off') }}</small>
          </div>
          <el-select
            class="w-44!"
            :model-value="setting(item.key)"
            :disabled="saving"
            @change="set(item.key, $event)"
          >
            <el-option value="inherit" :label="t('identityAccess.inherit') + ' (' + t(item.inherited ? 'identityAccess.on' : 'identityAccess.off') + ')'" />
            <el-option value="allow" :label="t('identityAccess.allow')" />
            <el-option value="deny" :label="t('identityAccess.deny')" />
          </el-select>
        </div>
      </section>
    </div>
    <template #footer>
      <el-button :disabled="saving" @click="emit('close')">
        {{ t('common.cancel') }}
      </el-button>
      <el-button
        type="primary"
        :disabled="!data || !dirty"
        :loading="saving"
        @click="save"
      >
        {{ t('common.save') }}
      </el-button>
    </template>
  </AppDialog>
</template>
<script setup lang="ts">
import AppDialog from "@/components/AppDialog/index.vue";
import { identityAccessService, type AccessItem, type IdentityAccess } from "@/services/identity-access.service";

const props = defineProps<{target:{id:string;name:string}}>();
const emit = defineEmits<{close:[]}>();
const { t } = useI18n();
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const tab = ref<"pages" | "actions">("pages");
const data = ref<IdentityAccess>();
const settings = ref<Record<string, boolean>>({});
const dirty = computed(() => JSON.stringify(settings.value) !== JSON.stringify(data.value?.settings));
const groups = computed(() => {
  const result = new Map<string, AccessItem[]>();
  for (const row of data.value?.[tab.value] ?? []) {
    const group = row.group ? t("route." + row.group) : t("identityAccess.modules." + row.key.split(":")[0]);
    if (!result.has(group)) result.set(group, []);
    result.get(group)!.push(row);
  }
  return result;
});
function setting(key:string) {
  return settings.value[key] === undefined ? "inherit" : settings.value[key] ? "allow" : "deny";
}
function set(key:string, value:string) {
  if (value === "inherit") delete settings.value[key];
  else settings.value[key] = value === "allow";
}
onMounted(async () => {
  try {
    data.value = await identityAccessService.get(props.target.id);
    settings.value = { ...data.value.settings };
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : t("identityAccess.loadFailed");
  } finally {
    loading.value = false;
  }
});
async function save() {
  if (!data.value || saving.value) return;
  saving.value = true;
  error.value = "";
  try {
    await identityAccessService.save(props.target.id, data.value.version, settings.value);
    ElMessage.success(t("identityAccess.saved"));
    emit("close");
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : t("identityAccess.saveFailed");
  } finally {
    saving.value = false;
  }
}
</script>
