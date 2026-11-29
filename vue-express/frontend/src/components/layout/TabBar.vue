<script setup>
// Κάτω μπάρα πλοήγησης για κινητό και tablet (< 1024 px). Στον υπολογιστή οι ίδιες πέντε
// ενότητες εμφανίζονται στην κεφαλίδα (SiteHeader), οπότε εδώ η μπάρα κρύβεται.
// Το ενεργό tab δηλώνεται και οπτικά και στον αναγνώστη οθόνης (aria-current="page").
//
// Εστίαση που δεν κρύβεται (WCAG 2.4.11, από το main «Improve UniPoint keyboard and screen-reader
// navigation»): όσο η μπάρα είναι σταθερή στο κάτω μέρος, η σελίδα ξέρει το ύψος της
// (--fixed-nav-height → scroll-padding-bottom), και αν ένα στοιχείο με εστίαση πέσει κάτω από
// τη μπάρα, κυλάμε ώστε να φαίνεται.
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { t } from '@/i18n';
import { useNavItems } from '@/composables/useNavItems';
import AppIcon from '@/components/AppIcon.vue';

const { items, active } = useNavItems();
const nav = ref(null);
let observer = null;
let frame = 0;

const isFixed = () => nav.value && getComputedStyle(nav.value).position === 'fixed' && nav.value.offsetHeight > 0;
function adjust() {
  document.documentElement.style.setProperty('--fixed-nav-height', isFixed() ? `${nav.value.offsetHeight}px` : '0px');
}
function reveal(e) {
  const target = e.target;
  if (!(target instanceof HTMLElement) || !target.closest('main, footer')) return;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (document.activeElement !== target || !isFixed()) return;
    if (target.getBoundingClientRect().bottom + 6 > nav.value.getBoundingClientRect().top) {
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    }
  });
}
onMounted(() => {
  observer = new ResizeObserver(adjust);
  observer.observe(nav.value);
  adjust();
  window.addEventListener('resize', adjust);
  document.addEventListener('focusin', reveal);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
  window.removeEventListener('resize', adjust);
  document.removeEventListener('focusin', reveal);
  document.documentElement.style.removeProperty('--fixed-nav-height');
});
</script>

<template>
  <nav ref="nav" class="tabs" :aria-label="t('nav.label')">
    <ul>
      <li v-for="tab in items" :key="tab.id" :class="{ 'map-only-tab': tab.id === 'map' }">
        <RouterLink :to="tab.to" :aria-current="active === tab.id ? 'page' : undefined" class="tab">
          <div class="tab-icon"><AppIcon :name="tab.icon" size="1.375rem" /></div>
          <span class="tab-label">{{ t(`nav.${tab.id}`) }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.tabs {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 900;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--surface);
  border-top: 1px solid var(--border-soft);
  box-shadow: 0 -1px 12px rgb(15 23 42 / 0.06);
}
.tabs ul {
  list-style: none;
  margin: 0 auto;
  padding: 0 var(--space-1);
  display: flex;
  max-width: 40rem;
  overflow-x: auto;
  scrollbar-width: thin;
}
/* Με μεγάλο κείμενο (150–200%) τα tabs δεν σπάνε λέξεις: η μπάρα κυλά οριζόντια. */
.tabs li { flex: 1 0 auto; }
.tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.125rem;
  min-height: var(--tabbar-h);
  padding: 0.375rem 0.5rem;
  color: var(--text-2);
  text-decoration: none;
  font-size: var(--fs-xs);
  font-weight: 600;
  white-space: nowrap;
}
.tab-icon {
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 1.875rem;
  border-radius: var(--radius-pill);
  transition: background-color var(--dur) var(--ease);
}
.tab:hover { color: var(--text); }
.tab[aria-current='page'] { color: var(--primary); font-weight: 700; }
.tab[aria-current='page'] .tab-icon { background: var(--primary-soft); }
.tab:focus-visible { outline-offset: -3px; }
[data-a11y-list-only='on'] .map-only-tab { display: none; }

/* Υπολογιστής: οι ενότητες είναι στην κεφαλίδα. */
@media (min-width: 64rem) {
  .tabs { display: none; }
}

@media (forced-colors: active) {
  .tab[aria-current='page'] .tab-icon { outline: 2px solid Highlight; }
}
</style>
