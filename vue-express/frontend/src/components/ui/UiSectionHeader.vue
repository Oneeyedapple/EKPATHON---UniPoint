<script setup>
// Επικεφαλίδα ενότητας: τίτλος (σωστό επίπεδο h2/h3), προαιρετική περιγραφή, και ενέργεια δεξιά
// (π.χ. «Δείτε όλα»). Το id δένει την ενότητα με aria-labelledby.
defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  level: { type: Number, default: 2 },
});
</script>

<template>
  <div class="section-header">
    <div class="section-text">
      <component :is="`h${level}`" :id="id" class="section-title">{{ title }}</component>
      <p v-if="description" class="section-desc">{{ description }}</p>
    </div>
    <div v-if="$slots.action" class="section-action"><slot name="action" /></div>
  </div>
</template>

<style scoped>
.section-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-2) var(--space-6);
  margin-bottom: var(--space-5);
}
.section-text { max-width: 44rem; }
.section-title { margin: 0; font-size: var(--fs-xl); }
.section-desc { margin: var(--space-1) 0 0; color: var(--text-2); font-size: var(--fs-base); }
.section-action { flex: 0 1 auto; min-width: 0; max-width: 100%; }
</style>
