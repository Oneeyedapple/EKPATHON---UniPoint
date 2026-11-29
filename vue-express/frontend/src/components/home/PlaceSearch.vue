<script setup>
// Αναζήτηση σημείου με ζωντανές προτάσεις (ARIA 1.2 combobox, μοτίβο «list autocomplete»).
//  · Γράφετε 2+ χαρακτήρες → μετά από 250 ms ζητάμε GET /api/places?q= (το ίδιο endpoint με πριν).
//  · ↓/↑ μετακινούν την επιλογή, Enter ανοίγει το σημείο, Esc κλείνει τη λίστα (δεύτερο Esc: καθαρίζει).
//  · Enter χωρίς επιλογή υποβάλλει τη φόρμα: ο γονέας δείχνει όλα τα αποτελέσματα (όπως πριν).
// Η εστίαση μένει πάντα στο πεδίο· η τρέχουσα πρόταση δηλώνεται με aria-activedescendant.
import { computed, onBeforeUnmount, ref } from 'vue';
import { useRouter } from 'vue-router';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { announce } from '@/composables/core';
import StatusBadge from '@/components/status/StatusBadge.vue';
import AppIcon from '@/components/AppIcon.vue';

const MIN_CHARS = 2;
const MAX_SUGGESTIONS = 6;
const DEBOUNCE_MS = 250;

const props = defineProps({ busy: { type: Boolean, default: false } });
const emit = defineEmits(['search']);
const q = defineModel({ type: String, default: '' });

const router = useRouter();
const suggestions = ref([]);
const open = ref(false);
const active = ref(-1);
const loading = ref(false);
const noMatch = ref(false);
let timer = null;
let token = 0;

const ids = { input: 'place-search', hint: 'place-search-hint', list: 'place-search-listbox' };
const optionId = (i) => `place-search-opt-${i}`;
const activeId = computed(() => (open.value && active.value >= 0 ? optionId(active.value) : undefined));
const expanded = computed(() => open.value && suggestions.value.length > 0);

function close() {
  open.value = false;
  active.value = -1;
}

async function fetchSuggestions(text) {
  const mine = ++token;
  loading.value = true;
  try {
    const rows = await get('/places', { q: text });
    if (mine !== token) return; // έφτασε απάντηση για παλιότερο κείμενο
    suggestions.value = rows.slice(0, MAX_SUGGESTIONS);
    noMatch.value = rows.length === 0;
    open.value = true;
    active.value = -1;
    announce(noMatch.value ? t('home.noResults') : t('home.suggestions', { n: suggestions.value.length }));
  } catch (err) {
    if (mine === token) {
      close();
      announce(t(err.code), 'assertive');
    }
  } finally {
    if (mine === token) loading.value = false;
  }
}

function onInput() {
  clearTimeout(timer);
  const text = q.value.trim();
  if (text.length < MIN_CHARS) {
    token++;
    suggestions.value = [];
    noMatch.value = false;
    loading.value = false;
    close();
    return;
  }
  timer = setTimeout(() => fetchSuggestions(text), DEBOUNCE_MS);
}

function go(place) {
  close();
  router.push(lp(`/p/${place.code}`));
}

function onKeydown(e) {
  const n = suggestions.value.length;
  if (e.key === 'ArrowDown') {
    if (!n) return;
    e.preventDefault();
    if (!open.value) open.value = true;
    active.value = (active.value + 1) % n;
  } else if (e.key === 'ArrowUp') {
    if (!n) return;
    e.preventDefault();
    if (!open.value) open.value = true;
    active.value = active.value <= 0 ? n - 1 : active.value - 1;
  } else if (e.key === 'Enter') {
    if (open.value && active.value >= 0) {
      e.preventDefault();
      go(suggestions.value[active.value]);
    }
  } else if (e.key === 'Escape') {
    if (open.value) {
      e.preventDefault();
      close();
    } else if (q.value) {
      e.preventDefault();
      q.value = '';
      onInput();
    }
  } else if (e.key === 'Tab') {
    close();
  }
}

