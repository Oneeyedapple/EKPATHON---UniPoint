<script setup>
// Κεφαλίδα της εφαρμογής.
//  · Υπολογιστής (≥ 1024 px): «Προσβασιμότητα» · σήμα + Demo · οι 5 ενότητες στο κέντρο · γλώσσα.
//  · Tablet/κινητό: μία γραμμή (Προσβασιμότητα · σήμα · γλώσσα)· οι ενότητες πάνε στην κάτω μπάρα.
// Σειρά εστίασης (προδιαγραφή): «Μετάβαση στο περιεχόμενο» → «Προσβασιμότητα» → υπόλοιπα,
// και η οπτική σειρά ταιριάζει με τη σειρά εστίασης (αριστερά προς δεξιά).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { t, locale, lp } from '@/i18n';
import { appConfig } from '@/composables/core';
import { activeCount } from '@/composables/useA11ySettings';
import { useNavItems } from '@/composables/useNavItems';
import AppIcon from '@/components/AppIcon.vue';
import BrandMark from './BrandMark.vue';

defineProps({ showNav: { type: Boolean, default: true } });
defineEmits(['open-a11y']);

const route = useRoute();
const { items, active } = useNavItems();

// Η ίδια σελίδα στην άλλη γλώσσα.
const otherLangPath = computed(() => {
  const p = route.fullPath;
  if (locale.value === 'en') return p.replace(/^\/en(?=\/|$|\?)/, '') || '/';
  return `/en${p === '/' ? '' : p}`;
});
const otherLang = computed(() => (locale.value === 'en' ? 'el' : 'en'));
const a11yOn = computed(() => activeCount());

// Υπολογιστής: η κεφαλίδα μένει στην κορυφή όταν κυλάμε. Η σελίδα ξέρει το ύψος της
// (--sticky-header-h → scroll-padding-top), ώστε ό,τι παίρνει εστίαση να μην κρύβεται από κάτω
// (WCAG 2.4.11). Μικρή σκιά μόλις αρχίσει η κύλιση.
const header = ref(null);
const scrolled = ref(false);
let ro = null;
const measure = () => {
  const sticky = header.value && getComputedStyle(header.value).position === 'sticky';
  document.documentElement.style.setProperty('--sticky-header-h', sticky ? `${header.value.offsetHeight}px` : '0px');
};
const onScroll = () => (scrolled.value = window.scrollY > 4);
onMounted(() => {
  ro = new ResizeObserver(measure);
  ro.observe(header.value);
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', onScroll, { passive: true });
  measure();
  onScroll();
});
onBeforeUnmount(() => {
  ro?.disconnect();
  window.removeEventListener('resize', measure);
  window.removeEventListener('scroll', onScroll);
  document.documentElement.style.removeProperty('--sticky-header-h');
});
</script>

<template>
  <header ref="header" class="site-header" :class="{ 'is-scrolled': scrolled }">
    <div class="shell-width header-row">
      <!-- 1. Προσβασιμότητα (πρώτο μετά το skip link) -->
      <button type="button" class="hdr-btn hdr-a11y" @click="$emit('open-a11y', $event)">
        <AppIcon name="access" size="1.25rem" />
        <span class="hdr-btn-label">{{ t('a11y.button') }}</span>
        <span v-if="a11yOn" class="hdr-count" aria-hidden="true">{{ a11yOn }}</span>
        <span v-if="a11yOn" class="sr-only">{{ t('app.a11yActive', { n: a11yOn }) }}</span>
      </button>

      <!-- 2. Σήμα και ένδειξη demo -->
      <div class="brand-wrap">
        <RouterLink :to="lp('/')" class="brand">
          <BrandMark size="2rem" />
          <span class="brand-name">UniPoint</span>
        </RouterLink>
        <span v-if="appConfig.demoBanner" class="demo-chip" data-testid="demo-chip">
          <span aria-hidden="true">{{ t('app.demoChip') }}</span>
          <span class="sr-only">{{ t('app.demoBanner') }}</span>
        </span>
      </div>

      <!-- 3. Ενότητες (μόνο σε υπολογιστή· στο κινητό είναι στην κάτω μπάρα) -->
      <nav v-if="showNav" class="main-nav" :aria-label="t('nav.label')">
        <ul>
          <li v-for="item in items" :key="item.id">
            <RouterLink :to="item.to" class="main-nav-link" :aria-current="active === item.id ? 'page' : undefined">
              {{ t(`nav.${item.id}`) }}
            </RouterLink>
          </li>
        </ul>
      </nav>

      <!-- 4. Γλώσσα -->
      <RouterLink :to="otherLangPath" class="hdr-btn hdr-lang" :lang="otherLang" :hreflang="otherLang">
        <AppIcon name="globe" size="1.25rem" />
        <span class="lang-full">{{ t('app.switchTo') }}</span>
        <span class="lang-short">{{ t('app.switchToShort') }}<span class="sr-only"> · {{ t('app.switchTo') }}</span></span>
      </RouterLink>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: relative;
  z-index: 50;
  background: var(--surface);
  border-bottom: 1px solid var(--border-soft);
}
.header-row {
  display: flex;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  min-height: var(--header-h);
  flex-wrap: wrap;
}

