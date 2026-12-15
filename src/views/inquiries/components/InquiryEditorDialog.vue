<template>
  <AppDialog
    class="inquiry-editor-dialog"
    :model-value="modelValue"
    :title="$t(isEditing ? 'inquiry.editTitle' : 'inquiry.createTitle')"
    width="min(880px, calc(100vw - 24px))"
    :busy="saving || creatingContact"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #header="{ titleId }">
      <div class="flex items-center flex-wrap gap-3">
        <h2 :id="titleId" class="m-0 text-[19px] text-strong">
          {{ $t(isEditing ? "inquiry.editTitle" : "inquiry.createTitle") }}
        </h2>
        <el-tag v-if="!isEditing">
          {{ $t(`inquiry.statuses.${form.status}`) }}
        </el-tag>
        <el-checkbox
          v-if="!isEditing && form.businessUnit === 'shengxu'"
          v-model="form.isSeries"
          class="ml-auto"
          :disabled="creatingContact || saving"
          @change="formRef?.clearValidate()"
        >
          {{ $t("inquiry.series.label") }}
        </el-checkbox>
      </div>
    </template>
    <el-form
      :key="formSession"
      ref="formRef"
      :model="form"
      :disabled="creatingContact || saving"
      :rules="rules"
      :validate-on-rule-change="false"
      label-position="top"
    >
      <el-row v-if="isEditing" :gutter="16">
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('inquiry.code')">
            <el-input v-model="form.code" disabled />
          </el-form-item>
        </el-col>
        <el-col v-if="form.isSeries" :xs="24" :sm="12">
          <el-form-item :label="$t('inquiry.series.label')">
            <el-checkbox
              :model-value="form.isSeries"
              :aria-label="$t('inquiry.series.label')"
              disabled
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row v-if="isEditing" :gutter="16">
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('common.status')" prop="status">
            <el-select v-model="form.status" autocomplete="new-password">
              <el-option
                v-for="option in editableStatusOptions"
                :key="option.value"
                :label="$t(option.labelKey)"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col v-if="form.status === 'lost'" :xs="24" :sm="12">
          <el-form-item :label="$t('inquiry.lostReason')" prop="lostReason">
            <el-input v-model.trim="form.lostReason" />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row v-if="form.isSeries" :gutter="16">
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('common.countryOrRegion')" prop="countryItemId">
            <BusinessItemSelect
              v-model="form.countryItemId"
              type-code="country-region"
              :selected-label="form.countryOrRegion"
            />
          </el-form-item>
        </el-col>
        <el-col :xs="24" :sm="12">
          <el-form-item :label="$t('inquiry.owner')" prop="ownerId">
            <el-select
              v-if="canAssignOwner && !isEditing"
              v-model="form.ownerId"
              autocomplete="new-password"
              filterable
              :loading="loadingOwners"
              :placeholder="$t('inquiry.series.ownerPlaceholder')"
            >
              <el-option
                v-for="option in scopedOwners"
                :key="option.id"
                :label="option.name"
                :value="option.id"
              />
            </el-select>
            <el-input v-else :model-value="isEditing ? form.owner : $t('inquiry.series.ownerSelf')" disabled />
          </el-form-item>
        </el-col>
        <el-col :span="24">
          <el-form-item :label="$t('inquiry.originalMessage')">
            <InquiryMessageInput
              v-if="modelValue"
              v-model="form.originalMessage"
              @parsing="isParsingDocument = $event"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <template v-else>
        <FormSection :title="$t('inquiry.contactSection')" :icon="OfficeBuilding">
          <el-row :gutter="16">
            <InquiryAgencyFields
              :record="form"
              :agency-options="agencyOptions"
              @create-contact="createContact"
              @select-agency="selectAgency"
              @select-contact="selectContact"
              @update-contact-name="form.contactName = $event"
              @update-phone="form.phone = $event"
            />
          </el-row>
        </FormSection>
        <FormSection :title="$t('inquiry.infoSection')" :icon="Tickets">
          <el-row :gutter="16">
            <el-col :xs="24" :sm="12" :md="6">
              <el-form-item :label="$t('common.countryOrRegion')" prop="countryItemId">
                <BusinessItemSelect
                  v-model="form.countryItemId"
                  type-code="country-region"
                  :selected-label="form.countryOrRegion"
                  :disabled="!form.agencyId"
                />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12" :md="6">
              <el-form-item :label="$t('inquiry.sourceChannel')" prop="sourceChannel">
                <InquirySourceChannelSelect v-model="form.sourceChannel" allow-create filterable />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12" :md="6">
              <el-form-item :label="$t('inquiry.plannedDays')" prop="plannedDays">
                <el-input-number
                  v-model="form.plannedDays"
                  :min="1"
                  :max="60"
                  :precision="0"
                  controls-position="right"
                />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12" :md="6">
              <el-form-item :label="$t('inquiry.owner')" prop="ownerId">
                <el-select
                  v-model="form.ownerId"
                  autocomplete="new-password"
                  disabled
                  :loading="loadingOwners"
                  :placeholder="$t('common.selectPlaceholder')"
                >
                  <el-option
                    v-for="option in scopedOwners"
                    :key="option.id"
                    :label="option.name"
                    :value="option.id"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item :label="$t('inquiry.originalMessage')" prop="originalMessage">
                <InquiryMessageInput
                  v-if="modelValue"
                  v-model="form.originalMessage"
                  @parsing="isParsingDocument = $event"
                />
              </el-form-item>
            </el-col>
          </el-row>
        </FormSection>
      </template>
      <el-row v-if="!form.isSeries || isEditing" :gutter="16">
        <el-col :span="24">
          <el-collapse v-model="expandedDetails" class="inquiry-followup">
            <el-collapse-item name="followup" :title="$t('inquiry.followupDetails')">
              <el-row :gutter="16">
                <el-col :xs="24" :sm="12">
                  <el-form-item :label="$t('inquiry.nextFollowUpAt')">
                    <el-date-picker
                      v-model="form.nextFollowUpAt"
                      type="datetime"
                      value-format="YYYY-MM-DDTHH:mm:ssZ"
                      :disabled="isEditing"
                      :placeholder="$t('inquiry.nextFollowUpPlaceholder')"
                    />
                  </el-form-item>
                </el-col>
                <el-col :span="24">
                  <el-form-item :label="$t('inquiry.internalRemark')">
                    <el-input
                      v-model.trim="form.internalRemark"
                      type="textarea"
                      :rows="2"
                      :disabled="isEditing"
                    />
                  </el-form-item>
                  <!-- 编辑时不随询盘 PUT 修改，避免与跟进记录接口各追加一条历史。 -->
                  <p v-if="isEditing" class="m-0 text-[12px] text-muted">
                    {{ $t("inquiry.followUp.editHint") }}
                  </p>
                </el-col>
              </el-row>
            </el-collapse-item>
          </el-collapse>
        </el-col>
      </el-row>
    </el-form>
    <template #footer>
      <el-button :disabled="saving || creatingContact" @click="emit('update:modelValue', false)">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button
        type="primary"
        :loading="validating || creatingContact || saving"
        :disabled="isParsingDocument || loadingOwners"
        @click="submitForm"
      >
        {{ $t(isEditing ? "common.save" : "inquiry.createTitle") }}
      </el-button>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { OfficeBuilding, Tickets } from "@element-plus/icons-vue";
