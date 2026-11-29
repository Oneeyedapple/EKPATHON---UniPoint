<script setup>
// Λίστα ανοιχτών προβλημάτων: ισότιμη με τον χάρτη, ομαδοποιημένη ανά ίδρυμα και κτίριο.
import { computed } from 'vue';
import { t, pick, lp } from '@/i18n';
import { usePageTitle } from '@/composables/core';
import { useOpenPlaces } from '@/composables/useOpenPlaces';
import { openFor } from '@/utils/format';
import PlaceFilters from '@/components/PlaceFilters.vue';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import LiveStatus from '@/components/layout/LiveStatus.vue';

const { filters, places, institutions } = useOpenPlaces();
usePageTitle(() => (filters.show === 'all' ? t('list.allPlaces') : t('list.title')));

const groups = computed(() => {
  const out = [];
  for (const p of places.data.value ?? []) {
    let g = out.find((x) => x.slug === p.institution.slug);
    if (!g) out.push((g = { slug: p.institution.slug, name: p.institution.short, buildings: [] }));
    let b = g.buildings.find((x) => x.slug === p.building.slug);
    if (!b) g.buildings.push((b = { slug: p.building.slug, name: p.building.name, places: [] }));
    b.places.push(p);
  }
  return out;
});
</script>

<template>
  <h1>{{ filters.show === 'all' ? t('list.allPlaces') : t('list.title') }}</h1>
  <p class="lead">{{ t('list.lead') }}</p>
  <LiveStatus class="page-live" />
  <PlaceFilters v-model="filters" :institutions="institutions.data.value || []" with-sort />
  <p class="muted" aria-live="off">{{ t(filters.show === 'all' ? 'map.campusCount' : 'map.count', { n: places.data.value?.length ?? 0 }) }}</p>

  <PageState
    :loading="places.loading.value && !places.data.value"
    :error="places.error.value"
    :empty="places.data.value && !places.data.value.length"
    :empty-text="t('list.empty')"
    @retry="places.load()"
  >
    <section v-for="g in groups" :key="g.slug" :aria-labelledby="`g-${g.slug}`">
      <h2 :id="`g-${g.slug}`">{{ pick(g.name) }}</h2>
      <section v-for="b in g.buildings" :key="b.slug" :aria-labelledby="`b-${g.slug}-${b.slug}`">
        <h3 :id="`b-${g.slug}-${b.slug}`">{{ pick(b.name) }}</h3>
        <ul class="plain card">
          <li v-for="p in b.places" :key="p.code" class="place-row">
            <RouterLink :to="lp(`/p/${p.code}`)" class="name" :aria-describedby="`list-meta-${p.code} list-status-${p.code}`">{{ pick(p.name) }}</RouterLink>
            <span :id="`list-meta-${p.code}`" class="muted">
              <template v-if="p.hint">{{ pick(p.hint) }} · </template>{{ p.incident ? t(`categories.${p.incident.category}.label`) : t(`placeTypes.${p.type}`) }}<template v-if="p.incident"> · {{ openFor(p.incident.openedAt) }}</template>
            </span>
            <span :id="`list-status-${p.code}`"><StatusBadge :level="p.level" /></span>
            <OfficialTag v-if="p.incident && p.incident.officialStatus !== 'new'" :status="p.incident.officialStatus" with-label />
          </li>
        </ul>
      </section>
    </section>
  </PageState>
</template>
