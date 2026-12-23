<template>
  <div class="flex flex-col gap-4">
    <!-- Day Header -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <h3 class="m-0 text-[16px] font-semibold text-strong">
          {{ $t("tripCard.nav.day", { day: dayIndex + 1 }) }}
        </h3>
        <el-tag v-if="day.date" type="info" effect="plain">
          {{ day.date }}
        </el-tag>
        <el-tag v-else type="warning">
          {{ $t("tripCard.datePending") }}
        </el-tag>
        <span class="text-sm text-muted">
          {{ dayCitiesLabel }}
        </span>
      </div>
      <el-button
        v-if="canUpdate"
        :loading="generating"
        :disabled="disabled || generating"
        @click="emit('generate-day', dayIndex + 1)"
      >
        {{ $t("tripCard.actions.generateDay") }}
      </el-button>
    </div>

    <!-- Date & Meeting Info -->
    <FormSection :title="$t('tripCard.day.meetingSection')">
      <el-form label-position="top" :disabled="disabled" class="grid grid-cols-3 gap-x-4 max-[900px]:grid-cols-1">
        <el-form-item :label="$t('tripCard.day.actualDate')" :data-issue-field="`days.${dayIndex}.date`">
          <el-date-picker
            v-model="day.date"
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="$t('tripCard.day.datePlaceholder')"
            clearable
            class="w-full!"
          />
        </el-form-item>
        <el-form-item :label="$t('tripCard.day.meetingTime')" :data-issue-field="`days.${dayIndex}.meetingTime`">
          <el-input
            v-model="day.meetingTime"
            maxlength="100"
            :placeholder="$t('tripCard.day.meetingTimePlaceholder')"
          />
        </el-form-item>
        <el-form-item :label="$t('tripCard.day.meetingPoint')" :data-issue-field="`days.${dayIndex}.meetingPoint`">
          <el-input
            v-model="day.meetingPoint"
            maxlength="500"
            :placeholder="$t('tripCard.day.meetingPointPlaceholder')"
          />
        </el-form-item>
      </el-form>
      <p class="m-0 text-xs text-muted">
        {{ $t("tripCard.day.dateHint") }}
      </p>
    </FormSection>

    <!-- Highlight & Tips -->
    <FormSection :title="$t('tripCard.day.highlightSection')">
      <el-form label-position="top" :disabled="disabled" class="grid grid-cols-2 gap-x-4 max-[900px]:grid-cols-1">
        <el-form-item :label="$t('tripCard.day.highlight')" :data-issue-field="`days.${dayIndex}.highlight`">
          <el-input
            v-model="day.highlight"
            type="textarea"
            :rows="3"
            maxlength="1000"
            show-word-limit
          />
        </el-form-item>
        <el-form-item :label="$t('tripCard.day.tips')" :data-issue-field="`days.${dayIndex}.tips`">
          <el-input
            v-model="day.tips"
            type="textarea"
            :rows="3"
            maxlength="2000"
            show-word-limit
          />
        </el-form-item>
      </el-form>
    </FormSection>

    <!-- Verified Forecasts -->
    <FormSection :title="$t('tripCard.day.forecastSection')">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span class="text-xs text-muted">{{ $t("tripCard.day.forecastHint") }}</span>
        <el-button
          v-if="!disabled"
          size="small"
          :disabled="availableForecastCities.length === 0"
          @click="addForecast"
        >
          {{ $t("tripCard.day.addForecast") }}
        </el-button>
      </div>
      <div v-if="day.forecasts.length" class="flex flex-col gap-3">
        <div
          v-for="(forecast, fIdx) in day.forecasts"
          :key="forecast.cityId"
          class="rounded-lg border border-[var(--el-border-color-lighter)] border-solid p-3 grid grid-cols-[160px_1fr_210px_auto] gap-3 items-start max-[960px]:grid-cols-1"
        >
          <el-select
            v-model="forecast.cityId"
            :disabled="disabled"
            autocomplete="new-password"
            :placeholder="$t('tripCard.day.forecastCity')"
          >
            <el-option
              v-for="city in dayCities"
              :key="city.id"
              :value="city.id"
              :label="city.name"
              :disabled="day.forecasts.some((f, idx) => idx !== fIdx && f.cityId === city.id)"
            />
          </el-select>
          <el-input
            v-model="forecast.text"
            :disabled="disabled"
            maxlength="500"
            :placeholder="$t('tripCard.day.forecastTextPlaceholder')"
          />
          <el-date-picker
            v-model="forecast.updatedAt"
            :disabled="disabled"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ss+08:00"
            :placeholder="$t('tripCard.day.forecastUpdatedAt')"
            class="w-full!"
          />
          <el-button
            v-if="!disabled"
            type="danger"
            link
            @click="day.forecasts.splice(fIdx, 1)"
          >
            {{ $t("common.remove") }}
          </el-button>
        </div>
      </div>
    </FormSection>

    <!-- Daily Schedule Events -->
    <FormSection :title="$t('tripCard.day.eventsSection')">
      <div v-if="!disabled" class="flex flex-wrap gap-2 mb-3">
        <el-button size="small" @click="addEvent('visit')">
          + {{ $t("tripCard.day.eventKinds.visit") }}
        </el-button>
        <el-button size="small" @click="addEvent('transport')">
          + {{ $t("tripCard.day.eventKinds.transport") }}
        </el-button>
        <el-button size="small" @click="addEvent('meal')">
          + {{ $t("tripCard.day.eventKinds.meal") }}
        </el-button>
        <el-button size="small" @click="addEvent('service')">
          + {{ $t("tripCard.day.eventKinds.service") }}
        </el-button>
      </div>

      <el-empty v-if="!day.events.length" :description="$t('common.noData')" :image-size="48" />
      <div v-else class="flex flex-col gap-3">
        <div
          v-for="(evt, eIdx) in day.events"
          :key="evt.id"
          class="rounded-lg border border-[var(--el-border-color)] border-solid p-3.5 flex flex-col gap-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <el-tag size="small" effect="plain">
                {{ $t(`tripCard.day.eventKinds.${evt.kind}`) }}
              </el-tag>
              <el-image
                v-if="evt.kind === 'visit' && images[evt.id]"
                :src="tripCardThumbnail(images[evt.id])"
                loading="lazy"
                :preview-src-list="[images[evt.id]!]"
                preview-teleported
                fit="cover"
                class="h-8 w-12 rounded cursor-pointer"
              />
            </div>
            <div v-if="!disabled" class="flex items-center gap-1">
              <el-button
                link
                size="small"
                :disabled="eIdx === 0"
                @click="moveEvent(eIdx, -1)"
              >
                {{ $t("common.moveUp") }}
              </el-button>
              <el-button
                link
                size="small"
                :disabled="eIdx === day.events.length - 1"
                @click="moveEvent(eIdx, 1)"
              >
                {{ $t("common.moveDown") }}
              </el-button>
              <el-button
                link
                size="small"
                type="danger"
                @click="day.events.splice(eIdx, 1)"
              >
                {{ $t("common.remove") }}
              </el-button>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-3 max-[960px]:grid-cols-1">
            <el-form-item :label="$t('tripCard.day.eventName')" class="mb-0!" :data-issue-field="`days.${dayIndex}.events.${eIdx}.name`">
              <el-input v-model="evt.name" :disabled="disabled" maxlength="500" />
            </el-form-item>
            <el-form-item :label="$t('tripCard.day.eventTime')" class="mb-0!">
              <el-input
                v-model="evt.time"
                :disabled="disabled"
                maxlength="100"
                :placeholder="$t('tripCard.day.eventTimePlaceholder')"
              />
            </el-form-item>
            <el-form-item :label="$t('tripCard.day.eventFeeState')" class="mb-0!">
              <FeeStateSelect v-model="evt.feeState" :disabled="disabled" />
            </el-form-item>
          </div>

          <div v-if="evt.kind === 'transport'" class="grid grid-cols-2 gap-3 max-[960px]:grid-cols-1">
            <el-form-item :label="$t('tripCard.day.eventNumber')" class="mb-0!">
              <el-input
                v-model="evt.number"
                :disabled="disabled"
                maxlength="80"
                :placeholder="$t('tripCard.day.eventNumberPlaceholder')"
              />
            </el-form-item>
            <el-form-item :label="$t('tripCard.day.eventAirport')" class="mb-0!">
              <el-select
                v-model="evt.airport"
                :disabled="disabled"
                autocomplete="new-password"
                class="w-full"
              >
                <el-option value="" :label="$t('tripCard.day.airportModes.none')" />
                <el-option value="pickup" :label="$t('tripCard.day.airportModes.pickup')" />
                <el-option value="dropoff" :label="$t('tripCard.day.airportModes.dropoff')" />
                <el-option value="both" :label="$t('tripCard.day.airportModes.both')" />
              </el-select>
            </el-form-item>
          </div>

          <div class="grid grid-cols-2 gap-3 max-[960px]:grid-cols-1">
            <el-form-item
              v-if="evt.kind === 'visit' || evt.kind === 'transport'"
              :label="$t('tripCard.day.eventAddress')"
              class="mb-0!"
            >
              <el-input
                v-model="evt.address"
                :disabled="disabled"
                maxlength="500"
                :placeholder="$t('tripCard.day.eventAddressPlaceholder')"
              />
            </el-form-item>
            <el-form-item
              :label="$t('tripCard.day.eventDetail')"
              class="mb-0!"
              :class="{ 'col-span-full': evt.kind !== 'visit' && evt.kind !== 'transport' }"
            >
              <el-input
                v-model="evt.detail"
                :disabled="disabled"
                maxlength="4000"
              />
            </el-form-item>
          </div>
        </div>
      </div>
    </FormSection>

    <!-- Tonight's Lodging & Split Guest Assignment -->
    <FormSection :title="$t('tripCard.day.lodgingSection')" :data-issue-field="`days.${dayIndex}.hotels`">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3">
        <el-radio-group v-model="day.lodging" :disabled="disabled">
          <el-radio value="arranged">
            {{ $t("tripCard.day.lodgingModes.arranged") }}
          </el-radio>
          <el-radio value="self">
            {{ $t("tripCard.day.lodgingModes.self") }}
          </el-radio>
          <el-radio value="none">
            {{ $t("tripCard.day.lodgingModes.none") }}
          </el-radio>
        </el-radio-group>
        <div v-if="day.lodging === 'arranged' && !disabled" class="flex flex-wrap gap-2">
          <el-button size="small" @click="addManualHotel">
            {{ $t("tripCard.day.addHotel") }}
          </el-button>
          <el-button
            size="small"
            type="primary"
            plain
            @click="openPublicHotelPicker"
          >
            {{ $t("tripCard.day.pickPublicHotel") }}
          </el-button>
        </div>
      </div>

      <p v-if="day.lodging === 'none'" class="m-0 text-xs text-muted">
        {{ $t("tripCard.day.lodgingNoneHint") }}
      </p>
      <p v-else-if="day.lodging === 'self'" class="m-0 text-xs text-muted">
        {{ $t("tripCard.day.lodgingSelfHint") }}
      </p>
      <template v-else>
        <el-alert
          v-if="splitStatus.isSplit"
          type="info"
          :closable="false"
          class="w-fit! max-w-full mb-3!"
          :title="$t('tripCard.day.splitGuestsHint', { count: splitStatus.stayCount })"
        />
        <el-alert
          v-if="splitStatus.unassignedGuests.length"
          type="warning"
          :closable="false"
          class="w-fit! max-w-full mb-3!"
          :title="$t('tripCard.day.unassignedGuests', { names: splitStatus.unassignedGuests.map(g => g.name || '未命名').join('、') })"
        />
        <el-alert
          v-if="splitStatus.duplicateGuests.length"
          type="error"
          :closable="false"
          class="w-fit! max-w-full mb-3!"
          :title="$t('tripCard.day.duplicateGuestWarning', { names: splitStatus.duplicateGuests.map(g => g.name || '未命名').join('、') })"
        />

        <el-empty v-if="!day.hotels.length" :description="$t('common.noData')" :image-size="48" />
        <div v-else class="flex flex-col gap-3">
          <div
            v-for="(hotel, hIdx) in day.hotels"
            :key="hotel.id"
            class="rounded-lg border border-solid p-3.5 flex flex-col gap-3"
            :class="hotel.choice === 'stay' ? 'border-[var(--el-color-success)] bg-[var(--el-color-success-light-9)]' : 'border-[var(--el-border-color)]'"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <el-checkbox
                  :model-value="hotel.choice === 'stay'"
                  :disabled="disabled"
                  @change="(checked) => (hotel.choice = checked ? 'stay' : 'candidate')"
                >
                  {{ $t("tripCard.day.hotelStay") }}
                </el-checkbox>
                <el-tag
                  v-if="hotel.choice !== 'stay'"
                  size="small"
                  type="info"
                  effect="plain"
                >
                  {{ $t("tripCard.day.hotelCandidate") }}
                </el-tag>
              </div>
              <el-button
                v-if="!disabled"
                type="danger"
                link
                size="small"
                @click="day.hotels.splice(hIdx, 1)"
              >
                {{ $t("common.remove") }}
              </el-button>
            </div>

            <div class="grid grid-cols-2 gap-3 max-[900px]:grid-cols-1">
              <el-form-item :label="$t('tripCard.day.hotelName')" class="mb-0!" :data-issue-field="`days.${dayIndex}.hotels.${hIdx}.name`">
                <el-input
                  v-model="hotel.name"
                  :disabled="disabled"
                  maxlength="200"
                  :placeholder="$t('tripCard.day.hotelNamePlaceholder')"
                />
              </el-form-item>
              <el-form-item :label="$t('tripCard.day.hotelAddress')" class="mb-0!" :data-issue-field="`days.${dayIndex}.hotels.${hIdx}.address`">
                <el-input
                  v-model="hotel.address"
                  :disabled="disabled"
                  maxlength="500"
                  :placeholder="$t('tripCard.day.hotelAddressPlaceholder')"
                />
              </el-form-item>
            </div>

            <!-- Split lodging guest selector (only when 2+ hotels are marked 'stay') -->
            <div v-if="hotel.choice === 'stay' && splitStatus.isSplit" class="pt-2 border-t border-[var(--divider-color)] border-t-solid">
              <div class="text-xs font-semibold text-strong mb-2">
                {{ $t("tripCard.day.splitGuestsLabel") }}
              </div>
              <el-checkbox-group v-model="hotel.guestIds" :disabled="disabled">
                <el-checkbox
                  v-for="guest in guests"
                  :key="guest.id"
                  :value="guest.id"
                  :label="guest.name || '未命名客人'"
                />
              </el-checkbox-group>
            </div>
          </div>
        </div>
      </template>
    </FormSection>

    <!-- Pick Public Hotel Dialog -->
    <AppDialog
      v-model="hotelPickerVisible"
      :title="$t('tripCard.day.pickPublicHotel')"
      size="lg"
      destroy-on-close
    >
      <WebsitePublicResourcePicker
        v-model="pickedPublicHotelId"
        kind="hotel"
        :linked-city-id="null"
        @select="pickedPublicHotel = $event"
      />
      <template #footer>
        <el-button @click="hotelPickerVisible = false">
          {{ $t("common.cancel") }}
        </el-button>
        <el-button type="primary" :disabled="!pickedPublicHotel" @click="confirmPublicHotel">
          {{ $t("common.confirm") }}
        </el-button>
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import AppDialog from "@/components/AppDialog/index.vue";
import FormSection from "@/components/FormSection/index.vue";
import type { WebsiteResourceOption } from "@/services/website.service";
import type {
  TripCardCity,
  TripCardDay,
  TripCardEventKind,
  TripCardGuest,
} from "@/types/trip-card";
import FeeStateSelect from "@/views/website-inquiries/components/FeeStateSelect.vue";
import WebsitePublicResourcePicker from "@/views/website-inquiries/components/WebsitePublicResourcePicker.vue";
import { getHotelSplitStatus } from "../helpers";

