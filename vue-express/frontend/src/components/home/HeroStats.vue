<script setup>
// Τρεις αριθμοί στο hero, από τα πραγματικά δεδομένα του /api/institutions
// (ενημερώνονται ζωντανά από τον γονέα μέσω SSE).
import { computed } from 'vue';
import { t } from '@/i18n';

const props = defineProps({ institutions: { type: Array, default: null } });

const stats = computed(() => {
  const list = props.institutions;
  if (!list) return null;
  const active = list.filter((i) => i.active);
  const places = active.reduce((sum, i) => sum + (i.buildings || []).reduce((s, b) => s + (b.places || 0), 0), 0);
  const open = active.reduce((sum, i) => sum + (i.open || 0), 0);
  return [
    { id: 'open', value: open, label: t('home.statOpen', { n: open }) },
    { id: 'places', value: places, label: t('home.statPlaces', { n: places }) },
    { id: 'institutions', value: active.length, label: t('home.statInstitutions', { n: active.length }) },
  ];
});
</script>

<template>
  <div class="hero-stats">
    <p class="hs-live">
      <span class="hs-dot" aria-hidden="true"></span>
      {{ t('home.liveNow') }}
    </p>
    <dl v-if="stats" class="hs-list">
      <div v-for="s in stats" :key="s.id" class="hs-item" :class="`hs-${s.id}`">
        <dt>{{ s.label }}</dt>
        <dd>{{ s.value }}</dd>
      </div>
    </dl>
    <div v-else class="hs-list" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="hs-item"><span class="hs-skel"></span><span class="hs-skel hs-skel-lg"></span></div>
    </div>
  </div>
</template>

<style scoped>
.hero-stats {
  padding: var(--space-5);
  border: 1px solid var(--brand-border);
  border-radius: var(--radius-lg);
  background: var(--brand-2);
}
.hs-live {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0 0 var(--space-4);
  color: var(--brand-text-2);
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.hs-dot {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 0 0 rgb(74 222 128 / 0.6);
  animation: hs-pulse 2.4s var(--ease) infinite;
}
@keyframes hs-pulse {
  0% { box-shadow: 0 0 0 0 rgb(74 222 128 / 0.55); }
  70% { box-shadow: 0 0 0 0.5rem rgb(74 222 128 / 0); }
  100% { box-shadow: 0 0 0 0 rgb(74 222 128 / 0); }
}
.hs-list { display: grid; gap: var(--space-4); margin: 0; }
.hs-item { display: flex; flex-direction: column-reverse; gap: 0.125rem; }
.hs-item + .hs-item { padding-top: var(--space-4); border-top: 1px solid var(--brand-border); }
.hs-item dt { color: var(--brand-text-2); font-size: var(--fs-sm); }
.hs-item dd {
  margin: 0;
  color: var(--brand-text);
  font-size: var(--fs-3xl);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}
.hs-skel { display: block; height: 0.875rem; width: 60%; border-radius: 4px; background: var(--brand-border); }
.hs-skel-lg { height: 2rem; width: 30%; margin-bottom: 0.25rem; }

/* Κινητό/tablet: οι τρεις αριθμοί σε μία γραμμή κάτω από την αναζήτηση (σπάει μόνο με μεγάλο κείμενο). */
@media (max-width: 63.99rem) {
  .hero-stats { padding: var(--space-4); }
  .hs-live { margin-bottom: var(--space-3); }
  .hs-list { grid-template-columns: repeat(auto-fit, minmax(5.25rem, 1fr)); gap: var(--space-3); }
  .hs-item + .hs-item { padding-top: 0; border-top: 0; padding-left: var(--space-3); border-left: 1px solid var(--brand-border); }
}
@media (max-width: 39.99rem) {
  .hs-item dd { font-size: var(--fs-2xl); }
  .hs-item dt { font-size: var(--fs-xs); }
}
:root[data-theme='contrast'] .hs-dot { background: #ff0; }
</style>
