<script setup>
// «Αναγνώστης οθόνης» (όπως του UserWay): διαβάζει φωναχτά το στοιχείο που εστιάζεις με Tab
// ή που πατάς/αγγίζεις. Δεν αντικαθιστά τα NVDA/VoiceOver/TalkBack· βοηθά όσους δεν τα έχουν.
import { onMounted, onBeforeUnmount } from 'vue';
import { t } from '@/i18n';
import { speak } from '@/composables/useSpeech';

const ROLE = {
  A: () => t('a11y.sr.link'),
  BUTTON: () => t('a11y.sr.button'),
  SELECT: () => t('a11y.sr.select'),
  TEXTAREA: () => t('a11y.sr.field'),
  INPUT: () => t('a11y.sr.field'),
  H1: () => t('a11y.sr.heading'),
  H2: () => t('a11y.sr.heading'),
  H3: () => t('a11y.sr.heading'),
};

// Κελί πίνακα: διαβάζεται μαζί με τις επικεφαλίδες του («ΕΚΠΑ, Σημεία: 17»), όχι σκέτος αριθμός.
function cellContext(el) {
  const row = el.closest('tr');
  const table = el.closest('table');
  if (!row || !table) return '';
  const idx = [...row.children].indexOf(el);
  const colHead = table.querySelector('thead tr')?.children[idx]?.innerText?.replace(/[▲▼↕]/g, '').trim() ?? '';
  const rowHead = el.tagName === 'TD' ? row.querySelector('th[scope="row"]')?.innerText?.split('\n')[0]?.trim() ?? '' : '';
  return [rowHead, colHead].filter(Boolean).join(', ');
}

function describe(el) {
  if (!el || el === document.body) return '';
  // Τιμή λίστας ορισμών χωρίς τον όρο της: «Σημεία: 17».
  if (el.tagName === 'DD') {
    let dt = el.previousElementSibling;
    while (dt && dt.tagName !== 'DT') dt = dt.previousElementSibling;
    const v = el.innerText.replace(/\s+/g, ' ').trim();
    return dt ? `${dt.innerText.trim()}: ${v}` : v;
  }
  if (el.tagName === 'TD') {
    const ctx = cellContext(el);
    const v = el.innerText.replace(/\s+/g, ' ').trim();
    return ctx ? `${ctx}: ${v}` : v;
  }
  const id = el.getAttribute?.('id');
  const label = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`)?.innerText : '';
  let name = el.getAttribute?.('aria-label') || el.closest?.('label')?.innerText || label || el.getAttribute?.('alt') || el.innerText || '';
  name = name.replace(/\s+/g, ' ').trim().slice(0, 400);
  let role = ROLE[el.tagName]?.() ?? '';
  if (el.tagName === 'INPUT' && (el.type === 'radio' || el.type === 'checkbox')) {
    role = `${el.type === 'radio' ? t('a11y.sr.radio') : t('a11y.sr.checkbox')}, ${el.checked ? t('a11y.sr.checked') : t('a11y.sr.notChecked')}`;
  }
  if (el.getAttribute?.('aria-current') === 'page') role += `, ${t('a11y.sr.current')}`;
  return [name, role].filter(Boolean).join(', ');
}

const onFocus = (e) => speak(describe(e.target));
const onClick = (e) => {
  const el = e.target.closest('a, button, input, select, textarea, label, summary') ?? e.target.closest('p, li, h1, h2, h3, td, th, dd');
  if (el && !el.matches(':focus')) speak(describe(el));
};

onMounted(() => {
  document.addEventListener('focusin', onFocus);
  document.addEventListener('click', onClick);
});
onBeforeUnmount(() => {
  document.removeEventListener('focusin', onFocus);
  document.removeEventListener('click', onClick);
});
</script>

<template>
  <span hidden />
</template>
