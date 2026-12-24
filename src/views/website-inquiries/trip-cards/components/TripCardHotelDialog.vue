<template>
  <AppDialog
    v-model="visible"
    :title="$t('tripCard.day.pickHotel')"
    size="lg"
    destroy-on-close
  >
    <el-tabs v-model="source">
      <el-tab-pane name="website" :label="$t('websiteItineraryUi.hotelSources.config')">
        <el-form label-position="top" class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1" @submit.prevent>
          <el-form-item :label="$t('itinerary.hotelCostCity')">
            <WebsiteConfigSelect
              v-model="params.cityId"
              group="cities"
              business-unit="website"
              status="enabled"
              :labels="{}"
              :placeholder="$t('itinerary.allCities')"
              nullable
              @update:model-value="search"
            />
          </el-form-item>
          <el-form-item :label="$t('common.keywords')">
            <el-input
              v-model="params.keyword"
              clearable
              :placeholder="$t('websiteItineraryUi.bilingualKeywordPlaceholder')"
              @update:model-value="debounced.schedule"
              @keydown.enter="runOnEnter($event, search)"
              @clear="search"
            />
          </el-form-item>
        </el-form>
        <DataTable
          :data="list"
          row-key="id"
          size="small"
          :height="260"
          :filtered="Boolean(params.cityId || params.keyword.trim())"
          :loading="loading || waiting"
          :error="error"
          highlight-current-row
          :current-row-key="selected?.id"
          @retry="fetchHotels"
          @row-click="pick"
        >
          <el-table-column width="48" align="center">
            <template #default="{ row }">
              <el-radio
                :model-value="selected?.id"
                :value="row.id"
                :aria-label="row.name"
                @change="pick(row as Hotel)"
              />
            </template>
          </el-table-column>
          <el-table-column :label="$t('common.name')" min-width="180">
            <template #default="{ row }">
              <div>{{ row.name }}</div>
              <div v-if="narrow" class="text-xs text-muted">
                {{ [row.city, row.address].filter(Boolean).join(" ") }}
              </div>
            </template>
          </el-table-column>
          <el-table-column
            v-if="!narrow"
            :label="$t('itinerary.hotelCostCity')"
            prop="city"
            min-width="120"
          />
          <el-table-column
            v-if="!narrow"
            :label="$t('common.address')"
            prop="address"
            min-width="200"
            show-overflow-tooltip
          />
        </DataTable>
        <Pagination
          v-model:page="params.page"
          v-model:limit="params.pageSize"
          class="mt-3"
          variant="compact"
          :page-sizes="[10, 20, 50]"
          :total="total"
          @pagination="fetchHotels"
        />
      </el-tab-pane>
      <el-tab-pane name="public" :label="$t('tripCard.day.publicHotels')">
        <WebsitePublicResourcePicker
          v-if="source === 'public'"
          kind="hotel"
          :model-value="selected?.id ?? null"
          :linked-city-id="null"
          @select="pick"
        />
      </el-tab-pane>
    </el-tabs>
    <template #footer>
      <el-button @click="visible = false">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :disabled="!selected"
        :loading="resolving"
        @click="confirm"
      >
        {{ $t("common.confirm") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";
import { ElMessage } from "element-plus";
import { ApiError } from "@/api/request";
import AppDialog from "@/components/AppDialog/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import { useDebouncedSearch } from "@/composables/useDebouncedSearch";
import { usePageTable } from "@/composables/usePageTable";
import { websiteErrorMessage, websiteService, type WebsiteResourceOption } from "@/services/website.service";
import type { WebsiteConfigHotel } from "@/types/website";
import { runOnEnter } from "@/utils";
import WebsiteConfigSelect from "@/views/resources/website/components/WebsiteConfigSelect.vue";
import WebsitePublicResourcePicker from "../../components/WebsitePublicResourcePicker.vue";

type Hotel = WebsiteResourceOption & { resourceId?: string | null };

const visible = defineModel<boolean>({ required: true });
const emit = defineEmits<{ select: [hotel: { name: string; address: string }] }>();
const narrow = useMediaQuery("(max-width: 650px)");
const source = ref<"website" | "public">("website");
const selected = ref<Hotel>();
const resolving = ref(false);
const waiting = ref(false);
const { params, list, total, loading, error, resetParams, fetchData } = usePageTable({
  initialParams: { page: 1, pageSize: 10, cityId: null as string | null, keyword: "" },
  async request(query) {
    const page = await websiteService.configRecords("hotels", {
      businessUnit: "website",
      status: "enabled",
      page: query.page,
      pageSize: query.pageSize,
      cityId: query.cityId || undefined,
      keyword: query.keyword.trim() || undefined,
    });
    const rows: Hotel[] = (page.list as WebsiteConfigHotel[]).map(hotel => ({
      id: hotel.id,
      name: hotel.nameZh,
      city: page.references[hotel.cityId],
      address: hotel.address,
      resourceId: hotel.resourceId,
    }));
    return { ...page, list: rows };
  },
});
const debounced = useDebouncedSearch({
  search,
  onInput() {
    pick(undefined);
    waiting.value = true;
  },
});

watch([visible, source], ([open, tab], [wasOpen]) => {
  pick(undefined);
  debounced.cancel();
  if (!open) {
    source.value = "website";
    return;
  }
  if (!wasOpen) {
    resetParams();
    total.value = 0;
  }
  if (tab === "website") fetchHotels();
});

let selectionVersion = 0;
// 切库、换行或关闭后，旧酒店的公共地址不得回填到新选择。
function pick(hotel: Hotel | undefined) {
  selectionVersion++;
  resolving.value = false;
  selected.value = hotel;
}

function search() {
  params.page = 1;
  fetchHotels();
}

function fetchHotels() {
  debounced.cancel();
  waiting.value = false;
  pick(undefined);
  list.value = [];
  void fetchData();
}

async function confirm() {
  const hotel = selected.value;
  if (!hotel || resolving.value) return;
  const version = selectionVersion;
  let address = hotel.address?.trim() ?? "";
  if (hotel.resourceId) {
    resolving.value = true;
    try {
      const linked = await websiteService.resource("hotel", hotel.resourceId);
      address = linked.address?.trim() || address;
    } catch (cause) {
      if (version !== selectionVersion) return;
      if (!(cause instanceof ApiError && cause.status === 404)) {
        ElMessage.error(websiteErrorMessage(cause));
        return;
      }
    } finally {
      if (version === selectionVersion) resolving.value = false;
    }
  }
  if (version !== selectionVersion || !visible.value) return;
  emit("select", { name: hotel.name, address });
  visible.value = false;
}
</script>
