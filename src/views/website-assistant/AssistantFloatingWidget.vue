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
      <picture class="assistant-fab__picture" aria-hidden="true">
        <source
          media="(prefers-reduced-motion: reduce)"
          :srcset="assistantAvatarStill"
          type="image/webp"
        />
        <img
          class="assistant-fab__avatar"
          :src="assistantAvatarBlink"
          alt=""
          width="54"
          height="54"
          draggable="false"
          decoding="async"
        />
      </picture>
      <span aria-hidden="true" class="absolute -bottom-1 rounded-full px-1.5 py-0.5 text-[11px] leading-4 whitespace-nowrap font-600 bg-[var(--content-bg)] text-strong shadow-sm">
        {{ $t("websiteAssistant.triggerLabel") }}
      </span>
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
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import assistantAvatarBlink from "@/assets/images/assistant/xiaoxi-blink.webp";
import assistantAvatarStill from "@/assets/images/assistant/xiaoxi.webp";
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

const BUTTON_SIZE = 60;
const VIEWPORT_MARGIN = 16;
const DRAG_THRESHOLD_PX = 5;
const KEYBOARD_STEP_PX = 20;

const { t } = useI18n();
const runtime = useAssistantRuntime();
const route = useRoute();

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

function contentBounds() {
  if (typeof document === "undefined") return;
  const area = document.querySelector?.(".layout-content")?.getBoundingClientRect();
  if (!area) return;
  const footer = document.querySelector?.(".itinerary-workspace__footer")?.getBoundingClientRect();
  // Keep the pagination and sticky save controls reachable, including on first render.
  const clearance = Math.max(64, footer?.height ?? 0);
  return { left: area.left, top: area.top, bottom: area.bottom - clearance };
}

let layoutObserver: ResizeObserver | undefined;
function ensurePosition(avoidDirectory = false) {
  const { width, height } = viewportSize();
  if (!runtime.state.position) {
    const saved = loadSavedFloatingPosition();
    runtime.state.position = saved
      ? clampFloatingPosition(saved, width, height, BUTTON_SIZE, VIEWPORT_MARGIN)
      : defaultFloatingPosition(width, height, BUTTON_SIZE, VIEWPORT_MARGIN);
  }
  runtime.state.position = clampFloatingPosition(
    runtime.state.position,
    width,
    height,
    BUTTON_SIZE,
    VIEWPORT_MARGIN,
    contentBounds(),
    avoidDirectory && route.meta.inquiryWorkspace === true,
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
    contentBounds(),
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
    contentBounds(),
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
  if (!pointerActive) ensurePosition(true);
}

watch(() => route.meta.inquiryWorkspace, () => {
  runtime.state.position = loadSavedFloatingPosition();
  void nextTick(handleViewportResize);
});

watch(canUseAssistant, (allowed) => {
  if (!allowed && runtime.state.dialogOpen) {
    runtime.state.dialogOpen = false;
  }
});

onMounted(() => {
  handleViewportResize();
  const layout = typeof document === "undefined" ? null : document.querySelector?.(".layout-content");
  if (layout) {
    layoutObserver = new ResizeObserver(handleViewportResize);
    layoutObserver.observe(layout);
  }
  if (typeof window !== "undefined") {
    window.addEventListener("resize", handleViewportResize);
    window.addEventListener("orientationchange", handleViewportResize);
    window.visualViewport?.addEventListener("resize", handleViewportResize);
  }
});

onBeforeUnmount(() => {
  layoutObserver?.disconnect();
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
  box-sizing: border-box;
  width: 60px;
  height: 60px;
  padding: 0;
  cursor: grab;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  background: var(--content-bg);
  border: 1px solid rgb(241 185 46 / 72%);
  border-radius: 9999px;
  box-shadow: var(--overlay-shadow);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: #fffaf2;
    border-color: #f1b92e;
    box-shadow:
      0 0 0 2px rgb(241 185 46 / 35%),
      var(--overlay-shadow);
  }

  &:active {
    background: #f9f1e4;
  }

  &:focus-visible {
    outline: 3px solid #db9a34;
    outline-offset: 3px;
  }

  &.is-dragging {
    cursor: grabbing;
  }

  &__picture {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  &__avatar {
    display: block;
    width: 54px;
    height: 54px;
    object-fit: contain;
    pointer-events: none;
    user-select: none;
  }
}

:global(html.dark) .assistant-fab {
  background: #2b282c;
  border-color: rgb(241 185 46 / 72%);

  &:hover {
    background: #363137;
    border-color: #f1b92e;
  }

  &:active {
    background: #242125;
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
