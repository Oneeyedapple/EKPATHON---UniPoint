<script setup>
// Θέση-κράτησης όσο φορτώνει το περιεχόμενο, στο σχήμα του. Κρυφό από αναγνώστες οθόνης:
// η φόρτωση ανακοινώνεται μία φορά από την κοινή περιοχή aria-live («Φόρτωση…»).
defineProps({
  width: { type: String, default: '100%' },
  height: { type: String, default: '1em' },
  radius: { type: String, default: null },
});
</script>

<template>
  <span class="skeleton" aria-hidden="true" :style="{ width, height, borderRadius: radius || undefined }" />
</template>
