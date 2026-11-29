<script setup>
// Λίστα επιλογής με δική μας εμφάνιση, στη θέση του <select> του browser.
// Μοτίβο ARIA «select-only combobox» (WAI-ARIA APG), ώστε να μένει πλήρως προσβάσιμη:
//  · Κλειστή: ↓ ↑ Enter Space Alt+↓ ανοίγουν· Home/End ανοίγουν στην πρώτη/τελευταία·
//    γράμματα κάνουν αναζήτηση με την αρχή της λέξης.
//  · Ανοιχτή: ↓ ↑ Home End PageUp PageDown μετακινούν· Enter/Space/Alt+↑ επιλέγουν και κλείνουν·
//    Esc κλείνει χωρίς αλλαγή· Tab επιλέγει και προχωρά.
// Η εστίαση μένει πάντα στο κουμπί· η τρέχουσα επιλογή δηλώνεται με aria-activedescendant.
//
// Χρήση:  <UiSelect id="f-inst" :label="t('filters.institution')" v-model="x" :options="[{ value, label }]" />
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({
  id: { type: String, required: true },
  label: { type: String, required: true },
  // [{ value, label, disabled? }]
  options: { type: Array, required: true },
  placeholder: { type: String, default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
});
const model = defineModel({ default: '' });

const open = ref(false);
const active = ref(-1);
const up = ref(false);
const button = ref(null);
const list = ref(null);
const labelId = `${props.id}-label`;
const listId = `${props.id}-listbox`;
const optId = (i) => `${props.id}-opt-${i}`;

const selectedIndex = computed(() => props.options.findIndex((o) => Object.is(o.value, model.value) || o.value === model.value));
const selected = computed(() => props.options[selectedIndex.value]);
const shownLabel = computed(() => (selected.value && !selected.value.disabled ? selected.value.label : props.placeholder || selected.value?.label || '—'));
const isPlaceholder = computed(() => !selected.value || selected.value.disabled);
const enabled = (i) => i >= 0 && i < props.options.length && !props.options[i].disabled;

function step(from, dir) {
  let i = from;
  for (let n = 0; n < props.options.length; n++) {
    i += dir;
    if (i < 0 || i >= props.options.length) return from;
    if (enabled(i)) return i;
  }
  return from;
}
const first = () => step(-1, 1);
const last = () => step(props.options.length, -1);

function scrollActive() {
  nextTick(() => list.value?.querySelector(`#${CSS.escape(optId(active.value))}`)?.scrollIntoView({ block: 'nearest' }));
}
function show(at) {
  if (props.disabled) return;
  // Άνοιγμα προς τα πάνω όταν δεν χωρά από κάτω.
  const r = button.value.getBoundingClientRect();
  up.value = window.innerHeight - r.bottom < 280 && r.top > window.innerHeight - r.bottom;
  open.value = true;
  active.value = at ?? (enabled(selectedIndex.value) ? selectedIndex.value : first());
  scrollActive();
}
function hide() {
  open.value = false;
  active.value = -1;
}
function choose(i) {
  if (!enabled(i)) return;
  model.value = props.options[i].value;
  hide();
  button.value?.focus();
}

// Αναζήτηση με πληκτρολόγηση (όπως στο <select>).
let typed = '';
let typedTimer = null;
const fold = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function typeahead(ch) {
  clearTimeout(typedTimer);
  typed += fold(ch);
  typedTimer = setTimeout(() => (typed = ''), 600);
  const start = open.value ? active.value : selectedIndex.value;
  const order = [...props.options.keys()].map((k) => (k + start + (typed.length === 1 ? 1 : 0)) % props.options.length);
  const hit = order.find((i) => enabled(i) && fold(props.options[i].label).startsWith(typed));
  if (hit === undefined) return;
  if (open.value) {
    active.value = hit;
    scrollActive();
  } else {
    show(hit);
  }
}

function onKeydown(e) {
  const k = e.key;
  if (!open.value) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) {
      e.preventDefault();
      show();
    } else if (k === 'Home') {
      e.preventDefault();
      show(first());
    } else if (k === 'End') {
      e.preventDefault();
      show(last());
    } else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      typeahead(k);
    }
    return;
  }
  if (k === 'ArrowDown' && !e.altKey) {
    e.preventDefault();
    active.value = step(active.value, 1);
    scrollActive();
  } else if (k === 'ArrowUp' && e.altKey) {
    e.preventDefault();
    choose(active.value);
  } else if (k === 'ArrowUp') {
    e.preventDefault();
    active.value = step(active.value, -1);
    scrollActive();
  } else if (k === 'Home') {
    e.preventDefault();
    active.value = first();
    scrollActive();
  } else if (k === 'End') {
    e.preventDefault();
    active.value = last();
    scrollActive();
  } else if (k === 'PageDown' || k === 'PageUp') {
    e.preventDefault();
    let i = active.value;
    for (let n = 0; n < 10; n++) i = step(i, k === 'PageDown' ? 1 : -1);
    active.value = i;
    scrollActive();
  } else if (k === 'Enter' || k === ' ') {
    e.preventDefault();
    choose(active.value);
  } else if (k === 'Escape') {
    e.preventDefault();
    e.stopPropagation(); // να μην κλείσει και διάλογος γύρω της
    hide();
  } else if (k === 'Tab') {
    if (enabled(active.value)) model.value = props.options[active.value].value;
    hide();
  } else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    typeahead(k);
  }
}

