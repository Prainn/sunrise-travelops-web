<template>
  <PageShell>
    <FilterBar @reset="keyword = ''">
      <el-form-item :label="$t('common.keywords')" class="filter-bar__wide">
        <el-input
          v-model="keyword"
          :placeholder="$t('guideRating.searchPlaceholder')"
          clearable
        />
      </el-form-item>
      <template #actions>
        <TableToolbar :refreshing="loading" @refresh="load" />
      </template>
    </FilterBar>
    <SectionCard fill>
      <DataTable
        fill
        :loading="loading"
        :data="rows"
        :error="loadError"
        :filtered="Boolean(keyword)"
        :row-key="ratingKey"
        @retry="load"
      >
        <el-table-column
          prop="tourNo"
          :label="$t('tour.tourNo')"
          min-width="210"
          class-name="font-semibold"
          fixed="left"
          :show-overflow-tooltip="false"
        />
        <el-table-column :label="$t('tour.guide')" min-width="220" :show-overflow-tooltip="false">
          <template #default="{ row }">
            <div class="flex flex-col gap-1">
              <span class="text-strong">{{ guideIdentityText(row as TourRatingRow) }}</span>
              <GuideServiceList :services="(row as TourRatingRow).guideServices" />
            </div>
          </template>
        </el-table-column>
        <!-- @vue-generic {TourRatingRow} -->
        <el-table-column
          v-for="field in RATING_FIELDS"
          :key="field"
          :label="$t(`guideRating.fields.${field}`)"
          min-width="120"
          align="center"
          :show-overflow-tooltip="false"
        >
          <template #default="{ row }">
            <div v-if="canEdit(row)" class="score-cell mx-auto w-[80px] max-w-full tabular-nums">
              <StrictInputNumber
                v-if="isActive(row, field)"
                v-model="draft"
                :min="0"
                :max="100"
                :precision="2"
                :controls="false"
                :disabled="savingKey === ratingKey(row)"
                :aria-label="scoreLabel(row, field)"
                placeholder="0–100"
                @keydown.enter="runOnEnter($event, () => commit(row, true))"
                @keydown.esc.stop="cancelEdit"
                @blur="commit(row)"
              />
              <button
                v-else
                type="button"
                class="score-button"
                :class="{ 'is-empty': row[field] == null }"
                :aria-label="`${$t('common.edit')} ${scoreLabel(row, field)} ${row[field]?.toFixed(2) ?? $t('guideRating.unrated')}`"
                @click="startEdit($event, row, field)"
              >
                <el-icon v-if="row[field] == null" aria-hidden="true">
                  <Plus />
                </el-icon>
                <template v-else>
                  {{ row[field]?.toFixed(2) }}
                </template>
              </button>
            </div>
            <span v-else class="tabular-nums">{{ row[field]?.toFixed(2) ?? "-" }}</span>
          </template>
        </el-table-column>
        <el-table-column
          :label="$t('guideRating.max')"
          prop="max"
          :formatter="scoreText"
          width="90"
          align="center"
        />
        <el-table-column
          :label="$t('guideRating.min')"
          prop="min"
          :formatter="scoreText"
          width="90"
          align="center"
        />
        <el-table-column
          :label="$t('guideRating.average')"
          prop="average"
          :formatter="scoreText"
          width="90"
          align="center"
        />
        <el-table-column
          :label="$t('guideRating.total')"
          prop="total"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            {{ row.total?.toFixed(2) ?? $t("guideRating.unrated") }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('common.status')" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'active' ? 'success' : 'info'">
              {{ $t(`tour.status.${row.status}`) }}
            </el-tag>
          </template>
        </el-table-column>
      </DataTable>
      <Pagination
        v-if="total > 0"
        v-model:page="pageNum"
        v-model:limit="pageSize"
        :total="total"
        @pagination="load"
      />
    </SectionCard>
  </PageShell>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { ElMessage } from "element-plus";
import { Plus } from "@element-plus/icons-vue";
import StrictInputNumber from "@/components/StrictInputNumber/index.vue";
import DataTable from "@/components/DataTable/index.vue";
import FilterBar from "@/components/FilterBar/index.vue";
import PageShell from "@/components/PageShell/index.vue";
import Pagination from "@/components/Pagination/index.vue";
import SectionCard from "@/components/SectionCard/index.vue";
import TableToolbar from "@/components/TableToolbar/index.vue";
import GuideServiceList from "@/components/GuideServiceList/index.vue";
import { tourService } from "@/services/tour.service";
import { guideIdentityText } from "@/utils/guide-services";
import { runOnEnter } from "@/utils/keyboard";
import { requestErrorMessage } from "@/utils/version-conflict";
import { RATING_FIELDS, type RatingField, type TourRatingRow } from "@/types/tour";
import { ratingKey, replaceRatingRow } from "./rating-row";
import { useResourcePagination } from "@/views/resources/useResourcePagination";

defineOptions({ name: "GuideRatings" });

const { t } = useI18n();
const keyword = ref("");
const loading = ref(false);
const loadError = ref("");
const total = ref(0);
const rows = ref<TourRatingRow[]>([]);
const { pageNum, pageSize, paginationQuery } = useResourcePagination();

// 同一团可以有多位导游，只有当前组合的激活单元格挂载输入框。
const active = ref<{ key: string; field: RatingField } | null>(null);
let editingCell: HTMLElement | null = null;
const draft = ref<number | null | undefined>(null);
const savingKey = ref("");

// 服务端 canEdit 已包含权限、参与人/负责人/总部 ROOT 及撤销状态判断。
const canEdit = (row: TourRatingRow) => row.canEdit;
const isActive = (row: TourRatingRow, field: RatingField) =>
  active.value?.key === ratingKey(row) && active.value.field === field;

let loadVersion = 0;
/** 只有最近一次请求能写入列表、错误与 loading。 */
async function load() {
  const version = ++loadVersion;
  loading.value = true;
  try {
    const result = await tourService.ratings({ ...paginationQuery(), keyword: keyword.value });
    if (version !== loadVersion) return;
    rows.value = result.list;
    total.value = result.total;
    loadError.value = "";
  } catch (error) {
    if (version !== loadVersion) return;
    loadError.value = requestErrorMessage(error);
    ElMessage.error(loadError.value);
  } finally {
    if (version === loadVersion) loading.value = false;
  }
}
const reload = useDebounceFn(() => {
  pageNum.value = 1;
  void load();
}, 300);
watch(keyword, reload);

function scoreLabel(row: TourRatingRow, field: RatingField) {
  return `${row.tourNo} ${row.guideName} ${t(`guideRating.fields.${field}`)}`;
}
async function startEdit(event: MouseEvent, row: TourRatingRow, field: RatingField) {
  if (!canEdit(row) || savingKey.value) return;
  editingCell = (event.currentTarget as HTMLButtonElement).parentElement;
  active.value = { key: ratingKey(row), field };
  draft.value = row[field];
  await nextTick();
  const input = editingCell?.querySelector("input");
  input?.focus();
  input?.select();
}
function finishEdit(restoreFocus: boolean) {
  const cell = editingCell;
  editingCell = null;
  active.value = null;
  if (restoreFocus) void nextTick(() => cell?.querySelector("button")?.focus({ preventScroll: true }));
}
function cancelEdit(event: Event) {
  if (event instanceof KeyboardEvent && event.isComposing) return;
  if (!savingKey.value) finishEdit(true);
}
async function commit(row: TourRatingRow, restoreFocus = false) {
  const current = active.value;
  if (!current || current.key !== ratingKey(row) || savingKey.value) return;
  if ((draft.value ?? null) === row[current.field]) {
    finishEdit(restoreFocus);
    return;
  }
  if (draft.value != null && (!Number.isFinite(draft.value) || draft.value < 0 || draft.value > 100 || Math.abs(draft.value * 100 - Math.round(draft.value * 100)) > 1e-6)) {
    ElMessage.error(t("common.invalidNumber", { min: 0, max: 100, precision: 2 }));
    return;
  }
  savingKey.value = ratingKey(row);
  try {
    // 只提交被修改的单元格，只回填受影响的行。
    const saved = await tourService.saveRating(row.tourId, row.guideId, row.version, {
      [current.field]: draft.value ?? null,
    });
    replaceRatingRow(rows.value, saved);
    finishEdit(restoreFocus);
  } catch (error) {
    // 保留输入和原版本；版本冲突需手动刷新，避免覆盖未读更新。
    ElMessage.error(requestErrorMessage(error));
  } finally {
    savingKey.value = "";
  }
}
function scoreText(_row: unknown, _column: unknown, value: number | null) {
  return value?.toFixed(2) ?? "-";
}

onMounted(load);
</script>

<style scoped lang="scss">
.score-button {
  @apply 'inline-flex h-8 w-full cursor-pointer items-center justify-center rounded-[var(--control-radius)] border-0 bg-transparent p-0 align-middle text-sm font-medium text-strong transition-colors';
  font-variant-numeric: tabular-nums;

  &.is-empty {
    @apply 'w-[56px] text-muted';
    background: var(--surface-muted);
  }

  &:hover,
  &:focus-visible {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }
}

.score-cell {
  :deep(.el-input__inner) {
    @apply 'text-center text-sm font-medium tabular-nums';
  }

  :deep(.el-input__wrapper) {
    @apply 'min-h-8 px-2';
  }
}
</style>
