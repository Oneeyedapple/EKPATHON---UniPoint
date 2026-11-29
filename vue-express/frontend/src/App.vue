<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { useRoute } from 'vue-router';
import { t } from '@/i18n';
import { announce } from '@/composables/core';
import { flush } from '@/utils/offlineQueue';
import SiteHeader from '@/components/layout/SiteHeader.vue';
import { liveStatus } from '@/composables/useLive';
import { timeOf } from '@/utils/format';
import SiteFooter from '@/components/layout/SiteFooter.vue';
import TabBar from '@/components/layout/TabBar.vue';
import LiveRegion from '@/components/a11y/LiveRegion.vue';
import AccessibilityPanel from '@/components/a11y/AccessibilityPanel.vue';
import ReadingAids from '@/components/a11y/ReadingAids.vue';
import A11yTooltip from '@/components/a11y/A11yTooltip.vue';
import SpeakOnFocus from '@/components/a11y/SpeakOnFocus.vue';
import TabAllText from '@/components/a11y/TabAllText.vue';
import { a11y } from '@/composables/useA11ySettings';

// Συντόμευση για το πάνελ: Alt + A (με τροποποιητή, WCAG 2.1.4· δουλεύει και με ελληνικό πληκτρολόγιο).
function onShortcut(e) {
  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.code === 'KeyA') {
    e.preventDefault();
    panel.value?.toggle();
  }
}

const route = useRoute();

// «Tab σε όλο το κείμενο» από το δεύτερο Tab της σελίδας. Η εστίαση μένει στο κουμπί· το μήνυμα ανακοινώνεται.
function toggleTabAll() {
  a11y.tabAll = !a11y.tabAll;
  announce(a11y.tabAll ? t('app.tabAllOnMsg') : t('app.tabAllOffMsg'));
}
const panel = ref(null);
const bare = computed(() => route.matched.some((r) => r.meta.bare));
const wide = computed(() => route.meta.wide === true);
// Σελίδες με δικό τους πλήρους πλάτους σχεδιασμό (π.χ. αρχική με hero): χωρίς container.
const fullBleed = computed(() => route.meta.fullBleed === true);
const online = ref(navigator.onLine);

// Αναφορές που περίμεναν χωρίς σήμα: στέλνονται μόλις επανέλθει το δίκτυο.
async function onOnline() {
  online.value = true;
  const n = await flush();
  if (n) announce(t('app.queueSent'));
}
const onOffline = () => (online.value = false);
onMounted(() => {
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('keydown', onShortcut);
  flush();
});
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onShortcut);
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
});

// Ζωντανή σύνδεση: η απώλεια και η επαναφορά ανακοινώνονται ΜΙΑ φορά (όχι σε κάθε παλμό).
watch(
  () => liveStatus.state,
  (now, was) => {
    if (now === 'offline' && was === 'live') announce(t('live.lostMsg'), 'assertive');
    if (now === 'live' && was === 'offline') announce(t('live.backMsg'));
  },
);
</script>

<template>
  <a href="#main" class="skip-link">{{ t('app.skip') }}</a>
  <!-- Δεύτερο Tab της σελίδας: «Tab σε όλο το κείμενο», για όσους δεν έχουν αναγνώστη οθόνης. -->
  <button type="button" class="skip-link skip-taball" @click="toggleTabAll">
    {{ a11y.tabAll ? t('app.tabAllOff') : t('app.tabAllOn') }}
  </button>
  <SiteHeader :show-nav="!bare" @open-a11y="panel.open($event)" />
  <TabBar v-if="!bare" class="no-print" />
  <p v-if="!online" class="offline-bar" role="status">{{ t('app.offline') }}</p>

  <!-- Χωρίς ζωντανή σύνδεση (το δίκτυο της συσκευής δουλεύει, ο server όχι): ορατό σε κάθε σελίδα, ώστε κανείς να μη βασιστεί σε παλιά στοιχεία. -->
  <section v-if="online && liveStatus.used && liveStatus.state === 'offline'" class="offline-banner" :aria-label="t('live.region')">
    <AppIcon name="alert-triangle" size="1.125rem" />
    <p>
      <strong>{{ t('live.bannerTitle') }}</strong>
      {{ liveStatus.offlineSince ? t('live.banner', { time: timeOf(liveStatus.offlineSince) }) : t('live.bannerNoTime') }}
    </p>
  </section>
  <main id="main" tabindex="-1" :class="['site-main', { 'has-tabbar': !bare }]">
    <div v-if="bare" class="bare-wrap"><RouterView /></div>
    <RouterView v-else-if="fullBleed" />
    <div v-else :class="['container', { wide }]"><RouterView /></div>
  </main>

  <SiteFooter v-if="!bare" />

  <AccessibilityPanel ref="panel" />
  <ReadingAids v-if="a11y.readingGuide || a11y.readingMask" />
  <A11yTooltip v-if="a11y.tooltips" />
  <SpeakOnFocus v-if="a11y.speakOnFocus" />
  <TabAllText v-if="a11y.tabAll" />
  <LiveRegion />
</template>

<style>
.skip-link {
  position: absolute; left: var(--space-2); top: -10rem; z-index: 2000;
  background: var(--primary); color: var(--primary-text);
  padding: 0.75rem 1rem; border-radius: var(--radius-sm); font-weight: 700;
}
.skip-link:focus { top: var(--space-2); color: var(--primary-text); }
.offline-banner { display: flex; gap: 0.6rem; align-items: flex-start; padding: var(--space-3) var(--space-4); background: var(--warn-soft); color: var(--text); border-bottom: 2px solid var(--warn); }
.offline-banner p { margin: 0; max-width: 72ch; }
.offline-banner :deep(svg) { flex: none; color: var(--warn); margin-top: 0.15rem; }
.skip-taball { border: 0; font: inherit; font-weight: 700; cursor: pointer; }
/* Κείμενο που έγινε στάση του Tab: ίδια, σαφής ένδειξη εστίασης με τα κουμπιά. */
[data-tabtext]:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; border-radius: 4px; }
[data-tabtext]:focus-visible:not(td):not(th) { background: var(--primary-soft); }
.site-main { min-height: calc(100vh - var(--header-h) - 12rem); }
.site-main:focus { outline: none; }
.offline-bar {
  margin: 0; padding: 0.5rem 1rem; text-align: center; font-size: var(--fs-sm); font-weight: 600;
  background: var(--warn-soft); color: var(--text); border-bottom: 1px solid var(--warn);
}
</style>