onBeforeUnmount(() => clearTimeout(typedTimer));
</script>

<template>
  <div class="ui-select" :class="{ 'is-open': open, 'is-up': up }">
    <label :id="labelId" :for="id" class="ui-select-label" @click.prevent="button?.focus()">{{ label }}</label>
    <div class="ui-select-control">
    <button
      :id="id"
      ref="button"
      type="button"
      role="combobox"
      class="ui-select-button"
      :class="{ placeholder: isPlaceholder }"
      aria-haspopup="listbox"
      :aria-labelledby="labelId"
      :aria-controls="listId"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-activedescendant="open && active >= 0 ? optId(active) : undefined"
      :aria-required="required ? 'true' : undefined"
      :disabled="disabled"
      @click="open ? hide() : show()"
      @keydown="onKeydown"
      @blur="hide"
    >
      <span class="ui-select-value">{{ shownLabel }}</span>
      <AppIcon name="chevron" size="1.125rem" class="ui-select-chevron" />
    </button>
    <ul v-show="open" :id="listId" ref="list" role="listbox" class="ui-select-list" :aria-labelledby="labelId" tabindex="-1">
      <li
        v-for="(o, i) in options"
        :id="optId(i)"
        :key="`${String(o.value)}-${i}`"
        role="option"
        class="ui-select-option"
        :class="{ 'is-active': i === active }"
        :aria-selected="i === selectedIndex ? 'true' : 'false'"
        :aria-disabled="o.disabled ? 'true' : undefined"
        @mousedown.prevent
        @mousemove="!o.disabled && (active = i)"
        @click="choose(i)"
      >
        <span class="ui-select-check" aria-hidden="true"><AppIcon v-if="i === selectedIndex" name="check" size="1rem" /></span>
        <span>{{ o.label }}</span>
      </li>
    </ul>
    </div>
  </div>
</template>

<style scoped>
.ui-select { min-width: 0; }
.ui-select-control { position: relative; }
.ui-select-label {
  display: block;
  margin-bottom: 0.375rem;
  color: var(--text);
  font-size: var(--fs-sm);
  font-weight: 600;
}
.ui-select-button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  width: 100%;
  min-height: var(--target);
  padding: 0.5rem 0.75rem 0.5rem 0.875rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  color: var(--text);
  font: inherit;
  font-size: var(--fs-base);
  text-align: left;
  cursor: pointer;
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}
.ui-select-button:hover:not(:disabled) { border-color: var(--text-2); }
.ui-select-button:disabled { opacity: 0.6; cursor: not-allowed; }
.is-open .ui-select-button { border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft); }
.ui-select-button.placeholder .ui-select-value { color: var(--text-2); }
.ui-select-value { min-width: 0; overflow-wrap: anywhere; }
.ui-select-chevron { flex: none; color: var(--text-2); transform: rotate(90deg); transition: transform var(--dur) var(--ease); }
.is-open .ui-select-chevron { transform: rotate(-90deg); }

.ui-select-list {
  position: absolute;
  z-index: 60;
  left: 0;
  right: 0;
  top: calc(100% + 0.375rem);
  min-width: 12rem;
  max-height: 17.5rem;
  margin: 0;
  padding: 0.375rem;
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-md);
  background: var(--surface);
  box-shadow: var(--shadow-lg);
}
.is-up .ui-select-list { top: auto; bottom: calc(100% + 0.375rem); }
.ui-select-option {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: 2.5rem;
  padding: 0.375rem 0.625rem;
  border-radius: var(--radius-sm);
  color: var(--text);
  font-size: var(--fs-base);
  cursor: pointer;
}
.ui-select-option.is-active { background: var(--primary-soft); color: var(--text); }
.ui-select-option[aria-selected='true'] { font-weight: 650; }
.ui-select-option[aria-disabled='true'] { color: var(--text-2); cursor: default; }
.ui-select-check { display: inline-grid; place-items: center; flex: none; width: 1rem; color: var(--primary); }

:root[data-theme='contrast'] .ui-select-list { border: 2px solid #fff; }
:root[data-theme='contrast'] .ui-select-option.is-active { outline: 2px solid #ff0; outline-offset: -2px; }
@media (forced-colors: active) {
  .ui-select-button, .ui-select-list { border: 1px solid ButtonText; }
  .ui-select-option.is-active { outline: 2px solid Highlight; outline-offset: -2px; }
}
</style>
