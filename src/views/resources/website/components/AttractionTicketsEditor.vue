<template>
  <div ref="editor" class="flex flex-col gap-3">
    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.ticketsTitle')">
      <el-form-item
        v-if="chargeable"
        prop="referenceTicketId"
        :label="$t('websiteConfig.attractions.referencePrice')"
      >
        <div class="flex flex-col gap-2 min-w-0 w-full rounded-[var(--control-radius)] bg-[var(--el-fill-color-light)] p-3">
          <span class="text-xs text-muted">{{ $t("websiteConfig.attractions.referenceHint") }}</span>
          <el-radio-group
            v-if="fixedTickets.length"
            v-model="profile.referenceTicketId"
            :aria-label="$t('websiteConfig.attractions.referencePrice')"
            class="flex-wrap gap-x-4 gap-y-1 !justify-start"
          >
            <el-radio
              v-for="{ ticket, index } in fixedTickets"
              :key="ticket.id"
              :value="ticket.id"
              class="max-w-full mr-0! [&_.el-radio__label]:min-w-0"
            >
              <span class="flex items-center gap-1">
                <span class="text-muted">#{{ index + 1 }}</span>
                <span v-if="ticket.name" class="truncate" :title="ticket.name">{{ ticket.name }}</span>
                <span>{{ ticket.amount ? '¥' + ticket.amount : '-' }}</span>
                <el-tag v-if="ticket.evidence?.pending" type="warning" size="small">
                  {{ $t("websiteConfig.catalog.evidence.pendingTag") }}
                </el-tag>
              </span>
            </el-radio>
          </el-radio-group>
        </div>
      </el-form-item>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p class="m-0 text-xs text-muted">
          {{ $t("websiteConfig.catalog.attractionProfile.bundleHint") }}
        </p>
        <div v-if="profile.tickets?.length || profile.policies?.length" class="flex gap-3">
          <el-button type="primary" link @click="setExpanded(true)">
            {{ $t("websiteConfig.catalog.attractionProfile.expandAll") }}
          </el-button>
          <el-button type="primary" link @click="setExpanded(false)">
            {{ $t("websiteConfig.catalog.attractionProfile.collapseAll") }}
          </el-button>
        </div>
      </div>
      <div class="flex flex-col gap-3">
        <details
          v-for="(ticket, index) in profile.tickets"
          :key="ticket.id"
          :data-detail="ticket.id"
          class="ticket-detail group rounded-[var(--control-radius)] border border-solid border-[var(--el-border-color-light)] min-w-0"
        >
          <summary class="flex cursor-pointer items-center gap-2 px-3 py-2.5 rounded-[inherit] hover:bg-[var(--el-fill-color-light)]">
            <el-icon class="shrink-0 text-muted group-open:rotate-90" aria-hidden="true">
              <ArrowRight />
            </el-icon>
            <span class="text-xs text-muted tabular-nums">#{{ index + 1 }}</span>
            <span class="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="font-medium text-strong break-words min-w-0">{{ ticket.name || $t("websiteConfig.catalog.attractionProfile.unnamedTicket") }}</span>
              <span v-if="ticket.category" class="text-xs text-muted break-words min-w-0">{{ ticket.category }}</span>
              <el-tag v-if="chargeable && profile.referenceTicketId === ticket.id" size="small">
                {{ $t("websiteConfig.attractions.referencePrice") }}
              </el-tag>
            </span>
            <span class="shrink-0 text-sm font-semibold tabular-nums">{{ ticketPrice(ticket) }}</span>
          </summary>
          <div class="flex flex-col gap-2 px-3 pb-3 pt-1">
            <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item
                :label="$t('websiteConfig.catalog.attractionProfile.ticketName')"
                :prop="`tickets.${index}.name`"
                :rules="[{ required: true, whitespace: true, message: $t('websiteConfig.catalog.attractionProfile.ticketNameRequired'), trigger: 'blur' }]"
              >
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
                :prop="`tickets.${index}.amount`"
                :rules="[{ required: true, pattern: amountPattern, message: $t('websiteConfig.catalog.attractionProfile.amountRequired'), trigger: 'blur' }]"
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
                class="grid grid-cols-[minmax(0,1fr)_120px_auto] items-center gap-2 max-[650px]:grid-cols-[120px_1fr]"
              >
                <el-select
                  v-model="part.ticketId"
                  autocomplete="new-password"
                  class="min-w-0 w-full max-[650px]:col-span-full"
                  :aria-label="$t('websiteConfig.catalog.attractionProfile.bundleTicket')"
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
                  class="w-full"
                />
                <el-button
                  v-if="editable"
                  type="danger"
                  link
                  class="justify-self-end"
                  @click="ticket.bundle?.splice(partIndex, 1)"
                >
                  {{ $t("common.delete") }}
                </el-button>
              </div>
            </div>

            <CatalogReservationEditor v-model="ticket.reservation" compact :disabled="disabled" />
            <CatalogEvidenceSection v-model="ticket.evidence" compact :disabled="disabled" />
            <el-button
              v-if="editable"
              type="danger"
              class="self-end"
              link
              @click="removeTicket(index)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
        </details>
        <el-button v-if="editable" class="self-start" @click="addTicket">
          {{ $t("websiteConfig.catalog.attractionProfile.addTicket") }}
        </el-button>
      </div>
    </FormSection>

    <FormSection :title="$t('websiteConfig.catalog.attractionProfile.policiesTitle')">
      <div class="flex flex-col gap-3">
        <details
          v-for="(policy, index) in profile.policies"
          :key="policy.id"
          :data-detail="policy.id"
          class="ticket-detail group rounded-[var(--control-radius)] border border-solid border-[var(--el-border-color-light)] min-w-0"
        >
          <summary class="flex cursor-pointer items-center gap-2 px-3 py-2.5 rounded-[inherit] hover:bg-[var(--el-fill-color-light)]">
            <el-icon class="shrink-0 text-muted group-open:rotate-90" aria-hidden="true">
              <ArrowRight />
            </el-icon>
            <span class="text-xs text-muted tabular-nums">#{{ index + 1 }}</span>
            <span class="min-w-0 flex-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="font-medium text-strong break-words min-w-0">{{ ticketNames.get(policy.ticketId) || $t("websiteConfig.catalog.attractionProfile.noPolicyTicket") }}</span>
              <span v-if="policy.benefit" class="text-xs text-muted break-words min-w-0">{{ policy.benefit }}</span>
            </span>
            <span class="shrink-0 text-sm font-semibold tabular-nums">{{ $t("websiteConfig.catalog.attractionProfile.conditionCount", { count: policy.conditions.length }) }}</span>
          </summary>
          <div class="flex flex-col gap-2 px-3 pb-3 pt-1">
            <div class="grid grid-cols-3 gap-x-4 max-[768px]:grid-cols-1">
              <el-form-item
                :label="$t('websiteConfig.catalog.attractionProfile.policyTicket')"
                :prop="`policies.${index}.ticketId`"
                :rules="[{ required: true, message: $t('websiteConfig.catalog.attractionProfile.policyTicketRequired'), trigger: 'blur' }]"
              >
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
            <el-button
              v-if="editable"
              type="danger"
              class="self-end"
              link
              @click="profile.policies?.splice(index, 1)"
            >
              {{ $t("common.delete") }}
            </el-button>
          </div>
        </details>
        <el-button v-if="editable" class="self-start" @click="addPolicy">
          {{ $t("websiteConfig.catalog.attractionProfile.addPolicy") }}
        </el-button>
      </div>
    </FormSection>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ArrowRight } from "@element-plus/icons-vue";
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

