<script setup>
// Αρχική σελίδα.
//  1. Hero (navy): τίτλος, αναζήτηση σημείου με ζωντανές προτάσεις (η κύρια ενέργεια), ζωντανοί αριθμοί.
//  2. Αποτελέσματα πλήρους αναζήτησης (όταν πατηθεί «Αναζήτηση» / Enter).
//  3. Επιλογή ιδρύματος.  4. Πώς λειτουργεί.  5. Πρόσφατες αναφορές (ζωντανά).
// Όλα τα δεδομένα έρχονται από τα υπάρχοντα endpoints (/api/institutions, /api/places).
import { nextTick, onMounted, ref } from 'vue';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import AppIcon from '@/components/AppIcon.vue';
import UiSectionHeader from '@/components/ui/UiSectionHeader.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import PlaceSearch from '@/components/home/PlaceSearch.vue';
import HeroStats from '@/components/home/HeroStats.vue';
import InstitutionCard from '@/components/home/InstitutionCard.vue';
import HowItWorks from '@/components/home/HowItWorks.vue';
import RecentReports from '@/components/home/RecentReports.vue';

usePageTitle(() => t('home.title'));
const inst = useApi(() => get('/institutions'));
onMounted(() => inst.load());
useLive('place', () => inst.load()); // οι αριθμοί ανοιχτών ενημερώνονται ζωντανά

// Πλήρης αναζήτηση (όπως πριν): όλα τα αποτελέσματα σε λίστα κάτω από το hero.
const q = ref('');
const results = ref(null);
const searching = ref(false);
const resultsHeading = ref(null);
async function search(text) {
  if (!text) {
    results.value = null;
    return;
  }
  searching.value = true;
  try {
    results.value = await get('/places', { q: text });
    announce(t('common.results', { n: results.value.length }));
    await nextTick();
    resultsHeading.value?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  } catch (err) {
    announce(t(err.code), 'assertive');
  } finally {
    searching.value = false;
  }
}
</script>

<template>
  <!-- 1. Hero -->
  <section class="hero on-brand" aria-labelledby="home-title">
    <div class="shell-width hero-grid">
      <div class="hero-main">
        <p class="hero-eyebrow">{{ t('home.eyebrow') }}</p>
        <h1 id="home-title" class="hero-title">{{ t('home.title') }}</h1>
        <p class="hero-lead">{{ t('home.lead') }}</p>
        <PlaceSearch v-model="q" :busy="searching" class="hero-search" @search="search" />
        <p class="hero-qr">
          <AppIcon name="qr" size="1.25rem" />
          <span><strong>{{ t('home.qrHintStrong') }}</strong> {{ t('home.qrHint') }}</span>
        </p>
      </div>
      <aside class="hero-aside" :aria-label="t('home.statsLabel')">
        <HeroStats :institutions="inst.data.value" />
      </aside>
    </div>
  </section>

  <div class="shell-width home-body">
    <!-- 2. Αποτελέσματα πλήρους αναζήτησης -->
    <section v-if="results" class="home-section" aria-labelledby="results-title">
      <h2 id="results-title" ref="resultsHeading" class="results-title">
        {{ t('common.results', { n: results.length }) }}<span v-if="q.trim()" class="muted"> · «{{ q.trim() }}»</span>
      </h2>
      <p v-if="!results.length" class="callout">{{ t('home.noResults') }}</p>
      <ul v-else class="plain card results-list">
        <li v-for="p in results" :key="p.code" class="place-row">
          <RouterLink :to="lp(`/p/${p.code}`)" class="name">{{ pick(p.name) }}</RouterLink>
          <span class="muted">{{ pick(p.institution.short) }} · {{ pick(p.building.name) }}<template v-if="p.floor"> · {{ pick(p.floor.name) }}</template></span>
          <StatusBadge :level="p.level" />
        </li>
      </ul>
    </section>

    <!-- 3. Ιδρύματα -->
    <section class="home-section" aria-labelledby="inst-title">
      <UiSectionHeader id="inst-title" :title="t('home.institutions')" :description="t('home.institutionsLead')" />
      <PageState :loading="false" :error="inst.error.value" @retry="inst.load()">
        <ul v-if="inst.data.value" class="plain inst-grid">
          <li v-for="i in inst.data.value" :key="i.slug"><InstitutionCard :institution="i" /></li>
        </ul>
        <ul v-else class="plain inst-grid" aria-hidden="true">
          <li v-for="n in 3" :key="n" class="inst-skel"><UiSkeleton height="9.5rem" radius="var(--radius-lg)" /></li>
        </ul>
      </PageState>
    </section>

    <!-- 4. Πώς λειτουργεί -->
    <HowItWorks class="home-section" />

    <!-- 5. Πρόσφατες αναφορές -->
    <RecentReports class="home-section" />
  </div>
