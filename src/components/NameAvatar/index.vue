<template>
  <span
    class="name-avatar inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold"
    aria-hidden="true"
    :class="tone"
  >{{ initial }}</span>
</template>

<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ name: string }>();
const initial = computed(() => {
  const name = props.name.trim();
  return name.match(/\p{Script=Han}/u)?.[0] ?? Array.from(name)[0]?.toLocaleUpperCase();
});
const tones = ["is-blue", "is-teal", "is-orange", "is-violet", "is-rose"];
const tone = computed(() => tones[(initial.value?.codePointAt(0) ?? 0) % tones.length]);
</script>

<style lang="scss" scoped>
.name-avatar {
  --avatar-color: var(--el-color-primary);

  color: color-mix(in srgb, var(--avatar-color) 75%, var(--el-text-color-primary));
  background: color-mix(in srgb, var(--avatar-color) 11%, var(--content-bg));

  &.is-teal { --avatar-color: #07977b; }
  &.is-orange { --avatar-color: #db780b; }
  &.is-violet { --avatar-color: #8755db; }
  &.is-rose { --avatar-color: #e94d64; }
}
</style>