const { t } = useI18n();
const editor = ref<HTMLElement>();
const amountPattern = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;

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
    label: item.name || t("websiteConfig.catalog.attractionProfile.unnamedTicket"),
    isBundle: Boolean(item.bundle?.length),
    isPercent: item.pricing === "percent",
  }));
  const seen = new Set(own.map((item) => item.id));
  const extra = props.externalTickets.filter((item) => !seen.has(item.id));
  return [...own, ...extra];
});

const ticketNames = computed(() => new Map(allTicketOptions.value.map(({ id, label }) => [id, label])));

function ticketPrice(ticket: CatalogTicket) {
  if (ticket.pricing === "fixed") return ticket.amount?.trim() ? "¥" + ticket.amount : "-";
  if (ticket.pricing === "percent" && ticket.percent !== undefined) return ticket.percent + "%";
  return t(`websiteConfig.catalog.attractionProfile.pricingOptions.${ticket.pricing}`);
}

function setExpanded(open: boolean) {
  editor.value?.querySelectorAll("details").forEach((detail) => { detail.open = open; });
}

async function revealNew(id: string) {
  await nextTick();
  const detail = editor.value?.querySelector<HTMLDetailsElement>(`details[data-detail="${id}"]`);
  if (!detail) return;
  detail.open = true;
  detail.scrollIntoView({ block: "nearest" });
  detail.querySelector<HTMLInputElement>("input:not([disabled])")?.focus({ preventScroll: true });
}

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
  const id = crypto.randomUUID();
  list.push({ id, name: "", pricing: "fixed", amount: "" });
  profile.value.tickets = list;
  void revealNew(id);
}

function addBundlePart(ticket: CatalogTicket) {
  ticket.bundle ??= [];
  ticket.bundle.push({ id: crypto.randomUUID(), ticketId: "", quantity: 1 });
}

function addPolicy() {
  const list = profile.value.policies ?? [];
  const id = crypto.randomUUID();
  list.push({
    id,
    ticketId: allTicketOptions.value[0]?.id ?? "",
    relation: "all",
    conditions: [{ id: crypto.randomUUID(), kind: "age" }],
  });
  profile.value.policies = list;
  void revealNew(id);
}

function addPolicyCondition(policy: CatalogPolicy) {
  policy.conditions.push({ id: crypto.randomUUID(), kind: "age" });
}
</script>

<style scoped lang="scss">
.ticket-detail > summary::-webkit-details-marker {
  display: none;
}

.ticket-detail[open] > summary {
  margin-bottom: 8px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-lighter);
  border-radius: var(--control-radius) var(--control-radius) 0 0;
}
</style>
