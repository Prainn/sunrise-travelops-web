<template>
  <div class="flex flex-col gap-5">
    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.visitsTitle')">
      <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.queueMinutes')">
          <StrictInputNumber
            :model-value="profile.queueMinutes ?? null"
            :min="1"
            :max="1000000"
            :precision="0"
            @update:model-value="profile.queueMinutes = $event ?? undefined"
          />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.transportMinutes')">
          <StrictInputNumber
            :model-value="profile.transportMinutes ?? null"
            :min="1"
            :max="1000000"
            :precision="0"
            @update:model-value="profile.transportMinutes = $event ?? undefined"
          />
        </el-form-item>
      </div>
      <div class="flex flex-col gap-3">
        <div
          v-for="(visit, index) in profile.visits"
          :key="visit.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="profile.visits?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-4 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('common.type')">
              <el-select v-model="visit.kind" class="w-full" autocomplete="new-password">
                <el-option
                  v-for="k in CATALOG_VISIT_KINDS"
                  :key="k"
                  :value="k"
                  :label="$t(`websiteConfig.catalog.attractionProfile.visitKinds.${k}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.minMinutes')">
              <StrictInputNumber
                :model-value="visit.minMinutes ?? null"
                :min="1"
                :max="1000000"
                :precision="0"
                @update:model-value="visit.minMinutes = $event ?? undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.standardMinutes')">
              <StrictInputNumber
                :model-value="visit.standardMinutes ?? null"
                :min="1"
                :max="1000000"
                :precision="0"
                @update:model-value="visit.standardMinutes = $event ?? undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.maxMinutes')">
              <StrictInputNumber
                :model-value="visit.maxMinutes ?? null"
                :min="1"
                :max="1000000"
                :precision="0"
                @update:model-value="visit.maxMinutes = $event ?? undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.preferredTime')">
              <CatalogPresetInput v-model="visit.preferredTime" preset="visitTimes" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.includesQueue')">
              <CatalogTriStateSelect v-model="visit.includesQueue" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.includesTransport')">
              <CatalogTriStateSelect v-model="visit.includesTransport" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.includedComponents')">
              <WebsiteCatalogSelect
                v-model="visit.componentIds"
                group="attractions"
                :city-id="cityId"
                :parent-id="attractionId"
                multiple
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :disabled="!cityId || disabled"
                @labels="emit('labels', $event)"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.includedDesc')" class="col-span-full">
              <el-input
                v-model="visit.included"
                type="textarea"
                :rows="2"
                maxlength="2000"
              />
            </el-form-item>
          </div>
          <CatalogEvidenceSection
            v-model="visit.evidence"
            compact
            :disabled="disabled"
          />
        </div>
        <el-button v-if="editable" class="self-start" @click="addVisit">
          {{ $t("websiteConfig.catalog.attractionProfile.addVisit") }}
        </el-button>
      </div>
    </FormSection>

    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.openingsTitle')">
      <div class="flex flex-col gap-3">
        <div
          v-for="(opening, index) in profile.openings"
          :key="opening.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="profile.openings?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('common.type')">
              <el-select v-model="opening.level" class="w-full" autocomplete="new-password">
                <el-option
                  v-for="lv in CATALOG_OPENING_LEVELS"
                  :key="lv"
                  :value="lv"
                  :label="$t(`websiteConfig.catalog.attractionProfile.openingLevels.${lv}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingTarget')">
              <el-select
                v-model="opening.targetId"
                class="w-full"
                autocomplete="new-password"
                clearable
                :placeholder="$t('websiteConfig.catalog.attractionProfile.openingWholePark')"
              >
                <el-option
                  v-for="exp in profile.experiences ?? []"
                  :key="exp.id"
                  :value="exp.id"
                  :label="exp.name || exp.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingClosed')">
              <el-checkbox
                :model-value="Boolean(opening.closed)"
                @update:model-value="opening.closed = $event ? true : undefined"
              >
                {{ $t("websiteConfig.catalog.attractionProfile.openingClosed") }}
              </el-checkbox>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingStart')">
              <el-time-picker
                :model-value="opening.start ?? ''"
                class="!w-full"
                format="HH:mm"
                value-format="HH:mm"
                clearable
                placeholder="08:00"
                @update:model-value="opening.start = $event || undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingEnd')">
              <div class="flex items-center gap-2 w-full min-w-0">
                <el-time-picker
                  :model-value="opening.end ?? ''"
                  class="!w-full flex-1"
                  format="HH:mm"
                  value-format="HH:mm"
                  clearable
                  placeholder="18:00"
                  @update:model-value="opening.end = $event || undefined"
                />
                <el-checkbox
                  :model-value="Boolean(opening.nextDay)"
                  class="shrink-0"
                  @update:model-value="opening.nextDay = $event ? true : undefined"
                >
                  {{ $t("websiteConfig.catalog.attractionProfile.openingNextDay") }}
                </el-checkbox>
              </div>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.stopSales')">
              <el-time-picker
                :model-value="opening.stopSales ?? ''"
                class="!w-full"
                format="HH:mm"
                value-format="HH:mm"
                clearable
                placeholder="HH:mm"
                @update:model-value="opening.stopSales = $event || undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.lastEntry')">
              <el-time-picker
                :model-value="opening.lastEntry ?? ''"
                class="!w-full"
                format="HH:mm"
                value-format="HH:mm"
                clearable
                placeholder="HH:mm"
                @update:model-value="opening.lastEntry = $event || undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingReason')">
              <CatalogPresetInput v-model="opening.reason" preset="openingReasons" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.trains.weekdays')" class="col-span-full">
              <el-checkbox-group v-model="opening.weekdays">
                <el-checkbox v-for="day in CATALOG_WEEKDAYS" :key="day" :value="day">
                  {{ $t(`websiteConfig.catalog.weekdays.${day}`) }}
                </el-checkbox>
              </el-checkbox-group>
            </el-form-item>
          </div>
          <CatalogEvidenceSection
            v-model="opening.evidence"
            compact
            :default-expanded="opening.level !== 'weekly'"
            :disabled="disabled"
          />
        </div>
        <el-button v-if="editable" class="self-start" @click="addOpening">
          {{ $t("websiteConfig.catalog.attractionProfile.addOpening") }}
        </el-button>
      </div>
    </FormSection>

    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.sessionsTitle')">
      <div class="flex flex-col gap-3">
        <div
          v-for="(session, index) in profile.sessions"
          :key="session.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="profile.sessions?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.sessionActivity')">
              <el-input v-model="session.activity" maxlength="150" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingStart')">
              <el-time-picker
                :model-value="session.start"
                class="!w-full"
                format="HH:mm"
                value-format="HH:mm"
                clearable
                placeholder="14:00"
                @update:model-value="session.start = $event ?? ''"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.openingEnd')">
              <div class="flex items-center gap-2 w-full min-w-0">
                <el-time-picker
                  :model-value="session.end"
                  class="!w-full flex-1"
                  format="HH:mm"
                  value-format="HH:mm"
                  clearable
                  placeholder="14:40"
                  @update:model-value="session.end = $event ?? ''"
                />
                <el-checkbox
                  :model-value="Boolean(session.nextDay)"
                  class="shrink-0"
                  @update:model-value="session.nextDay = $event ? true : undefined"
                >
                  {{ $t("websiteConfig.catalog.attractionProfile.openingNextDay") }}
                </el-checkbox>
              </div>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.sessionPlace')">
              <WebsiteCatalogSelect
                v-model="session.placeId"
                group="places"
                :city-id="cityId"
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :disabled="!cityId || disabled"
                @labels="emit('labels', $event)"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.sessionLocation')">
              <el-input v-model="session.location" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.sessionExperience')">
              <el-select
                v-model="session.experienceId"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="exp in profile.experiences ?? []"
                  :key="exp.id"
                  :value="exp.id"
                  :label="exp.name || exp.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.sessionTicket')">
              <el-select
                v-model="session.ticketId"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="opt in allTicketOptions"
                  :key="opt.id"
                  :value="opt.id"
                  :label="opt.label"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.trains.weekdays')" class="col-span-full">
              <el-checkbox-group v-model="session.weekdays">
                <el-checkbox v-for="day in CATALOG_WEEKDAYS" :key="day" :value="day">
                  {{ $t(`websiteConfig.catalog.weekdays.${day}`) }}
                </el-checkbox>
              </el-checkbox-group>
            </el-form-item>
          </div>
          <CatalogReservationEditor v-model="session.reservation" compact :disabled="disabled" />
          <CatalogEvidenceSection v-model="session.evidence" compact :disabled="disabled" />
        </div>
        <el-button v-if="editable" class="self-start" @click="addSession">
          {{ $t("websiteConfig.catalog.attractionProfile.addSession") }}
        </el-button>
      </div>
    </FormSection>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import FormSection from "@/components/FormSection/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import type { CatalogAttractionProfile, WebsiteBusinessUnit } from "@/types/website";