/* ---------- Κουμπιά κεφαλίδας ---------- */
.hdr-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--target);
  min-width: var(--target);
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: var(--fs-sm);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: border-color var(--dur) var(--ease), background-color var(--dur) var(--ease);
}
.hdr-btn:hover { border-color: var(--border); background: var(--surface-hover); color: var(--text); }
.hdr-a11y .status-icon { color: var(--primary); }
.hdr-count {
  display: inline-grid;
  place-items: center;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.3rem;
  border-radius: var(--radius-pill);
  background: var(--primary);
  color: var(--primary-text);
  font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
}
.lang-short { display: none; }

/* ---------- Σήμα ---------- */
.brand-wrap { display: flex; align-items: center; gap: var(--space-2); }
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-height: var(--target);
  color: var(--text);
  text-decoration: none;
}
.brand:hover { color: var(--text); }
.brand-name { font-size: 1.1875rem; font-weight: 700; letter-spacing: -0.015em; }
.demo-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border: 1px solid #b45309;
  border-radius: var(--radius-pill);
  background: #fffbeb;
  color: #92400e; /* 6,8:1 σε #fffbeb */
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
:root[data-theme='dark'] .demo-chip { background: #3b2604; color: #fbbf24; border-color: #fbbf24; }
:root[data-theme='contrast'] .demo-chip { background: #000; color: #fff; border-color: #fff; }

/* ---------- Ενότητες (υπολογιστής) ---------- */
.main-nav { display: none; }
.main-nav ul { list-style: none; margin: 0; padding: 0; display: flex; gap: var(--space-1); }
.main-nav-link {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: var(--target);
  padding: 0 0.875rem;
  border-radius: var(--radius-sm);
  color: var(--text-2);
  font-size: var(--fs-base);
  font-weight: 550;
  text-decoration: none;
  transition: color var(--dur) var(--ease), background-color var(--dur) var(--ease);
}
.main-nav-link:hover { color: var(--text); background: var(--surface-2); }
.main-nav-link[aria-current='page'] { color: var(--primary); font-weight: 650; }
.main-nav-link[aria-current='page']::after {
  content: '';
  position: absolute;
  left: 0.875rem;
  right: 0.875rem;
  bottom: calc((var(--header-h) - var(--target)) / -2);
  height: 3px;
  border-radius: 3px 3px 0 0;
  background: var(--primary);
}

/* Υπολογιστής: πλήρης κεφαλίδα σε μία γραμμή, σταθερή στην κορυφή */
@media (min-width: 64rem) {
  .site-header {
    position: sticky;
    top: 0;
    background: rgb(255 255 255 / 0.86);
    -webkit-backdrop-filter: saturate(160%) blur(12px);
    backdrop-filter: saturate(160%) blur(12px);
    transition: box-shadow var(--dur) var(--ease);
  }
  .site-header.is-scrolled { box-shadow: 0 1px 0 var(--border-soft), 0 8px 24px -16px rgb(15 23 42 / 0.25); }
  :root[data-theme='dark'] .site-header { background: rgb(17 26 46 / 0.86); }
  :root[data-theme='contrast'] .site-header { background: #000; backdrop-filter: none; }
  .header-row { flex-wrap: nowrap; }
  .brand-wrap { padding-left: var(--space-3); border-left: 1px solid var(--border-soft); }
  .main-nav { display: block; margin-inline: auto; }
}

/* Tablet/κινητό: σήμα στο κέντρο */
@media (max-width: 63.99rem) {
  .header-row { justify-content: space-between; }
  .brand-wrap { order: 0; }
}

/* Μικρό κινητό: εικονίδιο πάνω από σύντομο κείμενο, ώστε να χωρούν τρία στοιχεία σε 390 px */
@media (max-width: 35.99rem) {
  .header-row { padding-inline: var(--space-3); gap: var(--space-2); }
  .hdr-btn { flex-direction: column; gap: 0.125rem; padding: 0.25rem 0.375rem; font-size: var(--fs-xs); line-height: 1.2; border-color: transparent; }
  .hdr-count { position: absolute; top: 0; right: 0; }
  .hdr-a11y { position: relative; }
  .lang-full { display: none; }
  .lang-short { display: inline; }
  .brand-name { font-size: var(--fs-md); }
}

@media (forced-colors: active) {
  .hdr-btn { border: 1px solid ButtonText; }
  .main-nav-link[aria-current='page']::after { background: Highlight; }
}
</style>
