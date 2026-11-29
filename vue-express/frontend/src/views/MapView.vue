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
const scopeLink = computed(() => ({ path: lp('/map'), query: campus.value ? { scope: 'all' } : {} }));

const nav = (e) => router.push(e.detail);
onMounted(() => window.addEventListener('up-navigate', nav));
onBeforeUnmount(() => window.removeEventListener('up-navigate', nav));
</script>

<template>
  <h1>{{ t('map.title') }}</h1>
  <p v-if="appConfig.demoMode" class="scope">
    <strong>{{ campus ? t('map.campusScope') : t('map.allScope') }}</strong> ·
    <RouterLink :to="scopeLink">{{ campus ? t('map.showAll') : t('map.focusCampus') }}</RouterLink>
  </p>
  <p>{{ campus ? t('map.campusLead') : t('map.lead') }} <RouterLink :to="listQuery">{{ t('map.asList') }}</RouterLink></p>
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
        />
      </div>
    </div>
    <p class="muted list-only-note">{{ t('map.listOnly') }}</p>
  </PageState>
</template>

<style scoped>
.split { display: grid; gap: 1rem; }
.split-list h2 { margin-top: 0; font-size: 1.1rem; }
@media (min-width: 60rem) {
  .split { grid-template-columns: minmax(18rem, 1fr) 2fr; align-items: start; }
}
/* Στο κινητό ο χάρτης πρώτα οπτικά; όχι: η λίστα μένει πρώτη και στη σειρά εστίασης. */
.list-only-note { display: none; }
:root[data-a11y-list-only='on'] .list-only-note { display: block; }
</style>
