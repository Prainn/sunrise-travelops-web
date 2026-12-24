<template>
  <div class="my-trip-viewport min-h-[100dvh] w-full bg-[#FAF6F0] md:bg-[#E8E2D7] flex justify-center">
    <div class="my-trip-frame w-full md:max-w-[430px] min-h-[100dvh] bg-[#FAF6F0] md:shadow-[0_16px_48px_rgba(14,41,34,0.14)] md:border-x md:border-[#DDD3C3] md:border-x-solid flex flex-col">
      <!-- State 1: Missing or malformed hash token -->
      <section v-if="viewState === 'missing-token'" class="my-trip-gate-safe flex-1 flex flex-col justify-between p-6">
        <div class="flex items-center justify-between">
          <img :src="lynxtourLogo" alt="Lynxtour" class="h-[30px] w-auto object-contain">
          <div class="inline-flex rounded-full border border-[#D8CEBE] border-solid bg-white p-0.5">
            <button
              type="button"
              class="min-h-[30px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer"
              :class="gateLang === 'en' ? 'bg-[#D9682B] text-white' : 'bg-transparent text-[#5D6E68]'"
              @click="gateLang = 'en'"
            >
              EN
            </button>
            <button
              type="button"
              class="min-h-[30px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer"
              :class="gateLang === 'zh' ? 'bg-[#D9682B] text-white' : 'bg-transparent text-[#5D6E68]'"
              @click="gateLang = 'zh'"
            >
              中文
            </button>
          </div>
        </div>
        <div class="my-auto py-12 text-center flex flex-col items-center gap-3">
          <div class="flex h-16 w-16 items-center justify-center rounded-full bg-[#163C32]/10 text-[#163C32]">
            <el-icon :size="28" aria-hidden="true">
              <Compass />
            </el-icon>
          </div>
          <h1 class="m-0 text-[22px] font-bold text-[#163C32]">
            {{ gateCopy.invalidLinkTitle }}
          </h1>
          <p class="m-0 max-w-[300px] text-[14px] leading-relaxed text-[#5D6E68]">
            {{ gateCopy.invalidLinkBody }}
          </p>
        </div>
        <p class="m-0 text-center text-[12px] text-[#7D8C86]">
          Lynxtour — lynxtour.cn
        </p>
      </section>

      <!-- State 2: Expired or revoked (404) -->
      <section v-else-if="viewState === 'unavailable'" class="my-trip-gate-safe flex-1 flex flex-col justify-between p-6">
        <div class="flex items-center justify-between">
          <img :src="lynxtourLogo" alt="Lynxtour" class="h-[30px] w-auto object-contain">
          <div class="inline-flex rounded-full border border-[#D8CEBE] border-solid bg-white p-0.5">
            <button
              type="button"
              class="min-h-[30px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer"
              :class="gateLang === 'en' ? 'bg-[#D9682B] text-white' : 'bg-transparent text-[#5D6E68]'"
              @click="gateLang = 'en'"
            >
              EN
            </button>
            <button
              type="button"
              class="min-h-[30px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer"
              :class="gateLang === 'zh' ? 'bg-[#D9682B] text-white' : 'bg-transparent text-[#5D6E68]'"
              @click="gateLang = 'zh'"
            >
              中文
            </button>
          </div>
        </div>
        <div class="my-auto py-12 text-center flex flex-col items-center gap-3">
          <div class="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFF2E9] text-[#D9682B]">
            <el-icon :size="28" aria-hidden="true">
              <Warning />
            </el-icon>
          </div>
          <h1 class="m-0 text-[22px] font-bold text-[#163C32]">
            {{ gateCopy.unavailableTitle }}
          </h1>
          <p class="m-0 max-w-[300px] text-[14px] leading-relaxed text-[#5D6E68]">
            {{ gateCopy.unavailableBody }}
          </p>
        </div>
        <p class="m-0 text-center text-[12px] text-[#7D8C86]">
          Lynxtour — lynxtour.cn
        </p>
      </section>

      <!-- State 3: Loading initial session -->
      <section v-else-if="viewState === 'loading'" class="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-[#163C32]">
        <img :src="lynxtourLogo" alt="Lynxtour" class="h-[32px] w-auto mb-2 object-contain">
        <el-icon class="is-loading" :size="28" aria-hidden="true">
          <Loading />
        </el-icon>
      </section>

      <!-- State 4: Network / temporary error with retry -->
      <section v-else-if="viewState === 'error'" class="flex-1 flex flex-col justify-center items-center gap-4 p-6 text-center">
        <img :src="lynxtourLogo" alt="Lynxtour" class="h-[30px] w-auto object-contain">
        <h1 class="m-0 text-[20px] font-bold text-[#163C32]">
          {{ gateCopy.networkErrorTitle }}
        </h1>
        <p v-if="errorMessage" class="m-0 max-w-[300px] text-[13.5px] leading-relaxed text-[#5D6E68]">
          {{ errorMessage }}
        </p>
        <button
          type="button"
          class="min-h-[44px] rounded-full border-0 bg-gradient-to-r from-[#E07134] to-[#CB5A1F] px-6 py-2.5 text-[14px] font-semibold text-white shadow-[0_4px_12px_rgba(203,90,31,0.22)] cursor-pointer"
          @click="bootstrap"
        >
          {{ gateCopy.retry }}
        </button>
      </section>

      <!-- State 5: Name Verification Gate -->
      <section v-else-if="viewState === 'verify'" class="flex-1 flex flex-col justify-between bg-[#FAF6F0]">
        <div class="relative overflow-hidden bg-[#1B4D3E] text-white">
          <img
            :src="coverFallback"
            alt=""
            aria-hidden="true"
            class="absolute inset-0 h-full w-full object-cover"
          >
          <div class="absolute inset-0 bg-gradient-to-t from-[#0E2921]/90 via-[#0E2921]/45 to-[#0E2921]/20" />
          <div class="relative px-6 pt-8 pb-10">
            <div class="flex items-center justify-between gap-3">
              <img :src="lynxtourLogo" alt="Lynxtour" class="h-[28px] w-auto brightness-0 invert object-contain">
              <div class="inline-flex rounded-full border border-white/30 border-solid bg-black/25 p-0.5 backdrop-blur-sm">
                <button
                  type="button"
                  class="min-h-[28px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer"
                  :class="gateLang === 'en' ? 'bg-white text-[#163C32]' : 'bg-transparent text-white/90'"
                  @click="gateLang = 'en'"
                >
                  EN
                </button>
                <button
                  type="button"
                  class="min-h-[28px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer"
                  :class="gateLang === 'zh' ? 'bg-white text-[#163C32]' : 'bg-transparent text-white/90'"
                  @click="gateLang = 'zh'"
                >
                  中文
                </button>
              </div>
            </div>
            <p class="m-0 mt-7 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#F4C26B]">
              MY TRIP
            </p>
            <h1 class="gate-heading m-0 mt-1.5 text-[26px] font-bold leading-snug text-white">
              {{ gateCopy.verifyTitle }}
            </h1>
            <p class="m-0 mt-2 text-[13.5px] leading-relaxed text-white/90">
              {{ gateCopy.verifySubtitle }}
            </p>
          </div>
        </div>

        <form class="my-trip-gate-safe flex-1 px-6 pt-7 pb-6 flex flex-col gap-4" @submit.prevent="submitVerify">
          <div class="flex flex-col gap-2">
            <label for="guest-verify-name" class="text-[13px] font-semibold text-[#163C32]">
              {{ gateLang === "zh" ? "出行人姓名" : "Traveller Name" }}
            </label>
            <input
              id="guest-verify-name"
              v-model="guestNameInput"
              type="text"
              autocomplete="name"
              maxlength="150"
              :disabled="verifying"
              :placeholder="gateCopy.verifyPlaceholder"
              class="min-h-[48px] w-full rounded-[14px] border border-[#D4C9B8] border-solid bg-white px-4 text-[15px] text-[#1E2D28] outline-none focus:border-[#D9682B]"
            >
          </div>

          <p
            v-if="errorMessage"
            role="alert"
            class="m-0 rounded-[12px] bg-[#FFF2E9] px-3.5 py-2.5 text-[13px] leading-5 text-[#B54714]"
          >
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="verifying"
            class="mt-1 min-h-[48px] w-full rounded-[14px] border-0 bg-gradient-to-r from-[#E07134] to-[#CB5A1F] px-5 py-3 text-[15px] font-bold text-white shadow-[0_6px_18px_rgba(203,90,31,0.26)] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <el-icon
              v-if="verifying"
              class="is-loading"
              :size="16"
              aria-hidden="true"
            >
              <Loading />
            </el-icon>
            <span>{{ gateCopy.verifyButton }}</span>
          </button>

          <p class="mt-auto pt-8 mb-0 text-center text-[12px] text-[#7D8C86]">
            Lynxtour — {{ gateCopy.brandTagline }}
          </p>
        </form>
      </section>

      <!-- State 6: Verified Trip Content -->
      <GuestTripShell
        v-else-if="viewState === 'ready' && tripData"
        v-model:lang="gateLang"
        :zh="tripData.zh"
        :en="tripData.en"
        :images="tripData.images"
        :read-image="readImage"
        :updated-at="tripData.updatedAt"
        :refreshing="refreshing"
        @refresh="revalidateSession(false)"
        @switch-traveller="switchTraveller"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { Compass, Loading, Warning } from "@element-plus/icons-vue";
