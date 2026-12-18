<template>
  <SectionCard fill>
    <template #header>
      <FilterBar @reset="reset">
        <el-form-item class="filter-bar__wide" :label="$t('common.keywords')">
          <el-input
            v-model="keyword"
            clearable
            :placeholder="$t('vehicleGallery.search')"
            @input="debounce.schedule"
            @keydown.enter="runOnEnter($event, search)"
          />
        </el-form-item>
        <template #actions>
          <TableToolbar :refreshing="loading" @refresh="load" />
        </template>
      </FilterBar>
    </template>
    <FeedbackState
      v-if="error"
      type="error"
      :description="error"
      retryable
      @retry="load"
    />
    <template v-else>
      <DataTable
        :loading="loading"
        :fill="!channel"
        :data="rows"
        row-key="id"
        :empty-text="keyword ? $t('common.noMatch') : channel ? $t('vehicleGallery.empty.' + channel) : $t('common.noData')"
      >
        <el-table-column :label="$t('resource.vehicleModel')" min-width="164">
          <template #default="{ row }">
            <div class="flex items-center gap-2">
              <img
                v-if="row.photos.length"
                width="56"
                height="40"
                :src="row.photos[0].thumbnailUrl"
                alt=""
                class="w-[56px] h-[40px] object-cover rounded"
                loading="lazy"
              >
              <div class="min-w-0">
                <div class="font-medium break-words">
                  {{ row.name }}
                </div>
                <div class="text-xs text-muted">
                  {{ row.code }}
                </div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="!channel" :label="$t('itinerary.vehicleServiceLevel')" width="130">
          <template #default="{ row }">
            {{ $t("resource.vehicleServiceLevels." + row.serviceLevel) }}
          </template>
        </el-table-column>
        <el-table-column
          prop="seats"
          :label="$t('resource.seats')"
          width="100"
          :align="channel ? 'center' : 'left'"
        />
        <el-table-column :label="$t('vehicleGallery.photos')" width="96" align="center">
          <template #default="{ row }">
            {{ row.photos.length }}
          </template>
        </el-table-column>
        <el-table-column
          v-if="!channel"
          :label="$t('common.status')"
          width="108"
          align="center"
        >
          <template #default="{ row }">
            <el-tag :type="row.status === 'enabled' ? 'success' : 'info'">
              {{ $t('common.' + row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          :label="$t('common.actions')"
          :width="editable && !channel ? 148 : 92"
          fixed="right"
          align="center"
        >
          <template #default="{ row }">
            <RowActions>
              <el-button
                type="primary"
                link
                :disabled="loading || isPending(row.id)"
                @click="emit('select', row as VehicleGalleryRow)"
              >
                {{ $t(channel ? 'common.select' : editable ? 'common.edit' : 'common.view') }}
              </el-button>
              <el-button
                v-if="editable && !channel"
                v-has-perm="'website:config:update'"
                type="danger"
                link
                :disabled="loading || isPending(row.id)"
                @click="deleteVehicle(row as VehicleGalleryRow)"
              >
                {{ $t('common.delete') }}
              </el-button>
            </RowActions>
          </template>
        </el-table-column>
      </DataTable>
      <Pagination
        v-model:page="page"
        v-model:limit="pageSize"
        :total="total"
        :variant="channel ? 'compact' : 'default'"
        @pagination="load"
      />
    </template>
  </SectionCard>
</template>
<script setup lang="ts">
import { onMounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import type { VehicleGalleryRow, VehicleUnit } from "@/types/vehicle-gallery";
import DataTable from "@/components/DataTable/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { usePendingActions } from "@/composables/usePendingActions";
import { vehicleGalleryService } from "@/services/vehicle-gallery.service";
import { websiteErrorMessage } from "@/services/website.service";
import { runOnEnter } from "@/utils";
import { formatDeleteLabel } from "@/utils/delete-confirmation";

const props = defineProps<{ channel?: "mail" | "whatsapp"; editable?: boolean }>();
const emit = defineEmits<{ select: [row: VehicleGalleryRow] }>();
const { t } = useI18n();
const { run, isPending } = usePendingActions();
const keyword = ref("");
const units = ref<VehicleUnit[]>([]);
const rows = ref<VehicleGalleryRow[]>([]);
const page = ref(1);
const pageSize = ref(props.channel ? 10 : 20);
const total = ref(0);
const loading = ref(false);
const error = ref("");
let generation = 0;
const debounce = useDebouncedSearch({ search, onInput: () => { page.value = 1; } });
onMounted(load);
function reset() {
  keyword.value = "";
  search();
}
function search() {
  page.value = 1;
  void load();
}
async function load() {
  debounce.cancel();
  const current = ++generation;
  loading.value = true;
  error.value = "";
  try {
    const result = await vehicleGalleryService.list({
      page: page.value, pageSize: pageSize.value, keyword: keyword.value.trim(), ...(props.channel ? { channel: props.channel } : {}),
    });
    if (current !== generation) return;
    const lastPage = Math.max(1, Math.ceil(result.total / pageSize.value));
    if (page.value > lastPage) {
      page.value = lastPage;
      await load();
      return;
    }
    units.value = result.units ?? [];
    rows.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (current === generation) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === generation) loading.value = false;
  }
}
function deleteVehicle(row: VehicleGalleryRow) {
  if (!props.editable || props.channel || loading.value) return;
  return run(row.id, async () => {
    const name = formatDeleteLabel(row.name, row.code);
    try {
      await ElMessageBox.confirm(t("vehicleGallery.deleteConfirm", { name }), t("common.tip"), {
        type: "warning",
        confirmButtonType: "danger",
        confirmButtonText: t("common.delete"),
        cancelButtonText: t("common.cancel"),
      });
    } catch {
      return;
    }
    try {
      await vehicleGalleryService.remove(row.id, row.version);
      ElMessage.success(t("common.deleteSuccess"));
      await load();
    } catch (cause) {
      ElMessage.error(websiteErrorMessage(cause));
    }
  });
}
defineExpose({ load, reset, units, loading, error });
</script>
