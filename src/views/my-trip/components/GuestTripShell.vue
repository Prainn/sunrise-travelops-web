<template>
  <div
    class="my-trip-shell flex flex-col bg-[#FAF6F0] text-[#1E2D28]"
    :class="previewMode ? 'my-trip-shell--preview h-full overflow-hidden' : 'min-h-[100dvh]'"
  >
    <!-- Top Header -->
    <header
      class="my-trip-topbar z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[#E7DFD2] border-b-solid px-4 py-2.5"
      :class="previewMode ? 'bg-[#FAF6F0]' : 'sticky top-0 bg-[#FAF6F0]/95 backdrop-blur'"
    >
      <div class="flex items-center gap-2 min-w-0">
        <img :src="lynxtourLogo" alt="Lynxtour" class="h-[26px] w-auto max-w-[112px] shrink-0 object-contain">
        <span v-if="previewMode" class="truncate rounded-full bg-[#FFF2E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#C2551A]">
          {{ copy.previewBanner }}
        </span>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <button
          v-if="!previewMode"
          type="button"
          class="my-trip-icon-btn flex h-9 w-9 items-center justify-center rounded-full border border-[#E2D8C8] border-solid bg-white text-[#163C32] cursor-pointer"
          :disabled="refreshing"
          :aria-label="copy.refresh"
          @click="emit('refresh')"
        >
          <el-icon :class="{ 'is-loading': refreshing }" :size="16" aria-hidden="true">
            <Refresh />
          </el-icon>
        </button>

        <div
          v-if="!previewMode"
          class="inline-flex rounded-full border border-[#D8CEBE] border-solid bg-white p-0.5"
          role="group"
          aria-label="Language"
        >
          <button
            type="button"
            class="min-h-[30px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer transition-colors"
            :class="lang === 'en' ? 'bg-[#D9682B] text-white' : 'bg-transparent text-[#5D6E68]'"
            @click="switchLang('en')"
          >
            EN
          </button>
          <button
            type="button"
            class="min-h-[30px] rounded-full border-0 px-2.5 text-[12px] font-semibold cursor-pointer transition-colors"
            :class="lang === 'zh' ? 'bg-[#D9682B] text-white' : 'bg-transparent text-[#5D6E68]'"
            @click="switchLang('zh')"
          >
            中文
          </button>
        </div>
      </div>
    </header>

    <!-- Main Scroll Area -->
    <main class="my-trip-content flex-1" :class="previewMode ? 'min-h-0 overflow-y-auto pb-6' : 'my-trip-content--guest'">
      <!-- TAB 1: OVERVIEW -->
      <section v-if="activeTab === 'overview'" class="flex flex-col gap-4">
        <!-- Cover Hero -->
        <div class="relative overflow-hidden bg-[#1B4D3E] text-white">
          <div class="relative h-[256px] w-full overflow-hidden">
            <img
              :src="coverPhoto || coverFallback"
              :alt="currentContent.title"
              class="h-full w-full object-cover"
            >
            <div class="absolute inset-0 bg-gradient-to-t from-[#0E2921]/88 via-[#0E2921]/30 to-transparent" />

            <div class="absolute inset-x-0 bottom-0 p-5 flex flex-col gap-2">
              <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase text-[#F4C26B]">
                <span>{{ dateRangeText }}</span>
                <span aria-hidden="true">|</span>
                <span>{{ copy.serviceDays(currentContent.days.length) }}</span>
                <span aria-hidden="true">|</span>
                <span>{{ copy.nights(arrangedNights) }}</span>
              </div>
              <h1 class="my-trip-heading m-0 text-[24px] leading-[1.25] font-bold text-white">
                {{ currentContent.title || copy.brandTagline }}
              </h1>
              <p v-if="routeSummary" class="m-0 text-[13px] text-white/85">
                {{ routeSummary }}
              </p>
              <div class="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span v-if="updatedAt" class="text-[11px] text-white/70">
                  {{ copy.updatedAt }}: {{ formatLocalTimestamp(updatedAt, lang) }}
                </span>
                <div class="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    class="min-h-[34px] rounded-full border border-white/30 border-solid bg-white/14 px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer flex items-center gap-1.5 backdrop-blur-sm"
                    @click="openExport('personal')"
                  >
                    <el-icon :size="14" aria-hidden="true">
                      <Download />
                    </el-icon>
                    <span>{{ copy.savePersonalImage }}</span>
                  </button>
                  <button
                    type="button"
                    class="min-h-[34px] rounded-full border-0 bg-[#D9682B] px-3 py-1.5 text-[12px] font-semibold text-white cursor-pointer flex items-center gap-1.5"
                    @click="openExport('share')"
                  >
                    <el-icon :size="14" aria-hidden="true">
                      <Share />
                    </el-icon>
                    <span>{{ copy.sharePoster }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="px-4 flex flex-col gap-4">
          <!-- Trip Summary -->
          <article v-if="currentContent.summary" class="my-trip-card rounded-[18px] border border-[#E7DFD2] border-solid bg-white p-4 shadow-[0_2px_10px_rgba(22,60,50,0.04)]">
            <p class="my-trip-body m-0 text-[14px] leading-[1.7] text-[#283933] whitespace-pre-wrap">
              {{ currentContent.summary }}
            </p>
          </article>

          <!-- Journey Route Timeline -->
          <section v-if="routeSegments.length" class="my-trip-card rounded-[18px] border border-[#E7DFD2] border-solid bg-white p-4 shadow-[0_2px_10px_rgba(22,60,50,0.04)]">
            <h2 class="my-trip-heading m-0 mb-3 text-[15px] font-bold text-[#163C32]">
              {{ copy.routeTitle }}
            </h2>
            <ol class="m-0 list-none p-0 flex flex-col gap-3">
              <li
                v-for="(seg, idx) in routeSegments"
                :key="`${seg.cityId}-${idx}`"
                class="flex items-start gap-3"
              >
                <div class="flex flex-col items-center pt-1">
                  <span class="h-3 w-3 rounded-full border-2 border-[#163C32] border-solid" :class="idx === 0 ? 'bg-[#D9682B] border-[#D9682B]!' : 'bg-white'" />
                  <span v-if="idx < routeSegments.length - 1" class="mt-1 w-[2px] h-6 bg-[#E5DAC8]" aria-hidden="true" />
                </div>
                <div class="min-w-0 flex-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 pb-1">
                  <strong class="text-[14px] font-semibold text-[#163C32]">{{ seg.name }}</strong>
                  <span class="text-[12px] text-[#5D6E68] tabular-nums">{{ seg.datesLabel }}</span>
                </div>
              </li>
            </ol>
          </section>

          <!-- Cities & Weather Cards -->
          <section v-if="currentContent.cities.length" class="flex flex-col gap-3">
            <h2 class="my-trip-heading m-0 px-1 text-[15px] font-bold text-[#163C32]">
              {{ copy.citiesTitle }}
            </h2>
            <article
              v-for="(city, cityIdx) in currentContent.cities"
              :key="city.id"
              class="overflow-hidden rounded-[20px] border border-[#E7DFD2] border-solid bg-white shadow-[0_2px_12px_rgba(22,60,50,0.05)]"
            >
              <div class="relative h-[146px] w-full overflow-hidden bg-[#E9E4DA]">
                <img
                  :src="tripCardThumbnail(images[city.id]) || cityFallback(cityIdx)"
                  :alt="city.name"
                  class="h-full w-full object-cover"
                  loading="lazy"
                >
                <div class="absolute inset-0 bg-gradient-to-t from-[#0F2A22]/78 via-[#0F2A22]/12 to-transparent" />
                <div class="absolute inset-x-0 bottom-0 p-3.5 flex items-end justify-between gap-2 text-white">
                  <h3 class="my-trip-heading m-0 text-[18px] font-bold text-white">
                    {{ city.name }}
                  </h3>
                  <span v-if="cityDatesLabel(city.id)" class="rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-medium text-[#F6E3BE] backdrop-blur-sm">
                    {{ cityDatesLabel(city.id) }}
                  </span>
                </div>
              </div>

              <div class="p-4 flex flex-col gap-3">
                <p v-if="city.intro" class="my-trip-body m-0 text-[13.5px] leading-[1.6] text-[#283933]">
                  {{ city.intro }}
                </p>

                <!-- Weather: Verified Forecast first, then Seasonal Reference -->
                <div v-if="cityForecasts(city.id).length || city.seasonal" class="rounded-[14px] bg-[#F5F0E6] p-3 flex flex-col gap-2">
                  <template v-if="cityForecasts(city.id).length">
                    <div
                      v-for="(item, fIdx) in cityForecasts(city.id)"
                      :key="fIdx"
                      class="flex flex-col gap-1"
                    >
                      <div class="flex flex-wrap items-center justify-between gap-1.5">
                        <span class="inline-flex items-center gap-1 text-[12px] font-bold text-[#163C32]">
                          <el-icon :size="14" class="text-[#D9682B]" aria-hidden="true">
                            <Sunny />
                          </el-icon>
                          <span>{{ copy.verifiedForecast }}</span>
                          <span v-if="item.date" class="font-normal text-[#5D6E68]">({{ formatGuestDate(item.date, lang) }})</span>
                        </span>
                        <span v-if="item.updatedAt" class="text-[11px] text-[#6B7C76]">
                          {{ copy.forecastUpdated }} {{ formatLocalTimestamp(item.updatedAt, lang) }}
                        </span>
                      </div>
                      <p class="my-trip-body m-0 text-[13px] leading-[1.55] text-[#1E2D28]">
                        {{ item.text }}
                      </p>
                    </div>
                  </template>

                  <div v-if="city.seasonal" class="flex flex-col gap-1" :class="{ 'pt-2 border-t border-[#E4D9C7] border-t-solid': cityForecasts(city.id).length }">
                    <span class="inline-flex w-fit items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#163C32] border border-[#E2D7C5] border-solid">
                      <el-icon :size="12" class="text-[#D9682B]" aria-hidden="true">
                        <PartlyCloudy />
                      </el-icon>
                      {{ copy.seasonalReference }}
                    </span>
                    <p class="my-trip-body m-0 text-[13px] leading-[1.55] text-[#455751]">
                      {{ city.seasonal }}
                    </p>
                  </div>
                </div>

                <!-- Outfit advice -->
                <div v-if="city.outfit" class="flex items-start gap-2 text-[13px] leading-[1.55] text-[#455751]">
                  <span class="shrink-0 rounded-md bg-[#FFF2E9] px-2 py-0.5 text-[11px] font-semibold text-[#C2551A]">
                    {{ copy.outfitAdvice }}
                  </span>
                  <span class="my-trip-body min-w-0 flex-1">{{ city.outfit }}</span>
                </div>
              </div>
            </article>
          </section>
        </div>
      </section>

      <!-- TAB 2 & 3: TODAY / DAILY -->
      <section
        v-else-if="activeTab === 'today' || activeTab === 'daily'"
        class="px-4 pt-4 flex flex-col gap-3.5"
        @touchstart.passive="onTouchStart"
        @touchend.passive="onTouchEnd"
      >
        <!-- Context banner on Today tab if outside active trip dates -->
        <div
          v-if="activeTab === 'today' && todayStatus !== 'during'"
          class="rounded-[16px] border border-[#F1C9AE] border-solid bg-[#FFF6F0] p-3.5 text-[13px] leading-[1.55] text-[#8E3F14]"
        >
          <p class="m-0">
            {{ todayStatus === "before" ? copy.notInTripTodayBefore : copy.notInTripTodayAfter }}
          </p>
          <div class="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              class="min-h-[34px] rounded-full border border-[#D9682B] border-solid bg-white px-3 py-1 text-[12px] font-semibold text-[#C2551A] cursor-pointer"
              @click="activeTab = 'overview'"
            >
              {{ copy.viewOverview }}
            </button>
          </div>
        </div>

        <!-- Day Pills Bar (Daily tab only) -->
        <div v-if="activeTab === 'daily' && currentContent.days.length > 1" class="flex items-center gap-2">
          <div class="my-trip-day-pills flex-1 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              v-for="(dayItem, idx) in currentContent.days"
              :key="idx"
              type="button"
              class="shrink-0 min-h-[44px] rounded-[14px] border border-solid px-3 py-1.5 text-left cursor-pointer transition-all"
              :class="selectedDayIndex === idx
                ? 'border-[#D9682B] bg-[#D9682B] text-white shadow-[0_4px_12px_rgba(217,104,43,0.26)]'
                : 'border-[#E6DDD0] bg-white text-[#243630]'"
              @click="selectDay(idx)"
            >
              <div class="flex items-center gap-1.5">
                <span class="text-[12px] font-bold">D{{ idx + 1 }}</span>
                <span
                  v-if="idx === todayDayIndex"
                  class="rounded-full px-1.5 py-0.2 text-[10px] font-bold"
                  :class="selectedDayIndex === idx ? 'bg-white/22 text-white' : 'bg-[#FFF2E9] text-[#C2551A]'"
                >
                  {{ copy.todayBadge }}
                </span>
              </div>
              <div class="text-[11px] tabular-nums" :class="selectedDayIndex === idx ? 'text-white/90' : 'text-[#6A7B75]'">
                {{ dayItem.date ? formatGuestDate(dayItem.date, lang) : copy.dateTbd }}
              </div>
            </button>
          </div>
        </div>

        <!-- Back to Today pill when browsing another day on Daily tab during active trip -->
        <div v-if="activeTab === 'daily' && todayDayIndex >= 0 && selectedDayIndex !== todayDayIndex" class="flex justify-end">
          <button
            type="button"
            class="min-h-[34px] rounded-full border border-[#D9682B] border-solid bg-[#FFF2E9] px-3 py-1 text-[12px] font-semibold text-[#C2551A] cursor-pointer"
            @click="selectDay(todayDayIndex)"
          >
            {{ copy.backToToday }}
          </button>
        </div>

        <template v-if="activeDay">
          <!-- Day Header Card -->
          <div class="relative overflow-hidden rounded-[20px] bg-[#1B4D3E] text-white shadow-[0_6px_18px_rgba(22,60,50,0.14)]">
            <img
              :src="dayCoverPhoto(activeDay)"
              :alt="dayRouteLabel(activeDay)"
              class="absolute inset-0 h-full w-full object-cover"
            >
            <div class="absolute inset-0 bg-gradient-to-t from-[#0E2921]/88 via-[#0E2921]/34 to-[#0E2921]/14" />

            <div class="relative flex min-h-[192px] flex-col justify-between p-4">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="rounded-full bg-[#D9682B] px-2.5 py-0.5 text-[12px] font-bold text-white shadow-sm">
                    {{ copy.dayLabel(selectedDayIndex + 1) }}
                  </span>
                  <span v-if="selectedDayIndex === todayDayIndex" class="rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-semibold text-[#F6D99C] backdrop-blur-sm">
                    {{ copy.todayBadge }}
                  </span>
                </div>
                <div v-if="activeTab === 'daily'" class="flex items-center gap-1.5">
                  <button
                    type="button"
                    class="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 border-solid bg-black/25 text-white backdrop-blur-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    :disabled="selectedDayIndex <= 0"
                    :aria-label="copy.prevDay"
                    @click="selectDay(selectedDayIndex - 1)"
                  >
                    <el-icon :size="15" aria-hidden="true">
                      <ArrowLeft />
                    </el-icon>
                  </button>
                  <button
                    type="button"
                    class="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 border-solid bg-black/25 text-white backdrop-blur-sm cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                    :disabled="selectedDayIndex >= currentContent.days.length - 1"
                    :aria-label="copy.nextDay"
                    @click="selectDay(selectedDayIndex + 1)"
                  >
                    <el-icon :size="15" aria-hidden="true">
                      <ArrowRight />
                    </el-icon>
                  </button>
                </div>
              </div>

              <div class="mt-6">
                <div class="text-[13px] text-[#F6D89B] font-semibold tabular-nums">
                  {{ formatGuestDate(activeDay.date, lang, true) }}
                </div>
                <h2 class="my-trip-heading m-0 mt-1 text-[21px] font-bold leading-snug text-white">
                  {{ dayRouteLabel(activeDay) }}
                </h2>

                <div class="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="min-h-[34px] rounded-full border border-white/35 border-solid bg-black/25 px-3 py-1 text-[12px] font-semibold text-white backdrop-blur-sm cursor-pointer flex items-center gap-1.5"
                    @click="openExport('personal', selectedDayIndex)"
                  >
                    <el-icon :size="13" aria-hidden="true">
                      <Download />
                    </el-icon>
                    <span>{{ copy.savePersonalImage }}</span>
                  </button>
                  <button
                    type="button"
                    class="min-h-[34px] rounded-full border-0 bg-[#D9682B] px-3 py-1 text-[12px] font-semibold text-white shadow-sm cursor-pointer flex items-center gap-1.5"
                    @click="openExport('share', selectedDayIndex)"
                  >
                    <el-icon :size="13" aria-hidden="true">
                      <Share />
                    </el-icon>
                    <span>{{ copy.sharePoster }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Next Meeting Highlight Banner (Warm Orange) -->
          <div
            v-if="activeDay.meetingTime || activeDay.meetingPoint"
            class="rounded-[18px] border-2 border-[#E79A6B] border-solid bg-[#FFF5EE] p-4 shadow-sm"
          >
            <div class="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#C2551A]">
              <el-icon :size="15" aria-hidden="true">
                <Clock />
              </el-icon>
              <span>{{ copy.nextMeeting }}</span>
            </div>
            <div class="mt-2 flex flex-col gap-1.5">
              <div v-if="activeDay.meetingTime" class="text-[20px] font-bold text-[#9C3E0E] tabular-nums leading-tight">
                {{ activeDay.meetingTime }}
              </div>
              <div v-if="activeDay.meetingPoint" class="text-[14px] font-semibold text-[#2C2019] leading-snug break-words">
                {{ activeDay.meetingPoint }}
              </div>
            </div>
          </div>

          <!-- Today's Highlight -->
          <div
            v-if="activeDay.highlight"
            class="rounded-[18px] border border-[#E7DFD2] border-solid bg-white p-4 shadow-[0_2px_10px_rgba(22,60,50,0.04)]"
          >
            <h3 class="my-trip-heading m-0 mb-1.5 text-[13px] font-bold uppercase tracking-[0.05em] text-[#163C32]">
              {{ copy.todaysHighlight }}
            </h3>
            <p class="my-trip-body m-0 text-[14px] leading-[1.65] text-[#283933] whitespace-pre-wrap">
              {{ activeDay.highlight }}
            </p>
          </div>

          <!-- Verified Forecasts for Today -->
          <div
            v-if="activeDay.forecasts.length"
            class="rounded-[18px] border border-[#E7DFD2] border-solid bg-[#F5F0E6] p-3.5 flex flex-col gap-2"
          >
            <div
              v-for="forecast in activeDay.forecasts"
              :key="forecast.cityId"
              class="flex flex-col gap-1"
            >
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="inline-flex items-center gap-1 text-[12px] font-bold text-[#163C32]">
                  <el-icon :size="14" class="text-[#D9682B]" aria-hidden="true">
                    <Sunny />
                  </el-icon>
                  <span>{{ cityName(forecast.cityId) }} - {{ copy.verifiedForecast }}</span>
                </span>
                <span v-if="forecast.updatedAt" class="text-[11px] text-[#6B7C76]">
                  {{ copy.forecastUpdated }} {{ formatLocalTimestamp(forecast.updatedAt, lang) }}
                </span>
              </div>
              <p class="my-trip-body m-0 text-[13px] leading-[1.55] text-[#1E2D28]">
                {{ forecast.text }}
              </p>
            </div>
          </div>

          <!-- Chronological Schedule Events -->
          <section class="flex flex-col gap-3">
            <h3 class="my-trip-heading m-0 px-1 text-[14px] font-bold text-[#163C32]">
              {{ copy.scheduleTitle }}
            </h3>

            <p v-if="!activeDay.events.length" class="m-0 rounded-[16px] border border-[#E7DFD2] border-solid bg-white p-4 text-[13px] text-[#5D6E68]">
              {{ copy.noEvents }}
            </p>

            <article
              v-for="evt in activeDay.events"
              :key="evt.id"
              class="overflow-hidden rounded-[18px] border border-[#E7DFD2] border-solid bg-white shadow-[0_2px_10px_rgba(22,60,50,0.04)]"
            >
              <!-- Optional Attraction Photo -->
              <div v-if="evt.kind === 'visit' && images[evt.id]" class="h-[156px] w-full overflow-hidden bg-[#163C32]">
                <img
                  :src="tripCardThumbnail(images[evt.id])"
                  :alt="evt.name"
                  class="h-full w-full object-cover"
                  loading="lazy"
                >
              </div>

              <div class="p-4 flex flex-col gap-2">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="rounded-full px-2.5 py-0.5 text-[11px] font-bold" :class="eventKindChipClass(evt.kind)">
                      {{ copy.eventKinds[evt.kind] ?? evt.kind }}
                    </span>
                    <span v-if="evt.time" class="text-[12px] font-semibold text-[#D9682B] tabular-nums">
                      {{ evt.time }}
                    </span>
                    <span v-if="evt.number" class="rounded-md border border-[#C9DED6] border-solid bg-[#EDF6F2] px-2 py-0.5 text-[11px] font-bold text-[#1D5A48] tabular-nums">
                      {{ evt.number }}
                    </span>
                  </div>
                  <span class="rounded-full border border-solid px-2 py-0.5 text-[11px] font-medium" :class="feeChipClass(evt.feeState)">
                    {{ copy.feeStates[evt.feeState] ?? evt.feeState }}
                  </span>
                </div>

                <!-- Separate Airport/Station Pickup & Drop-off pills -->
                <div v-if="evt.airport" class="flex flex-wrap gap-1.5">
                  <span
                    v-if="evt.airport === 'pickup' || evt.airport === 'both'"
                    class="rounded-full bg-[#FFF2E9] px-2.5 py-0.5 text-[11px] font-semibold text-[#C2551A]"
                  >
                    {{ copy.airportPickup }}
                  </span>
                  <span
                    v-if="evt.airport === 'dropoff' || evt.airport === 'both'"
                    class="rounded-full bg-[#EBF4F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#163C32]"
                  >
                    {{ copy.airportDropoff }}
                  </span>
                </div>

                <h4 class="my-trip-heading m-0 text-[16px] font-bold leading-snug text-[#163C32]">
                  {{ evt.name }}
                </h4>

                <p v-if="evt.detail" class="my-trip-body m-0 text-[13.5px] leading-[1.6] text-[#3B4E47] whitespace-pre-wrap">
                  {{ evt.detail }}
                </p>

                <!-- Event address + Show Driver when explicit Chinese location exists -->
                <div v-if="eventChineseAddress(evt.id)" class="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#F5F0E6] px-3 py-2">
                  <span class="min-w-0 flex-1 text-[12px] text-[#455751] break-words">
                    {{ evt.address || eventChineseAddress(evt.id) }}
                  </span>
                  <button
                    type="button"
                    class="shrink-0 min-h-[34px] rounded-full border-0 bg-[#D9682B] px-3 py-1 text-[12px] font-semibold text-white shadow-[0_2px_8px_rgba(217,104,43,0.22)] cursor-pointer flex items-center gap-1"
                    @click="openEventDriverCard(evt)"
                  >
                    <el-icon :size="13" aria-hidden="true">
                      <Location />
                    </el-icon>
                    <span>{{ copy.showDriver }}</span>
                  </button>
                </div>
              </div>
            </article>
          </section>

          <!-- Tonight's Stay (ONLY current guest's hotel!) -->
          <section
            v-if="activeDay.lodging === 'arranged' && activeDay.hotel"
            class="rounded-[20px] border border-[#E7DFD2] border-solid bg-white p-4 shadow-[0_4px_14px_rgba(22,60,50,0.05)]"
          >
            <div class="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#1D5A48]">
              <el-icon :size="15" aria-hidden="true">
                <House />
              </el-icon>
              <span>{{ copy.tonightStay }}</span>
            </div>
            <h3 class="my-trip-heading m-0 mt-2 text-[17px] font-bold leading-snug text-[#111A17] break-words">
              {{ activeDay.hotel.name }}
            </h3>
            <p v-if="activeDay.hotel.address" class="my-trip-body m-0 mt-1 text-[13px] leading-[1.55] text-[#4B5D57] break-words">
              {{ activeDay.hotel.address }}
            </p>
            <button
              type="button"
              class="mt-3.5 w-full min-h-[46px] rounded-[14px] border-0 bg-gradient-to-r from-[#E07134] to-[#CB5A1F] px-4 py-2.5 text-[14px] font-bold text-white cursor-pointer flex items-center justify-center gap-2 shadow-[0_6px_16px_rgba(203,90,31,0.24)]"
              @click="openHotelDriverCard"
            >
              <el-icon :size="16" aria-hidden="true">
                <Van />
              </el-icon>
              <span>{{ copy.showDriver }}</span>
              <span class="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-medium text-white">中文地址卡</span>
            </button>
          </section>

          <section
            v-else-if="activeDay.lodging === 'self'"
            class="rounded-[18px] border border-[#E7DFD2] border-solid bg-white p-4"
          >
            <div class="text-[12px] font-bold uppercase tracking-[0.06em] text-[#5D6E68]">
              {{ copy.tonightStay }}
            </div>
            <p class="m-0 mt-1 text-[14px] font-semibold text-[#163C32]">
              {{ copy.selfLodging }}
            </p>
            <p class="m-0 mt-0.5 text-[12.5px] text-[#5D6E68]">
              {{ copy.selfLodgingHint }}
            </p>
          </section>

          <!-- Day Tips -->
          <section
            v-if="activeDay.tips"
            class="rounded-[18px] border border-[#E7DFD2] border-solid bg-[#F5F0E6] p-4"
          >
            <h3 class="my-trip-heading m-0 mb-1.5 text-[13px] font-bold text-[#163C32]">
              {{ copy.tipsTitle }}
            </h3>
            <p class="my-trip-body m-0 text-[13.5px] leading-[1.6] text-[#354842] whitespace-pre-wrap">
              {{ activeDay.tips }}
            </p>
          </section>

          <!-- Tomorrow's Preview -->
          <button
            v-if="nextDay"
            type="button"
            class="w-full rounded-[18px] border border-[#E0D5C3] border-solid bg-white p-4 text-left cursor-pointer flex items-center justify-between gap-3 shadow-[0_2px_8px_rgba(22,60,50,0.03)]"
            @click="openTomorrowPreview"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#D9682B]">
                <span>{{ copy.tomorrowPreview }}</span>
                <span class="text-[#5D6E68] font-normal">{{ copy.dayLabel(selectedDayIndex + 2) }} - {{ formatGuestDate(nextDay.date, lang) }}</span>
              </div>
              <div class="mt-1 text-[14px] font-bold text-[#163C32] truncate">
                {{ dayRouteLabel(nextDay) }}
              </div>
              <p v-if="nextDay.meetingTime || nextDay.highlight" class="m-0 mt-0.5 text-[12.5px] text-[#5D6E68] truncate">
                {{ nextDay.meetingTime ? `${copy.meetingTime}: ${nextDay.meetingTime}` : nextDay.highlight }}
              </p>
            </div>
            <el-icon class="shrink-0 text-[#163C32]" :size="18" aria-hidden="true">
              <ArrowRight />
            </el-icon>
          </button>
        </template>
      </section>

      <!-- TAB 4: TRAVEL HELP -->
      <section v-else-if="activeTab === 'help'" class="px-4 pt-4 flex flex-col gap-3.5">
        <div class="relative overflow-hidden rounded-[20px] bg-[#1B4D3E] text-white shadow-[0_6px_18px_rgba(22,60,50,0.12)]">
          <img
            :src="coverPhoto || coverFallback"
            alt=""
            aria-hidden="true"
            class="absolute inset-0 h-full w-full object-cover"
          >
          <div class="absolute inset-0 bg-gradient-to-t from-[#0E2921]/86 via-[#0E2921]/36 to-[#0E2921]/14" />
          <div class="relative flex min-h-[124px] flex-col justify-end p-5">
            <p class="m-0 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#F6D89B]">
              LYNXTOUR CONCIERGE
            </p>
            <h2 class="my-trip-heading m-0 mt-1 text-[22px] font-bold text-white">
              {{ copy.helpTitle }}
            </h2>
          </div>
        </div>

        <article
          v-if="currentContent.contact"
          class="rounded-[18px] border border-[#E7DFD2] border-solid bg-white p-4 shadow-sm"
        >
          <div class="text-[12px] font-bold uppercase tracking-[0.05em] text-[#5D6E68]">
            {{ copy.onTripContact }}
          </div>
          <p class="m-0 mt-2 text-[15px] font-semibold text-[#163C32] whitespace-pre-wrap break-words">
            {{ currentContent.contact }}
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              class="min-h-[38px] rounded-full border border-[#D8CEBE] border-solid bg-[#FAF6F0] px-3.5 py-1.5 text-[13px] font-semibold text-[#163C32] cursor-pointer"
              @click="copyHelpText(currentContent.contact)"
            >
              {{ copy.copyContact }}
            </button>
            <a
              v-if="extractPhone(currentContent.contact)"
              :href="`tel:${extractPhone(currentContent.contact)}`"
              class="min-h-[38px] inline-flex items-center rounded-full bg-[#D9682B] px-4 py-1.5 text-[13px] font-semibold text-white shadow-[0_3px_10px_rgba(217,104,43,0.22)] no-underline"
            >
              {{ copy.callNow }}
            </a>
          </div>
        </article>

        <article
          v-if="currentContent.emergency"
          class="rounded-[18px] border-2 border-[#E79A6B] border-solid bg-[#FFF5EE] p-4 shadow-sm"
        >
          <div class="text-[12px] font-bold uppercase tracking-[0.05em] text-[#C2551A]">
            {{ copy.emergencyContact }}
          </div>
          <p class="m-0 mt-2 text-[16px] font-bold text-[#9C3E0E] whitespace-pre-wrap break-words">
            {{ currentContent.emergency }}
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              class="min-h-[38px] rounded-full border border-[#E79A6B] border-solid bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#C2551A] cursor-pointer"
              @click="copyHelpText(currentContent.emergency)"
            >
              {{ copy.copyContact }}
            </button>
            <a
              v-if="extractPhone(currentContent.emergency)"
              :href="`tel:${extractPhone(currentContent.emergency)}`"
              class="min-h-[38px] inline-flex items-center rounded-full bg-[#D9682B] px-4 py-1.5 text-[13px] font-semibold text-white no-underline"
            >
              {{ copy.callNow }}
            </a>
          </div>
        </article>

        <article
          v-if="currentContent.help"
          class="rounded-[18px] border border-[#E7DFD2] border-solid bg-white p-4 shadow-sm"
        >
          <h3 class="my-trip-heading m-0 mb-2 text-[14px] font-bold text-[#163C32]">
            {{ copy.travelTipsTitle }}
          </h3>
          <p class="my-trip-body m-0 text-[14px] leading-[1.7] text-[#283933] whitespace-pre-wrap break-words">
            {{ currentContent.help }}
          </p>
        </article>

        <p
          v-if="!currentContent.contact && !currentContent.emergency && !currentContent.help"
          class="m-0 rounded-[16px] border border-[#E7DFD2] border-solid bg-white p-4 text-[13.5px] text-[#5D6E68]"
        >
          {{ copy.noHelpInfo }}
        </p>

        <p
          v-if="copyFeedback"
          role="status"
          aria-live="polite"
          class="m-0 text-center text-[13px] font-semibold text-[#163C32]"
        >
          {{ copyFeedback }}
        </p>

        <div v-if="!previewMode" class="pt-2 flex justify-center">
          <button
            type="button"
            class="min-h-[42px] rounded-full border border-[#D8CEBE] border-solid bg-white px-5 py-2 text-[13px] font-semibold text-[#5D6E68] cursor-pointer"
            @click="emit('switch-traveller')"
          >
            {{ copy.switchTraveller }}
          </button>
        </div>
      </section>
    </main>

    <!-- Bottom Navigation Bar -->
    <nav
      class="my-trip-bottom-nav z-20 grid shrink-0 grid-cols-4 border-t border-[#E5DAC8] border-t-solid"
      :class="previewMode ? 'bg-white' : 'sticky bottom-0 bg-white/96 backdrop-blur'"
      aria-label="Trip Navigation"
    >
      <button
        v-for="tab in navTabs"
        :key="tab.id"
        type="button"
        class="relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 border-0 bg-transparent px-1 py-1.5 cursor-pointer transition-colors"
        :class="activeTab === tab.id ? 'text-[#163C32] font-bold' : 'text-[#6D7E78] font-medium'"
        :aria-current="activeTab === tab.id ? 'page' : undefined"
        @click="selectTab(tab.id)"
      >
        <span
          v-if="activeTab === tab.id"
          class="absolute top-0 h-[3px] w-7 rounded-b-full bg-[#D9682B]"
          aria-hidden="true"
        />
        <el-icon :size="20" aria-hidden="true">
          <component :is="tab.icon" />
        </el-icon>
        <span class="text-[11px] leading-tight truncate max-w-full">{{ tab.label }}</span>
      </button>
    </nav>

    <!-- Full-screen Show Driver Modal -->
    <DriverCardModal
      v-model="driverModalVisible"
      :lang="lang"
      :payload="driverPayload"
      @copy="emit('copy', $event)"
      @save-image="openDriverImageExport"
    />

    <!-- Image Preview & Save Modal (Personal / Share Poster / Driver Card) -->
    <ImageExportModal
      v-model="exportModalVisible"
      :lang="lang"
      :mode="exportMode"
      :aspect="posterAspect"
      :rendering="exportRendering"
      :pages="exportPages"
      @download="emit('download', $event)"
      @update:aspect="changePosterAspect"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Compass,
  Download,
  House,
  Location,
  PartlyCloudy,
  Phone,
  Refresh,
  Share,
  Sunny,
  Van,
} from "@element-plus/icons-vue";
import { tripCardThumbnail } from "@/utils/trip-card-image";
import lynxtourLogo from "@/assets/images/login/lynxtour-logo.svg";
import coverFallback from "@/assets/images/trip-card/cover-fallback.jpg";
import cityFallback1 from "@/assets/images/trip-card/city-fallback-1.jpg";
import cityFallback2 from "@/assets/images/trip-card/city-fallback-2.jpg";
import type { GuestPersonalContent, GuestPersonalDay, TripCardEvent } from "@/types/trip-card";
import {
  formatGuestDate,
  formatGuestDateRange,
  formatLocalTimestamp,
  getGuestCopy,
  getShanghaiToday,
  type GuestLang,
} from "../copy";
import {
  buildSharePosterData,
  copyTextReliable,
  renderDriverCardImage,
  renderPersonalTripImages,
  renderSharePosterImage,
  type DriverCardPayload,
  type PosterAspect,
  type RenderedImagePage,
} from "../image-export";
import DriverCardModal from "./DriverCardModal.vue";
import ImageExportModal from "./ImageExportModal.vue";

type TripTab = "overview" | "today" | "daily" | "help";

const props = withDefaults(defineProps<{
  zh: GuestPersonalContent;
  en: GuestPersonalContent;
  images: Record<string, string>;
  readImage: (imageKey: string) => Promise<Blob>;
  updatedAt?: string | null;
  initialLang?: GuestLang;
  previewMode?: boolean;
  refreshing?: boolean;
}>(), {
  updatedAt: null,
  initialLang: "en",
  previewMode: false,
  refreshing: false,
});

const emit = defineEmits<{
  copy: [ok: boolean];
  download: [ok: boolean];
  refresh: [];
  "switch-traveller": [];
}>();

const lang = ref<GuestLang>(props.initialLang);
const copy = computed(() => getGuestCopy(lang.value));
const currentContent = computed(() => (lang.value === "zh" ? props.zh : props.en));

const shanghaiToday = computed(() => getShanghaiToday());

const todayDayIndex = computed(() =>
  currentContent.value.days.findIndex((d) => d.date === shanghaiToday.value),
);

const todayStatus = computed<"before" | "during" | "after">(() => {
  const dated = currentContent.value.days
    .map((d) => d.date)
    .filter((d): d is string => Boolean(d));
  if (!dated.length) return "before";
  const first = dated[0]!;
  const last = dated[dated.length - 1]!;
  if (shanghaiToday.value < first) return "before";
  if (shanghaiToday.value > last) return "after";
  return "during";
});

function initialDayIndex(): number {
  if (todayDayIndex.value >= 0) return todayDayIndex.value;
  const upcoming = currentContent.value.days.findIndex((d) => d.date && d.date >= shanghaiToday.value);
  return upcoming >= 0 ? upcoming : 0;
}

const activeTab = ref<TripTab>(!props.previewMode && todayStatus.value === "during" ? "today" : "overview");
const selectedDayIndex = ref<number>(initialDayIndex());

watch(
  () => currentContent.value.days.length,
  (len) => {
    if (selectedDayIndex.value >= len) selectedDayIndex.value = Math.max(0, len - 1);
  },
);

const navTabs = computed(() => [
  { id: "overview" as const, label: copy.value.tabs.overview, icon: Compass },
  { id: "today" as const, label: copy.value.tabs.today, icon: Sunny },
  { id: "daily" as const, label: copy.value.tabs.daily, icon: Calendar },
  { id: "help" as const, label: copy.value.tabs.help, icon: Phone },
]);

const activeDay = computed<GuestPersonalDay | undefined>(
  () => currentContent.value.days[selectedDayIndex.value],
);
const activeZhDay = computed<GuestPersonalDay | undefined>(
  () => props.zh.days[selectedDayIndex.value],
);
const nextDay = computed<GuestPersonalDay | undefined>(
  () => currentContent.value.days[selectedDayIndex.value + 1],
);

const CITY_FALLBACKS = [cityFallback2, cityFallback1, coverFallback];

function cityFallback(index: number): string {
  return CITY_FALLBACKS[index % CITY_FALLBACKS.length] ?? coverFallback;
}

function dayCoverPhoto(day: GuestPersonalDay): string {
  const orderedCityIds = [...day.cityIds].reverse();
  for (const cityId of orderedCityIds) {
    if (props.images[cityId]) return tripCardThumbnail(props.images[cityId]);
  }
  const targetCityId = orderedCityIds[0];
  const cityIdx = targetCityId
    ? currentContent.value.cities.findIndex((c) => c.id === targetCityId)
    : -1;
  return cityFallback(cityIdx >= 0 ? cityIdx : selectedDayIndex.value);
}

const coverPhoto = computed(() => {
  for (const city of currentContent.value.cities) {
    if (props.images[city.id]) return tripCardThumbnail(props.images[city.id]);
  }
  for (const day of currentContent.value.days) {
    for (const evt of day.events) {
      if (evt.kind === "visit" && props.images[evt.id]) return tripCardThumbnail(props.images[evt.id]);
    }
  }
  return "";
});

const arrangedNights = computed(() =>
  currentContent.value.days.filter((d) => d.lodging === "arranged" || d.lodging === "self").length,
);

const dateRangeText = computed(() =>
  formatGuestDateRange(currentContent.value.days.map((d) => d.date), lang.value),
);

const routeSummary = computed(() =>
  currentContent.value.cities.map((c) => c.name).filter(Boolean).join(" → "),
);

/** 按到访顺序生成路线节点，重复到访保留各次日期，空档不补卡。 */
const routeSegments = computed(() => {
  const segments: Array<{ cityId: string; name: string; dates: string[] }> = [];
  for (const day of currentContent.value.days) {
    for (const cityId of day.cityIds) {
      const city = currentContent.value.cities.find((c) => c.id === cityId);
      if (!city) continue;
      const last = segments[segments.length - 1];
      if (last && last.cityId === cityId) {
        if (day.date && !last.dates.includes(day.date)) last.dates.push(day.date);
      } else {
        segments.push({ cityId, name: city.name, dates: day.date ? [day.date] : [] });
      }
    }
  }
  return segments.map((seg) => ({
    ...seg,
    datesLabel: seg.dates.length
      ? seg.dates.map((d) => formatGuestDate(d, lang.value)).join(", ")
      : copy.value.dateTbd,
  }));
});

function cityName(cityId: string): string {
  return currentContent.value.cities.find((c) => c.id === cityId)?.name ?? "";
}

function dayRouteLabel(day: GuestPersonalDay): string {
  const names = day.cityIds.map((id) => cityName(id)).filter(Boolean);
  return names.join(" → ") || currentContent.value.title;
}

function cityDatesLabel(cityId: string): string {
  const dates = currentContent.value.days
    .filter((d) => d.cityIds.includes(cityId) && d.date)
    .map((d) => formatGuestDate(d.date, lang.value));
  return [...new Set(dates)].join(" / ");
}

function cityForecasts(cityId: string) {
  const list: Array<{ date: string | null; text: string; updatedAt: string }> = [];
  for (const day of currentContent.value.days) {
    const match = day.forecasts.find((f) => f.cityId === cityId && f.text.trim());
    if (match) list.push({ date: day.date, text: match.text, updatedAt: match.updatedAt });
  }
  return list;
}

function switchLang(next: GuestLang) {
  // 切换语言保留当前页签和选定日期。
  lang.value = next;
}

function selectTab(tab: TripTab) {
  activeTab.value = tab;
  if (tab === "today") {
    selectedDayIndex.value = initialDayIndex();
  }
}

function selectDay(index: number) {
  if (index < 0 || index >= currentContent.value.days.length) return;
  selectedDayIndex.value = index;
}

function openTomorrowPreview() {
  activeTab.value = "daily";
  selectDay(selectedDayIndex.value + 1);
}

// Horizontal swipe support for Daily tab
let touchStartX = 0;
let touchStartY = 0;
function onTouchStart(event: TouchEvent) {
  if (activeTab.value !== "daily") return;
  const touch = event.changedTouches[0];
  if (!touch) return;
  touchStartX = touch.clientX;
  touchStartY = touch.clientY;
}
function onTouchEnd(event: TouchEvent) {
  if (activeTab.value !== "daily") return;
  const touch = event.changedTouches[0];
  if (!touch) return;
  const dx = touch.clientX - touchStartX;
  const dy = touch.clientY - touchStartY;
  if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    if (dx < 0) selectDay(selectedDayIndex.value + 1);
    else selectDay(selectedDayIndex.value - 1);
  }
}

function eventKindChipClass(kind: string): string {
  if (kind === "transport") return "bg-[#E6F1ED] text-[#163C32]";
  if (kind === "meal") return "bg-[#FFF2E9] text-[#C2551A]";
  if (kind === "visit") return "bg-[#EEF4E8] text-[#28522E]";
  return "bg-[#F1ECE2] text-[#4E5E58]";
}

function feeChipClass(feeState: string): string {
  if (feeState === "INCLUDED") return "border-[#B8D8CA] bg-[#EFF8F4] text-[#165A42]";
  if (feeState === "SELF_PAY" || feeState === "EXCLUDED") return "border-[#E8D5C5] bg-[#FDF7F2] text-[#9A5328]";
  return "border-[#E3D9C8] bg-[#FAF6F0] text-[#5D6E68]";
}

function eventChineseAddress(eventId: string): string {
  return activeZhDay.value?.events.find((e) => e.id === eventId)?.address?.trim() ?? "";
}

// Show Driver Modal state (ALWAYS uses zh name & zh address!)
const driverModalVisible = ref(false);
const driverPayload = ref<DriverCardPayload | null>(null);

function openHotelDriverCard() {
  const zhHotel = activeZhDay.value?.hotel;
  const enHotel = activeDay.value?.hotel;
  if (!zhHotel && !enHotel) return;
  driverPayload.value = {
    chineseName: zhHotel?.name || enHotel?.name || "",
    chineseAddress: zhHotel?.address || enHotel?.address || "",
    secondaryLabel: lang.value === "en" && enHotel?.name && enHotel.name !== zhHotel?.name ? enHotel.name : undefined,
  };
  driverModalVisible.value = true;
}

function openEventDriverCard(evt: TripCardEvent) {
  const zhEvt = activeZhDay.value?.events.find((e) => e.id === evt.id);
  const zhAddress = zhEvt?.address?.trim() || evt.address?.trim() || "";
  if (!zhAddress) return;
  driverPayload.value = {
    chineseName: zhEvt?.name || evt.name,
    chineseAddress: zhAddress,
    secondaryLabel: lang.value === "en" && evt.name !== zhEvt?.name ? evt.name : undefined,
  };
  driverModalVisible.value = true;
}

// Export Modal (Personal / Share Poster / Driver Image)
const exportModalVisible = ref(false);
const exportMode = ref<"personal" | "share" | "driver">("personal");
const exportTargetDay = ref<number | undefined>(undefined);
const posterAspect = ref<PosterAspect>("4:5");
const exportRendering = ref(false);
const exportPages = ref<RenderedImagePage[]>([]);
let renderToken = 0;

async function openExport(mode: "personal" | "share", dayIndex?: number) {
  exportMode.value = mode;
  exportTargetDay.value = dayIndex;
  exportModalVisible.value = true;
  await runExportRender();
}

async function openDriverImageExport(payload: DriverCardPayload) {
  exportMode.value = "driver";
  exportModalVisible.value = true;
  const token = ++renderToken;
  exportRendering.value = true;
  exportPages.value = [];
  try {
    const page = await renderDriverCardImage(payload);
    if (token === renderToken) exportPages.value = [page];
  } finally {
    if (token === renderToken) exportRendering.value = false;
  }
}

async function changePosterAspect(next: PosterAspect) {
  posterAspect.value = next;
  if (exportModalVisible.value && exportMode.value === "share") {
    await runExportRender();
  }
}

async function readExportPhoto(url: string) {
  const key = Object.keys(props.images).find(id => props.images[id] === url);
  if (!key) throw new Error("Missing trip photo");
  return props.readImage(key);
}

async function runExportRender() {
  const token = ++renderToken;
  exportRendering.value = true;
  exportPages.value = [];
  try {
    if (exportMode.value === "personal") {
      const pages = await renderPersonalTripImages({
        lang: lang.value,
        content: currentContent.value,
        zhContent: props.zh,
        images: props.images,
        readPhoto: readExportPhoto,
        dayIndex: exportTargetDay.value,
      });
      if (token === renderToken) exportPages.value = pages;
    } else if (exportMode.value === "share") {
      const whitelist = buildSharePosterData(
        currentContent.value,
        props.images,
        lang.value,
        exportTargetDay.value,
      );
      const page = await renderSharePosterImage(whitelist, posterAspect.value, lang.value, readExportPhoto);
      if (token === renderToken) exportPages.value = [page];
    }
  } finally {
    if (token === renderToken) exportRendering.value = false;
  }
}

// Help contact copy & tel helper
const copyFeedback = ref("");
let copyTimer: ReturnType<typeof setTimeout> | undefined;

async function copyHelpText(text: string) {
  const ok = await copyTextReliable(text);
  emit("copy", ok);
  clearTimeout(copyTimer);
  copyFeedback.value = ok ? copy.value.copied : copy.value.copyFailed;
  copyTimer = setTimeout(() => {
    copyFeedback.value = "";
  }, 2000);
}

function extractPhone(text: string): string {
  const match = text.match(/\+?\d[\d\s-]{6,}\d/);
  return match ? match[0].replace(/\s+/g, "") : "";
}

onBeforeUnmount(() => clearTimeout(copyTimer));
</script>

<style scoped lang="scss">
.my-trip-shell {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", "Noto Sans SC", sans-serif;
  scroll-padding-bottom: calc(5.5rem + env(safe-area-inset-bottom, 0px));
}

.my-trip-content--guest {
  padding-bottom: calc(6.5rem + env(safe-area-inset-bottom, 0px));
}

.my-trip-topbar {
  padding-top: max(0.625rem, env(safe-area-inset-top, 0px));
}

.my-trip-bottom-nav {
  padding-bottom: max(0.5rem, env(safe-area-inset-bottom, 0px));
}

@media (max-width: 639px) {
  .my-trip-shell:not(.my-trip-shell--preview) .my-trip-bottom-nav {
    padding-bottom: max(1.25rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem));
  }
}

.my-trip-heading {
  font-family: Georgia, "Noto Serif SC", "Songti SC", serif;
  text-wrap: balance;
}

.my-trip-body {
  text-wrap: pretty;
  overflow-wrap: break-word;
}

.my-trip-day-pills {
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}
</style>
