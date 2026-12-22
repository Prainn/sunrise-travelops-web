<template>
  <Teleport to="body">
    <div
      v-if="modelValue"
      class="export-modal fixed inset-0 z-[3100] flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      :aria-label="modalTitle"
      @click.self="close"
    >
      <div class="export-modal__sheet flex max-h-[92dvh] w-full max-w-[460px] flex-col overflow-hidden rounded-t-[24px] bg-[#FAF6F0] text-[#1E2D28] shadow-2xl sm:rounded-[24px]">
        <header class="flex items-center justify-between gap-3 border-b border-[#E5DAC8] border-b-solid bg-white px-5 py-4">
          <div class="min-w-0">
            <h3 class="m-0 text-[16px] font-bold text-[#163C32]">
              {{ modalTitle }}
            </h3>
            <p v-if="mode === 'share'" class="m-0 mt-1 text-[12px] leading-4 text-[#5D6E68]">
              {{ copy.sharePrivacyNote }}
            </p>
          </div>
          <button
            type="button"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5DAC8] border-solid bg-[#FAF6F0] text-[#163C32] cursor-pointer"
            :aria-label="copy.close"
            @click="close"
          >
            <el-icon :size="18" aria-hidden="true">
              <Close />
            </el-icon>
          </button>
        </header>

        <div v-if="mode === 'share'" class="flex gap-2 border-b border-[#E5DAC8] border-b-solid bg-white px-5 py-3">
          <button
            type="button"
            class="flex-1 min-h-[40px] rounded-full border border-solid px-3 py-2 text-[13px] font-semibold cursor-pointer transition-colors"
            :class="aspect === '4:5'
              ? 'border-[#D9682B] bg-[#D9682B] text-white shadow-[0_3px_10px_rgba(217,104,43,0.22)]'
              : 'border-[#DDD3C3] bg-[#FAF6F0] text-[#354842]'"
            @click="emit('update:aspect', '4:5')"
          >
            {{ copy.posterRatio45 }}
          </button>
          <button
            type="button"
            class="flex-1 min-h-[40px] rounded-full border border-solid px-3 py-2 text-[13px] font-semibold cursor-pointer transition-colors"
            :class="aspect === '9:16'
              ? 'border-[#D9682B] bg-[#D9682B] text-white shadow-[0_3px_10px_rgba(217,104,43,0.22)]'
              : 'border-[#DDD3C3] bg-[#FAF6F0] text-[#354842]'"
            @click="emit('update:aspect', '9:16')"
          >
            {{ copy.posterRatio916 }}
          </button>
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-4">
          <div v-if="rendering" class="flex flex-col items-center justify-center py-14 text-[#5D6E68]">
            <el-icon class="is-loading mb-3" :size="28" aria-hidden="true">
              <Loading />
            </el-icon>
            <span class="text-[14px]">{{ copy.generatingImage }}</span>
          </div>

          <div v-else class="flex flex-col gap-5">
            <p class="m-0 rounded-[12px] bg-[#FFF2E9] px-3.5 py-2.5 text-[12px] leading-5 text-[#A14B1A]">
              {{ copy.longPressHint }}
            </p>
            <figure
              v-for="(page, idx) in pages"
              :key="page.filename"
              class="m-0 flex flex-col gap-2.5"
            >
              <div class="overflow-hidden rounded-[16px] border border-[#E5DAC8] border-solid bg-white shadow-sm">
                <img
                  :src="page.dataUrl"
                  :alt="`${modalTitle} ${idx + 1}`"
                  class="block w-full h-auto select-auto"
                >
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-[12px] text-[#5D6E68]">
                  {{ pages.length > 1 ? copy.pageCounter(idx + 1, pages.length) : `${page.width} × ${page.height}px` }}
                </span>
                <button
                  type="button"
                  class="min-h-[40px] rounded-full border-0 bg-gradient-to-r from-[#E07134] to-[#CB5A1F] px-4 py-2 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(203,90,31,0.22)] cursor-pointer flex items-center gap-1.5"
                  @click="downloadPage(page)"
                >
                  <el-icon aria-hidden="true">
                    <Download />
                  </el-icon>
                  <span>{{ pages.length > 1 ? copy.saveAllPages : copy.downloadImage }}</span>
                </button>
              </div>
            </figure>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Close, Download, Loading } from "@element-plus/icons-vue";
import { getGuestCopy, type GuestLang } from "../copy";
import { saveRenderedImage, type PosterAspect, type RenderedImagePage } from "../image-export";

const props = defineProps<{
  modelValue: boolean;
  lang: GuestLang;
  mode: "personal" | "share" | "driver";
  aspect: PosterAspect;
  rendering: boolean;
  pages: RenderedImagePage[];
}>();

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  "update:aspect": [value: PosterAspect];
  download: [ok: boolean];
}>();

const copy = computed(() => getGuestCopy(props.lang));

const modalTitle = computed(() => {
  if (props.mode === "driver") return copy.value.exportDriverTitle;
  if (props.mode === "share") return copy.value.exportShareTitle;
  return copy.value.exportPersonalTitle;
});

function close() {
  emit("update:modelValue", false);
}

async function downloadPage(page: RenderedImagePage) {
  emit("download", await saveRenderedImage(page));
}
</script>

<style scoped lang="scss">
.export-modal__sheet {
  padding-bottom: max(1rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem));
}
</style>
