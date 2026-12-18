<template>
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
  <SectionCard v-loading="loading" :fill="!channel">
    <FeedbackState
      v-if="error"
      type="error"
      :description="error"
      retryable
      @retry="load"
    />
    <template v-else>
      <TableToolbar v-if="editable && !channel" :refreshable="false">
        <el-button type="primary" :disabled="loading" @click="emit('create')">
          {{ $t("common.create") }}
        </el-button>
      </TableToolbar>
      <DataTable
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
          v-if="!channel"
          prop="seats"
          :label="$t('resource.seats')"
          width="100"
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
            {{ $t('common.' + row.status) }}
          </template>
        </el-table-column>
        <el-table-column
          :label="$t('common.actions')"
          width="92"
          fixed="right"
          align="center"
        >
          <template #default="{ row }">
            <RowActions>
              <el-button
                type="primary"
                link
                :disabled="loading"
                @click="emit('select', row as VehicleGalleryRow)"
              >
                {{ $t(channel ? 'common.select' : editable ? 'common.edit' : 'common.view') }}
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
import type { VehicleGalleryRow, VehicleUnit } from "@/types/vehicle-gallery";
import DataTable from "@/components/DataTable/index.vue";
import FeedbackState from "@/components/FeedbackState/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import RowActions from "@/components/RowActions/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { vehicleGalleryService } from "@/services/vehicle-gallery.service";
import { websiteErrorMessage } from "@/services/website.service";
import { runOnEnter } from "@/utils";

const props = defineProps<{ channel?: "mail" | "whatsapp"; editable?: boolean }>();
const emit = defineEmits<{ create: []; select: [row: VehicleGalleryRow] }>();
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
    units.value = result.units ?? [];
    rows.value = result.list;
    total.value = result.total;
  } catch (cause) {
    if (current === generation) error.value = websiteErrorMessage(cause);
  } finally {
    if (current === generation) loading.value = false;
  }
}
defineExpose({ load, reset, units });
</script>
