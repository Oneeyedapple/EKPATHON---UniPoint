<script setup>
// Κουμπί του design system. Ένα component για τρεις περιπτώσεις:
//   to   → RouterLink (πλοήγηση μέσα στην εφαρμογή)
//   href → <a> (tel:, mailto:, εξωτερικό)
//   αλλιώς <button>
// Στόχος αφής ≥ 44 px σε όλα τα μεγέθη. Τα εικονίδια είναι διακοσμητικά· το κείμενο είναι το όνομα.
import { computed } from 'vue';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({
  variant: { type: String, default: 'secondary' }, // primary | secondary | ghost | danger
  size: { type: String, default: 'md' }, // sm | md | lg
  block: Boolean,
  to: { type: [String, Object], default: null },
  href: { type: String, default: null },
  type: { type: String, default: 'button' },
  icon: { type: String, default: null },
  iconEnd: { type: String, default: null },
  disabled: Boolean,
});

const classes = computed(() => [
  'btn',
  props.variant !== 'secondary' && `btn-${props.variant}`,
  props.size === 'lg' && 'btn-big',
  props.size === 'sm' && 'btn-small',
  props.block && 'btn-block',
]);
</script>

<template>
  <RouterLink v-if="to" :to="to" :class="classes">
    <AppIcon v-if="icon" :name="icon" size="1.15em" />
    <slot />
    <AppIcon v-if="iconEnd" :name="iconEnd" size="1.15em" />
  </RouterLink>
  <a v-else-if="href" :href="href" :class="classes">
    <AppIcon v-if="icon" :name="icon" size="1.15em" />
    <slot />
    <AppIcon v-if="iconEnd" :name="iconEnd" size="1.15em" />
  </a>
  <button v-else :type="type" :class="classes" :disabled="disabled">
    <AppIcon v-if="icon" :name="icon" size="1.15em" />
    <slot />
    <AppIcon v-if="iconEnd" :name="iconEnd" size="1.15em" />
  </button>
</template>
