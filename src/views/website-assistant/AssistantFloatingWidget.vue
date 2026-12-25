<template>
  <div v-if="canUseAssistant" class="assistant-floating-root">
    <button
      ref="triggerRef"
      type="button"
      class="assistant-fab"
      :class="{ 'is-dragging': isDragging }"
      :style="fabStyle"
      :aria-label="$t('websiteAssistant.triggerAriaLabel')"
      :aria-expanded="runtime.state.dialogOpen"
      aria-haspopup="dialog"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointercancel="handlePointerCancel"
      @lostpointercapture="handleLostPointerCapture"
      @click="handleButtonClick"
      @keydown="handleKeydown"
    >
      <svg
        class="assistant-fab__icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <line
          x1="12"
          y1="3"
          x2="12"
          y2="7"
        />
        <circle
          cx="12"
          cy="2.5"
          r="1"
          fill="currentColor"
          stroke="none"
        />
        <rect
          x="4"
          y="7"
          width="16"
          height="12"
          rx="3"
        />
        <circle
          cx="9.2"
          cy="12.5"
          r="1.2"
          fill="currentColor"
          stroke="none"
        />
        <circle
          cx="14.8"
          cy="12.5"
          r="1.2"
          fill="currentColor"
          stroke="none"
        />
        <line
          x1="9"
          y1="16"
          x2="15"
          y2="16"
        />
        <line
          x1="2"
          y1="12"
          x2="4"
          y2="12"
        />
        <line
          x1="20"
          y1="12"
          x2="22"
          y2="12"
        />
      </svg>
    </button>

    <div class="assistant-sr-only" aria-live="polite">
      {{ liveAnnouncement }}
    </div>

    <AssistantChatDialog
      v-model="dialogOpen"
      @closed="restoreFocus"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { hasPerm } from "@/utils/auth";
import {
  clampFloatingPosition,
  defaultFloatingPosition,
  loadSavedFloatingPosition,
  saveFloatingPosition,
  useAssistantRuntime,
} from "./assistant-runtime";
import AssistantChatDialog from "./AssistantChatDialog.vue";

defineOptions({ name: "AssistantFloatingWidget" });

const BUTTON_SIZE = 48;
const VIEWPORT_MARGIN = 16;
const DRAG_THRESHOLD_PX = 5;
const KEYBOARD_STEP_PX = 20;

const { t } = useI18n();
const runtime = useAssistantRuntime();

const triggerRef = ref<HTMLButtonElement | null>(null);
const isDragging = ref(false);
const liveAnnouncement = ref("");

let pointerActive = false;
let pointerId: number | null = null;
let startClientX = 0;
let startClientY = 0;
let offsetX = 0;
let offsetY = 0;
let movedDuringPointer = false;
let suppressNextClick = false;
let announcementTimer: ReturnType<typeof setTimeout> | undefined;

const canUseAssistant = computed(() => hasPerm("website:knowledge:use"));

const dialogOpen = computed({
  get: () => runtime.state.dialogOpen,
  set: (value: boolean) => {
    runtime.state.dialogOpen = value;
  },
});

function viewportSize(): { width: number; height: number } {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  const width = vv?.width ?? (typeof window !== "undefined" ? window.innerWidth : 1280);
  const height = vv?.height ?? (typeof window !== "undefined" ? window.innerHeight : 800);
  return { width, height };
}

function ensurePosition() {
  const { width, height } = viewportSize();
  if (!runtime.state.position) {
    const saved = loadSavedFloatingPosition();
    runtime.state.position = saved
      ? clampFloatingPosition(saved, width, height, BUTTON_SIZE, VIEWPORT_MARGIN)
      : defaultFloatingPosition(width, height, BUTTON_SIZE, VIEWPORT_MARGIN);
    return;
  }
  runtime.state.position = clampFloatingPosition(
    runtime.state.position,
    width,
    height,
    BUTTON_SIZE,
    VIEWPORT_MARGIN,
  );
}

const fabStyle = computed(() => {
  const pos = runtime.state.position;
  if (!pos) return { left: "16px", bottom: "16px" };
  return {
    left: `${pos.x}px`,
    top: `${pos.y}px`,
  };
});

function announce(text: string) {
  liveAnnouncement.value = text;
  if (announcementTimer) clearTimeout(announcementTimer);
  announcementTimer = setTimeout(() => {
    liveAnnouncement.value = "";
  }, 1000);
}

