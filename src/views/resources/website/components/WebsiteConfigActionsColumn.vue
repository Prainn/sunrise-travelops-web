<template>
  <!-- @vue-generic {T} -->
  <el-table-column
    :label="$t('common.actions')"
    width="150"
    align="center"
    :fixed="isNarrow ? false : 'right'"
    :show-overflow-tooltip="false"
  >
    <template #default="{ row }">
      <RowActions>
        <el-button type="primary" link @click="emit('open', row)">
          {{ editable ? $t("common.edit") : $t("common.view") }}
        </el-button>
        <el-button
          v-if="editable"
          type="danger"
          link
          @click="emit('remove', row.id)"
        >
          {{ $t("common.delete") }}
        </el-button>
      </RowActions>
    </template>
  </el-table-column>
</template>

<script setup lang="ts" generic="T extends { id: string }">
import { useMediaQuery } from "@vueuse/core";
import RowActions from "@/components/RowActions/index.vue";

defineProps<{ editable: boolean }>();
const emit = defineEmits<{ open: [row: T]; remove: [id: string] }>();
const isNarrow = useMediaQuery("(max-width: 768px)");
</script>
