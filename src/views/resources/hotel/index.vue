<template>
  <PageShell>
    <template #actions>
      <el-button
        v-has-perm="RESOURCE_PERMISSIONS.hotel.create"
        type="primary"
        :icon="Plus"
        @click="openCreateDialog"
      >
        {{ $t("hotel.createHotel") }}
      </el-button>
    </template>
    <FilterBar @reset="resetQuery">
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model.trim="keywords"
          :prefix-icon="Search"
          :placeholder="$t('hotel.searchPlaceholder')"
          clearable
        />
      </el-form-item>
      <el-form-item :label="$t('common.cityRegion')">
        <el-select
          v-model="city"
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          clearable
          value-on-clear=""
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="option in cityOptions"
            :key="option"
            :label="option"
            :value="option"
          />
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('resource.starRating')">
        <el-select
          v-model="rating"
          autocomplete="new-password"
          :placeholder="$t('common.all')"
          clearable
          value-on-clear=""
        >
          <el-option value="" :label="$t('common.all')" />
          <el-option
            v-for="value in [3, 4, 5]"
            :key="value"
            :label="$t(`hotel.ratings.${value}`)"
            :value="value"
          />
        </el-select>
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="isLoading" @refresh="refreshHotels" />
      </template>
    </FilterBar>

    <HotelTable
      v-model:page="pageNum"
      v-model:limit="pageSize"
      :loading="isLoading"
      :total="total"
      :rows="hotelStore"
      :error="loadError"
      :filtered="hasActiveFilters"
      :has-row-actions="hasPerm([RESOURCE_PERMISSIONS.hotel.update, RESOURCE_PERMISSIONS.hotel.delete])"
      :is-pending="isPending"
      @pagination="refreshHotels"
      @refresh="refreshHotels"
      @edit="openEditDialog"
      @toggle-status="toggleStatus"
      @delete="deleteHotel"
    />

    <AppDialog
      v-model="isHotelDialogVisible"
      :title="$t(isEditing ? 'hotel.editHotel' : 'hotel.createHotel')"
      size="lg"
      :busy="isSubmitting"
      destroy-on-close
    >
      <template #header="{ titleId }">
        <div class="flex flex-wrap items-center gap-4">
          <h2 :id="titleId" class="m-0 text-[19px] text-strong">
            {{ $t(isEditing ? "hotel.editHotel" : "hotel.createHotel") }}
          </h2>
          <span v-if="isEditing" class="text-[13px] text-muted">
            {{ $t("resource.code") }} {{ hotelForm.code }}
          </span>
        </div>
      </template>
      <el-form
        ref="hotelFormRef"
        :model="hotelForm"
        :rules="hotelRules"
        :disabled="isSubmitting"
        label-position="top"
      >
        <FormSection :title="$t('hotel.basic')" :icon="OfficeBuilding">
          <div class="grid gap-x-4 grid-cols-1 sm:grid-cols-2">
            <el-form-item :label="$t('resource.hotelName')" prop="name">
              <el-input v-model.trim="hotelForm.name" />
            </el-form-item>
            <el-form-item :label="$t('common.nameEn')">
              <el-input v-model.trim="hotelForm.englishName" :maxlength="150" />
            </el-form-item>
          </div>
          <div class="grid gap-x-4 grid-cols-1 md:grid-cols-3">
            <el-form-item :label="$t('common.cityRegion')" prop="city">
              <CitySelect v-model="hotelForm.city" />
            </el-form-item>
            <el-form-item :label="$t('resource.phone')">
              <el-input v-model.trim="hotelForm.phone" />
            </el-form-item>
            <el-form-item :label="$t('resource.starRating')">
              <el-radio-group v-model="hotelForm.rating">
                <el-radio-button v-for="value in [3, 4, 5]" :key="value" :value="value">
                  {{ $t(`hotel.ratings.${value}`) }}
                </el-radio-button>
              </el-radio-group>
            </el-form-item>
          </div>
          <el-form-item :label="$t('common.address')">
            <el-input v-model.trim="hotelForm.address" />
          </el-form-item>
        </FormSection>
        <FormSection :title="$t('hotel.pricing')" :icon="Money">
          <div class="grid gap-x-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
            <el-form-item :label="$t('itinerary.priceUnit')" prop="unit">
              <el-select v-model="hotelForm.unit" autocomplete="new-password">
                <el-option
                  v-for="option in hotelUnitOptions"
                  :key="option.value"
                  :label="option.label"
                  :value="option.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('hotel.individualPrice')" prop="individualPrice">
              <StrictInputNumber
                v-model="hotelForm.individualPrice"
                class="w-full"
                :min="0"
                :precision="2"
              />
            </el-form-item>
            <el-form-item :label="$t('hotel.groupPrice')">
              <StrictInputNumber
                v-model="hotelForm.groupPrice"
                class="w-full"
                :min="0"
                :precision="2"
              />
            </el-form-item>
            <el-form-item :label="$t('hotel.minimumGroupSize')">
              <StrictInputNumber
                v-model="hotelForm.minimumGroupSize"
                class="w-full"
                :min="1"
                :precision="0"
              />
            </el-form-item>
          </div>
        </FormSection>
        <FormSection :title="$t('hotel.amenities')" :icon="Collection">
          <div class="grid gap-x-4 grid-cols-1 md:grid-cols-3">
            <el-form-item :label="$t('hotel.breakfast')">
              <el-input v-model.trim="hotelForm.breakfast" type="textarea" :rows="3" />
            </el-form-item>
            <el-form-item :label="$t('hotel.facilities')">
              <el-input v-model.trim="hotelForm.facilities" type="textarea" :rows="3" />
            </el-form-item>
            <el-form-item :label="$t('hotel.nearby')">
              <el-input v-model.trim="hotelForm.nearby" type="textarea" :rows="3" />
            </el-form-item>
          </div>
        </FormSection>
      </el-form>
      <template #footer>
        <el-button :disabled="isSubmitting" @click="isHotelDialogVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button
          type="primary"
          :loading="isSaving"
          :disabled="isSubmitting"
          @click="saveHotel"
        >
          {{ $t("common.save") }}
        </el-button>
      </template>
    </AppDialog>
  </PageShell>
