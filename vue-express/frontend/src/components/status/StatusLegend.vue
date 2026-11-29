<script setup>
// Υπόμνημα καταστάσεων: μία γραμμή, μικρά εικονίδια (ίδιο σχήμα και χρώμα με τα pins) + κείμενο.
// Η επικεφαλίδα μένει για τη δομή της σελίδας, αλλά οπτικά είναι μια μικρή ετικέτα.
import { LEVEL_STYLE } from '@unipoint/shared/status';
import { t } from '@/i18n';
import AppIcon from '@/components/AppIcon.vue';
</script>

<template>
  <section aria-labelledby="legend-title" class="legend">
    <h2 id="legend-title" class="legend-title sr-only">{{ t('map.legend') }}</h2>
    <ul class="legend-list">
      <li v-for="lv in [0, 1, 2, 3]" :key="lv" :class="`tone-${LEVEL_STYLE[lv].tone}`">
        <AppIcon :name="LEVEL_STYLE[lv].icon" size="1rem" />
        <span class="legend-label">{{ t(`levels.${lv}.label`) }}</span>
      </li>
      <li class="legend-official">
        <span class="tag">{{ t('status.in_progress.label') }}</span>
        <span class="legend-label">= {{ t('place.officialLabel') }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-4);
  margin: 0 0 var(--space-4);
  padding: 0;
}
.legend-title {
  margin: 0;
  color: var(--text-2);
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.legend-list { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); margin: 0; padding: 0; list-style: none; }
.legend-list li { display: inline-flex; align-items: center; gap: 0.375rem; color: var(--text-2); font-size: var(--fs-sm); }
.legend-label { color: var(--text-2); }
.legend-official .tag { font-size: var(--fs-xs); }
.legend-official .legend-label { color: var(--text-2); }
</style>
