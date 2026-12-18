<template>
  <AppDialog
    v-model="visible"
    size="lg"
    append-to-body
    destroy-on-close
    :title="$t('vehicleGallery.choose')"
    @closed="selected = undefined"
  >
    <div v-show="!selected" class="flex flex-col gap-3">
      <VehicleList :channel="channel" @select="selected = $event" />
    </div>
    <div v-if="selected">
      <div class="font-semibold text-base break-all">
        {{ selected.name }}
      </div>
      <VehiclePhotos :name="selected.name" :photos="selected.photos" :carousel="channel === 'whatsapp'" />
      <p v-if="channel === 'mail'" class="text-sm text-muted">
        {{ $t('vehicleGallery.preview.mail', { name: selected.name }) }}
      </p>
    </div>
    <template #footer>
      <el-button @click="visible = false">
        {{ $t("common.cancel") }}
      </el-button>
      <el-button v-if="selected" @click="selected = undefined">
        {{ $t("common.goBack") }}
      </el-button>
      <el-button
        v-if="selected"
        type="primary"
        :disabled="disabled"
        @click="confirm"
      >
        {{ $t(channel === 'mail' ? 'vehicleGallery.attach' : 'common.send') }}
      </el-button>
    </template>
  </AppDialog>
</template>
<script setup lang="ts">
import { shallowRef } from "vue";
import type { VehicleGallery } from "@/types/vehicle-gallery";
import AppDialog from "@/components/AppDialog/index.vue";
import VehicleList from "./VehicleList.vue";
import VehiclePhotos from "./VehiclePhotos.vue";

const props = defineProps<{ channel: "mail" | "whatsapp"; disabled?: boolean }>();
const visible = defineModel<boolean>({ required: true });
const emit = defineEmits<{ confirm: [row: VehicleGallery] }>();
const selected = shallowRef<VehicleGallery>();
function confirm() {
  if (!visible.value || !selected.value || props.disabled) return;
  visible.value = false;
  emit("confirm", selected.value);
}
</script>
