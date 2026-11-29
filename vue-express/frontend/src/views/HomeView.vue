<script setup>
// Αρχική σελίδα. Λιγότερα λόγια, περισσότερη δομή:
//  1. Hero: τίτλος (≤ 6 λέξεις), μία γραμμή (≤ 15 λέξεις), αναζήτηση με ζωντανές προτάσεις.
//  2. Αποτελέσματα πλήρους αναζήτησης (μόνο όταν πατηθεί «Αναζήτηση»).
//  3. Πλέγμα πλακιδίων: «Τώρα» (ζωντανά) · QR · πώς λειτουργεί · ιδρύματα.
// Σειρά ανάγνωσης = σειρά Tab = οπτική σειρά. Όλα τα δεδομένα από τα υπάρχοντα endpoints.
import { nextTick, onMounted, ref } from 'vue';
import { get } from '@/api/client';
import { t, pick, lp, tm } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import AppIcon from '@/components/AppIcon.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import PlaceSearch from '@/components/home/PlaceSearch.vue';
import LiveTile from '@/components/home/LiveTile.vue';
import InstitutionCard from '@/components/home/InstitutionCard.vue';

// Αρχική: μόνο «UniPoint» στην καρτέλα (μαζί με το logo). Οι υπόλοιπες σελίδες κρατούν το όνομά τους
// μπροστά (WCAG 2.4.2 «Τίτλος σελίδας»), ώστε να ξέρει κανείς σε ποια σελίδα βρίσκεται.
usePageTitle(() => '');
const inst = useApi(() => get('/institutions'));
onMounted(() => inst.load());
useLive('place', () => inst.load()); // οι αριθμοί ενημερώνονται ζωντανά

const STEP_ICONS = ['qr', 'pointer-tap', 'bell'];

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
  <section class="hero" aria-labelledby="home-title">
    <div class="shell-width hero-inner">
      <h1 id="home-title" class="hero-title">{{ t('home.title') }}</h1>
      <p class="hero-lead">{{ t('home.lead') }}</p>
      <PlaceSearch v-model="q" :busy="searching" class="hero-search" @search="search" />
    </div>
  </section>

  <div class="shell-width home-body">
    <!-- 2. Αποτελέσματα πλήρους αναζήτησης -->
    <section v-if="results" class="home-results" aria-labelledby="results-title">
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

    <!-- 3. Πλακίδια -->
    <div class="bento">
      <LiveTile :institutions="inst.data.value" class="b-live" />

      <section class="bento-tile bento-warm b-qr" aria-labelledby="qr-title">
        <span class="b-icon b-icon-warm" aria-hidden="true"><AppIcon name="qr" size="1.5rem" /></span>
        <h2 id="qr-title" class="bento-big">{{ t('home.qrTitle') }}</h2>
        <p class="bento-text">{{ t('home.qrText') }}</p>
      </section>

      <section class="bento-tile bento-blue b-steps" aria-labelledby="steps-title">
        <h2 id="steps-title" class="bento-label">{{ t('home.stepsTitle') }}</h2>
        <ol class="steps">
          <li v-for="(s, i) in tm('home.stepsShort')" :key="i" class="step">
            <span class="step-icon" aria-hidden="true"><AppIcon :name="STEP_ICONS[i]" size="1.25rem" /></span>
            <span class="step-text">{{ s }}</span>
          </li>
        </ol>
      </section>

      <section class="b-inst" aria-labelledby="inst-title">
        <h2 id="inst-title" class="bento-label inst-heading">{{ t('home.institutions') }}</h2>
        <PageState :loading="false" :error="inst.error.value" @retry="inst.load()">
          <ul v-if="inst.data.value" class="plain inst-grid">
            <li v-for="i in inst.data.value" :key="i.slug"><InstitutionCard :institution="i" /></li>
          </ul>
          <ul v-else class="plain inst-grid" aria-hidden="true">
            <li v-for="n in 2" :key="n"><UiSkeleton height="9rem" radius="1.25rem" /></li>
          </ul>
        </PageState>
      </section>
    </div>
  </div>
</template>

<style scoped>
/* ---------- Hero: φωτεινό (καλύτερη αναγνωσιμότητα για τους περισσότερους), ήσυχο, κεντραρισμένο.
   Τρία στοιχεία: τίτλος, μία γραμμή, αναζήτηση. Σκούρο μένει μόνο το πλακίδιο «Τώρα». ---------- */
.hero {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background: var(--bg);
  border-bottom: 1px solid var(--border-soft);
}
.hero::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 0;
  background:
    radial-gradient(56rem 26rem at 50% -8%, rgb(29 78 216 / 0.10), transparent 70%),
    radial-gradient(30rem 16rem at 88% 110%, rgb(194 65 12 / 0.06), transparent 70%);
  pointer-events: none;
}
.hero-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-block: var(--space-16) var(--space-16);
  text-align: center;
}
@media (min-width: 64rem) {
  .hero-inner { padding-block: 6rem 6.5rem; }
}
.hero-title {
  margin: 0;
  max-width: 18ch;
  color: var(--text);
  font-size: clamp(2.5rem, 1.6rem + 3.6vw, 4.25rem);
  font-weight: 800;
  line-height: 1.02;
  letter-spacing: -0.045em;
  font-variation-settings: 'FLAR' 40;
  text-wrap: balance;
}
.hero-lead {
  margin: var(--space-5) 0 var(--space-10);
  max-width: 34rem;
  color: var(--text-2);
  font-size: var(--fs-lg);
  line-height: 1.6;
  text-wrap: balance;
}
.hero-search { position: relative; z-index: 5; width: 100%; max-width: 40rem; text-align: left; }
:root[data-theme='contrast'] .hero::before { display: none; }
[data-a11y-dyslexia='on'] .hero-title { font-variation-settings: normal; letter-spacing: 0; }
:root[data-text='175'] .hero-title,
:root[data-text='200'] .hero-title { font-size: var(--fs-2xl); }

/* ---------- Σώμα ---------- */
.home-body { padding-block: var(--space-10) 0; }
.home-results { margin-bottom: var(--space-10); }
.results-title { margin: 0 0 var(--space-4); font-size: var(--fs-xl); scroll-margin-top: var(--space-4); }

@media (min-width: 48rem) {
  .b-live { grid-column: span 7; grid-row: span 2; }
  .b-qr { grid-column: span 5; }
  .b-steps { grid-column: span 5; }
  .b-inst { grid-column: 1 / -1; }
}
.b-icon {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-bottom: var(--space-4);
  border-radius: 0.875rem;
}
.b-icon-warm { background: var(--accent-soft); color: var(--accent); box-shadow: inset 0 0 0 1px rgb(194 65 12 / 0.15); }

.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
.step { display: flex; align-items: center; gap: var(--space-3); }
.step-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 0.75rem;
  background: var(--surface);
  color: var(--primary);
  box-shadow: var(--shadow-sm);
}
.step-text { min-width: 0; overflow-wrap: anywhere; font-family: var(--font-display); font-size: var(--fs-md); font-weight: 650; }

.inst-heading { margin-top: var(--space-4); }
.inst-grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); }
@media (min-width: 64rem) {
  .inst-grid { gap: var(--space-5); }
}
</style>
