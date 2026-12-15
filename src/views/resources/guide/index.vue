<template>
  <div class="h-full min-h-0">
    <GuidePersonTable
      :loading="isPeopleLoading"
      :total="peopleTotal"
      :rows="peopleRows"
      @refresh="loadPeople"
      @query-change="loadPeople"
      @create="openCreatePersonDialog"
      @open-prices="isPriceDrawerVisible = true"
      @detail="openPersonDetail"
      @edit="openEditPersonDialog"
      @toggle-status="togglePersonStatus"
      @delete="deletePerson"
    />
    <GuidePersonEditorDialog
      v-model="isPersonDialogVisible"
      :record="personForm"
      :is-editing="isPersonEditing"
      :submit="savePerson"
    />
    <AppDrawer v-model="isPersonDetailVisible" :title="$t('guide.detail')" size="sm">
      <el-descriptions v-if="personDetail" :column="1" border>
        <el-descriptions-item :label="$t('guide.name')">
          {{ personDetail.name }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('common.gender')">
          {{ $t(`guide.genderOptions.${personDetail.gender}`) }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('guide.age')">
          {{ personDetail.age ?? $t("common.notSet") }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('guide.contact')">
          {{ personDetail.contact ?? $t("common.notSet") }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('guide.employmentType')">
          {{
            personDetail.employmentType
              ? $t(`guide.${personDetail.employmentType === "full_time" ? "fullTime" : "partTime"}`)
              : $t("common.notSet")
          }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('guide.hasLaborContract')">
          {{
            personDetail.hasLaborContract === null
              ? $t("common.notSet")
              : $t(personDetail.hasLaborContract ? "guide.contractYes" : "guide.contractNo")
          }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('common.remark')">
          {{ personDetail.remark ?? $t("common.notSet") }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('guide.certificateNo')">
          {{ personDetail.certificateNo ?? $t("common.notSet") }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('guide.identityNumber')">
          {{ personDetail.identityNumber ?? $t("common.notSet") }}
        </el-descriptions-item>
        <el-descriptions-item :label="$t('common.status')">
          {{ $t(personDetail.status === "enabled" ? "common.enabled" : "common.disabled") }}
        </el-descriptions-item>
      </el-descriptions>
    </AppDrawer>
    <AppDrawer v-model="isPriceDrawerVisible" :title="$t('guide.priceSettings')" size="lg">
      <GuideTable
        :loading="isPriceLoading"
        :total="priceTotal"
        :rows="priceRows"
        @refresh="loadPrices"
        @query-change="loadPrices"
        @create="openCreatePriceDialog"
        @edit="openEditPriceDialog"
        @toggle-status="togglePriceStatus"
        @delete="deletePrice"
      />
    </AppDrawer>
    <GuideEditorDialog
      v-model="isPriceDialogVisible"
      :record="priceForm"
      :is-editing="isPriceEditing"
      :submit="savePrice"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { ElMessage } from "element-plus";
import { useI18n } from "vue-i18n";
import { formatMoney } from "@/utils/format";
import AppDrawer from "@/components/AppDrawer/index.vue";
import { resourceService } from "@/services/resource.service";
import type { GuidePersonRecord, GuideRecord } from "@/types/resource";
import { useResourceMaintenance } from "../useResourceMaintenance";
import GuideEditorDialog from "./components/GuideEditorDialog.vue";
import GuidePersonEditorDialog from "./components/GuidePersonEditorDialog.vue";
import GuidePersonTable from "./components/GuidePersonTable.vue";
import GuideTable from "./components/GuideTable.vue";

defineOptions({ name: "Guide" });

const { t } = useI18n();

function createEmptyPerson(): GuidePersonRecord {
  return {
    id: "",
    code: "",
    name: "",
    gender: 0,
    age: null,
    language: null,
    contact: null,
    employmentType: null,
    hasLaborContract: null,
    remark: null,
    certificateNo: null,
    identityNumber: null,
    status: "enabled",
  };
}
function createEmptyPrice(): GuideRecord {
  return {
    id: "",
    code: "",
    name: "",
    secondLanguage: "none",
    shopping: false,
    dailyPrice: null,
    status: "enabled",
  };
}

const {
  isLoading: isPeopleLoading,
  rows: peopleRows,
  record: personForm,
  isDialogVisible: isPersonDialogVisible,
  isEditing: isPersonEditing,
  total: peopleTotal,
  loadRecords: loadPeople,
  openCreateDialog: openCreatePersonDialog,
  openEditDialog: openEditPersonDialog,
  toggleStatus: togglePersonStatus,
  saveRecord: savePerson,
  deleteRecord: deletePerson,
} = useResourceMaintenance<GuidePersonRecord>({
  records: resourceService.guidePeople,
  api: resourceService.guidePersonApi,
  loadRecords: (query) => resourceService.loadGuidePeople(query),
  createEmpty: createEmptyPerson,
  deleteConfirmMessage: (row) => t("guide.deleteConfirm", { name: row.name }),
});

const isPersonDetailVisible = ref(false);
const personDetail = ref<GuidePersonRecord | null>(null);
async function openPersonDetail(row: GuidePersonRecord) {
  try {
    personDetail.value = await resourceService.guidePersonApi.getDetail(row.id);
    isPersonDetailVisible.value = true;
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : String(error));
  }
}

const isPriceDrawerVisible = ref(false);
const {
  isLoading: isPriceLoading,
  rows: priceRows,
  record: priceForm,
  isDialogVisible: isPriceDialogVisible,
  isEditing: isPriceEditing,
  total: priceTotal,
  loadRecords: loadPrices,
  openCreateDialog: openCreatePriceDialog,
  openEditDialog: openEditPriceDialog,
  toggleStatus: togglePriceStatus,
  saveRecord: savePrice,
  deleteRecord: deletePrice,
} = useResourceMaintenance<GuideRecord>({
  records: resourceService.guides,
  api: resourceService.guideApi,
  loadRecords: (query) => resourceService.loadGuides(query),
  createEmpty: createEmptyPrice,
  deleteConfirmMessage: (row) => t("guide.deletePriceConfirm", {
    language: row.secondLanguage === "none" ? t("guide.chineseOnly") : t(`planning.languages.${row.secondLanguage}`),
    shopping: t(row.shopping ? "planning.withShopping" : "planning.withoutShopping"),
    price: formatMoney(row.dailyPrice),
  }),
});
</script>
