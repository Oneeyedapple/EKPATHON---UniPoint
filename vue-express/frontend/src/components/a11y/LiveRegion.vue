<script setup>
// Μία κοινή περιοχή aria-live για όλη την εφαρμογή. assertive μόνο για σφάλματα που εμποδίζουν.
import { live } from '@/composables/core';
</script>

<template>
  <div class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ live.polite }}</div>
  <div class="sr-only" role="alert" aria-live="assertive" aria-atomic="true">{{ live.assertive }}</div>
</template>