function onSubmit() {
  clearTimeout(timer);
  token++;
  loading.value = false;
  close();
  emit('search', q.value.trim());
}

// Τονίζουμε τα κομμάτια του ονόματος που ταιριάζουν, χωρίς να μετράνε τόνοι και κεφαλαία.
const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function parts(name) {
  const words = fold(q.value.trim()).split(/\s+/).filter((w) => w.length >= MIN_CHARS);
  const folded = fold(name);
  if (!words.length || folded.length !== name.length) return [{ text: name, hit: false }];
  const hit = new Array(name.length).fill(false);
  for (const w of words) {
    let i = folded.indexOf(w);
    while (i !== -1) {
      hit.fill(true, i, i + w.length);
      i = folded.indexOf(w, i + w.length);
    }
  }
  const out = [];
  for (let i = 0; i < name.length; i++) {
    const last = out[out.length - 1];
    if (last && last.hit === hit[i]) last.text += name[i];
    else out.push({ text: name[i], hit: hit[i] });
  }
  return out;
}

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <form role="search" class="place-search" @submit.prevent="onSubmit">
    <label :for="ids.input" class="ps-label sr-only">{{ t('home.searchLabel') }}</label>
    <span :id="ids.hint" class="ps-hint sr-only">{{ t('home.searchHint') }}</span>

    <div class="ps-box" :class="{ 'is-open': open && (suggestions.length || noMatch) }">
      <div class="ps-field">
        <AppIcon name="search" size="1.375rem" class="ps-icon" />
        <input
          :id="ids.input"
          v-model="q"
          type="text"
          role="combobox"
          inputmode="search"
          enterkeyhint="search"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          :placeholder="t('home.searchPlaceholder')"
          :aria-describedby="ids.hint"
          aria-autocomplete="list"
          :aria-expanded="expanded ? 'true' : 'false'"
          :aria-controls="ids.list"
          :aria-activedescendant="activeId"
          :aria-busy="loading ? 'true' : 'false'"
          @input="onInput"
          @keydown="onKeydown"
          @blur="close"
          @focus="q.trim().length >= MIN_CHARS && suggestions.length && (open = true)"
        />
        <span v-if="loading" class="ps-spinner" aria-hidden="true"></span>
        <button type="submit" class="btn btn-primary ps-submit" :disabled="props.busy">
          <span class="ps-submit-label">{{ t('common.search') }}</span>
          <AppIcon name="arrow-right" size="1.25rem" class="ps-submit-icon" />
        </button>
      </div>

      <!-- Η λίστα υπάρχει πάντα στο DOM (στόχος του aria-controls)· κρύβεται όταν δεν έχει προτάσεις. -->
      <ul v-show="expanded" :id="ids.list" role="listbox" class="ps-list" :aria-label="t('home.suggestionsLabel')">
        <li
          v-for="(p, i) in suggestions"
          :id="optionId(i)"
          :key="p.code"
          role="option"
          :aria-selected="i === active ? 'true' : 'false'"
          class="ps-option"
          @mousedown.prevent
          @click="go(p)"
          @mousemove="active = i"
        >
          <span class="ps-type" aria-hidden="true"><AppIcon :name="p.type" size="1.25rem" /></span>
          <span class="ps-text">
            <span class="ps-name"><template v-for="(part, k) in parts(pick(p.name))" :key="k"><mark v-if="part.hit">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></span>
            <span class="ps-meta">{{ pick(p.institution.short) }} · {{ pick(p.building.name) }}<template v-if="p.floor"> · {{ pick(p.floor.name) }}</template><template v-if="p.hint"> · {{ pick(p.hint) }}</template></span>
          </span>
          <StatusBadge :level="p.level" class="ps-badge" />
        </li>
      </ul>
      <p v-if="open && noMatch" class="ps-empty">{{ t('home.noResults') }}</p>
    </div>
  </form>
</template>

<style scoped>
/* Αναζήτηση σαν «command palette», σε φωτεινό φόντο: λευκό πεδίο με απαλή εσωτερική σκιά,
   ενσωματωμένο κουμπί, placeholder slate-500 (4,76:1). */
