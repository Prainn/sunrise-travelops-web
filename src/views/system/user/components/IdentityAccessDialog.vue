<template>
  <AppDialog
    :model-value="true"
    :title="target.name + ' — ' + t('identityAccess.title')"
    size="lg"
    :busy="saving"
    @close="emit('close')"
  >
    <FilterBar variant="compact" :resettable="false">
      <el-form-item :label="t('common.search')" class="filter-bar__wide">
        <el-input v-model="keyword" clearable :placeholder="t('identityAccess.searchPlaceholder')" />
      </el-form-item>
    </FilterBar>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    />
    <div v-loading="loading" class="min-h-24 mt-3">
      <el-tabs v-if="data" v-model="tab">
        <el-tab-pane name="pages" :label="t('identityAccess.pages')" />
        <el-tab-pane name="actions" :label="t('identityAccess.actions')" />
        <el-tab-pane v-if="data.notifications" name="notifications" :label="t('identityAccess.notifications')" />
      </el-tabs>
      <el-collapse v-if="groups.size" v-model="expandedGroups[panelStateKey]">
        <el-collapse-item
          v-for="[group, items] in groups"
          :key="group"
          :name="group"
          :title="group"
        >
          <div v-for="item in items" :key="item.key" class="flex items-center justify-between gap-3 border-b border-[var(--divider-color)] py-2">
            <div>
              <div>{{ itemName(item) }}</div>
              <small class="mt-1 inline-flex items-center gap-1 leading-[20px] text-muted">
                <span>{{ t('identityAccess.savedResult') }}</span>
                <el-tag :type="item.effective ? 'success' : 'danger'" size="small">
                  {{ t(item.effective ? 'identityAccess.on' : 'identityAccess.off') }}
                </el-tag>
              </small>
            </div>
            <el-select
              class="w-44!"
              :model-value="setting(item.key)"
              :disabled="saving"
              autocomplete="new-password"
              @change="set(item.key, $event)"
            >
              <el-option value="inherit" :label="t('identityAccess.inherit')" :title="t('identityAccess.roleDefault', { value: t(item.inherited ? 'identityAccess.on' : 'identityAccess.off') })" />
              <el-option value="allow" :label="t('identityAccess.allow')" />
              <el-option value="deny" :label="t('identityAccess.deny')" />
            </el-select>
          </div>
        </el-collapse-item>
      </el-collapse>
      <el-empty v-if="data && !groups.size && (keyword.trim() || tab === 'notifications')" :description="keyword.trim() ? t('common.noMatch') : t('identityAccess.noNotifications')" />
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
import FilterBar from "@/components/FilterBar/index.vue";
import { identityAccessService, type AccessItem, type IdentityAccess } from "@/services/identity-access.service";

const props = defineProps<{target:{id:string;name:string}}>();
const emit = defineEmits<{close:[]}>();
const { t } = useI18n();
const loading = ref(true);
const saving = ref(false);
const error = ref("");
type AccessTab = "pages" | "actions" | "notifications";
const tab = ref<AccessTab>("pages");
const keyword = ref("");
const expandedGroups = reactive<Record<AccessTab | "search", string[]>>({
  pages: [], actions: [], notifications: [], search: [],
});
const panelStateKey = computed(() => keyword.value.trim() ? "search" : tab.value);
const data = ref<IdentityAccess>();
const settings = ref<Record<string, boolean>>({});
function sameSettings(a: Record<string, boolean>, b?: Record<string, boolean>) {
  if (!b) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  return keysA.length === keysB.length && keysA.every((key) => a[key] === b[key]);
}
const dirty = computed(() => Boolean(data.value) && !sameSettings(settings.value, data.value?.settings));
function itemName(item: AccessItem) {
  if (item.key.startsWith("notification:")) return t("notificationSettings.types." + item.key.slice("notification:".length));
  return item.title ? t("route." + item.title) : item.label ?? "";
}
const groups = computed(() => {
  const result = new Map<string, AccessItem[]>();
  const query = keyword.value.trim().toLowerCase();
  for (const row of data.value?.[tab.value] ?? []) {
    const group = row.group ? t("route." + row.group) : t("identityAccess.modules." + row.key.split(":")[0]);
    if (query && ![itemName(row), group, row.key].some(text => text.toLowerCase().includes(query))) continue;
    if (!result.has(group)) result.set(group, []);
    result.get(group)!.push(row);
  }
  return result;
});
watchEffect(() => {
  if (panelStateKey.value === "search") expandedGroups.search = [...groups.value.keys()];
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
