<template>
  <div class="flex flex-col gap-5">
    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.ticketsTitle')">
      <el-form-item
        v-if="chargeable"
        prop="referenceTicketId"
        :label="$t('websiteConfig.attractions.referencePrice')"
      >
        <div class="flex flex-col min-w-0">
          <span class="text-xs text-muted">{{ $t("websiteConfig.attractions.referenceHint") }}</span>
          <el-radio-group
            v-if="fixedTickets.length"
            v-model="profile.referenceTicketId"
            :aria-label="$t('websiteConfig.attractions.referencePrice')"
            class="flex-wrap"
          >
            <el-radio
              v-for="{ ticket, index } in fixedTickets"
              :key="ticket.id"
              :value="ticket.id"
              class="max-w-full [&_.el-radio__label]:min-w-0"
            >
              <span class="flex items-center gap-1">
                <span class="text-muted">#{{ index + 1 }}</span>
                <span v-if="ticket.name" class="truncate" :title="ticket.name">{{ ticket.name }}</span>
                <span>{{ ticket.amount ? '¥' + ticket.amount : '—' }}</span>
                <el-tag v-if="ticket.evidence?.pending" type="warning" size="small">
                  {{ $t("websiteConfig.catalog.evidence.pendingTag") }}
                </el-tag>
              </span>
            </el-radio>
          </el-radio-group>
        </div>
      </el-form-item>
      <p class="mt-0 mb-3 text-xs text-muted">
        {{ $t("websiteConfig.catalog.attractionProfile.bundleHint") }}
      </p>
      <div class="flex flex-col gap-3">
        <div
          v-for="(ticket, index) in profile.tickets"
          :key="ticket.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="removeTicket(index)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.ticketName')">
              <el-input v-model="ticket.name" maxlength="150" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.pricing')">
              <el-select
                :model-value="ticket.pricing"
                class="w-full"
                autocomplete="new-password"
                @update:model-value="handlePricingChange(ticket, $event)"
              >
                <el-option
                  v-for="p in CATALOG_TICKET_PRICINGS"
                  :key="p"
                  :value="p"
                  :label="$t(`websiteConfig.catalog.attractionProfile.pricingOptions.${p}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item
              v-if="ticket.pricing === 'fixed'"
              :label="$t('websiteConfig.catalog.attractionProfile.amount')"
            >
              <el-input v-model="ticket.amount" inputmode="decimal" maxlength="13" />
            </el-form-item>
            <template v-else-if="ticket.pricing === 'percent'">
              <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.percent')">
                <StrictInputNumber
                  :model-value="ticket.percent ?? null"
                  :min="0.01"
                  :max="100"
                  :precision="2"
                  @update:model-value="ticket.percent = $event ?? undefined"
                />
              </el-form-item>
              <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.baseTicket')">
                <el-select
                  v-model="ticket.baseTicketId"
                  class="w-full"
                  autocomplete="new-password"
                  clearable
                >
                  <el-option
                    v-for="opt in singleTicketOptions(ticket.id)"
                    :key="opt.id"
                    :value="opt.id"
                    :label="opt.label"
                  />
                </el-select>
              </el-form-item>
            </template>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.unit')">
              <el-select
                v-model="ticket.unit"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="u in CATALOG_TICKET_UNITS"
                  :key="u"
                  :value="u"
                  :label="$t(`websiteConfig.catalog.attractionProfile.unitOptions.${u}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.direction')">
              <el-select
                v-model="ticket.direction"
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
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.channel')">
              <el-select
                v-model="ticket.channel"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="c in CATALOG_TICKET_CHANNELS"
                  :key="c"
                  :value="c"
                  :label="$t(`websiteConfig.catalog.attractionProfile.channelOptions.${c}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.category')">
              <CatalogPresetInput v-model="ticket.category" preset="ticketCategories" :maxlength="150" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.audience')">
              <CatalogPresetInput v-model="ticket.audience" preset="ticketAudience" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.component')">
              <WebsiteCatalogSelect
                v-model="ticket.componentId"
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
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.requirement')">
              <el-select
                v-model="ticket.requirement"
                class="w-full"
                autocomplete="new-password"
                clearable
              >
                <el-option
                  v-for="r in CATALOG_TICKET_REQUIREMENTS"
                  :key="r"
                  :value="r"
                  :label="$t(`websiteConfig.catalog.attractionProfile.requirementOptions.${r}`)"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.conditions')">
              <el-input v-model="ticket.conditions" maxlength="2000" />
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.minPeople')">
              <StrictInputNumber
                :model-value="ticket.minPeople ?? null"
                :min="1"
                :max="10000"
                :precision="0"
                @update:model-value="ticket.minPeople = $event ?? undefined"
              />
            </el-form-item>
          </div>

          <div v-if="ticket.pricing !== 'percent'" class="rounded bg-[var(--el-fill-color-lighter)] p-2 flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-strong">
                {{ $t("websiteConfig.catalog.attractionProfile.isBundle") }}
              </span>
              <el-button v-if="editable" size="small" @click="addBundlePart(ticket)">
                {{ $t("websiteConfig.catalog.attractionProfile.addBundlePart") }}
              </el-button>
            </div>
            <div
              v-for="(part, partIndex) in ticket.bundle"
              :key="part.id"
              class="flex items-center gap-2 max-[650px]:flex-wrap"
            >
              <el-select
                v-model="part.ticketId"
                autocomplete="new-password"
                class="flex-1"
                :placeholder="$t('websiteConfig.catalog.attractionProfile.bundleTicket')"
              >
                <el-option
                  v-for="opt in singleTicketOptions(ticket.id)"
                  :key="opt.id"
                  :value="opt.id"
                  :label="opt.label"
                />
              </el-select>
              <StrictInputNumber
                v-model="part.quantity"
                :min="1"
                :max="100"
                :precision="0"
                class="!w-[120px] shrink-0"
              />
              <el-button
                v-if="editable"
                type="danger"
                link
                @click="ticket.bundle?.splice(partIndex, 1)"
              >
                {{ $t("common.delete") }}
              </el-button>
            </div>
          </div>

          <CatalogReservationEditor v-model="ticket.reservation" compact :disabled="disabled" />
          <CatalogEvidenceSection v-model="ticket.evidence" compact :disabled="disabled" />
        </div>
        <el-button v-if="editable" class="self-start" @click="addTicket">
          {{ $t("websiteConfig.catalog.attractionProfile.addTicket") }}
        </el-button>
      </div>
    </FormSection>

    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.policiesTitle')">
      <div class="flex flex-col gap-3">
        <div
          v-for="(policy, index) in profile.policies"
          :key="policy.id"
          class="rounded-[var(--control-radius)] border border-[var(--el-border-color-lighter)] p-3 flex flex-col gap-2 min-w-0"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">#{{ index + 1 }}</span>
            <el-button
              v-if="editable"
              type="danger"
              link
              @click="profile.policies?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
          <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.policyTicket')">
              <el-select v-model="policy.ticketId" class="w-full" autocomplete="new-password">
                <el-option
                  v-for="opt in allTicketOptions"
                  :key="opt.id"
                  :value="opt.id"
                  :label="opt.label"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.policyRelation')">
              <el-select v-model="policy.relation" class="w-full" autocomplete="new-password">
                <el-option value="all" :label="$t('websiteConfig.catalog.attractionProfile.relationAll')" />
                <el-option value="any" :label="$t('websiteConfig.catalog.attractionProfile.relationAny')" />
              </el-select>
            </el-form-item>
            <el-form-item :label="$t('websiteConfig.catalog.attractionProfile.policyBenefit')">
              <CatalogPresetInput v-model="policy.benefit" preset="benefits" />
            </el-form-item>
          </div>

          <div class="flex flex-col gap-2 rounded bg-[var(--el-fill-color-lighter)] p-2">
            <div
              v-for="(cond, condIndex) in policy.conditions"
              :key="cond.id"
              class="flex flex-col gap-2 rounded bg-[var(--content-bg)] p-2 border border-[var(--el-border-color-lighter)]"
            >
              <div class="grid grid-cols-[150px_130px_auto_130px_auto_1fr] gap-2 items-center max-[768px]:grid-cols-1">
                <el-select v-model="cond.kind" class="w-full" autocomplete="new-password">
                  <el-option
                    v-for="k in CATALOG_POLICY_CONDITION_KINDS"
                    :key="k"
                    :value="k"
                    :label="$t(`websiteConfig.catalog.attractionProfile.conditionKinds.${k}`)"
                  />
                </el-select>
                <StrictInputNumber
                  :model-value="cond.min ?? null"
                  :min="0"
                  :max="10000"
                  :precision="2"
                  :placeholder="$t('websiteConfig.catalog.attractionProfile.condMin')"
                  @update:model-value="cond.min = $event ?? undefined"
                />
                <el-checkbox
                  :model-value="Boolean(cond.includeMin)"
                  @update:model-value="cond.includeMin = $event ? true : undefined"
                >
                  {{ $t("websiteConfig.catalog.attractionProfile.includeMin") }}
                </el-checkbox>
                <StrictInputNumber
                  :model-value="cond.max ?? null"
                  :min="0"
                  :max="10000"
                  :precision="2"
                  :placeholder="$t('websiteConfig.catalog.attractionProfile.condMax')"
                  @update:model-value="cond.max = $event ?? undefined"
                />
                <el-checkbox
                  :model-value="Boolean(cond.includeMax)"
                  @update:model-value="cond.includeMax = $event ? true : undefined"
                >
                  {{ $t("websiteConfig.catalog.attractionProfile.includeMax") }}
                </el-checkbox>
                <div class="flex justify-end">
                  <el-button
                    v-if="editable && policy.conditions.length > 1"
                    type="danger"
                    link
                    @click="policy.conditions.splice(condIndex, 1)"
                  >
                    {{ $t("common.delete") }}
                  </el-button>
                </div>
              </div>
              <el-input
                v-model="cond.description"
                :placeholder="$t('websiteConfig.catalog.attractionProfile.condDesc')"
                maxlength="2000"
              />
            </div>
            <el-button
              v-if="editable"
              size="small"
              class="self-start"
              @click="addPolicyCondition(policy)"
            >
              {{ $t("websiteConfig.catalog.attractionProfile.addCondition") }}
            </el-button>
          </div>

          <CatalogEvidenceSection
            v-model="policy.evidence"
            compact
            :disabled="disabled"
          />
        </div>
        <el-button v-if="editable" class="self-start" @click="addPolicy">
          {{ $t("websiteConfig.catalog.attractionProfile.addPolicy") }}
        </el-button>
      </div>
    </FormSection>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import FormSection from "@/components/FormSection/index.vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import type {
  CatalogAttractionProfile,
  CatalogPolicy,
  CatalogTicket,
  CatalogTicketPricing,
  WebsiteBusinessUnit,
} from "@/types/website";
import {
  CATALOG_DIRECTIONS,
  CATALOG_POLICY_CONDITION_KINDS,
  CATALOG_TICKET_CHANNELS,
  CATALOG_TICKET_PRICINGS,
  CATALOG_TICKET_REQUIREMENTS,
  CATALOG_TICKET_UNITS,
} from "../catalog-utils";
import CatalogEvidenceSection from "./CatalogEvidenceSection.vue";
import CatalogReservationEditor from "./CatalogReservationEditor.vue";
import WebsiteCatalogSelect from "./WebsiteCatalogSelect.vue";
import CatalogPresetInput from "./CatalogPresetInput.vue";