.place-search { position: relative; margin: 0; }
.ps-box {
  position: relative;
  border: 1px solid var(--border); /* ≥ 3:1 όριο πεδίου (WCAG 1.4.11) */
  border-radius: 1rem;
  background: var(--surface);
  box-shadow:
    inset 0 1px 2px rgb(15 23 42 / 0.06),
    0 1px 2px rgb(15 23 42 / 0.04),
    0 12px 32px -16px rgb(15 23 42 / 0.18);
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}
.ps-box:hover { border-color: var(--text); }
.ps-field { display: flex; align-items: center; gap: var(--space-3); min-height: 3.75rem; padding: 0.4375rem 0.4375rem 0.4375rem var(--space-4); }
.ps-icon { flex: none; color: var(--slate-500); }
.ps-field input {
  flex: 1 1 auto;
  align-self: stretch;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: var(--fs-md);
  line-height: 1;
}
.ps-field input::placeholder { color: var(--slate-500); opacity: 1; }
.ps-field input:focus { outline: none; }
.ps-box:has(input:focus-visible) { border-color: var(--primary); outline: 3px solid var(--focus); outline-offset: 2px; }
.ps-submit {
  flex: none;
  align-self: stretch;
  min-height: 0;
  padding-inline: var(--space-5);
  border: 0;
  border-radius: 0.625rem;
  background: var(--primary);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.18), 0 1px 2px rgb(15 23 42 / 0.2);
  color: var(--primary-text);
  font-weight: 600;
}
.ps-submit:hover:not(:disabled) { background: var(--primary-hover); color: var(--primary-text); }
.ps-submit-icon { display: none; }

.ps-spinner {
  flex: none;
  width: 1rem;
  height: 1rem;
  border: 2px solid var(--border-soft);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: ps-spin 0.8s linear infinite;
}
@keyframes ps-spin { to { transform: rotate(360deg); } }

.ps-list, .ps-empty { margin: 0; border-top: 1px solid var(--border-soft); }
.ps-list { list-style: none; padding: var(--space-2); max-height: min(26rem, 60vh); overflow-y: auto; }
.ps-option {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: 0.625rem;
  color: var(--text);
  cursor: pointer;
}
.ps-option[aria-selected='true'] { background: var(--tint-blue); box-shadow: inset 3px 0 0 var(--primary); }
.ps-type {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.625rem;
  background: var(--surface-2);
  color: var(--primary);
}
.ps-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 0.125rem; }
.ps-name { font-weight: 600; }
.ps-name mark { background: none; color: inherit; font-weight: 800; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 0.18em; text-decoration-color: var(--primary); }
.ps-meta { color: var(--text-2); font-size: var(--fs-xs); }
.ps-badge { flex: none; font-size: var(--fs-xs); }
.ps-empty { padding: var(--space-4); color: var(--text-2); font-size: var(--fs-sm); }

@media (max-width: 35.99rem) {
  .ps-field { padding-left: var(--space-3); gap: var(--space-2); }
  .ps-submit { padding-inline: var(--space-3); }
  .ps-submit-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .ps-submit-icon { display: inline-block; }
  .ps-option { display: grid; grid-template-columns: 2.25rem minmax(0, 1fr); align-items: start; row-gap: var(--space-2); }
  .ps-badge { grid-column: 2; justify-self: start; }
}
:root[data-text='175'] .ps-field,
:root[data-text='200'] .ps-field { flex-wrap: wrap; }
:root[data-text='175'] .ps-submit,
:root[data-text='200'] .ps-submit { flex: 1 1 100%; min-height: var(--target); }

:root[data-theme='dark'] .ps-field input::placeholder { color: var(--text-2); }
:root[data-theme='contrast'] .ps-box { background: #000; border: 2px solid #fff; box-shadow: none; }
:root[data-theme='contrast'] .ps-option[aria-selected='true'] { outline: 2px solid #ff0; }
@media (forced-colors: active) {
  .ps-box { border: 1px solid CanvasText; }
  .ps-option[aria-selected='true'] { outline: 2px solid Highlight; }
}
</style>
