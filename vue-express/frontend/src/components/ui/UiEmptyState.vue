<script setup>
// Κενή κατάσταση: εικονίδιο, μία πρόταση για το τι συμβαίνει και τι μπορεί να κάνει ο χρήστης.
import AppIcon from '@/components/AppIcon.vue';
defineProps({
  icon: { type: String, default: 'check-circle' },
  title: { type: String, required: true },
  text: { type: String, default: '' },
  tone: { type: String, default: 'neutral' }, // neutral | ok
});
</script>

<template>
  <div class="empty" :class="`empty-${tone}`">
    <span class="empty-icon"><AppIcon :name="icon" size="1.5rem" /></span>
    <div>
      <p class="empty-title">{{ title }}</p>
      <p v-if="text" class="empty-text">{{ text }}</p>
      <div v-if="$slots.default" class="empty-action"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  gap: var(--space-4);
  align-items: flex-start;
  padding: var(--space-5);
  border: 1px dashed var(--border-soft);
  border-radius: var(--radius-md);
  background: var(--surface);
}
.empty-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: var(--radius-md);
  background: var(--surface-2);
  color: var(--text-2);
}
.empty-ok .empty-icon { background: var(--ok-soft); color: var(--ok); }
.empty-title { margin: 0; font-weight: 600; }
.empty-text { margin: var(--space-1) 0 0; color: var(--text-2); font-size: var(--fs-base); }
.empty-action { margin-top: var(--space-3); }
</style>