</template>

<script setup lang="ts">
import { Collection, Money, OfficeBuilding, Plus, Search } from "@element-plus/icons-vue";
import { formatDeleteLabel } from "@/utils/delete-confirmation";
import { hasPerm } from "@/utils/auth";
import { RESOURCE_PERMISSIONS } from "@/constants";
import FormSection from "@/components/FormSection/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import { useResourcePagination } from "../useResourcePagination";
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import type { FormInstance, FormRules } from "element-plus";
import { ElMessage, ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import CitySelect from "@/components/CitySelect.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import { usePendingActions } from "@/composables";
import { useCityOptions } from "@/composables/useCityOptions";
import { resourceService } from "@/services/resource.service";
import type { HotelRating, HotelRecord, ResourceListQuery } from "@/types/resource";
import { getResourceUnitOptions } from "@/utils/resource-unit";
import HotelTable from "./components/HotelTable.vue";
import { useResourceFormSubmit } from "../useResourceFormSubmit";

type HotelForm = HotelRecord;

defineOptions({ name: "Hotel" });

const { t, locale } = useI18n();
const hotelStore = reactive<HotelRecord[]>([]);
const keywords = ref("");
const city = ref("");
const rating = ref<HotelRating | "">("");
const isHotelDialogVisible = ref(false);
const editingId = ref("");
const hotelFormRef = ref<FormInstance>();
const { isSubmitting, isSaving, submitForm } = useResourceFormSubmit(hotelFormRef);
const hotelForm = reactive<HotelForm>(createEmptyHotel());
const isEditing = computed(() => Boolean(editingId.value));
const cityOptions = useCityOptions();
const { pageNum, pageSize, paginationQuery } = useResourcePagination();
const total = ref(0);
const hotelUnitOptions = computed(() => getResourceUnitOptions("hotel", locale.value));
const requestHotels = useDebounceFn(() => loadHotels(currentQuery()), 300);
const hotelRules = computed<FormRules>(() => ({
  name: [{ required: true, message: t("hotel.nameRequired"), trigger: "blur" }],
  city: [{ required: true, message: t("common.selectCity"), trigger: "change" }],
  individualPrice: [
    { required: true, message: t("hotel.individualPriceRequired"), trigger: "change" },
  ],
  unit: [{ required: true, message: t("resource.priceUnitRequired"), trigger: "change" }],
}));

onMounted(loadHotels);

watch([keywords, city, rating], () => {
  pageNum.value = 1;
  requestHotels();
});

function currentQuery(): ResourceListQuery {
  return {
    ...paginationQuery(),
    keyword: keywords.value,
    city: city.value,
    rating: rating.value || undefined,
  };
}

const isLoading = ref(false);
const loadError = ref("");
const hasActiveFilters = computed(() => Boolean(keywords.value || city.value || rating.value));

async function loadHotels(query?: ResourceListQuery) {
  isLoading.value = true;
  try {
    const records = await resourceService.loadHotels(query ?? currentQuery());
    hotelStore.splice(0, hotelStore.length, ...records);
    total.value = resourceService.getTotal(resourceService.hotels);
    loadError.value = "";
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error);
    ElMessage.error(loadError.value);
  } finally {
    isLoading.value = false;
  }
}

