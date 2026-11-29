<script setup>
import { t, tm } from '@/i18n';
import { usePageTitle } from '@/composables/core';

usePageTitle(() => t('help.title'));
const CONTACT = 'team@unipoint.gr';
</script>

<template>
  <h1>{{ t('help.title') }}</h1>
  <p class="lead">{{ t('help.lead') }}</p>

  <section aria-labelledby="help-how">
    <h2 id="help-how" class="bento-label help-h">{{ t('help.how') }}</h2>
    <ol class="help-steps">
      <li v-for="(s, i) in tm('help.stepsShort')" :key="i" class="bento-tile help-step">
        <span class="hs-num" aria-hidden="true">{{ i + 1 }}</span>
        <span class="hs-title">{{ s.title }}</span>
        <span class="hs-text">{{ s.text }}</span>
      </li>
    </ol>
  </section>

  <section aria-labelledby="help-faq">
    <h2 id="help-faq" class="bento-label help-h">{{ t('help.faq') }}</h2>
    <details v-for="(f, i) in tm('help.faqs')" :key="i" class="faq">
      <summary>{{ f.q }}</summary>
      <p>{{ f.a }}</p>
    </details>
  </section>

  <section class="bento-tile bento-warm help-contact" aria-labelledby="help-contact">
    <h2 id="help-contact" class="bento-big">{{ t('help.contact') }}</h2>
    <p class="bento-text">{{ t('help.contactText') }} <a :href="`mailto:${CONTACT}`">{{ CONTACT }}</a>.</p>
  </section>
</template>

<style scoped>
.help-h { margin-top: var(--space-8); }
.help-steps { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); }
.help-step { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-5); }
.hs-num {
  display: grid; place-items: center; width: 2rem; height: 2rem; margin-bottom: var(--space-2);
  border-radius: 50%; background: var(--primary); color: var(--primary-text);
  font-family: var(--font-display); font-weight: 700;
}
.hs-title { font-family: var(--font-display); font-size: var(--fs-md); font-weight: 700; }
.hs-text { color: var(--text-2); font-size: var(--fs-sm); }
.help-contact { margin-top: var(--space-8); }
/* Στο κινητό: αριθμός δίπλα στο κείμενο, ώστε τα 4 βήματα να χωρούν σε μία οθόνη */
@media (max-width: 40rem) {
  .help-step { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--space-3); row-gap: 0; padding: var(--space-4); }
  .hs-num { grid-row: span 2; margin-bottom: 0; }
}
</style>
