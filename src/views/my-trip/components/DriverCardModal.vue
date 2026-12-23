<template>
  <Teleport to="body">
    <div
      v-if="modelValue && payload"
      class="driver-modal fixed inset-0 z-[3000] flex flex-col justify-between bg-[#0E2922] text-white"
      role="dialog"
      aria-modal="true"
      :aria-label="copy.showDriver"
      @keydown.esc="close"
    >
      <header class="driver-modal__header flex items-center justify-between gap-3 px-5 pt-4 pb-3">
        <div class="min-w-0">
          <p class="m-0 text-[12px] tracking-[0.14em] uppercase text-[#F4C26B] font-semibold">
            LYNXTOUR
          </p>
          <p class="m-0 mt-0.5 text-[13px] text-white/75">
            {{ copy.driverSubtitle }}
          </p>
        </div>
        <button
          type="button"
          class="driver-modal__close flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 border-solid bg-white/10 text-white cursor-pointer"
          :aria-label="copy.close"
          @click="close"
        >
          <el-icon :size="20" aria-hidden="true">
            <Close />
          </el-icon>
        </button>
      </header>

      <main class="flex-1 overflow-y-auto px-5 py-4 flex flex-col justify-center">
        <div class="mx-auto w-full max-w-[460px]">
          <p class="m-0 mb-3 text-[20px] font-bold leading-snug text-[#F4C26B]">
            {{ copy.driverPrompt }}
          </p>
          <p v-if="payload.secondaryLabel && lang === 'en'" class="m-0 mb-4 text-[14px] text-white/80">
            {{ payload.secondaryLabel }}
          </p>
          <div class="rounded-[24px] bg-white px-6 py-7 text-[#111A17] shadow-2xl">
            <h2 class="driver-modal__name m-0 text-[30px] leading-[1.3] font-bold break-words">
              {{ payload.chineseName }}
            </h2>
            <div class="my-5 h-[4px] w-[72px] rounded-full bg-[#D9682B]" aria-hidden="true" />
            <p class="driver-modal__address m-0 text-[22px] leading-[1.55] font-semibold text-[#1E2D28] break-words whitespace-pre-wrap">
              {{ payload.chineseAddress }}
            </p>
          </div>
        </div>
      </main>

      <footer class="driver-modal__footer px-5 pt-3 pb-5">
        <div class="mx-auto flex w-full max-w-[460px] flex-col gap-2.5">
          <div class="grid grid-cols-2 gap-3">
            <button
              type="button"
              class="min-h-[48px] rounded-[14px] border border-white/25 border-solid bg-white/12 px-4 py-3 text-[15px] font-semibold text-white cursor-pointer flex items-center justify-center gap-2"
              @click="handleCopy"
            >
              <el-icon aria-hidden="true">
                <CopyDocument />
              </el-icon>
              <span>{{ copy.copyChineseAddress }}</span>
            </button>
            <button
              type="button"
              class="min-h-[48px] rounded-[14px] border-0 bg-[#D9682B] px-4 py-3 text-[15px] font-semibold text-white cursor-pointer flex items-center justify-center gap-2"
              @click="emit('save-image', payload)"
            >
              <el-icon aria-hidden="true">
                <Download />
              </el-icon>
              <span>{{ copy.saveDriverImage }}</span>
            </button>
          </div>
          <p
            role="status"
            aria-live="polite"
            class="m-0 min-h-[20px] text-center text-[13px] font-medium transition-opacity duration-200"
            :class="statusText ? 'opacity-100 text-[#F4C26B]' : 'opacity-0'"
          >
            {{ statusText }}
          </p>
        </div>
      </footer>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { Close, CopyDocument, Download } from "@element-plus/icons-vue";
import { getGuestCopy, type GuestLang } from "../copy";
import { copyTextReliable, type DriverCardPayload } from "../image-export";

const props = defineProps<{
  modelValue: boolean;
  lang: GuestLang;
  payload: DriverCardPayload | null;
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  "save-image": [payload: DriverCardPayload];
  copy: [ok: boolean];
}>();

const copy = computed(() => getGuestCopy(props.lang));
const statusText = ref("");
let lastStatus = "";
let statusTimer: ReturnType<typeof setTimeout> | undefined;

function close() {
  emit("update:modelValue", false);
}

async function handleCopy() {
  if (!props.payload) return;
  const full = `${props.payload.chineseName}\n${props.payload.chineseAddress}`.trim();
  const ok = await copyTextReliable(full);
  emit("copy", ok);
  clearTimeout(statusTimer);
  let msg = ok ? copy.value.copied : copy.value.copyFailed;
  if (msg === lastStatus) msg += "\u00A0";
  lastStatus = msg;
  statusText.value = msg;
  statusTimer = setTimeout(() => {
    statusText.value = "";
  }, 2200);
}

onBeforeUnmount(() => clearTimeout(statusTimer));
</script>

<style scoped lang="scss">
.driver-modal__header {
  padding-top: max(1rem, env(safe-area-inset-top, 0px));
}

.driver-modal__footer {
  padding-bottom: max(1.5rem, calc(env(safe-area-inset-bottom, 0px) + 0.75rem));
}

.driver-modal__name {
  text-wrap: balance;
  overflow-wrap: break-word;
}

.driver-modal__address {
  overflow-wrap: break-word;
}
</style>