import FormSection from "@/components/FormSection/index.vue";
import AppDialog from "@/components/AppDialog/index.vue";
import BusinessItemSelect from "@/components/BusinessItemSelect/index.vue";
import { useUserStore } from "@/stores/user";
import { inquiryService } from "@/services/inquiry.service";
import { resourceService } from "@/services/resource.service";
import { computed, reactive, ref, watch } from "vue";
import { ElMessage, type FormInstance, type FormRules } from "element-plus";
import { useI18n } from "vue-i18n";
import type { InquiryRecord } from "@/types/inquiry";
import type { AgencyContactRecord, AgencyRecord } from "@/types/resource";
import InquiryMessageInput from "./InquiryMessageInput.vue";
import InquiryAgencyFields from "./InquiryAgencyFields.vue";
import InquirySourceChannelSelect from "./InquirySourceChannelSelect.vue";
import { INQUIRY_STATUS_OPTIONS } from "../options";
import { requestErrorMessage } from "@/utils/version-conflict";

const props = defineProps<{
  modelValue: boolean;
  record: InquiryRecord;
  isEditing: boolean;
  agencyOptions: AgencyRecord[];
  ownerOptions: import("@/services/inquiry.service").PersonOption[];
  /** 父级保存请求进行中 */
  saving?: boolean;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  submit: [record: InquiryRecord];
}>();