const day = defineModel<TripCardDay>("day", { required: true });

const props = defineProps<{
  dayIndex: number;
  cities: TripCardCity[];
  guests: TripCardGuest[];
  images: Record<string, string>;
  disabled: boolean;
  canUpdate: boolean;
  generating: boolean;
}>();

const emit = defineEmits<{
  "generate-day": [dayNumber: number];
}>();

const dayCities = computed(() =>
  day.value.cityIds
    .map((id) => props.cities.find((c) => c.id === id))
    .filter((c): c is TripCardCity => Boolean(c)),
);

const dayCitiesLabel = computed(() => dayCities.value.map((c) => c.name).join(" → "));

const availableForecastCities = computed(() =>
  dayCities.value.filter((c) => !day.value.forecasts.some((f) => f.cityId === c.id)),
);

const splitStatus = computed(() => getHotelSplitStatus(day.value, props.guests));

function addForecast() {
  const nextCity = availableForecastCities.value[0];
  if (!nextCity) return;
  const now = new Date();
  const shanghaiIso = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(now).replace(" ", "T") + "+08:00";
  day.value.forecasts.push({
    cityId: nextCity.id,
    text: "",
    updatedAt: shanghaiIso,
  });
}

function addEvent(kind: TripCardEventKind) {
  day.value.events.push({
    id: crypto.randomUUID(),
    kind,
    name: "",
    detail: "",
    address: "",
    time: "",
    number: "",
    feeState: "INCLUDED",
    airport: "",
  });
}

function moveEvent(index: number, delta: number) {
  const next = index + delta;
  if (next < 0 || next >= day.value.events.length) return;
  const [item] = day.value.events.splice(index, 1);
  if (item) day.value.events.splice(next, 0, item);
}

function addManualHotel() {
  day.value.hotels.push({
    id: crypto.randomUUID(),
    name: "",
    address: "",
    choice: "stay",
    guestIds: [],
  });
}

const hotelPickerVisible = ref(false);
const pickedPublicHotelId = ref<string | null>(null);
const pickedPublicHotel = ref<WebsiteResourceOption | undefined>(undefined);

function openPublicHotelPicker() {
  pickedPublicHotelId.value = null;
  pickedPublicHotel.value = undefined;
  hotelPickerVisible.value = true;
}

function confirmPublicHotel() {
  if (!pickedPublicHotel.value) return;
  day.value.hotels.push({
    id: crypto.randomUUID(),
    name: pickedPublicHotel.value.name,
    address: pickedPublicHotel.value.address?.trim() ?? "",
    choice: "stay",
    guestIds: [],
  });
  hotelPickerVisible.value = false;
}
</script>
