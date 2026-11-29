<script setup>
// Κάρτα ιδρύματος: ολόκληρη η κάρτα είναι ένας σύνδεσμος προς /i/:slug.
// Το προσβάσιμο όνομα ξεκινά από το ορατό όνομα (WCAG 2.5.3).
import { computed } from 'vue';
import { t, pick, lp } from '@/i18n';
import { dateOf } from '@/utils/format';
import StatusBadge from '@/components/status/StatusBadge.vue';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ institution: { type: Object, required: true } });
const i = computed(() => props.institution);
const buildings = computed(() => (i.value.buildings || []).length);
const places = computed(() => (i.value.buildings || []).reduce((s, b) => s + (b.places || 0), 0));
</script>

<template>
  <!-- Το όνομα του συνδέσμου είναι όλο το ορατό κείμενο της κάρτας, ξεκινώντας από τη σύντομη
       ονομασία. (Το main έδινε μόνο τη σύντομη ονομασία με aria-labelledby· αυτό αποκλίνει από το
       ορατό κείμενο, WCAG 2.5.3, και το axe το απορρίπτει.) -->
  <RouterLink :to="lp(`/i/${i.slug}`)" class="inst-card" :class="{ inactive: !i.active }">
    <span class="ic-head">
      <span class="ic-mark" aria-hidden="true"><AppIcon name="building" size="1.375rem" /></span>
      <AppIcon name="arrow-right" size="1.25rem" class="ic-arrow" />
    </span>
    <span :id="`inst-short-${i.slug}`" class="ic-short">{{ pick(i.short) }}</span>
    <span :id="`inst-name-${i.slug}`" class="ic-name">{{ pick(i.name) }}</span>
    <span :id="`inst-meta-${i.slug}`" class="ic-meta">{{ t('home.buildingsCount', { n: buildings }) }} · {{ t('home.placesCount', { n: places }) }}</span>
    <span :id="`inst-status-${i.slug}`" class="ic-status">
      <span v-if="!i.active" class="ic-left">{{ t('home.left', { date: dateOf(i.leftAt) }) }}</span>
      <StatusBadge v-else-if="!i.open" :level="0" />
      <span v-else class="badge tone-warn ic-open"><AppIcon name="alert-triangle" />{{ t('home.openProblems', { n: i.open }) }}</span>
    </span>
  </RouterLink>
</template>

<style scoped>
.inst-card {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  height: 100%;
  padding: var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  color: var(--text);
  text-decoration: none;
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.inst-card:hover { color: var(--text); border-color: var(--border); box-shadow: var(--shadow-md); transform: translateY(-1px); }
.inst-card:hover .ic-arrow { color: var(--primary); transform: translateX(2px); }
.ic-head { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: var(--space-3); }
.ic-mark {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: var(--radius-md);
  background: var(--primary-soft);
  color: var(--primary);
}
.ic-arrow { color: var(--text-2); transition: transform var(--dur) var(--ease), color var(--dur) var(--ease); }
.ic-short { font-size: var(--fs-xl); font-weight: 700; letter-spacing: -0.015em; }
.ic-name { color: var(--text-2); font-size: var(--fs-sm); }
.ic-meta { margin-top: var(--space-2); color: var(--text-2); font-size: var(--fs-sm); }
.ic-status { margin-top: auto; padding-top: var(--space-4); }
.ic-status :deep(.badge) { font-size: var(--fs-sm); }
.ic-left { color: var(--text-2); font-size: var(--fs-sm); font-style: italic; }
.inactive .ic-mark { background: var(--surface-2); color: var(--text-2); }
[data-motion='reduce'] .inst-card:hover { transform: none; }
</style>
