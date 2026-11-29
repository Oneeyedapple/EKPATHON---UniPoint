<script setup>
// «Tab σε όλο το κείμενο»: κάθε κομμάτι κειμένου της σελίδας (τίτλοι, παράγραφοι, στοιχεία λίστας,
// κελιά πινάκων, ετικέτες, σήματα κατάστασης, αριθμοί) γίνεται στάση του Tab, με ορατή εστίαση.
// Μαζί με την «Ανάγνωση κατά την εστίαση» διαβάζεται φωναχτά ό,τι εστιάζεται.
//
// Γιατί είναι ρύθμιση και όχι μόνιμο: κατά τις WCAG 2.2 / EN 301 549 (Ν. 4591/2019) το Tab πρέπει να
// σταματά στα στοιχεία που κάνουν κάτι, και οι αναγνώστες οθόνης (NVDA, JAWS, VoiceOver, TalkBack)
// διαβάζουν το κείμενο με τα δικά τους πλήκτρα. Για όσους ΔΕΝ έχουν αναγνώστη οθόνης, εδώ υπάρχει
// αυτή η λειτουργία: ενεργοποιείται από το πρώτο Tab της σελίδας ή από το πάνελ (Alt + A).
//
// Κανόνες: ένα στοιχείο ανά κομμάτι κειμένου (το πρώτο που έχει δικό του κείμενο, όχι και τα παιδιά του).
// Δεν αγγίζει ό,τι είναι ήδη εστιάσιμο (σύνδεσμοι, κουμπιά, πεδία) ούτε το κείμενο μέσα σε αυτά,
// ούτε κρυφά στοιχεία (κλειστά «Συχνές ερωτήσεις», sr-only, aria-hidden), ούτε τον χάρτη. Μέσα στο πάνελ προσβασιμότητας ισχύει κι εκεί, όταν είναι ανοιχτό.
import { onBeforeUnmount, onMounted } from 'vue';

const MARK = 'data-tabtext';
const PREV = 'data-tabtext-prev'; // π.χ. τίτλοι με tabindex="-1" (στόχος εστίασης στην αλλαγή σελίδας)
const INTERACTIVE =
  'a[href], button, input, select, textarea, summary, iframe, video, audio, [contenteditable=""], [contenteditable="true"], ' +
  '[role="button"], [role="link"], [role="combobox"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], ' +
  '[role="radio"], [role="menuitem"], [role="slider"], [tabindex]:not([tabindex="-1"]):not([' + MARK + '])';
const SKIP =
  '[aria-hidden="true"], [inert], [hidden], .sr-only, .skip-link, .hp, .leaflet-container, ' +
  '[role="listbox"], svg, script, style, noscript, template';
const TEXT_TAGS = new Set([
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'LI', 'DT', 'DD', 'TD', 'TH', 'CAPTION', 'LEGEND', 'LABEL', 'FIGCAPTION',
  'BLOCKQUOTE', 'SPAN', 'STRONG', 'EM', 'B', 'I', 'SMALL', 'TIME', 'DIV', 'ABBR', 'CODE', 'MARK', 'ADDRESS',
]);

// «Μονάδα» ανάγνωσης: ένα block (π.χ. <p>, <li>) που έχει μόνο inline περιεχόμενο και κανένα εστιάσιμο μέσα του
// διαβάζεται ΟΛΟ μαζί («3 Ανοιχτά προβλήματα»), όχι κομμάτι-κομμάτι.
const BLOCK_TAGS = new Set(['SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'LI', 'DT', 'DD', 'TD', 'TH', 'CAPTION', 'LEGEND', 'LABEL', 'FIGCAPTION', 'BLOCKQUOTE', 'DIV', 'ADDRESS']);
const INLINE_TAGS = new Set(['SPAN', 'STRONG', 'EM', 'B', 'I', 'SMALL', 'TIME', 'ABBR', 'CODE', 'MARK', 'BR', 'IMG', 'SUB', 'SUP', 'svg']);
const inlineOnly = (el) => [...el.children].every((c) => INLINE_TAGS.has(c.tagName)) && !el.querySelector(INTERACTIVE);
const hasText = (el) => /\S/.test(el.textContent);
const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && /\S/.test(n.nodeValue));
const visible = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

function collect(root) {
  const out = new Set();
  const visit = (el) => {
    if (el.matches(SKIP) || el.matches(INTERACTIVE)) return;
    // Ετικέτα που ΠΕΡΙΕΧΕΙ πεδίο (π.χ. κάρτα επιλογής): το πεδίο διαβάζει ήδη το κείμενό της.
    if (el.tagName === 'LABEL' && el.querySelector('input, select, textarea')) return;
    // Ζεύγος «όρος: τιμή» (<div> μέσα σε <dl>): μία στάση, «Σημεία 17», όχι σκέτο «17».
    const pair = el.tagName === 'DIV' && el.parentElement?.tagName === 'DL' && !el.querySelector(INTERACTIVE) && hasText(el);
    const unit = pair || (BLOCK_TAGS.has(el.tagName) && hasText(el) && inlineOnly(el)) || (TEXT_TAGS.has(el.tagName) && hasOwnText(el));
    if (unit && visible(el)) {
      out.add(el);
      return;
    }
    for (const c of el.children) visit(c);
  };
  visit(root);
  return out;
}

function unmark(el) {
  el.removeAttribute(MARK);
  if (el.hasAttribute(PREV)) {
    el.setAttribute('tabindex', el.getAttribute(PREV));
    el.removeAttribute(PREV);
  } else el.removeAttribute('tabindex');
}

let frame = 0;
function scan() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const want = collect(document.body);
    for (const el of document.querySelectorAll(`[${MARK}]`)) if (!want.has(el)) unmark(el);
    for (const el of want) {
      if (!el.hasAttribute(MARK)) {
        if (el.hasAttribute('tabindex')) el.setAttribute(PREV, el.getAttribute('tabindex'));
        el.setAttribute(MARK, '');
        el.setAttribute('tabindex', '0');
      }
    }
  });
}

let observer = null;
onMounted(() => {
  scan();
  // Νέες σελίδες, φίλτρα, ανοιχτές «Συχνές ερωτήσεις», ζωντανές ενημερώσεις.
  observer = new MutationObserver(scan);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['open', 'hidden', 'aria-hidden', 'aria-expanded', 'style'],
  });
});

onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
  for (const el of document.querySelectorAll(`[${MARK}]`)) unmark(el);
});
</script>

<template>
  <span hidden />
</template>
