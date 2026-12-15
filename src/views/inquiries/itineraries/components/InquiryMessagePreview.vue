<template>
  <el-button
    ref="trigger"
    :aria-expanded="isExpanded"
    :title="$t(isExpanded ? 'inquiry.collapseDocument' : 'inquiry.expandDocument')"
    @click="toggleMessage"
  >
    {{ $t("inquiry.originalMessage") }}
  </el-button>
  <Teleport to="body">
    <section
      v-show="isExpanded"
      ref="panel"
      :aria-label="$t('inquiry.originalMessage')"
      class="fixed flex flex-col overflow-hidden rounded-lg border border-solid border-[var(--el-border-color)] bg-[var(--el-bg-color)] shadow-lg text-[var(--el-text-color-primary)]"
      :style="{
        left: `${x}px`,
        top: `${y}px`,
        width: `${width}px`,
        height: `${height}px`,
        zIndex: 'var(--el-index-popper)',
      }"
      @keydown.esc="toggleMessage"
    >
      <div
        ref="handle"
        class="flex shrink-0 touch-none cursor-move select-none items-center justify-between gap-2 border-0 border-b border-solid border-[var(--el-border-color-lighter)] px-3 py-2"
      >
        <span class="text-xs">{{ $t("inquiry.originalMessage") }}</span>
        <el-button size="small" @click="toggleMessage">
          {{ $t("inquiry.collapseDocument") }}
        </el-button>
      </div>
      <div
        ref="content"
        class="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words p-4 text-sm leading-relaxed"
        tabindex="0"
      >
        {{ text }}
      </div>
    </section>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import type { ButtonInstance } from "element-plus";
import { useDraggable, useWindowSize } from "@vueuse/core";

defineProps<{ text: string }>();
const trigger = ref<ButtonInstance>();
const content = ref<HTMLElement>();
const panel = ref<HTMLElement>();
const handle = ref<HTMLElement>();
const isExpanded = ref(false);
const { width: viewportWidth, height: viewportHeight } = useWindowSize();
const width = computed(() => Math.min(520, viewportWidth.value - 16));
const height = computed(() => Math.min(600, viewportHeight.value - 32));
const { x, y } = useDraggable(panel, {
  handle,
  initialValue: { x: Math.max(8, window.innerWidth - width.value - 24), y: 160 },
  preventDefault: true,
  onStart(_position, event) {
    if ((event.target as HTMLElement).closest("button")) return false;
  },
  onMove(position) {
    position.x = Math.max(8, Math.min(position.x, viewportWidth.value - width.value - 8));
    position.y = Math.max(8, Math.min(position.y, viewportHeight.value - height.value - 8));
  },
});
watch(
  [width, height],
  () => {
    x.value = Math.max(8, Math.min(x.value, viewportWidth.value - width.value - 8));
    y.value = Math.max(8, Math.min(y.value, viewportHeight.value - height.value - 8));
  },
  { immediate: true },
);

async function toggleMessage() {
  isExpanded.value = !isExpanded.value;
  await nextTick();
  if (isExpanded.value) content.value?.focus({ preventScroll: true });
  else trigger.value?.ref?.focus({ preventScroll: true });
}
</script>
