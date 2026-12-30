<template>
  <section class="col-span-full flex flex-col gap-3 min-w-0" :aria-label="$t('websiteInquiry.log.day', { day: day.number })">
    <div class="flex flex-wrap gap-3">
      <el-form-item data-field="depart" class="flex-1 basis-36" :label="$t('websiteItineraryUi.departureCity')">
        <AssistantResourceSelect v-model="day.depart" group="cities" :version="version" />
      </el-form-item>
      <el-form-item data-field="end" class="flex-1 basis-36" :label="$t('websiteItineraryUi.arrivalCity')">
        <AssistantResourceSelect v-model="day.end" group="cities" :version="version" />
      </el-form-item>
    </div>
    <el-button
      v-if="suggestedCity"
      class="self-start"
      type="primary"
      plain
      @click="confirmLocalCar(day)"
    >
      {{ $t(day.visits.length ? "websiteAssistant.form.localCarStart" : "websiteAssistant.form.localCarOnly", { city: suggestedCity }) }}
    </el-button>
    <div data-field="via" class="flex flex-col gap-2">
      <div v-for="(_, i) in day.via" :key="i" class="flex items-end gap-2">
        <el-form-item :data-index="i" class="flex-1" :label="$t('websiteAssistant.form.via')">
          <AssistantResourceSelect
            :model-value="day.via[i] ?? ''"
            group="cities"
            :version="version"
            @update:model-value="day.via[i] = $event"
          />
        </el-form-item>
        <el-button link type="danger" @click="day.via.splice(i, 1)">
          {{ $t("common.delete") }}
        </el-button>
      </div>
      <el-button
        class="self-start"
        link
        type="primary"
        @click="day.via.push('')"
      >
        {{ $t("websiteAssistant.form.addVia") }}
      </el-button>
    </div>
    <el-form-item :label="$t('websiteItineraryUi.guideLanguage')">
      <el-input v-model.trim="day.guide" :maxlength="150" />
    </el-form-item>

    <div class="font-600 text-strong">
      {{ $t("itineraryWorkspace.eventOrder") }}
    </div>
    <div
      v-for="(event, pos) in events"
      :key="event.type + event.index"
      :data-field="event.type"
      :data-index="event.index"
      class="rounded-[var(--custom-radius)] bg-[var(--surface-muted)] p-3 flex flex-col gap-2"
    >
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-600 mr-auto">{{ pos + 1 }}. {{ $t('websiteAssistant.form.' + event.type) }}</span>
        <el-dropdown
          v-if="events.length > 2"
          trigger="click"
          popper-class="use-app-theme"
          @command="(to: number) => moveDayEvent(day, pos, to)"
        >
          <el-button link type="primary" :aria-label="$t('websiteAssistant.form.moveEvent', { name: event.item.name || $t('websiteAssistant.form.' + event.type) })">
            {{ $t("websiteAssistant.form.moveTo") }}
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="(target, i) in events"
                :key="i"
                :command="i"
                :disabled="pos === i"
              >
                <span class="inline-flex max-w-[250px] gap-2">
                  <span class="shrink-0">{{ $t("websiteAssistant.form.eventAt", { position: i + 1 }) }}</span>
                  <span class="truncate">{{ $t(pos === i ? "websiteAssistant.form.currentPosition" : pos > i ? "websiteAssistant.form.beforeEvent" : "websiteAssistant.form.afterEvent", { name: target.item.name || $t("websiteAssistant.form." + target.type) }) }}</span>
                </span>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button link :disabled="pos === 0" @click="moveDayEvent(day, pos, pos - 1)">
          {{ $t("common.moveUp") }}
        </el-button>
        <el-button link :disabled="pos === events.length - 1" @click="moveDayEvent(day, pos, pos + 1)">
          {{ $t("common.moveDown") }}
        </el-button>
        <el-button link type="danger" @click="day[event.type].splice(event.index, 1)">
          {{ $t("common.delete") }}
        </el-button>
      </div>
      <template v-if="event.type === 'transport'">
        <div class="flex flex-wrap gap-2">
          <el-form-item class="flex-1 basis-32" :label="$t('websiteItineraryUi.departureCity')">
            <AssistantResourceSelect v-model="event.item.from" group="cities" :version="version" />
          </el-form-item>
          <el-form-item class="flex-1 basis-32" :label="$t('websiteItineraryUi.arrivalCity')">
            <AssistantResourceSelect v-model="event.item.to" group="cities" :version="version" />
          </el-form-item>
        </div>
        <el-form-item :label="$t('websiteAssistant.form.transportName')">
          <el-input v-model.trim="event.item.name" :maxlength="150" :placeholder="$t('websiteAssistant.form.transportExample')" />
        </el-form-item>
        <el-form-item :label="$t('websiteAssistant.form.transportMode')">
          <el-select v-model="event.item.mode" autocomplete="new-password" popper-class="use-app-theme">
            <el-option
              v-for="mode in TRANSPORT_OPTIONS"
              :key="mode.value"
              :value="mode.value"
              :label="$t(mode.labelKey)"
            />
          </el-select>
        </el-form-item>
        <div>
          <el-checkbox v-model="event.item.pickup">
            {{ $t("websiteAssistant.form.pickup") }}
          </el-checkbox>
          <el-checkbox v-model="event.item.dropoff">
            {{ $t("websiteAssistant.form.dropoff") }}
          </el-checkbox>
        </div>
      </template>
      <template v-else>
        <el-form-item :label="$t('websiteItineraryUi.attractionName')">
          <el-input v-if="event.item.manual" v-model.trim="event.item.name" :maxlength="150" />
          <AssistantResourceSelect
            v-else
            v-model="event.item.name"
            v-model:selection-id="event.item.refId"
            group="attractions"
            :version="version"
            :city-id="routeCityId"
          />
        </el-form-item>
        <el-checkbox v-model="event.item.manual" @change="event.item.refId = undefined">
          {{ $t("websiteAssistant.form.manualVisit") }}
        </el-checkbox>
        <el-form-item v-if="event.item.manual" :label="$t('websiteAssistant.form.visitDescription')">
          <el-input
            v-model="event.item.description"
            type="textarea"
            :maxlength="2000"
            :autosize="{ minRows: 2, maxRows: 6 }"
          />
        </el-form-item>
      </template>
      <el-form-item :label="$t('websiteItineraryUi.feeState')">
        <el-select
          v-model="event.item.fee"
          autocomplete="new-password"
          popper-class="use-app-theme"
          @change="(fee: string) => { if (event.type === 'visits' && fee === 'UNKNOWN') event.item.show = false; }"
        >
          <el-option
            v-for="fee in FEE_OPTIONS"
            :key="fee.value"
            :value="fee.value"
            :label="$t(fee.labelKey)"
          />
        </el-select>
      </el-form-item>
      <template v-if="event.type === 'visits'">
        <div v-if="event.item.fee === 'UNKNOWN'" class="text-xs text-muted">
          {{ $t("websiteAssistant.form.hiddenUntilFee") }}
        </div>
        <el-checkbox v-else v-model="event.item.show">
          {{ $t("websiteAssistant.form.visibleToGuest") }}
        </el-checkbox>
      </template>
    </div>
    <div class="flex flex-wrap gap-2">
      <el-button @click="addLeg">
        {{ $t("websiteAssistant.form.addLeg") }}
      </el-button>
      <el-button @click="addVisit">
        {{ $t("websiteAssistant.form.addVisit") }}
      </el-button>
    </div>

    <div
      v-if="reviewNoStay && day.noStay && !day.confirmedNoStay"
      class="flex flex-wrap items-center gap-2"
      data-field="stayCheck"
    >
      <span class="w-full font-600">{{ $t("websiteAssistant.form.checkNight", { day: day.number, city: day.end }) }}</span>
      <el-button type="primary" plain @click="setNoStay(false)">
        {{ $t("websiteAssistant.form.stayHere", { city: day.end }) }}
      </el-button>
      <el-button @click="day.confirmedNoStay = true">
        {{ $t("websiteAssistant.form.verifyNoStay") }}
      </el-button>
    </div>
    <div v-else class="flex flex-wrap justify-between items-center gap-2" data-field="overnight">
      <el-form-item v-if="!day.noStay" class="flex-1 basis-36" :label="$t('websitePrint.overnightColumn')">
        <AssistantResourceSelect
          v-model="day.overnight"
          group="cities"
          :version="version"
          @update:selection-id="overnightCityId = $event"
        />
      </el-form-item>
      <el-checkbox :model-value="!!day.noStay" @change="setNoStay($event === true)">
        {{ $t("itinerary.noOvernightStay") }}
      </el-checkbox>
    </div>
    <div
      v-for="(hotel, i) in day.hotels"
      :key="i"
      data-field="hotels"
      :data-index="i"
      class="rounded-[var(--custom-radius)] bg-[var(--surface-muted)] p-3 flex flex-col gap-2"
    >
      <el-form-item :label="$t('websiteAssistant.form.hotels')">
        <AssistantResourceSelect
          v-model="hotel.name"
          v-model:selection-id="hotel.refId"
          group="hotels"
          :city-id="overnightCityId"
          :version="version"
          @update:model-value="hotel.confirmedFor = undefined"
        />
      </el-form-item>
      <el-form-item :label="$t('websiteItineraryUi.hotelTier')">
        <el-select
          v-model="hotel.tier"
          autocomplete="new-password"
          popper-class="use-app-theme"
          @change="hotel.confirmedFor = undefined"
        >
          <el-option
            v-for="tier in ['A','B','C','D']"
            :key="tier"
            :value="tier"
            :label="$t('websiteItineraryUi.hotelTier' + tier)"
          />
        </el-select>
      </el-form-item>
      <el-checkbox
        v-if="requestedTier && hotel.tier && !day.hotels.some((h) => h.tier === requestedTier)"
        :model-value="hotel.confirmedFor === requestedTier"
        @change="hotel.confirmedFor = $event === true ? requestedTier : undefined"
      >
        {{ $t("websiteAssistant.form.keepTier", { tier: $t("websiteItineraryUi.hotelTier" + requestedTier) }) }}
      </el-checkbox>
      <el-form-item :label="$t('websiteItineraryUi.roomType')">
        <el-input v-model.trim="hotel.room" :maxlength="150" />
      </el-form-item>
      <el-form-item :label="$t('itinerary.meals.breakfast')">
        <el-radio-group v-model="hotel.breakfast">
          <el-radio :value="true">
            {{ $t("websiteAssistant.form.breakfastYes") }}
          </el-radio>
          <el-radio :value="false">
            {{ $t("websiteAssistant.form.breakfastNo") }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-button
        link
        type="danger"
        class="self-start"
        @click="day.hotels.splice(i, 1)"
      >
        {{ $t("websiteAssistant.form.removeHotel") }}
      </el-button>
    </div>
    <div v-if="!day.noStay" class="flex flex-wrap gap-2">
      <el-button v-if="day.hotels.length < 4" @click="day.hotels.push({ name: '', room: '' })">
        {{ $t("websiteAssistant.form.addHotel") }}
      </el-button>
      <el-button
        v-if="nextNights.length"
        text
        type="primary"
        @click="emit('copyNights')"
      >
        {{ $t("websiteAssistant.form.copyNights", { count: nextNights.length, city: day.overnight }) }}
      </el-button>
    </div>
    <div v-if="day.meals.length" class="flex flex-col gap-2" data-field="meals">
      <div v-for="(meal, i) in day.meals" :key="i" class="flex flex-wrap items-end gap-2">
        <el-form-item class="flex-1 basis-44" :label="$t('itinerary.meals.' + meal.slot)">
          <el-input v-model.trim="meal.name" :maxlength="150" />
        </el-form-item>
        <el-form-item class="flex-1 basis-36" :label="$t('websiteItineraryUi.feeState')">
          <el-select v-model="meal.fee" popper-class="use-app-theme" autocomplete="new-password">
            <el-option
              v-for="fee in FEE_OPTIONS"
              :key="fee.value"
              :value="fee.value"
              :label="$t(fee.labelKey)"
            />
          </el-select>
        </el-form-item>
        <el-button
          link
          type="danger"
          :aria-label="$t('websiteAssistant.form.removeMeal', { name: meal.name || $t('itinerary.meals.' + meal.slot) })"
          @click="day.meals.splice(i, 1)"
        >
          {{ $t("common.delete") }}
        </el-button>
      </div>
    </div>
    <div
      v-for="(svc, i) in day.services"
      :key="i"
      data-field="services"
      :data-index="i"
      class="rounded-[var(--custom-radius)] bg-[var(--surface-muted)] p-3 flex flex-col gap-2"
    >
      <div class="flex flex-wrap items-end gap-2">
        <el-form-item class="flex-1 basis-44" :label="$t('websiteAssistant.form.services')">
          <el-input v-model.trim="svc.name" :maxlength="150" />
        </el-form-item>
        <el-form-item class="flex-1 basis-36" :label="$t('websiteItineraryUi.feeState')">
          <el-select
            v-model="svc.fee"
            popper-class="use-app-theme"
            autocomplete="new-password"
            @change="(fee: string) => { if (fee === 'UNKNOWN') svc.show = false; }"
          >
            <el-option
              v-for="fee in FEE_OPTIONS"
              :key="fee.value"
              :value="fee.value"
              :label="$t(fee.labelKey)"
            />
          </el-select>
        </el-form-item>
        <el-button
          link
          type="danger"
          :aria-label="$t('websiteAssistant.form.removeService', { name: svc.name || i + 1 })"
          @click="day.services.splice(i, 1)"
        >
          {{ $t("common.delete") }}
        </el-button>
      </div>
      <span v-if="svc.fee === 'UNKNOWN'" class="text-xs text-muted">{{ $t("websiteAssistant.form.serviceFeeUnknown") }}</span>
      <el-checkbox v-else v-model="svc.show">
        {{ $t("websiteAssistant.form.visibleToGuest") }}
      </el-checkbox>
    </div>
    <el-form-item data-field="internal" :label="$t('websiteItineraryUi.dayInternalRemark')">
      <el-input
        v-model="day.internal"
        type="textarea"
        :maxlength="200"
        :autosize="{ minRows: 2, maxRows: 5 }"
      />
    </el-form-item>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessageBox } from "element-plus";
