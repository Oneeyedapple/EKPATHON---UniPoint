<script setup>
// Οδηγός ανάγνωσης (οριζόντια λωρίδα) και μάσκα ανάγνωσης (σκιάζει ό,τι δεν διαβάζεις).
// Ακολουθούν το ποντίκι/δάχτυλο και, για πληκτρολόγιο, το στοιχείο που έχει την εστίαση.
// Μόνο οπτικά: aria-hidden, pointer-events: none.
import { onMounted, onBeforeUnmount, ref } from 'vue';
import { a11y } from '@/composables/useA11ySettings';

const y = ref(window.innerHeight / 3);
const BAND = 96; // ύψος «παραθύρου» της μάσκας σε px

const onMove = (e) => {
  const p = e.touches?.[0] ?? e;
  y.value = p.clientY;
};
const onFocus = (e) => {
  const r = e.target?.getBoundingClientRect?.();
  if (r && r.height) y.value = r.top + r.height / 2;
};

onMounted(() => {
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('touchmove', onMove, { passive: true });
  document.addEventListener('focusin', onFocus);
});
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onMove);
  window.removeEventListener('touchmove', onMove);
  document.removeEventListener('focusin', onFocus);
});
</script>

<template>
  <div aria-hidden="true">
    <div v-if="a11y.readingGuide" class="reading-guide" data-testid="reading-guide" :style="{ top: `${y + 14}px` }" />
    <template v-if="a11y.readingMask">
      <div class="reading-mask top" data-testid="reading-mask" :style="{ height: `${Math.max(0, y - BAND / 2)}px` }" />
      <div class="reading-mask bottom" :style="{ top: `${y + BAND / 2}px` }" />
    </template>
  </div>
</template>
