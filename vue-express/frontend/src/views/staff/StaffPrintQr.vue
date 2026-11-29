<script setup>
// Σελίδα εκτύπωσης QR (A5, μεγάλο, με τον κωδικό σημείου σε κείμενο από κάτω).
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { get } from '@/api/client';
import { t } from '@/i18n';
import { usePageTitle } from '@/composables/core';

const route = useRoute();
const svg = ref('');
const err = ref(null);
usePageTitle(() => `${t('staff.printQr')} ${route.params.code}`);
onMounted(async () => {
  try {
    svg.value = await get(`/staff/places/${route.params.code}/qr.svg`);
  } catch (e) {
    err.value = e;
  }
});
</script>

<template>
  <h1 class="no-print">{{ t('staff.printQr') }}: {{ route.params.code }}</h1>
  <p v-if="err" class="callout-danger">{{ t(err.code) }}</p>
  <template v-else>
    <button type="button" class="btn btn-primary no-print" onclick="window.print()">{{ t('staff.printQr') }}</button>
    <!-- eslint-disable-next-line vue/no-v-html -->
    <div class="sheet" role="img" :aria-label="`QR ${route.params.code}`" v-html="svg" />
  </template>
</template>

<style scoped>
.sheet { max-width: 26rem; margin: 1rem 0; background: #fff; padding: 1rem; border-radius: 0.5rem; }
.sheet :deep(svg) { width: 100%; height: auto; display: block; }
@media print {
  @page { size: A5 portrait; margin: 12mm; }
  .sheet { max-width: none; width: 100%; padding: 0; margin: 0; }
}
</style>