import lynxtourLogo from "@/assets/images/login/lynxtour-logo.svg";
import coverFallback from "@/assets/images/trip-card/cover-fallback.jpg";
import { isApiError } from "@/api/request";
import { usePageTitle } from "@/composables/usePageTitle";
import { tripCardService } from "@/services/trip-card.service";
import type { GuestTripData } from "@/types/trip-card";
import { getGuestCopy, type GuestLang } from "./copy";
import {
  clearGuestSession,
  loadGuestSession,
  readTripTokenFromHash,
  saveGuestSession,
} from "./guest-session";
import GuestTripShell from "./components/GuestTripShell.vue";

defineOptions({ name: "MyTrip" });

type ViewState = "loading" | "missing-token" | "verify" | "ready" | "unavailable" | "error";

const gateLang = ref<GuestLang>("en");
const gateCopy = computed(() => getGuestCopy(gateLang.value));

const token = ref("");
const viewState = ref<ViewState>("loading");
const guestNameInput = ref("");
const verifying = ref(false);
const refreshing = ref(false);
const errorMessage = ref("");
const tripData = ref<GuestTripData | null>(null);
const activeSession = ref<string | null>(null);

usePageTitle(() => gateCopy.value.pageTitle(viewState.value === "ready" ? tripData.value?.guestName : undefined));

