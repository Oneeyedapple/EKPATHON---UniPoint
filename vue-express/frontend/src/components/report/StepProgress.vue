<script setup>
// Πρόοδος της αναφοράς: «Βήμα n από 3» ως κείμενο (αυτό διαβάζει ο αναγνώστης οθόνης)
// και τρεις μπάρες για το μάτι (διακοσμητικές).
import { t } from '@/i18n';
defineProps({ step: { type: Number, required: true }, total: { type: Number, default: 3 } });
</script>

<template>
  <div class="step-progress">
    <p class="sp-text">{{ t('report.step', { n: step }) }}</p>
    <span class="sp-bars" aria-hidden="true">
      <span v-for="n in total" :key="n" class="sp-bar" :class="{ done: n <= step }"></span>
    </span>
  </div>
</template>

<style scoped>
.step-progress { display: flex; align-items: center; gap: var(--space-3); margin: 0 0 var(--space-5); }
.sp-text { margin: 0; color: var(--text-2); font-size: var(--fs-sm); font-weight: 600; white-space: nowrap; }
.sp-bars { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.375rem; flex: 1; max-width: 12rem; }
.sp-bar { height: 0.375rem; border-radius: var(--radius-pill); background: var(--border-soft); }
.sp-bar.done { background: var(--primary); }
@media (forced-colors: active) {
  .sp-bar { border: 1px solid CanvasText; }
  .sp-bar.done { background: Highlight; }
}
</style>