</template>

<style scoped>
/* ---------- Hero ---------- */
.hero {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background: var(--brand);
  color: var(--brand-text);
}
/* Διακριτικό φόντο: απαλή λάμψη και λεπτό πλέγμα (διακοσμητικά, όχι εικόνα). */
.hero::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background:
    radial-gradient(60rem 30rem at 85% -10%, rgb(59 130 246 / 0.28), transparent 60%),
    radial-gradient(40rem 24rem at -10% 110%, rgb(29 78 216 / 0.22), transparent 60%);
}
.hero::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background-image:
    linear-gradient(rgb(255 255 255 / 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 0.04) 1px, transparent 1px);
  background-size: 3rem 3rem;
  mask-image: linear-gradient(to bottom, black, transparent 85%);
}
.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr); /* οι μεγάλες λέξεις (κείμενο 200%) σπάνε αντί να ξεχειλίζουν */
  gap: var(--space-8);
  padding-block: var(--space-10) var(--space-12);
}
@media (min-width: 64rem) {
  .hero-grid { grid-template-columns: minmax(0, 1fr) 19rem; align-items: start; gap: var(--space-12); padding-block: var(--space-16) var(--space-16); }
}
.hero-main { max-width: 44rem; }
@media (min-width: 64rem) {
  /* Ο πίνακας αριθμών ευθυγραμμίζεται με τον τίτλο και δεν μετακινείται όταν ανοίγουν οι προτάσεις. */
  .hero-aside { margin-top: calc(var(--space-4) + 2.25rem); }
}
.hero-eyebrow {
  display: inline-flex;
  max-width: 100%;
  margin: 0 0 var(--space-4);
  padding: 0.25rem 0.75rem;
  border: 1px solid var(--brand-border);
  border-radius: var(--radius-pill);
  color: var(--brand-text-2);
  font-size: var(--fs-sm);
  font-weight: 600;
}
.hero-title {
  margin: 0;
  color: var(--brand-text);
  font-size: clamp(2rem, 1.4rem + 2.4vw, var(--fs-4xl));
  font-weight: 750;
  line-height: 1.1;
  letter-spacing: -0.025em;
  text-wrap: balance;
}
.hero-lead {
  margin: var(--space-4) 0 var(--space-8);
  max-width: 38rem;
  color: var(--brand-text-2);
  font-size: var(--fs-lg);
  line-height: 1.5;
}
.hero-search { position: relative; z-index: 5; }
.hero-qr {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  margin: var(--space-5) 0 0;
  color: var(--brand-text-2);
  font-size: var(--fs-sm);
}
.hero-qr strong { color: var(--brand-text); }
.hero-qr .status-icon { flex: none; margin-top: 0.1rem; }
.hero :deep(a) { color: var(--brand-text); }

/* ---------- Σώμα ---------- */
.home-body { padding-block: var(--space-12) 0; }
.home-section + .home-section { margin-top: var(--space-16); }
.results-title { margin: 0 0 var(--space-4); font-size: var(--fs-xl); scroll-margin-top: var(--space-4); }
.results-title:focus { outline: none; }

.inst-grid { display: grid; gap: var(--space-4); }
@media (min-width: 40rem) {
  .inst-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (min-width: 64rem) {
  .inst-grid { grid-template-columns: repeat(3, 1fr); gap: var(--space-5); }
}

@media (max-width: 47.99rem) {
  .home-section + .home-section { margin-top: var(--space-12); }
}
:root[data-text='175'] .hero-title,
:root[data-text='200'] .hero-title { font-size: var(--fs-2xl); }
:root[data-theme='contrast'] .hero::before,
:root[data-theme='contrast'] .hero::after { display: none; }
</style>