function readImage(imageKey: string) {
  if (!activeSession.value || !token.value) return Promise.reject(new Error("Missing guest session"));
  return tripCardService.guestImage(token.value, activeSession.value, imageKey);
}

let requestGeneration = 0;

function resetToUnavailable() {
  if (token.value) clearGuestSession(token.value);
  activeSession.value = null;
  tripData.value = null;
  errorMessage.value = "";
  viewState.value = "unavailable";
}

function resetToVerify(message = "") {
  if (token.value) clearGuestSession(token.value);
  activeSession.value = null;
  tripData.value = null;
  errorMessage.value = message;
  viewState.value = "verify";
}

async function bootstrap() {
  const current = ++requestGeneration;
  verifying.value = false;
  refreshing.value = false;
  guestNameInput.value = "";
  token.value = readTripTokenFromHash(window.location.hash);
  errorMessage.value = "";
  if (!token.value || token.value.length < 32) {
    tripData.value = null;
    activeSession.value = null;
    viewState.value = "missing-token";
    return;
  }

  const savedSession = loadGuestSession(token.value);
  if (!savedSession) {
    tripData.value = null;
    activeSession.value = null;
    viewState.value = "verify";
    return;
  }

  activeSession.value = savedSession;
  viewState.value = "loading";
  await revalidateSession(true, current);
}

