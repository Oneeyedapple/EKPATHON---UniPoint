<script setup>
// Πάνελ «Ρυθμίσεις προσβασιμότητας»: όλες οι λειτουργίες ενός widget τύπου UserWay, δικές μας.
// Εγγενές <dialog>: εστίαση στον τίτλο, Esc κλείνει, η εστίαση επιστρέφει στο κουμπί που το άνοιξε.
// Κάθε ρύθμιση είναι εγγενές στοιχείο φόρμας και εφαρμόζεται αμέσως. Συντόμευση: Alt + A.
import { computed, ref, watch } from 'vue';
import { t, lp, locale } from '@/i18n';
import { a11y, resetA11y, applyProfile, PROFILES } from '@/composables/useA11ySettings';
import { announce } from '@/composables/core';
import { voice, speaking, paused, speak, togglePause, stopSpeech, refreshVoices } from '@/composables/useSpeech';
import AppIcon from '@/components/AppIcon.vue';

const dialog = ref(null);
const title = ref(null);
let opener = null;

function open(e) {
  opener = e?.currentTarget ?? document.activeElement;
  refreshVoices();
  dialog.value.showModal();
  requestAnimationFrame(() => title.value?.focus());
}
function close() {
  dialog.value.close();
}
function onClose() {
  opener?.focus?.();
}
function toggle(e) {
  if (dialog.value?.open) close();
  else open(e);
}
defineExpose({ open, toggle });

watch(locale, refreshVoices);

const profileIds = ['none', ...Object.keys(PROFILES)];
function pickProfile(id) {
  applyProfile(id);
  announce(id === 'none' ? t('a11y.resetDone') : t('a11y.profileOn', { name: t(`a11y.profiles.${id}.label`) }));
}
function reset() {
  resetA11y();
  stopSpeech();
  announce(t('a11y.resetDone'));
}

function readPage() {
  const main = document.querySelector('main');
  speak(main?.innerText ?? '');
}

// ---------- Δομή σελίδας: επικεφαλίδες και περιοχές, με μετάβαση ----------
const structure = ref({ headings: [], landmarks: [] });
function scan() {
  const headings = [...document.querySelectorAll('main h1, main h2, main h3')]
    .filter((h) => h.offsetParent !== null)
    .map((el, i) => ({ el, i, level: Number(el.tagName[1]), text: el.innerText.trim() }));
  const names = { HEADER: 'header', NAV: 'nav', MAIN: 'main', FOOTER: 'footer', ASIDE: 'aside' };
  const landmarks = [...document.querySelectorAll('header, nav, main, footer, aside, [role="search"]')]
    .filter((el) => !el.closest('dialog') && el.offsetParent !== null)
    .map((el, i) => ({
      el,
      i,
      text: `${t(`a11y.landmarks.${el.getAttribute('role') === 'search' ? 'search' : names[el.tagName]}`)}${el.getAttribute('aria-label') ? `: ${el.getAttribute('aria-label')}` : ''}`,
    }));
  structure.value = { headings, landmarks };
}
function goTo(el) {
  opener = null; // η εστίαση πάει στον προορισμό, όχι πίσω στο κουμπί του πάνελ
  close();
  if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
  el.scrollIntoView({ block: 'start' });
  el.focus({ preventScroll: true });
}

const opts = computed(() => ({
  theme: ['auto', 'light', 'dark', 'contrast', 'invert'],
  saturation: ['normal', 'low', 'high', 'none'],
  text: [100, 125, 150, 175, 200],
  level: [0, 1, 2],
  align: ['auto', 'left', 'center', 'right'],
  cursor: ['normal', 'black', 'white'],
  rate: [0.75, 1, 1.25],
}));
const SWITCHES_VIEW = ['smartContrast', 'links', 'dyslexia'];
const SWITCHES_NAV = ['tabAll', 'readingGuide', 'readingMask', 'tooltips', 'focus', 'reduceMotion', 'hideImages', 'listOnly'];
</script>

