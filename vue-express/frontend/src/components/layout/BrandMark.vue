<script setup>
// Σήμα UniPoint: navy τετράγωνο με λευκό «U» που κλείνει σε σημάδι τοποθεσίας. Διακοσμητικό.
defineProps({ size: { type: String, default: '2rem' } });
</script>

<template>
  <svg class="brand-mark" :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <rect width="32" height="32" rx="8" class="bm-bg" />
    <path d="M10 8.5v8.2a6 6 0 0 0 12 0V8.5" fill="none" class="bm-u" stroke-width="3.2" stroke-linecap="round" />
    <circle cx="16" cy="16.6" r="2.1" class="bm-dot" />
  </svg>
</template>

<style scoped>
.brand-mark { flex: none; display: block; }
.bm-bg { fill: var(--brand); }
.bm-u { stroke: #ffffff; }
.bm-dot { fill: #8fb0ff; }
:root[data-theme='contrast'] .bm-bg { fill: #000; stroke: #fff; stroke-width: 1.5; }
:root[data-theme='contrast'] .bm-dot { fill: #ffff00; }
@media (forced-colors: active) {
  .bm-bg { fill: CanvasText; }
  .bm-u { stroke: Canvas; }
  .bm-dot { fill: Canvas; }
}
</style>