import type { AssistantFormDay, AssistantFormHotel } from "@/types/website-assistant";
import { FEE_OPTIONS, TRANSPORT_OPTIONS } from "@/views/website-inquiries/options";
import AssistantResourceSelect from "./AssistantResourceSelect.vue";
import { confirmLocalCar, dayTimeline, localCarCity, moveDayEvent } from "./assistant-form";

const day = defineModel<AssistantFormDay>({ required: true });
const props = defineProps<{
  version: number;
  reviewNoStay?: boolean;
  requestedTier?: AssistantFormHotel["tier"] | null;
  nextNights: number[];
  initialOvernightId?: string;
}>();
const emit = defineEmits<{ copyNights: [] }>();
const { t } = useI18n();
const overnightCityId = ref(props.initialOvernightId);
const routeCityId = computed(() => !day.value.via.length && day.value.depart === day.value.overnight
  && day.value.end === day.value.overnight ? overnightCityId.value : undefined);
const suggestedCity = computed(() => localCarCity(day.value));
const events = computed(() => dayTimeline(day.value));
function addLeg() {
  const current = day.value;
  current.transport.push({
    name: "", from: current.transport.at(-1)?.to || current.depart, to: current.end,
    mode: "other", pickup: false, dropoff: false, fee: "UNKNOWN",
    order: (events.value.at(-1)?.item.order ?? events.value.length) + 1,
  });
}
function addVisit() {
  day.value.visits.push({
    name: "", manual: false, description: "", fee: "UNKNOWN", show: false,
    order: (events.value.at(-1)?.item.order ?? events.value.length) + 1,
  });
}
async function setNoStay(checked: boolean) {
  const current = day.value;
  if (checked && current.hotels.length) {
    try {
      await ElMessageBox.confirm(t("websiteItineraryUi.noOvernightRemoveHotels", { count: current.hotels.length }), {
        type: "warning", confirmButtonText: t("websiteItineraryUi.noOvernightConfirm"), cancelButtonText: t("common.cancel"),
      });
    } catch { return; }
  }
  current.noStay = checked;
  current.confirmedNoStay = checked || undefined;
  current.overnight = checked ? "" : current.end;
  if (checked) current.hotels = [];
  overnightCityId.value = undefined;
}
</script>
