<script setup>
// Υποσέλιδο: σήμα και σύντομη περιγραφή, οι ίδιοι σύνδεσμοι με πριν (δήλωση, απόρρητο,
// σύνδεση προσωπικού) και η υπενθύμιση ότι η υπηρεσία δεν είναι για έκτακτη ανάγκη.
import { t, lp } from '@/i18n';
import BrandMark from './BrandMark.vue';
</script>

<template>
  <footer class="site">
    <div class="shell-width footer-grid">
      <div class="footer-brand">
        <span class="footer-logo"><BrandMark size="1.75rem" /><span>UniPoint</span></span>
        <p class="footer-tagline">{{ t('app.footerTagline') }}</p>
      </div>
      <nav class="footer-nav" :aria-label="t('app.footerNav')">
        <ul class="plain">
          <li><RouterLink :to="lp('/accessibility')">{{ t('app.footerAccessibility') }}</RouterLink></li>
          <li><RouterLink :to="lp('/privacy')">{{ t('app.footerPrivacy') }}</RouterLink></li>
          <li><RouterLink :to="lp('/help')">{{ t('nav.help') }}</RouterLink></li>
          <li><RouterLink :to="lp('/staff/login')">{{ t('app.footerStaff') }}</RouterLink></li>
        </ul>
      </nav>
    </div>
    <div class="shell-width footer-base">
      <p>{{ t('app.footerNote') }}</p>
    </div>
  </footer>
</template>

<style scoped>
.site {
  margin-top: var(--space-12);
  background: var(--surface);
  border-top: 1px solid var(--border-soft);
  color: var(--text-2);
  font-size: var(--fs-sm);
}
.footer-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-6);
  padding-block: var(--space-8) var(--space-6);
}
.footer-brand { max-width: 26rem; }
.footer-logo {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--text);
  font-weight: 700;
  font-size: var(--fs-base);
}
.footer-tagline { margin: var(--space-2) 0 0; }
.footer-nav ul { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-6); margin: 0; padding: 0; }
.footer-nav a {
  display: inline-flex;
  align-items: center;
  min-height: var(--target);
  color: var(--text-2);
  font-weight: 550;
  text-decoration: underline;
  text-decoration-color: var(--border);
  text-underline-offset: 0.2em;
}
.footer-nav a:hover { color: var(--primary); text-decoration-color: currentColor; }
.footer-base { padding-block: var(--space-4); border-top: 1px solid var(--border-soft); }
.footer-base p { margin: 0; }
/* Χώρος για την κάτω μπάρα στο κινητό/tablet ώστε να μη σκεπάζει το υποσέλιδο (WCAG 2.4.11). */
@media (max-width: 63.99rem) {
  .site { padding-bottom: calc(var(--tabbar-h) + env(safe-area-inset-bottom)); }
}
</style>
