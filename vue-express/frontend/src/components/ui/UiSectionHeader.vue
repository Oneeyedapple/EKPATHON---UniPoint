<script setup>
// Επικεφαλίδα ενότητας: τίτλος (σωστό επίπεδο h2/h3) με την ενέργεια (π.χ. «Δείτε όλα») στην
// ΙΔΙΑ γραμμή και κεντραρισμένη κάθετα με τον τίτλο· η περιγραφή από κάτω, σε όλο το πλάτος.
// Στα στενά πλάτη η ενέργεια πηγαίνει κάτω από την περιγραφή (σειρά ανάγνωσης = σειρά εστίασης).
defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  level: { type: Number, default: 2 },
});
</script>

<template>
  <div class="section-header" :class="{ 'has-action': $slots.action }">
    <component :is="`h${level}`" :id="id" class="section-title">{{ title }}</component>
    <p v-if="description" class="section-desc">{{ description }}</p>
    <div v-if="$slots.action" class="section-action"><slot name="action" /></div>
  </div>
</template>

<style scoped>
.section-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-1) var(--space-6);
  margin-bottom: var(--space-6);
}
.section-title { margin: 0; font-size: clamp(1.5rem, 1.3rem + 0.6vw, 1.875rem); font-weight: 700; letter-spacing: -0.02em; line-height: 1.2; }
.section-desc { margin: 0; max-width: 44rem; color: var(--text-2); font-size: var(--fs-base); }
.section-action { margin-top: var(--space-2); }

@media (min-width: 40rem) {
  .section-header.has-action { grid-template-columns: minmax(0, 1fr) auto; }
  .has-action .section-title { grid-column: 1; grid-row: 1; align-self: center; }
  .has-action .section-desc { grid-column: 1; grid-row: 2; }
  .has-action .section-action { grid-column: 2; grid-row: 1; align-self: center; margin-top: 0; }
}
</style>
