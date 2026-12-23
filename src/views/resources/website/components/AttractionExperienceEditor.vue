<template>
  <div class="flex flex-col gap-5">
    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.experiencesTitle')">
      <div class="flex flex-col gap-3">
        <div
          v-for="(exp, index) in profile.experiences"
          :key="exp.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="profile.experiences?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expName')">
              <el-input v-model="exp.name" maxlength="150" />
            </el-form-item>
            <el-form-item :label="$t('common.type')">
              <el-select v-model="exp.kind" class="w-full" autocomplete="new-password">
                <el-option
                  v-for="k in CATALOG_EXPERIENCE_KINDS"
                  :key="k"
                  :value="k"
                  :label="$t(`websiteConfig.catalog.attractionProfile.experienceKinds.${k}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expPrice')">
              <el-input v-model="exp.price" inputmode="decimal" maxlength="13" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.component')">
              <WebsiteCatalogSelect
                v-model="exp.componentId"
                group="attractions"
                :city-id="cityId"
                :parent-id="attractionId"
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :disabled="!cityId || disabled"
                @labels="emit('labels', $event)"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.sessionTicket')">
              <el-select
                v-model="exp.ticketId"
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
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expLocation')">
              <el-input v-model="exp.location" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expFrom')">
              <el-input v-model="exp.from" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expTo')">
              <el-input v-model="exp.to" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expVia')">
              <CatalogTagsInput v-model="exp.via" preset="waypoints" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expViaPlaces')">
              <WebsiteCatalogSelect
                v-model="exp.viaPlaceIds"
                group="places"
                multiple
                :version="version"
                :business-unit="businessUnit"
                :labels="labels"
                :disabled="disabled"
                @labels="emit('labels', $event)"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expDistanceKm')">
              <el-input v-model="exp.distanceKm" inputmode="decimal" maxlength="13" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expDistanceBasis')">
              <el-select
                v-model="exp.distanceBasis"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="d in CATALOG_DIRECTIONS"
                  :key="d"
                  :value="d"
                  :label="$t(`websiteConfig.catalog.attractionProfile.directionOptions.${d}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expDurationMinutes')">
              <StrictInputNumber
                :model-value="exp.durationMinutes ?? null"
                :min="1"
                :max="1000000"
                :precision="0"
                @update:model-value="exp.durationMinutes = $event ?? undefined"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expDurationBasis')">
              <el-select
                v-model="exp.durationBasis"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="d in CATALOG_DIRECTIONS"
                  :key="d"
                  :value="d"
                  :label="$t(`websiteConfig.catalog.attractionProfile.directionOptions.${d}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expDifficulty')">
              <CatalogPresetInput v-model="exp.difficulty" preset="difficulty" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expHeightMeters')">
              <el-input v-model="exp.heightMeters" inputmode="decimal" maxlength="13" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expLengthMeters')">
              <el-input v-model="exp.lengthMeters" inputmode="decimal" maxlength="13" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expSurface')">
              <CatalogPresetInput v-model="exp.surface" preset="surfaces" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.audience')">
              <CatalogPresetInput v-model="exp.audience" preset="audience" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expRestrictions')">
              <el-input v-model="exp.restrictions" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expWeather')">
              <CatalogPresetInput v-model="exp.weather" preset="weather" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expMaintenance')">
              <el-input v-model="exp.maintenance" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expContent')" class="col-span-full">
              <el-input
                v-model="exp.content"
                type="textarea"
                :rows="2"
                maxlength="2000"
              />
            </el-form-item>
          </div>

          <div class="rounded bg-[var(--el-fill-color-lighter)] p-2 flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-strong">
                {{ $t("websiteConfig.catalog.attractionProfile.inclusions") }}
              </span>
              <el-button v-if="editable" size="small" @click="addInclusion(exp)">
                {{ $t("websiteConfig.catalog.attractionProfile.addInclusion") }}
              </el-button>
            </div>
            <div
              v-for="(inc, incIndex) in exp.inclusions"
              :key="inc.id"
              class="grid grid-cols-[minmax(0,1fr)_120px_minmax(0,1fr)_auto] gap-2 items-center max-[650px]:grid-cols-1"
            >
              <CatalogPresetInput
                v-model="inc.name"
                preset="inclusions"
                :placeholder="$t('websiteConfig.catalog.attractionProfile.incName')"
                :maxlength="150"
              />
              <el-input v-model="inc.quantity" :placeholder="$t('websiteConfig.catalog.attractionProfile.incQuantity')" maxlength="13" />
              <el-input v-model="inc.spec" :placeholder="$t('websiteConfig.catalog.attractionProfile.incSpec')" maxlength="2000" />
              <el-button
                v-if="editable"
                type="danger"
                link
                @click="exp.inclusions?.splice(incIndex, 1)"
              >
                {{ $t("common.delete") }}
              </el-button>
            </div>
          </div>

          <CatalogReservationEditor v-model="exp.reservation" compact :disabled="disabled" />
          <CatalogEvidenceSection v-model="exp.evidence" compact :disabled="disabled" />
        </div>
        <el-button v-if="editable" class="self-start" @click="addExperience">
          {{ $t("websiteConfig.catalog.attractionProfile.addExperience") }}
        </el-button>
      </div>
    </FormSection>

    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.conditionsTitle')">
      <div class="grid grid-cols-2 gap-x-4 max-[650px]:grid-cols-1">
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.audience')">
          <CatalogPresetInput v-model="profile.audience" preset="audience" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.intensity')">
          <CatalogPresetInput v-model="profile.intensity" preset="intensity" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.accessible')">
          <CatalogTriStateSelect v-model="profile.accessible" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.accessibility')">
          <CatalogPresetInput v-model="profile.accessibility" preset="accessibility" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.expSurface')">
          <CatalogPresetInput v-model="profile.surface" preset="surfaces" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.facilities')">
          <CatalogPresetInput v-model="profile.facilities" preset="facilities" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.bestSeason')">
          <CatalogPresetInput v-model="profile.bestSeason" preset="seasons" />
        </el-form-item>
        <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.seasonLimits')" class="col-span-full">
          <el-input
            v-model="profile.seasonLimits"
            type="textarea"
            :rows="2"
            maxlength="2000"
          />
        </el-form-item>
      </div>
    </FormSection>

    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.observationsTitle')">
      <div class="flex flex-col gap-3">
        <div
          v-for="(obs, index) in profile.observations"
          :key="obs.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="profile.observations?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-4 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.obsYear')">
              <StrictInputNumber
                v-model="obs.year"
                :min="1900"
                :max="2100"
                :precision="0"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.obsStart')">
              <el-date-picker
                v-model="obs.start"
                type="date"
                value-format="YYYY-MM-DD"
                clearable
                class="!w-full"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.obsEnd')">
              <el-date-picker
                v-model="obs.end"
                type="date"
                value-format="YYYY-MM-DD"
                clearable
                class="!w-full"
              />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.obsPeriod')">
              <CatalogPresetInput v-model="obs.period" preset="seasons" />
            </el-form-item>
          </div>
          <CatalogEvidenceSection
            v-model="obs.evidence"
            compact
            :disabled="disabled"
          />
        </div>
        <el-button v-if="editable" class="self-start" @click="addObservation">
          {{ $t("websiteConfig.catalog.attractionProfile.addObservation") }}
        </el-button>
      </div>
    </FormSection>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import FormSection from "@/components/FormSection/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import type { CatalogAttractionProfile, CatalogExperience, WebsiteBusinessUnit } from "@/types/website";
import { CATALOG_DIRECTIONS, CATALOG_EXPERIENCE_KINDS } from "../catalog-utils";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogReservationEditor from "./CatalogReservationEditor.vue";
import CatalogTagsInput from "./CatalogTagsInput.vue";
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

function addExperience() {
  const list = profile.value.experiences ?? [];
  list.push({ id: crypto.randomUUID(), name: "", kind: "experience", via: [], viaPlaceIds: [], inclusions: [] });
  profile.value.experiences = list;
}

function addInclusion(exp: CatalogExperience) {
  exp.inclusions ??= [];
  exp.inclusions.push({ id: crypto.randomUUID(), name: "" });
}

function addObservation() {
  const list = profile.value.observations ?? [];
  list.push({ id: crypto.randomUUID(), year: new Date().getFullYear() });
  profile.value.observations = list;
}
</script>