import { CATALOG_OPENING_LEVELS, CATALOG_VISIT_KINDS, CATALOG_WEEKDAYS } from "../catalog-utils";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogReservationEditor from "./CatalogReservationEditor.vue";
import CatalogTriStateSelect from "./CatalogTriStateSelect.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";
import CatalogPresetInput from "./CatalogPresetInput.vue";

const profile = defineModel<CatalogAttractionProfile>("profile", { required: true });

const props = defineProps<{
  attractionId: string;
  cityId: string;
  version: number;
  businessUnit: WebsiteBusinessUnit;
  labels: Record<string, string>;
  externalTickets: Array<{ id: string; label: string }>;
  editable: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{ labels: [labels: Record<string, string>] }>();

const allTicketOptions = computed(() => {
  const own = (profile.value.tickets ?? []).map((item) => ({ id: item.id, label: item.name || item.id }));
  const seen = new Set(own.map((item) => item.id));
  return [...own, ...props.externalTickets.filter((item) => !seen.has(item.id))];
});

function addVisit() {
  const list = profile.value.visits ?? [];
  list.push({ id: crypto.randomUUID(), kind: "recommended", componentIds: [] });
  profile.value.visits = list;
}

function addOpening() {
  const list = profile.value.openings ?? [];
  list.push({ id: crypto.randomUUID(), level: "weekly", weekdays: [], evidence: {} });
  profile.value.openings = list;
}

function addSession() {
  const list = profile.value.sessions ?? [];
  list.push({ id: crypto.randomUUID(), activity: "", start: "", end: "", weekdays: [] });
  profile.value.sessions = list;
}
</script>