const { t } = useI18n();
const userStore = useUserStore();
const scopedOwners = ref(props.ownerOptions);
const loadingOwners = ref(false);
let ownerRequestVersion = 0;
const formRef = ref<FormInstance>();
const formSession = ref(0);
const expandedDetails = ref<string[]>([]);
const creatingContact = ref(false);
const validating = ref(false);
const isParsingDocument = ref(false);
const form = reactive<InquiryRecord>({ ...props.record });
const selectedAgency = computed(() =>
  props.agencyOptions.find((agency) => agency.id === form.agencyId),
);
// 系列询盘：计调创建时自动负责；ROOT/业务负责人代建须指定本业务计调，最终由服务端授权。
const canAssignOwner = computed(() =>
  userStore.userInfo.formAccess?.assignSeriesOwner === true,
);
const editableStatusOptions = computed(() => {
  if (!props.isEditing) return INQUIRY_STATUS_OPTIONS.filter((item) => item.value === "new");
  const allowedStatuses =
    props.record.status === "quoted" ? ["quoted", "lost"] : [props.record.status, "lost"];
  return INQUIRY_STATUS_OPTIONS.filter((item) => allowedStatuses.includes(item.value));
});
const rules = computed<FormRules>(() => form.isSeries ? {
  countryItemId: [{ required: true, message: t("common.selectRequired", { field: t("common.countryOrRegion") }), trigger: "change" }],
  ownerId: [
    {
      required: !props.isEditing && canAssignOwner.value,
      message: t("inquiry.series.ownerRequired"),
      trigger: "change",
    },
  ],
  lostReason: [
    { required: form.status === "lost", message: t("inquiry.lostReasonRequired"), trigger: "blur" },
  ],
} : {
  ownerId: [
    {
      required: !props.isEditing,
      message: t("common.selectRequired", { field: t("inquiry.owner") }),
      trigger: "change",
    },
  ],
  agencyId: [{ required: true, message: t("inquiry.agencyRequired"), trigger: "change" }],
  countryItemId: [{ required: true, message: t("common.selectRequired", { field: t("common.countryOrRegion") }), trigger: "change" }],
  contactName: [{ required: true, message: t("inquiry.contactNameRequired"), trigger: "change" }],
  sourceChannel: [
    { required: true, message: t("inquiry.sourceChannelRequired"), trigger: "change" },
  ],
  plannedDays: [{ required: true, message: t("inquiry.plannedDaysRequired"), trigger: "change" }],
  originalMessage: [
    { required: true, message: t("inquiry.originalMessageRequired"), trigger: "blur" },
  ],
  lostReason: [
    { required: form.status === "lost", message: t("inquiry.lostReasonRequired"), trigger: "blur" },
  ],
});

function resetForm() {
  ++agencySelectionVersion;
  Object.assign(form, props.record);
  void refreshOwners();
  expandedDetails.value = props.isEditing ? ["followup"] : [];
  syncAgencyDetails();
}

async function refreshOwners() {
  const version = ++ownerRequestVersion;
  loadingOwners.value = true;
  scopedOwners.value = [];
  try {
    const owners = await inquiryService.owners(form.businessUnit);
    if (version !== ownerRequestVersion) return;
    scopedOwners.value = owners;
    const user = userStore.userInfo;
    if (
      !props.isEditing &&
      user.scope !== "headquarters" &&
      user.userId &&
      user.username &&
      user.nickname &&
      !owners.some((person) => person.id === user.userId)
    ) {
      scopedOwners.value.push({ id: user.userId, username: user.username, name: user.nickname });
    }
  } catch (error) {
    if (version === ownerRequestVersion)
      ElMessage.error(error instanceof Error ? error.message : t("request.failed"));
  } finally {
    if (version === ownerRequestVersion) loadingOwners.value = false;
  }
}
function syncAgencyDetails() {
  const agency = selectedAgency.value;
  if (!agency) return;
  const contact = agency.contacts.find((item) => item.id === form.contactId);
  if (props.isEditing && form.agencyId === props.record.agencyId) {
    if (contact && form.contactId !== props.record.contactId) {
      form.contactName = contact.name;
      form.phone = contact.phone;
    }
    return;
  }
  Object.assign(form, {
    agencyCode: agency.code,
    agencyName: agency.name,
    email: agency.email,
    contactId: contact?.id ?? form.contactId,
    phone: contact?.phone ?? form.phone,
  });
}