function handlePointerDown(event: PointerEvent) {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  const button = triggerRef.value;
  if (!button) return;
  ensurePosition();
  const rect = button.getBoundingClientRect();
  pointerActive = true;
  pointerId = event.pointerId;
  startClientX = event.clientX;
  startClientY = event.clientY;
  offsetX = event.clientX - rect.left;
  offsetY = event.clientY - rect.top;
  movedDuringPointer = false;
  suppressNextClick = false;
  button.setPointerCapture?.(event.pointerId);
}

function handlePointerMove(event: PointerEvent) {
  if (!pointerActive || event.pointerId !== pointerId) return;
  const dx = event.clientX - startClientX;
  const dy = event.clientY - startClientY;
  if (!movedDuringPointer && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
  movedDuringPointer = true;
  isDragging.value = true;
  const { width, height } = viewportSize();
  runtime.state.position = clampFloatingPosition(
    { x: event.clientX - offsetX, y: event.clientY - offsetY },
    width,
    height,
    BUTTON_SIZE,
    VIEWPORT_MARGIN,
  );
}

function finishPointer(wasDragged: boolean) {
  pointerActive = false;
  pointerId = null;
  isDragging.value = false;
  if (wasDragged) {
    if (runtime.state.position) {
      saveFloatingPosition(runtime.state.position);
    }
    suppressNextClick = true;
    movedDuringPointer = false;
  }
}

function handlePointerUp(event: PointerEvent) {
  if (!pointerActive || event.pointerId !== pointerId) return;
  const wasDragged = movedDuringPointer;
  triggerRef.value?.releasePointerCapture?.(event.pointerId);
  finishPointer(wasDragged);
}

function handlePointerCancel() {
  finishPointer(movedDuringPointer);
}

function handleLostPointerCapture() {
  finishPointer(movedDuringPointer);
}

function openDialog() {
  if (!canUseAssistant.value) return;
  runtime.state.dialogOpen = true;
}

function handleButtonClick() {
  if (suppressNextClick) {
    suppressNextClick = false;
    return;
  }
  openDialog();
}

function handleKeydown(event: KeyboardEvent) {
  const arrows: Record<string, [number, number, string]> = {
    ArrowLeft: [-KEYBOARD_STEP_PX, 0, t("websiteAssistant.movedLeft")],
    ArrowRight: [KEYBOARD_STEP_PX, 0, t("websiteAssistant.movedRight")],
    ArrowUp: [0, -KEYBOARD_STEP_PX, t("websiteAssistant.movedUp")],
    ArrowDown: [0, KEYBOARD_STEP_PX, t("websiteAssistant.movedDown")],
  };
  const step = arrows[event.key];
  if (!step) return;
  event.preventDefault();
  ensurePosition();
  const current = runtime.state.position!;
  const { width, height } = viewportSize();
  runtime.state.position = clampFloatingPosition(
    { x: current.x + step[0], y: current.y + step[1] },
    width,
    height,
    BUTTON_SIZE,
    VIEWPORT_MARGIN,
  );
  saveFloatingPosition(runtime.state.position);
  announce(step[2]);
}

function restoreFocus() {
  void nextTick(() => {
    triggerRef.value?.focus();
  });
}

function handleViewportResize() {
  ensurePosition();
}

watch(canUseAssistant, (allowed) => {
  if (!allowed && runtime.state.dialogOpen) {
    runtime.state.dialogOpen = false;
  }
});

onMounted(() => {
  ensurePosition();
  if (typeof window !== "undefined") {
    window.addEventListener("resize", handleViewportResize);
    window.addEventListener("orientationchange", handleViewportResize);
    window.visualViewport?.addEventListener("resize", handleViewportResize);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("resize", handleViewportResize);
    window.removeEventListener("orientationchange", handleViewportResize);
    window.visualViewport?.removeEventListener("resize", handleViewportResize);
  }
  if (announcementTimer) clearTimeout(announcementTimer);
});
</script>

<style scoped lang="scss">
.assistant-floating-root {
  @media print {
    display: none !important;
  }
}

.assistant-fab {
  position: fixed;
  z-index: 1200;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  color: #f1b92e;
  cursor: grab;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  background: #811e21;
  border: 2px solid #f1b92e;
  border-radius: 9999px;
  box-shadow: var(--overlay-shadow);
  transition: background-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    background: #982529;
  }

  &:active {
    background: #6b181b;
  }

  &:focus-visible {
    outline: 3px solid #f1b92e;
    outline-offset: 3px;
  }

  &.is-dragging {
    cursor: grabbing;
  }

  &__icon {
    width: 24px;
    height: 24px;
    pointer-events: none;
  }
}

.assistant-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