<template>
  <dialog ref="dialog" class="a11y-dialog" aria-labelledby="a11y-title" @close="onClose">
    <div class="dialog-head">
      <h2 id="a11y-title" ref="title" tabindex="-1">{{ t('a11y.title') }}</h2>
      <button type="button" class="btn btn-small" @click="close"><AppIcon name="close" />{{ t('common.close') }}</button>
    </div>
    <p class="muted">{{ t('a11y.intro') }} {{ t('a11y.shortcut') }}</p>

    <!-- Προφίλ -->
    <fieldset class="group">
      <legend>{{ t('a11y.profilesTitle') }}</legend>
      <div class="profiles">
        <label v-for="p in profileIds" :key="p" class="tile profile">
          <input type="radio" name="a11y-profile" :value="p" :checked="a11y.profile === p" @change="pickProfile(p)" />
          <span>
            <span class="tile-title">{{ t(`a11y.profiles.${p}.label`) }}</span>
            <span class="tile-help">{{ t(`a11y.profiles.${p}.help`) }}</span>
          </span>
        </label>
      </div>
    </fieldset>

    <!-- Ανάγνωση -->
    <section class="group" aria-labelledby="sec-read">
      <h3 id="sec-read">{{ t('a11y.sections.read') }}</h3>
      <template v-if="voice">
        <div class="row">
          <button v-if="!speaking" type="button" class="btn" @click="readPage">{{ t('a11y.readStart') }}</button>
          <template v-else>
            <button type="button" class="btn" @click="togglePause">{{ paused ? t('a11y.readResume') : t('a11y.readPause') }}</button>
            <button type="button" class="btn" @click="stopSpeech">{{ t('a11y.readStop') }}</button>
          </template>
        </div>
        <label class="check"><input v-model="a11y.speakOnFocus" type="checkbox" role="switch" />{{ t('a11y.speakOnFocus') }}</label>
        <fieldset class="inline">
          <legend>{{ t('a11y.speechRate') }}</legend>
          <label v-for="r in opts.rate" :key="r" class="check"><input v-model.number="a11y.speechRate" type="radio" name="a11y-rate" :value="r" />{{ t(`a11y.rates.${String(r).replace('.', '_')}`) }}</label>
        </fieldset>
      </template>
      <p v-else class="muted">{{ t('a11y.noVoice') }}</p>
    </section>

    <!-- Χρώματα -->
    <section class="group" aria-labelledby="sec-color">
      <h3 id="sec-color">{{ t('a11y.sections.color') }}</h3>
      <fieldset class="inline">
        <legend>{{ t('a11y.theme') }}</legend>
        <label v-for="o in opts.theme" :key="o" class="check"><input v-model="a11y.theme" type="radio" name="a11y-theme" :value="o" />{{ t(`a11y.themes.${o}`) }}</label>
      </fieldset>
      <fieldset class="inline">
        <legend>{{ t('a11y.saturation') }}</legend>
        <label v-for="o in opts.saturation" :key="o" class="check"><input v-model="a11y.saturation" type="radio" name="a11y-sat" :value="o" />{{ t(`a11y.saturations.${o}`) }}</label>
      </fieldset>
    </section>

    <!-- Κείμενο -->
    <section class="group" aria-labelledby="sec-text">
      <h3 id="sec-text">{{ t('a11y.sections.text') }}</h3>
      <fieldset class="inline">
        <legend>{{ t('a11y.text') }}</legend>
        <label v-for="o in opts.text" :key="o" class="check"><input v-model.number="a11y.text" type="radio" name="a11y-text" :value="o" />{{ o }}%</label>
      </fieldset>
      <fieldset class="inline">
        <legend>{{ t('a11y.textSpacing') }}</legend>
        <label v-for="o in opts.level" :key="o" class="check"><input v-model.number="a11y.textSpacing" type="radio" name="a11y-ts" :value="o" />{{ t(`a11y.levels.${o}`) }}</label>
      </fieldset>
      <fieldset class="inline">
        <legend>{{ t('a11y.lineHeight') }}</legend>
        <label v-for="o in opts.level" :key="o" class="check"><input v-model.number="a11y.lineHeight" type="radio" name="a11y-lh" :value="o" />{{ t(`a11y.levels.${o}`) }}</label>
      </fieldset>
      <fieldset class="inline">
        <legend>{{ t('a11y.align') }}</legend>
        <label v-for="o in opts.align" :key="o" class="check"><input v-model="a11y.align" type="radio" name="a11y-align" :value="o" />{{ t(`a11y.aligns.${o}`) }}</label>
      </fieldset>
      <label v-for="k in SWITCHES_VIEW" :key="k" class="check"><input v-model="a11y[k]" type="checkbox" role="switch" />{{ t(`a11y.switches.${k}`) }}</label>
    </section>

    <!-- Πλοήγηση και εστίαση -->
    <section class="group" aria-labelledby="sec-nav">
      <h3 id="sec-nav">{{ t('a11y.sections.nav') }}</h3>
      <fieldset class="inline">
        <legend>{{ t('a11y.cursor') }}</legend>
        <label v-for="o in opts.cursor" :key="o" class="check"><input v-model="a11y.cursor" type="radio" name="a11y-cursor" :value="o" />{{ t(`a11y.cursors.${o}`) }}</label>
      </fieldset>
      <label v-for="k in SWITCHES_NAV" :key="k" class="check"><input v-model="a11y[k]" type="checkbox" role="switch" />{{ t(`a11y.switches.${k}`) }}</label>
    </section>

    <!-- Δομή σελίδας -->
    <details class="group structure" @toggle="(e) => e.target.open && scan()">
      <summary>{{ t('a11y.structure') }}</summary>
      <h3 class="small-h">{{ t('a11y.headings') }}</h3>
      <ul class="plain">
        <li v-for="h in structure.headings" :key="`h${h.i}`" :style="{ paddingLeft: `${(h.level - 1) * 1}rem` }">
          <button type="button" class="btn-link" @click="goTo(h.el)">H{{ h.level }} · {{ h.text }}</button>
        </li>
      </ul>
      <h3 class="small-h">{{ t('a11y.landmarksTitle') }}</h3>
      <ul class="plain">
        <li v-for="l in structure.landmarks" :key="`l${l.i}`"><button type="button" class="btn-link" @click="goTo(l.el)">{{ l.text }}</button></li>
      </ul>
    </details>

    <div class="row dialog-foot">
      <button type="button" class="btn" @click="reset">{{ t('a11y.reset') }}</button>
      <RouterLink :to="lp('/accessibility')" @click="close">{{ t('a11y.statement') }}</RouterLink>
    </div>
  </dialog>