const profile = defineModel<CatalogAttractionProfile>("profile", { required: true });

const props = defineProps<{
  attractionId: string;
  chargeable: boolean;
  cityId: string;
  version: number;
  businessUnit: WebsiteBusinessUnit;
  labels: Record<string, string>;
  externalTickets: Array<{ id: string; label: string; isBundle?: boolean; isPercent?: boolean }>;
  editable: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{ labels: [labels: Record<string, string>] }>();

const fixedTickets = computed(() => (profile.value.tickets ?? []).flatMap(
  (ticket, index) => ticket.pricing === "fixed" ? [{ ticket, index }] : [],
));

function removeTicket(index: number) {
  const removed = profile.value.tickets?.splice(index, 1)[0];
  if (removed?.id === profile.value.referenceTicketId) profile.value.referenceTicketId = undefined;
}

const allTicketOptions = computed(() => {
  const own = (profile.value.tickets ?? []).map((item) => ({
    id: item.id,
    label: item.name || item.id,
    isBundle: Boolean(item.bundle?.length),
    isPercent: item.pricing === "percent",
  }));
  const seen = new Set(own.map((item) => item.id));
  const extra = props.externalTickets.filter((item) => !seen.has(item.id));
  return [...own, ...extra];
});

function singleTicketOptions(excludeTicketId: string) {
  return allTicketOptions.value.filter(
    (item) => item.id !== excludeTicketId && !item.isBundle && !item.isPercent,
  );
}

function handlePricingChange(ticket: CatalogTicket, next: CatalogTicketPricing) {
  ticket.pricing = next;
  if (next !== "fixed") {
    ticket.amount = undefined;
    if (profile.value.referenceTicketId === ticket.id) profile.value.referenceTicketId = undefined;
  }
  if (next !== "percent") {
    ticket.percent = undefined;
    ticket.baseTicketId = undefined;
  } else {
    ticket.bundle = undefined;
  }
}

function addTicket() {
  const list = profile.value.tickets ?? [];
  list.push({ id: crypto.randomUUID(), name: "", pricing: "fixed", amount: "" });
  profile.value.tickets = list;
}

function addBundlePart(ticket: CatalogTicket) {
  ticket.bundle ??= [];
  ticket.bundle.push({ id: crypto.randomUUID(), ticketId: "", quantity: 1 });
}

function addPolicy() {
  const list = profile.value.policies ?? [];
  list.push({
    id: crypto.randomUUID(),
    ticketId: allTicketOptions.value[0]?.id ?? "",
    relation: "all",
    conditions: [{ id: crypto.randomUUID(), kind: "age" }],
  });
  profile.value.policies = list;
}

function addPolicyCondition(policy: CatalogPolicy) {
  policy.conditions.push({ id: crypto.randomUUID(), kind: "age" });
}
</script>