function refreshHotels() {
  loadHotels(currentQuery());
}

function createEmptyHotel(): HotelForm {
  return {
    id: "",
    code: "",
    name: "",
    englishName: "",
    province: "",
    city: "",
    rating: 5,
    facilities: "",
    breakfast: "",
    address: "",
    phone: "",
    nearby: "",
    individualPrice: null,
    groupPrice: null,
    minimumGroupSize: null,
    unit: "roomNight",
    status: "enabled",
  };
}
function resetQuery() {
  pageNum.value = 1;
  keywords.value = "";
  city.value = "";
  rating.value = "";
  requestHotels();
}
function openCreateDialog() {
  editingId.value = "";
  Object.assign(hotelForm, createEmptyHotel());
  isHotelDialogVisible.value = true;
}
async function openEditDialog(hotel: HotelRecord) {
  try {
    const detail = await resourceService.hotelApi.getDetail(hotel.id);
    editingId.value = hotel.id;
    Object.assign(hotelForm, detail);
    isHotelDialogVisible.value = true;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error));
  }
}
// 行写操作从确认前占用到请求结束，重复点击会使用过期版本或弹出多个确认框。
const { isPending, run } = usePendingActions();
function toggleStatus(hotel: HotelRecord) {
  return run(hotel.id, () => toggleHotelStatus(hotel));
}
async function toggleHotelStatus(hotel: HotelRecord) {
  try {
    const updated = await resourceService.hotelApi.update(hotel.id, {
      ...hotel,
      status: hotel.status === "enabled" ? "disabled" : "enabled",
    });
    Object.assign(hotel, updated);
    await loadHotels(currentQuery());
    ElMessage.success(t("common.updateSuccess"));
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error));
  }
}
function deleteHotel(hotel: HotelRecord) {
  return run(hotel.id, () => confirmAndDeleteHotel(hotel));
}
async function confirmAndDeleteHotel(hotel: HotelRecord) {
  try {
    await ElMessageBox.confirm(
      t("hotel.deleteHotelConfirm", { name: formatDeleteLabel(hotel.name, hotel.code) }),
      t("common.tip"),
      { type: "warning" },
    );
  } catch {
    return;
  }
  try {
    await resourceService.hotelApi.deleteById(hotel.id);
    const index = hotelStore.findIndex((item) => item.id === hotel.id);
    if (index >= 0) hotelStore.splice(index, 1);
    await loadHotels(currentQuery());
    ElMessage.success(t("common.deleteSuccess"));
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error));
  }
}
async function saveHotel() {
  await submitForm(async () => {
    const formValue = {
      ...hotelForm,
      province:
        resourceService.cityOptions.find(
          (city) => city.name === hotelForm.city,
        )?.province ?? hotelForm.province,
    };
    const current = hotelStore.find((hotel) => hotel.id === editingId.value);
    try {
      const saved = editingId.value
        ? await resourceService.hotelApi.update(editingId.value, formValue)
        : await resourceService.hotelApi.create(formValue);
      if (current) Object.assign(current, saved);
      else if (!editingId.value) hotelStore.push(saved);
      await loadHotels(currentQuery());
      isHotelDialogVisible.value = false;
      ElMessage.success(t(editingId.value ? "common.updateSuccess" : "common.createSuccess"));
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : String(error));
    }
  });
}
</script>
