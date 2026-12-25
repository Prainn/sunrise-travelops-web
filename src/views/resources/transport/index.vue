<template>
  <div class="h-full min-h-0">
    <ResourceTable
      :loading="isLoading"
      :error="loadError"
      :total="total"
      :rows="tableRows"
      :columns="columns"
      :permissions="RESOURCE_PERMISSIONS.transport"
      :filters="queryFilters"
      @refresh="loadRecords"
      @query-change="loadRecords"
      @reset-query="resetQuery"
      @create="openCreateDialog"
      @edit="editTransport"
      @toggle-status="toggleTransportStatus"
      @delete="deleteTransport"
    >
      <template #column-serviceLevelLabel="{ row }">
        <el-tag :type="row.serviceLevel === 'vip' ? 'success' : 'info'">
          {{ row.serviceLevelLabel }}
        </el-tag>
      </template>
      <template #filters>
        <el-form-item :label="$t('itinerary.vehicleServiceLevel')">
          <el-select
            v-model="serviceLevel"
            autocomplete="new-password"
            :placeholder="$t('common.all')"
            clearable
            value-on-clear=""
          >
            <el-option value="" :label="$t('common.all')" />
            <el-option :label="$t('resource.vehicleServiceLevels.standard')" value="standard" />
            <el-option :label="$t('resource.vehicleServiceLevels.vip')" value="vip" />
          </el-select>
        </el-form-item>
      </template>
    </ResourceTable>
    <ResourceEditorDialog
      v-model="isDialogVisible"
      :record="record"
      :fields="fields"
      :title-key="isEditing ? 'resource.editTitle' : 'resource.createTitle'"
      :is-editing="isEditing"
      :submit="saveTransport"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { formatDeleteLabel } from "@/utils/delete-confirmation";
import { RESOURCE_PERMISSIONS } from "@/constants";
import { resourceService } from "@/services/resource.service";
import type { ResourceListQuery, TransportRecord, VehicleServiceLevel } from "@/types/resource";
import { getResourceUnitOptions } from "@/utils/resource-unit";
import ResourceEditorDialog from "../components/ResourceEditorDialog.vue";
import ResourceTable from "../components/ResourceTable.vue";
import type { ResourceColumn, ResourceFormField, ResourceRow } from "../types";
import { useResourceMaintenance } from "../useResourceMaintenance";

defineOptions({ name: "TransportResource" });

const { locale, t } = useI18n();
const serviceLevel = ref<VehicleServiceLevel | "">("");
const queryFilters = computed<ResourceListQuery>(() => ({
  serviceLevel: serviceLevel.value || undefined,
}));

const columns: ResourceColumn[] = [
  {
    prop: "name",
    labelKey: "resource.vehicleModel",
    minWidth: 180,
  },
  {
    prop: "code",
    labelKey: "resource.code",
  },
  {
    prop: "serviceLevelLabel",
    labelKey: "itinerary.vehicleServiceLevel",
  },
  {
    prop: "seats",
    labelKey: "resource.seats",
  },
];
const fields = computed<ResourceFormField[]>(() => [
  {
    prop: "name",
    labelKey: "resource.vehicleModel",
    required: true,
  },
  {
    prop: "serviceLevel",
    labelKey: "itinerary.vehicleServiceLevel",
    required: true,
    type: "select",
    options: [
      { label: t("resource.vehicleServiceLevels.standard"), value: "standard" },
      { label: t("resource.vehicleServiceLevels.vip"), value: "vip" },
    ],
  },
  {
    prop: "seats",
    labelKey: "resource.seats",
    type: "number",
    required: true,
    min: 1,
    precision: 0,
  },
  {
    prop: "unit",
    labelKey: "itinerary.priceUnit",
    required: true,
    type: "select",
    options: getResourceUnitOptions("vehicle", locale.value),
  },
  {
    prop: "phone",
    labelKey: "resource.phone",
  },
  {
    prop: "remark",
    labelKey: "common.remark",
    type: "textarea",
  },
]);
const {
  isLoading,
  loadError,
  rows,
  total,
  record,
  isDialogVisible,
  isEditing,
  loadRecords,
  openCreateDialog,
  openEditDialog,
  toggleStatus,
  saveRecord,
  deleteRecord,
} = useResourceMaintenance<TransportRecord>({
  deleteConfirmMessage: (row) => t("common.deleteConfirm", {
    type: t("route.vehicleModels"),
    name: formatDeleteLabel(row.name, row.code),
  }),
  records: resourceService.transports,
  api: resourceService.transportApi,
  loadRecords: (query) => resourceService.loadTransports(query),
  createEmpty: () => ({
    id: "",
    code: "",
    name: "",
    serviceLevel: "standard",
    seats: 1,
    unit: "vehicleDay",
    phone: "",
    status: "enabled",
    remark: "",
  }),
});
const tableRows = computed(() =>
  rows.map((row) => ({
    ...row,
    serviceLevelLabel: t(`resource.vehicleServiceLevels.${row.serviceLevel}`),
  })),
);

function editTransport(record: ResourceRow) {
  return openEditDialog(record as TransportRecord);
}

function toggleTransportStatus(record: ResourceRow) {
  return toggleStatus(record as TransportRecord);
}

function deleteTransport(record: ResourceRow) {
  return deleteRecord(record as TransportRecord);
}

function saveTransport(record: ResourceRow) {
  return saveRecord(record as TransportRecord);
}

function resetQuery() {
  serviceLevel.value = "";
}
</script>