async function revalidateSession(initial: boolean, generation = ++requestGeneration) {
  if (!token.value || !activeSession.value) return;
  if (!initial) refreshing.value = true;
  try {
    const data = await tripCardService.readGuest(token.value, activeSession.value);
    if (generation !== requestGeneration) return;
    activeSession.value = data.session;
    saveGuestSession(token.value, data.session);
    tripData.value = data;
    errorMessage.value = "";
    viewState.value = "ready";
  } catch (cause) {
    if (generation !== requestGeneration) return;
    if (isApiError(cause)) {
      if (cause.status === 404) {
        resetToUnavailable();
        return;
      }
      if (cause.status === 403) {
        resetToVerify(gateCopy.value.verifyFailed);
        return;
      }
      if (cause.status === 429) {
        if (initial) {
          errorMessage.value = gateCopy.value.verifyRateLimited;
          viewState.value = "error";
        }
        return;
      }
    }
    if (initial) {
      errorMessage.value = cause instanceof Error ? cause.message : "";
      viewState.value = "error";
    }
  } finally {
    if (generation === requestGeneration) refreshing.value = false;
  }
}

async function submitVerify() {
  if (!token.value || verifying.value) return;
  const trimmed = guestNameInput.value.trim();
  if (!trimmed) {
    errorMessage.value = gateCopy.value.verifyEmpty;
    return;
  }
  const current = ++requestGeneration;
  verifying.value = true;
  errorMessage.value = "";
  try {
    const data = await tripCardService.verifyGuest(token.value, trimmed);
    if (current !== requestGeneration) return;
    activeSession.value = data.session;
    saveGuestSession(token.value, data.session);
    tripData.value = data;
    guestNameInput.value = "";
    viewState.value = "ready";
  } catch (cause) {
    if (current !== requestGeneration) return;
    if (isApiError(cause)) {
      if (cause.status === 404) {
        resetToUnavailable();
        return;
      }
      if (cause.status === 403) {
        errorMessage.value = gateCopy.value.verifyFailed;
        return;
      }
      if (cause.status === 429) {
        errorMessage.value = gateCopy.value.verifyRateLimited;
        return;
      }
    }
    errorMessage.value = cause instanceof Error ? cause.message : gateCopy.value.networkErrorTitle;
  } finally {
    if (current === requestGeneration) verifying.value = false;
  }
}

function switchTraveller() {
  // A previous traveller's in-flight refresh must not restore their identity.
  ++requestGeneration;
  refreshing.value = false;
  resetToVerify("");
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible" && viewState.value === "ready" && activeSession.value) {
    void revalidateSession(false);
  }
}

function handleHashChange() {
  const nextToken = readTripTokenFromHash(window.location.hash);
  if (nextToken !== token.value) {
    void bootstrap();
  }
}

onMounted(() => {
  void bootstrap();
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("hashchange", handleHashChange);
});

onBeforeUnmount(() => {
  ++requestGeneration;
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("hashchange", handleHashChange);
});
</script>

<style scoped lang="scss">
@media (min-width: 768px) {
  .my-trip-viewport {
    background-image: radial-gradient(circle at 18% 12%, rgba(22, 60, 50, 0.08), transparent 45%),
      radial-gradient(circle at 86% 88%, rgba(217, 104, 43, 0.08), transparent 45%);
  }
}

.gate-heading {
  font-family: Georgia, "Noto Serif SC", "Songti SC", serif;
  text-wrap: balance;
}

.my-trip-gate-safe {
  padding-bottom: max(1.75rem, calc(env(safe-area-inset-bottom, 0px) + 1rem));
}
</style>
