<script setup>
// Πλακίδιο ιδρύματος: ολόκληρο είναι ένας σύνδεσμος προς /i/:slug.
// Μονόγραμμα, όνομα και ΜΙΑ πληροφορία: πόσα σημεία λειτουργούν (μπάρα + κείμενο).
// Το όνομα του συνδέσμου είναι όλο το ορατό κείμενο, ξεκινώντας από τη σύντομη ονομασία (WCAG 2.5.3).
import { computed } from 'vue';
import { t, pick, lp } from '@/i18n';
import { dateOf } from '@/utils/format';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ institution: { type: Object, required: true } });
const i = computed(() => props.institution);
const places = computed(() => (i.value.buildings || []).reduce((s, b) => s + (b.places || 0), 0));
const open = computed(() => i.value.open || 0);
const ok = computed(() => Math.max(places.value - open.value, 0));
const okPct = computed(() => (places.value ? Math.round((ok.value / places.value) * 100) : 100));
const monogram = computed(() => [...(pick(i.value.short) || '?')].slice(0, 2).join(''));
</script>

<template>
  <RouterLink :to="lp(`/i/${i.slug}`)" class="bento-tile inst-tile" :class="{ inactive: !i.active }">
    <span class="it-head">
      <span class="it-mono" aria-hidden="true">{{ monogram }}</span>
      <span class="it-names">
        <span class="it-short">{{ pick(i.short) }}</span>
        <span class="it-name">{{ pick(i.name) }}</span>
      </span>
      <AppIcon name="arrow-right" size="1.25rem" class="it-arrow" />
    </span>
    <span v-if="!i.active" class="it-left">{{ t('home.left', { date: dateOf(i.leftAt) }) }}</span>
    <span v-else class="it-health">
      <span class="it-bar" aria-hidden="true"><span class="it-fill" :style="{ width: `${okPct}%` }"></span></span>
      <span class="it-text">
        <AppIcon :name="open ? 'alert-triangle' : 'check-circle'" size="1rem" :class="open ? 'tone-warn' : 'tone-ok'" />
        {{ t('home.healthShort', { ok, total: places }) }}
      </span>
    </span>
  </RouterLink>
</template>

<style scoped>
.inst-tile {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  height: 100%;
  color: var(--text);
  text-decoration: none;
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.inst-tile:hover { color: var(--text); border-color: var(--border); box-shadow: var(--shadow-md); transform: translateY(-2px); }
.inst-tile:hover .it-arrow { color: var(--primary); transform: translateX(3px); }
.it-head { display: flex; align-items: center; gap: var(--space-3); }
.it-mono {
  display: grid;
  place-items: center;
  flex: none;
  width: 3rem;
  height: 3rem;
  border-radius: 0.875rem;
  background: var(--primary);
  color: var(--primary-text);
  font-family: var(--font-display);
  font-size: var(--fs-lg);
  font-weight: 750;
  letter-spacing: -0.02em;
}
.it-names { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.it-short { font-family: var(--font-display); font-size: var(--fs-xl); font-weight: 750; letter-spacing: -0.02em; line-height: 1.15; }
.it-name { color: var(--text-2); font-size: var(--fs-sm); line-height: 1.4; }
.it-arrow { flex: none; color: var(--text-2); transition: transform var(--dur) var(--ease), color var(--dur) var(--ease); }
.it-health { display: flex; flex-direction: column; gap: var(--space-2); margin-top: auto; }
.it-bar { display: block; height: 0.5rem; border-radius: var(--radius-pill); background: var(--warn-soft); box-shadow: inset 0 0 0 1px var(--border-soft); overflow: hidden; }
.it-fill { display: block; height: 100%; border-radius: inherit; background: var(--ok); }
.it-text { display: inline-flex; align-items: center; gap: 0.375rem; color: var(--text-2); font-size: var(--fs-sm); }
.it-left { color: var(--text-2); font-size: var(--fs-sm); font-style: italic; }
.inactive .it-mono { background: var(--surface-2); color: var(--text-2); }
[data-motion='reduce'] .inst-tile:hover { transform: none; }
:root[data-theme='contrast'] .it-bar { border: 1px solid #fff; }
@media (forced-colors: active) {
  .it-bar { border: 1px solid CanvasText; }
  .it-fill { background: Highlight; }
}
</style>
