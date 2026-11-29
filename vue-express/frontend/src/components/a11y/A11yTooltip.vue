<script setup>
// Tooltips: δείχνει το όνομα (ετικέτα/alt/aria-label) του στοιχείου κάτω από το ποντίκι ή με εστίαση.
// Βοηθά όταν ένα εικονίδιο ή ένα κομμένο κείμενο δεν είναι αρκετά σαφές. Μόνο οπτικό (aria-hidden),
// γιατί ο αναγνώστης οθόνης διαβάζει ήδη το ίδιο όνομα. Esc το κρύβει (WCAG 1.4.13).
import { onMounted, onBeforeUnmount, ref } from 'vue';

const tip = ref(null); // { text, x, y }
const SEL = 'a, button, input, select, textarea, summary, [role="button"], [role="img"], img, [aria-label], [title]';

function nameOf(el) {
  const id = el.getAttribute('id');
  const label = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`)?.innerText : '';
  return (
    el.getAttribute('aria-label') ||
    el.getAttribute('alt') ||
    el.closest('label')?.innerText ||
    label ||
    el.getAttribute('title') ||
    el.innerText ||
    el.value ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

function show(e) {
  const el = e.target?.closest?.(SEL);
  if (!el || el.closest('.a11y-dialog')) return (tip.value = null);
  const text = nameOf(el);
  if (!text) return (tip.value = null);
  const r = el.getBoundingClientRect();
  const below = r.bottom + 8 + 48 < window.innerHeight;
  tip.value = {
    text,
    x: Math.min(Math.max(8, r.left), window.innerWidth - 300),
    y: below ? r.bottom + 8 : Math.max(8, r.top - 48),
  };
}
const hide = () => (tip.value = null);
const onKey = (e) => e.key === 'Escape' && hide();

onMounted(() => {
  document.addEventListener('mouseover', show);
  document.addEventListener('focusin', show);
  document.addEventListener('keydown', onKey);
  window.addEventListener('scroll', hide, { passive: true });
});
onBeforeUnmount(() => {
  document.removeEventListener('mouseover', show);
  document.removeEventListener('focusin', show);
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('scroll', hide);
});
</script>

<template>
  <div v-if="tip" class="a11y-tooltip" aria-hidden="true" data-testid="a11y-tooltip" :style="{ left: `${tip.x}px`, top: `${tip.y}px` }">
    {{ tip.text }}
  </div>
</template>
