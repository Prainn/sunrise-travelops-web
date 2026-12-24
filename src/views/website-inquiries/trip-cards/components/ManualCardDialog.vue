<template>
  <AppDialog
    v-model="visible"
    :title="dialogTitle"
    :size="cardId ? 'md' : 'lg'"
    :busy="saving"
  >
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false"
    >
      <el-button :loading="loading" @click="load">
        {{ t("common.retry") }}
      </el-button>
    </el-alert>
    <el-skeleton v-else-if="loading" :rows="6" animated />
    <el-form
      v-else-if="options || record"
      id="manual-card-form"
      ref="formRef"
      :model="form"
      :aria-label="dialogTitle"
      :disabled="saving"
      :validate-on-rule-change="false"
      label-position="top"
      scroll-to-error
      @submit.prevent="submit"
    >
      <FormSection :title="t('tripCard.nav.basics')">
        <p class="mt-0 mb-4 text-sm text-muted">
          {{ t(cardId ? "tripCard.manual.editHint" : "tripCard.manual.hint") }}
        </p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <el-form-item :label="t('websiteInquiry.customerName')" prop="customerName" :rules="required">
            <el-input v-model.trim="form.customerName" maxlength="150" />
          </el-form-item>
          <el-form-item :label="t('itinerary.title')" prop="title" :rules="required">
            <el-input v-model.trim="form.title" maxlength="300" />
          </el-form-item>
          <el-form-item :label="t('tripCard.receptionOwner')" prop="ownerId" :rules="required">
            <el-select
              v-model="form.ownerId"
              autocomplete="new-password"
              :disabled="record ? !record.canChangeOwner : !!options?.ownerId"
              filterable
            >
              <el-option
                v-for="item in coordinators"
                :key="item.id"
                :disabled="item.disabled"
                :label="item.name"
                :value="item.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('tripCard.operationOwner')">
            <el-select
              v-model="form.operatorId"
              :disabled="record && !record.canChangeOperator"
              autocomplete="new-password"
              filterable
              clearable
            >
              <el-option
                v-for="item in coordinators"
                :key="item.id"
                :disabled="item.disabled"
                :label="item.name"
                :value="item.id"
              />
            </el-select>
          </el-form-item>
        </div>
        <div class="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
          <el-form-item
            :label="t('tripCard.departureRange')"
            prop="startDate"
            :rules="record?.startDate === null ? [] : required"
            class="col-span-2 sm:col-span-1"
          >
            <el-date-picker
              v-model="form.startDate"
              :disabled="record?.startDate === null"
              class="!w-full"
              type="date"
              value-format="YYYY-MM-DD"
            />
          </el-form-item>
          <el-form-item :label="t('inquiry.plannedDays')" prop="duration" :rules="required">
            <el-input-number
              v-model="form.duration"
              :disabled="!!cardId"
              class="!w-full"
              :min="1"
              :max="365"
              :precision="0"
              controls-position="right"
            />
          </el-form-item>
          <el-form-item :label="t('common.pax')" prop="pax" :rules="required">
            <el-input-number
              v-model="form.pax"
              class="!w-full"
              :min="1"
              :max="500"
              :precision="0"
              controls-position="right"
            />
          </el-form-item>
        </div>
      </FormSection>
      <FormSection v-if="options && days.length" :title="t('tripCard.day.eventsSection')">
        <p class="mt-0 mb-3 text-sm text-muted">
          {{ t("tripCard.manual.routeHint") }}
        </p>
        <div class="flex flex-wrap gap-2 mb-4 max-h-32 overflow-auto">
          <el-button
            v-for="(day, i) in days"
            :key="i"
            class="!ml-0 max-w-full"
            size="small"
            :type="i === active ? 'primary' : 'default'"
            :aria-pressed="i === active"
            @click="active = i"
          >
            <span class="truncate">D{{ i + 1 }} {{ day.cities.map(cityName).join(" → ") }}</span>
          </el-button>
        </div>
        <template v-if="current">
          <el-form-item
            :key="active"
            :prop="`days.${active}.cities`"
            :label="dayLabel"
            :rules="cityRule"
          >
            <el-select
              v-model="current.cities"
              autocomplete="new-password"
              multiple
              filterable
              allow-create
              default-first-option
              :reserve-keyword="false"
              :multiple-limit="30"
              :placeholder="t('tripCard.manual.cities')"
              @change="changeCities"
            >
              <el-option
                v-for="item in options.cities"
                :key="item.id"
                :label="item.name"
                :value="item.id"
              />
            </el-select>
            <el-button
              v-if="active && !current.cities.length"
              type="primary"
              link
              class="mt-1"
              @click="copyCities"
            >
              {{ t("tripCard.manual.copy") }}
            </el-button>
          </el-form-item>
          <el-alert
            v-if="resourceError"
            type="error"
            :closable="false"
            :title="resourceError"
          >
            <el-button @click="loadResources">
              {{ t("common.retry") }}
            </el-button>
          </el-alert>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            <el-form-item :label="t('tripCard.manual.visits')">
              <el-select
                v-model="current.attractionIds"
                autocomplete="new-password"
                :placeholder="t('tripCard.manual.optional')"
                :loading="resourceLoading"
                :disabled="!visits.length"
                multiple
                filterable
                clearable
                :multiple-limit="100"
              >
                <el-option
                  v-for="item in visits"
                  :key="item.id"
                  :label="item.name"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="t('tripCard.manual.hotel')">
              <el-select
                v-model="current.hotelId"
                autocomplete="new-password"
                :placeholder="t('tripCard.manual.optional')"
                :loading="resourceLoading"
                :disabled="!hotels.length"
                filterable
                clearable
              >
                <el-option
                  v-for="item in hotels"
                  :key="item.id"
                  :label="item.name"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </div>
        </template>
      </FormSection>
    </el-form>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">
        {{ t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="saving"
        :disabled="!options && !record"
        native-type="submit"
        form="manual-card-form"
      >
        {{ t(cardId ? "common.save" : "tripCard.manual.submit") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance } from "element-plus";
import { useI18n } from "vue-i18n";
import AppDialog from "@/components/AppDialog/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import { tripCardService } from "@/services/trip-card.service";
import { websiteErrorMessage } from "@/services/website.service";
import type { ManualCardOptions, ManualCardRecord, ManualCardResources } from "@/types/trip-card";
import { addDays } from "@/utils/format";

const props = defineProps<{ cardId?: string }>();
const visible = defineModel<boolean>({ required: true });
const emit = defineEmits<{ created: [id: string]; updated: [] }>();
const { t } = useI18n();
const formRef = ref<FormInstance>();
const loading = ref(true);
const saving = ref(false);
const error = ref("");
const options = ref<ManualCardOptions>();
const record = ref<ManualCardRecord>();
const dialogTitle = computed(() => props.cardId
  ? t("tripCard.manual.edit", { code: record.value?.cardCode ?? "" })
  : t("tripCard.manual.create"));
const coordinators = computed(() => {
  if (!record.value) return options.value?.coordinators.map(item => ({ ...item, disabled: false })) ?? [];
  const { owner, ownerId, operator, operatorId, coordinators: active } = record.value;
  const list = active.map(item => ({ ...item, disabled: false }));
  for (const [id, name] of [[ownerId, owner], [operatorId, operator]]) {
    if (id && !list.some(item => item.id === id)) list.push({ id, name: name || "-", disabled: true });
  }
  return list;
});
const required = computed(() => ({ required: true, message: t("tripCard.manual.required"), trigger: "blur" }));
const requestId = crypto.randomUUID();
interface DayInput {
  cities: string[];
  attractionIds: string[];
  hotelId?: string;
}
const form = reactive({
  customerName: "",
  title: "",
  ownerId: "",
  operatorId: "",
  startDate: "",
  duration: 1 as number | null,
  pax: null as number | null,
  days: [] as DayInput[],
});
const active = ref(0);
const days = computed(() => form.days.slice(0, form.duration ?? 0));
const current = computed(() => days.value[active.value]);
const dayLabel = computed(() => [
  t("tripCard.nav.day", { day: active.value + 1 }),
  form.startDate && addDays(form.startDate, active.value),
  t("tripCard.route"),
].filter(Boolean).join("  "));
const cityRule = computed(() => ({
  required: true, type: "array" as const, min: 1, trigger: "change",
  message: t("tripCard.manual.missing", { day: active.value + 1 }),
}));
watch(() => form.duration, (value) => {
  if (props.cardId) return;
  const count = value ?? 0;
  while (form.days.length < count) form.days.push({ cities: [], attractionIds: [] });
  active.value = Math.max(0, Math.min(active.value, count - 1));
}, { immediate: true });

async function load() {
  loading.value = true;
  error.value = "";
  try {
    if (props.cardId) {
      const item = await tripCardService.manualRecord(props.cardId);
      record.value = item;
      Object.assign(form, {
        customerName: item.customerName,
        title: item.title,
        ownerId: item.ownerId,
        operatorId: item.operatorId ?? "",
        startDate: item.startDate ?? "",
        duration: item.duration,
        pax: item.pax,
      });
      return;
    }
    options.value = await tripCardService.manualOptions();
    form.ownerId = options.value.ownerId ?? "";
  } catch (cause) {
    error.value = websiteErrorMessage(cause);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const cityNames = computed(() => new Map(options.value?.cities.map(c => [c.id, c.name])));
function cityName(key: string) {
  return cityNames.value.get(key) ?? key.trim();
}

const resources = reactive(new Map<string, ManualCardResources>());
const resourceLoading = ref(false);
const resourceError = ref("");
const selected = computed(() => current.value?.cities.filter(key => cityNames.value.has(key)) ?? []);
const visits = computed(() => selected.value.flatMap(id => resources.get(id)?.attractions ?? []));
const hotels = computed(() => selected.value.flatMap(id => resources.get(id)?.hotels ?? []));
let generation = 0;
async function loadResources() {
  const turn = ++generation;
  resourceError.value = "";
  resourceLoading.value = true;
  try {
    await Promise.all(selected.value.filter(id => !resources.has(id)).map(async id => {
      resources.set(id, await tripCardService.manualResources(id));
    }));
  } catch (cause) {
    if (turn === generation) resourceError.value = websiteErrorMessage(cause);
  } finally {
    if (turn === generation) resourceLoading.value = false;
  }
}
watch(selected, loadResources);

function changeCities() {
  const day = current.value;
  if (!day) return;
  day.cities = day.cities.filter(key => cityName(key));
  day.attractionIds = day.attractionIds.filter(id => visits.value.some(a => a.id === id));
  if (!hotels.value.some(h => h.id === day.hotelId)) day.hotelId = undefined;
}

function copyCities() {
  const previous = days.value[active.value - 1];
  if (current.value && previous) current.value.cities = [...previous.cities];
}

async function submit() {
  if (saving.value || !formRef.value) return;
  saving.value = true;
  try {
    const missing = days.value.findIndex(d => !d.cities.length);
    if (missing >= 0) active.value = missing;
    await nextTick();
    const valid = await formRef.value.validate().catch(() => false);
    if (!valid || missing >= 0 || !form.pax || !form.duration) return;
    const basics = {
      customerName: form.customerName,
      title: form.title,
      ownerId: form.ownerId,
      operatorId: form.operatorId || undefined,
      pax: form.pax,
    };
    if (props.cardId && record.value) {
      await tripCardService.updateManual(props.cardId, {
        ...basics,
        version: record.value.version,
        startDate: form.startDate || null,
      });
      ElMessage.success(t("common.updateSuccess"));
      visible.value = false;
      emit("updated");
      return;
    }
    const { id } = await tripCardService.createManual({
      ...basics,
      requestId,
      startDate: form.startDate,
      days: days.value.map(day => ({
        cities: day.cities.map(key => ({ id: cityNames.value.has(key) ? key : null, name: cityName(key) })),
        attractionIds: day.attractionIds,
        hotelId: day.hotelId || undefined,
      })),
    });
    ElMessage.success(t("tripCard.manual.success"));
    visible.value = false;
    emit("created", id);
  } catch (cause) {
    ElMessage.error(websiteErrorMessage(cause));
  } finally {
    saving.value = false;
  }
}
</script>
