<script setup>
import { t, tm } from '@/i18n';
import { usePageTitle } from '@/composables/core';

usePageTitle(() => t('help.title'));
const CONTACT = 'team@unipoint.gr';
</script>

<template>
  <h1>{{ t('help.title') }}</h1>

  <h2>{{ t('help.how') }}</h2>
  <ol>
    <li v-for="(s, i) in tm('help.steps')" :key="i">{{ s }}</li>
  </ol>

  <h2>{{ t('help.faq') }}</h2>
  <details v-for="(f, i) in tm('help.faqs')" :key="i" class="faq">
    <summary>{{ f.q }}</summary>
    <p>{{ f.a }}</p>
  </details>

  <h2>{{ t('help.contact') }}</h2>
  <p>{{ t('help.contactText') }} <a :href="`mailto:${CONTACT}`">{{ CONTACT }}</a>.</p>
</template>

<style scoped>
.faq { border: 1px solid var(--border-soft); border-radius: 0.6rem; padding: 0 1rem; margin: 0.5rem 0; }
.faq summary { cursor: pointer; font-weight: 700; min-height: 2.75rem; display: flex; align-items: center; }
.faq p { margin-top: 0; }
</style>
