<script setup>
// «ΕΚΠΑ › Τμ. Πληροφορικής › Ισόγειο». Το τελευταίο στοιχείο είναι η τρέχουσα σελίδα.
import { t } from '@/i18n';
defineProps({ items: { type: Array, required: true } }); // [{ label, to? }]
</script>

<template>
  <nav :aria-label="t('nav.breadcrumbs')" class="crumbs">
    <ol>
      <li v-for="(it, i) in items" :key="i">
        <RouterLink v-if="it.to && i < items.length - 1" :to="it.to">{{ it.label }}</RouterLink>
        <span v-else :aria-current="i === items.length - 1 ? 'page' : undefined">{{ it.label }}</span>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.crumbs ol { list-style: none; padding: 0; margin: 0 0 0.75rem; display: flex; flex-wrap: wrap; gap: 0.25rem; font-size: 0.95rem; }
.crumbs li + li::before { content: '›'; margin: 0 0.35rem; color: var(--text-2); }
.crumbs a { display: inline-block; padding: 0.4rem 0; }
.crumbs span { display: inline-block; padding: 0.4rem 0; color: var(--text-2); }
</style>
