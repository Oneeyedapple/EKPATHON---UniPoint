<script setup>
// Κάρτα: επιφάνεια με λεπτό περίγραμμα και ήπια σκιά. `as` για σωστή σημασιολογία (li, article, section).
defineProps({
  as: { type: String, default: 'div' },
  padding: { type: String, default: 'md' }, // none | sm | md | lg
});
</script>

<template>
  <component :is="as" class="ui-card" :class="`pad-${padding}`">
    <slot />
  </component>
</template>

<style scoped>
.ui-card {
  background: var(--surface);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-sm);
}
.pad-none { padding: 0; }
.pad-sm { padding: var(--space-3) var(--space-4); }
.pad-md { padding: var(--space-5); }
.pad-lg { padding: var(--space-6); }
@media (min-width: 48rem) {
  .pad-lg { padding: var(--space-8); }
}
</style>
