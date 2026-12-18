<template>
  <div class="flex gap-2 overflow-x-auto max-w-full py-1 snap-x snap-mandatory">
    <figure v-for="(photo, index) in photos" :key="photo.assetId" class="m-0 w-[180px] min-w-[180px] flex-none snap-start flex flex-col">
      <el-image
        class="block w-full h-[112px] rounded bg-[var(--el-fill-color-light)] cursor-pointer"
        fit="contain"
        :src="photo.thumbnailUrl"
        :alt="photo.description || name"
        :preview-src-list="photos.map(item => item.originalUrl)"
        :initial-index="index"
        preview-teleported
      />
      <figcaption v-if="carousel || photo.description.trim()" class="mt-1 text-sm whitespace-pre-wrap text-center break-words">
        {{ photo.description.trim() || name }}
      </figcaption>
      <div v-if="carousel" class="mt-auto pt-2 text-center text-xs text-[var(--el-color-primary)]">
        {{ $t('vehicleGallery.reply') }}
      </div>
    </figure>
  </div>
</template>
<script setup lang="ts">
import type { VehicleGallery } from "@/types/vehicle-gallery";
defineProps<Pick<VehicleGallery, "photos" | "name"> & { carousel?: boolean }>();
</script>
