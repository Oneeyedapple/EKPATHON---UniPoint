<script setup>
// Πάνω μπάρα: UniPoint (σύνδεσμος στην αρχική), «Προσβασιμότητα», ΕΛ/EN.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { t, locale, lp } from '@/i18n';
import AppIcon from '@/components/AppIcon.vue';

defineEmits(['open-a11y']);
const route = useRoute();

// Ίδια σελίδα στην άλλη γλώσσα.
const otherLangPath = computed(() => {
  const p = route.fullPath;
  if (locale.value === 'en') return p.replace(/^\/en(?=\/|$|\?)/, '') || '/';
  return `/en${p === '/' ? '' : p}`;
});
</script>

<template>
  <header class="topbar">
    <!-- Σειρά εστίασης (προδιαγραφή): «Μετάβαση στο περιεχόμενο» → «Προσβασιμότητα» → υπόλοιπα. -->
    <div class="topbar-inner">
      <div class="row">
        <button type="button" class="btn btn-small" @click="$emit('open-a11y', $event)">
          <AppIcon name="access" />{{ t('a11y.button') }}
        </button>
        <!-- Το ορατό κείμενο είναι και το προσβάσιμο όνομα (WCAG 2.5.3). -->
        <RouterLink :to="lp('/')" class="brand">UniPoint</RouterLink>
      </div>
      <RouterLink :to="otherLangPath" class="btn btn-small lang" :lang="locale === 'en' ? 'el' : 'en'" :hreflang="locale === 'en' ? 'el' : 'en'">
        <AppIcon name="globe" />{{ t('app.switchTo') }}
      </RouterLink>
    </div>
  </header>
</template>

<style scoped>
.topbar { border-bottom: 1px solid var(--border-soft); background: var(--surface); }
.topbar-inner { max-width: 72rem; margin: 0 auto; padding: 0.5rem 1rem; display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.brand { display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 800; font-size: 1.15rem; color: var(--text); text-decoration: none; min-height: 2.75rem; }
.brand::before { content: 'U'; display: inline-grid; place-items: center; width: 2rem; height: 2rem; border-radius: 50%; background: var(--primary); color: var(--primary-text); font-weight: 800; }
.logo { display: inline-grid; place-items: center; width: 2rem; height: 2rem; border-radius: 50%; background: var(--primary); color: var(--primary-text); font-weight: 800; }
</style>
