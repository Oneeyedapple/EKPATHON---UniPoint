<script setup>
// Σήμα UniPoint (το επίσημο logo: καρφίτσα με ✓). Τα σχήματα ζουν στο src/brand/mark.js.
// Διακοσμητικό: το όνομα «UniPoint» είναι πάντα δίπλα του ως κείμενο.
import { VIEWBOX, PIN, DISC, CHECK, CHECK_WIDTH } from '@/brand/mark';
defineProps({ size: { type: String, default: '2rem' } });
</script>

<template>
  <svg class="brand-mark" :height="size" :viewBox="VIEWBOX" aria-hidden="true" focusable="false">
    <path :d="PIN" class="bm-pin" />
    <circle :cx="DISC.cx" :cy="DISC.cy" :r="DISC.r" class="bm-disc" />
    <path :d="CHECK" class="bm-check" fill="none" :stroke-width="CHECK_WIDTH" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
</template>

<style scoped>
.brand-mark { flex: none; display: block; width: auto; aspect-ratio: 120 / 152; }
.bm-pin { fill: #1d4ed8; }
.bm-disc { fill: #ffffff; }
.bm-check { stroke: #1e7b34; }
:root[data-theme='dark'] .bm-pin { fill: #3b6cf0; }
:root[data-theme='contrast'] .bm-pin { fill: #000; stroke: #fff; stroke-width: 5; }
:root[data-theme='contrast'] .bm-check { stroke: #000; }
@media (forced-colors: active) {
  .bm-pin { fill: CanvasText; }
  .bm-disc { fill: Canvas; }
  .bm-check { stroke: CanvasText; }
}
</style>
