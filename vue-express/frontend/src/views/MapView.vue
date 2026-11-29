<script setup>
// Χάρτης. Στον υπολογιστή: λίστα αριστερά, χάρτης δεξιά. Σύνδεσμος «Δείτε τα ίδια ως λίστα» πριν από τον χάρτη.
//
// Στην επίδειξη (demo) ο χάρτης ανοίγει στο Τμήμα Πληροφορικής και Τηλεπικοινωνιών ΕΚΠΑ με ΟΛΑ τα
// σημεία του και την κατάστασή τους (όπως στο main, «Use mapped UniPoint campus demo locations»).
// Με «Προβολή όλων των ιδρυμάτων» (?scope=all) δείχνει, όπως πάντα, τα ανοιχτά προβλήματα παντού.
import { defineAsyncComponent, onMounted, onBeforeUnmount, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { appConfig, useApi, usePageTitle } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { useOpenPlaces } from '@/composables/useOpenPlaces';
import { openFor } from '@/utils/format';
import PlaceFilters from '@/components/PlaceFilters.vue';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import StatusLegend from '@/components/status/StatusLegend.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import LiveStatus from '@/components/layout/LiveStatus.vue';

const CAMPUS = { institution: 'ekpa', building: 'di' };

const PlacesMap = defineAsyncComponent(() => import('@/components/map/PlacesMap.vue'));
const route = useRoute();
const router = useRouter();
usePageTitle(() => t('map.title'));
const { filters, places, institutions } = useOpenPlaces();

const campus = computed(() => appConfig.demoMode && route.query.scope !== 'all');
const campusPlaces = useApi(() => get('/places', { ...CAMPUS, status: 'all' }), { announceLoading: false });
const loadCampus = () => campus.value && campusPlaces.load();
onMounted(loadCampus);
watch(campus, loadCampus);
watch(() => appConfig.loaded, loadCampus);
useLive('place', loadCampus);

const shown = computed(() => (campus.value ? campusPlaces : places));
const listQuery = computed(() =>
  campus.value
    ? { path: lp('/list'), query: { ...CAMPUS, show: 'all' } }
    : { path: lp('/list'), query: Object.fromEntries(Object.entries(route.query).filter(([k]) => k !== 'scope')) },
);

const nav = (e) => router.push(e.detail);
onMounted(() => window.addEventListener('up-navigate', nav));
onBeforeUnmount(() => window.removeEventListener('up-navigate', nav));
</script>

<template>
  <h1>{{ t('map.title') }}</h1>
  <!-- Τι δείχνει ο χάρτης: δύο σύνδεσμοι σε μορφή «segmented control» (το ενεργό με aria-current). -->
  <nav v-if="appConfig.demoMode" class="scope-switch" :aria-label="t('map.scopeLabel')">
    <RouterLink :to="{ path: lp('/map') }" class="scope-opt" :aria-current="campus ? 'true' : undefined">
      {{ t('map.campusScopeShort') }}
    </RouterLink>
    <RouterLink :to="{ path: lp('/map'), query: { scope: 'all' } }" class="scope-opt" :aria-current="!campus ? 'true' : undefined">
      {{ t('map.allScope') }}
    </RouterLink>
  </nav>
  <p class="map-lead">{{ campus ? t('map.campusLead') : t('map.lead') }} <RouterLink :to="listQuery">{{ t('map.asList') }}</RouterLink></p>
  <LiveStatus class="page-live" />
  <PlaceFilters v-if="!campus" v-model="filters" :institutions="institutions.data.value || []" />
  <StatusLegend />

  <PageState :loading="shown.loading.value && !shown.data.value" :error="shown.error.value" @retry="shown.load()">
    <div class="split">
      <section aria-labelledby="map-list-title" class="split-list">
        <h2 id="map-list-title">{{ t(campus ? 'map.campusCount' : 'map.count', { n: shown.data.value?.length ?? 0 }) }}</h2>
        <ul class="plain card">
          <li v-for="p in shown.data.value || []" :key="p.code" class="place-row">
            <RouterLink :to="lp(`/p/${p.code}`)" class="name" :aria-describedby="`map-meta-${p.code} map-status-${p.code}`">{{ pick(p.name) }}</RouterLink>
            <span :id="`map-meta-${p.code}`" class="muted">
              <template v-if="campus">{{ p.hint ? pick(p.hint) : p.floor ? pick(p.floor.name) : t(`placeTypes.${p.type}`) }}</template>
              <template v-else>{{ pick(p.institution.short) }} · {{ pick(p.building.name) }}</template>
            </span>
            <span :id="`map-status-${p.code}`"><StatusBadge :level="p.level" /></span>
            <OfficialTag v-if="p.incident && p.incident.officialStatus !== 'new'" :status="p.incident.officialStatus" with-label />
            <span v-if="p.incident" class="muted">{{ openFor(p.incident.openedAt) }}</span>
          </li>
        </ul>
      </section>
      <div class="split-map map-only">
        <PlacesMap
          :key="campus ? 'campus' : 'all'"
          :places="shown.data.value || []"
          :institutions="campus ? [] : institutions.data.value || []"
          :max-fit-zoom="campus ? 19 : 16"
          :list-to="listQuery"
        />
      </div>
    </div>
    <p class="muted list-only-note">{{ t('map.listOnly') }}</p>
  </PageState>
</template>

<style scoped>
.split { display: grid; gap: 1rem; }
.split-list h2 { margin: 0 0 var(--space-2); font-size: var(--fs-sm); font-weight: 700; color: var(--text-2); letter-spacing: 0.04em; text-transform: uppercase; }
@media (min-width: 60rem) {
  .split { grid-template-columns: minmax(18rem, 1fr) 2fr; align-items: start; }
  /* Ο χάρτης μένει ορατός όσο κυλά η λίστα. */
  .split-map { position: sticky; top: calc(var(--sticky-header-h, 0px) + var(--space-4)); }
}
.map-lead { color: var(--text-2); margin: 0 0 var(--space-4); }
.scope-switch {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin: 0 0 var(--space-3);
  padding: 0.25rem;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-md);
  background: var(--surface-2);
}
.scope-opt {
  display: inline-flex;
  align-items: center;
  min-height: 2.5rem;
  padding: 0 var(--space-4);
  border-radius: calc(var(--radius-md) - 0.25rem);
  color: var(--text-2);
  font-size: var(--fs-sm);
  font-weight: 600;
  text-decoration: none;
}
.scope-opt:hover { color: var(--text); background: var(--surface); }
.scope-opt[aria-current='true'] { background: var(--surface); color: var(--primary); box-shadow: var(--shadow-sm); }
:root[data-theme='contrast'] .scope-opt[aria-current='true'] { outline: 2px solid #ff0; }
/* Στο κινητό ο χάρτης πρώτα οπτικά; όχι: η λίστα μένει πρώτη και στη σειρά εστίασης. */
.list-only-note { display: none; }
:root[data-a11y-list-only='on'] .list-only-note { display: block; }
</style>
