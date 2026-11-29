<script setup>
// Σημεία ομαδοποιημένα ανά όροφο, με επικεφαλίδα ανά όροφο.
// Κάθε σημείο: όνομα, τύπος (εικονίδιο + κείμενο), κατάσταση.
import { computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import PageState from '@/components/layout/PageState.vue';
import Breadcrumbs from '@/components/layout/Breadcrumbs.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import AppIcon from '@/components/AppIcon.vue';
import LiveStatus from '@/components/layout/LiveStatus.vue';

const route = useRoute();
const MECHANICAL = ['elevator', 'stairlift', 'escalator'];
const showRel = (p) => MECHANICAL.includes(p.type) && p.reliability?.uptimePct != null;
const api = useApi(() => get(`/institutions/${route.params.inst}/${route.params.building}`));
const b = computed(() => api.data.value);
const total = computed(() => b.value?.floors.reduce((s, f) => s + f.places.length, 0) ?? 0);

usePageTitle(() => (b.value?.building ? pick(b.value.building.name) : t('common.loading')));
onMounted(() => api.load());
watch(() => route.fullPath, () => api.load());
useLive('place', (d) => {
  if (d.resync || d.place?.building.slug === route.params.building) api.load();
});
</script>

<template>
  <Breadcrumbs
    :items="[
      { label: t('common.home'), to: lp('/') },
      { label: b?.institution ? pick(b.institution.short) : route.params.inst, to: lp(`/i/${route.params.inst}`) },
      { label: b?.building ? pick(b.building.name) : '…' },
    ]"
  />
  <h1>{{ b?.building ? pick(b.building.name) : api.error.value ? t('notFound.title') : t('common.loading') }}</h1>
  <p v-if="b?.building && pick(b.building.dept)" class="muted">{{ pick(b.building.dept) }}</p>
  <LiveStatus class="page-live" />

  <PageState :loading="api.loading.value && !b" :error="api.error.value" :empty="b && !total" :empty-text="t('catalog.emptyBuilding')" @retry="api.load()">
    <section v-for="f in b?.floors || []" :key="String(f.level)" :aria-labelledby="`floor-${f.level}`">
      <h2 :id="`floor-${f.level}`">{{ f.name ? pick(f.name) : t('catalog.noFloor') }}</h2>
      <ul class="plain card">
        <!-- Ένας σύνδεσμος ανά σημείο· ο τύπος, η θέση και η κατάσταση διαβάζονται μαζί του
             (aria-describedby), ώστε ο αναγνώστης οθόνης να τα ακούει πριν από το επόμενο σημείο. -->
        <li v-for="p in f.places" :key="p.code" class="place-row">
          <span class="name">
            <AppIcon :name="p.type" />
            <RouterLink :to="lp(`/p/${p.code}`)" :aria-describedby="`meta-${p.code} status-${p.code}${showRel(p) ? ` rel-${p.code}` : ''}`">{{ pick(p.name) }}</RouterLink>
            <span :id="`meta-${p.code}`" class="muted type"> · <template v-if="p.hint">{{ pick(p.hint) }} · </template>{{ t(`placeTypes.${p.type}`) }}</span>
            <!-- Μηχανικά σημεία (ανελκυστήρες κ.λπ.): η αξιοπιστία, για σύγκριση μέσα στο ίδιο κτίριο. -->
            <span v-if="showRel(p)" :id="`rel-${p.code}`" class="muted rel-short"> · {{ t('rel.short', { pct: p.reliability.uptimePct }) }}</span>
          </span>
          <span :id="`status-${p.code}`"><StatusBadge :level="p.level" /></span>
          <OfficialTag v-if="p.incident && p.incident.officialStatus !== 'new'" :status="p.incident.officialStatus" with-label />
        </li>
      </ul>
    </section>
  </PageState>
</template>

<style scoped>
.rel-short { font-weight: 400; font-variant-numeric: tabular-nums; }
.name { display: inline-flex; gap: 0.4rem; align-items: center; flex-wrap: wrap; }
.type { font-weight: 400; }
</style>
