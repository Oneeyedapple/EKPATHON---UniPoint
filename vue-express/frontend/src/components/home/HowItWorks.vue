<script setup>
// «Πώς λειτουργεί» σε τρία βήματα: αριθμημένη λίστα (ο αναγνώστης οθόνης ακούει «λίστα, 3 στοιχεία»).
import { computed } from 'vue';
import { t, tm } from '@/i18n';
import AppIcon from '@/components/AppIcon.vue';
import UiSectionHeader from '@/components/ui/UiSectionHeader.vue';

const ICONS = ['qr', 'pointer-tap', 'bell'];
const steps = computed(() => (tm('home.steps') || []).map((s, i) => ({ ...s, icon: ICONS[i] })));
</script>

<template>
  <section class="how" aria-labelledby="how-title">
    <UiSectionHeader id="how-title" :title="t('home.stepsTitle')" :description="t('home.stepsLead')" />
    <ol class="how-list">
      <li v-for="(s, i) in steps" :key="i" class="how-step">
        <span class="how-top">
          <span class="how-icon" aria-hidden="true"><AppIcon :name="s.icon" size="1.5rem" /></span>
          <span class="how-num" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
        </span>
        <h3 class="how-title">{{ s.title }}</h3>
        <p class="how-text">{{ s.text }}</p>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.how-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--space-4);
  counter-reset: none;
}
@media (min-width: 48rem) {
  .how-list { grid-template-columns: repeat(3, 1fr); gap: var(--space-5); }
}
.how-step {
  position: relative;
  padding: var(--space-6) var(--space-5) var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  background: var(--surface);
}
.how-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4); }
.how-icon {
  display: grid;
  place-items: center;
  width: 3rem;
  height: 3rem;
  border-radius: var(--radius-md);
  background: var(--brand);
  color: var(--brand-text);
}
.how-num { color: var(--text-2); font-size: var(--fs-sm); font-weight: 700; letter-spacing: 0.08em; font-variant-numeric: tabular-nums; }
.how-title { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
.how-text { margin: 0; color: var(--text-2); font-size: var(--fs-base); }
:root[data-theme='contrast'] .how-icon { border: 2px solid #fff; }
</style>