let agencySelectionVersion = 0;
async function selectAgency(agencyId: string) {
  const version = ++agencySelectionVersion;
  if (!agencyId) {
    Object.assign(form, {
      agencyId: "",
      ownerId: "",
      agencyCode: "",
      agencyName: "",
      contactId: "",
      contactName: "",
      email: "",
      phone: "",
      countryItemId: "",
      countryOrRegion: "",
    });
    return;
  }
  let agency: AgencyRecord;
  try {
    agency = await resourceService.agencyApi.getDetail(agencyId);
  } catch (error) {
    if (version === agencySelectionVersion) ElMessage.error(requestErrorMessage(error));
    return;
  }
  if (version !== agencySelectionVersion) return;
  const retainedAgency = props.isEditing && agencyId === props.record.agencyId;
  if (!retainedAgency && (agency.businessUnit !== form.businessUnit || !agency.coordinatorId)) {
    ElMessage.error(t("inquiry.agencyCoordinatorUnavailable"));
    return;
  }
  const index = resourceService.agencies.findIndex((item) => item.id === agencyId);
  if (index >= 0) resourceService.agencies.splice(index, 1, agency);
  else resourceService.agencies.push(agency);
  if (retainedAgency) {
    const original = props.record;
    Object.assign(form, {
      agencyId: original.agencyId,
      ownerId: original.ownerId,
      agencyCode: original.agencyCode,
      agencyName: original.agencyName,
      contactId: original.contactId,
      contactName: original.contactName,
      email: original.email,
      phone: original.phone,
      countryItemId: original.countryItemId,
      countryOrRegion: original.countryOrRegion,
    });
    return;
  }
  Object.assign(form, {
    agencyId: agency.id,
    ownerId: props.isEditing ? props.record.ownerId : agency.coordinatorId,
    agencyCode: agency.code,
    agencyName: agency.name,
    contactId: "",
    contactName: "",
    email: agency.email,
    phone: "",
    countryItemId: agency.countryItemId ?? "",
    countryOrRegion: agency.countryOrRegion,
  });
}

function selectContact(contact: AgencyContactRecord) {
  form.contactId = contact.id;
  form.contactName = contact.name;
  form.phone = contact.phone;
}

function createContact(name: string) {
  if (!selectedAgency.value) return;
  form.contactId = "";
  form.contactName = name;
  form.phone = "";
}

// 从校验开始即占用，连续点击不会在校验期间重复新建联系人或重复提交。
async function submitForm() {
  if (validating.value || creatingContact.value || props.saving || isParsingDocument.value || loadingOwners.value) return;
  validating.value = true;
  try {
    if (!(await formRef.value?.validate().catch(() => false))) return;
  } finally {
    validating.value = false;
  }
  if (form.isSeries) {
    emit("submit", {
      ...form,
      // 非代建身份不提交负责人，由服务端按创建计调自动负责。
      ownerId: !props.isEditing && canAssignOwner.value ? form.ownerId : "",
      lostReason: form.status === "lost" ? form.lostReason : "",
    });
    return;
  }
  if (!form.contactId) {
    const agency = selectedAgency.value;
    if (!agency) return;
    creatingContact.value = true;
    try {
      const contact = await inquiryService.createContact(agency.id, form.contactName, form.phone, props.isEditing ? props.record.id : undefined);
      agency.contacts.push(contact);
      selectContact(contact);
    } catch (error) {
      ElMessage.error(requestErrorMessage(error));
      return;
    } finally {
      creatingContact.value = false;
    }
  }
  syncAgencyDetails();
  emit("submit", { ...form, lostReason: form.status === "lost" ? form.lostReason : "" });
}
// 在控件挂载前回填；重建表单以隔离旧校验状态及关闭动画期间残留的控件。
watch(() => props.modelValue, (opened) => {
  if (!opened) return;
  resetForm();
  formSession.value++;
}, { immediate: true });
</script>

<style scoped lang="scss">
:deep(.el-input-number),
:deep(.el-select),
:deep(.el-date-editor) {
  width: 100%;
}

:deep(.inquiry-followup),
:deep(.inquiry-followup .el-collapse-item__header),
:deep(.inquiry-followup .el-collapse-item__wrap) {
  border-bottom: 0;
}

:deep(.inquiry-followup .el-collapse-item__content) {
  padding-bottom: 0;
}

:deep(.inquiry-followup .el-collapse-item__header) {
  @apply 'rounded-lg px-4 font-medium';
  background: var(--surface-muted);
}
</style>