</template>

<style scoped>
.a11y-dialog {
  width: min(44rem, calc(100vw - 1rem));
  max-height: calc(100dvh - 1rem);
  overflow: auto;
  border: 2px solid var(--border);
  border-radius: 0.8rem;
  padding: 1.1rem;
  background: var(--surface);
  color: var(--text);
}
.a11y-dialog::backdrop { background: rgb(0 0 0 / 0.55); }
.dialog-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; position: sticky; top: -1.1rem; background: var(--surface); padding: 0.5rem 0; z-index: 1; }
.dialog-head h2 { margin: 0; font-size: 1.3rem; }
.group { border-top: 1px solid var(--border-soft); padding-top: 0.75rem; margin: 0.75rem 0 0; }
.group h3 { margin: 0 0 0.25rem; font-size: 1.1rem; }
fieldset.inline { margin: 0.5rem 0; }
fieldset.inline legend { font-size: 0.95rem; margin-bottom: 0; }
fieldset.inline { display: flex; flex-wrap: wrap; gap: 0 1rem; }
fieldset.inline legend { width: 100%; }
.profiles { display: grid; gap: 0.5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 12.5rem), 1fr)); }
.profile { min-height: 3rem; padding: 0.55rem 0.7rem; }
.structure summary { cursor: pointer; font-weight: 700; min-height: 2.75rem; display: flex; align-items: center; }
.small-h { font-size: 1rem !important; margin-top: 0.5rem !important; }
.dialog-foot { justify-content: space-between; margin-top: 1rem; }
</style>
