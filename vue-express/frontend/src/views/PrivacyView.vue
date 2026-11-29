<script setup>
import { t, tm } from '@/i18n';
import { usePageTitle } from '@/composables/core';
usePageTitle(() => t('privacy.title'));
</script>

<template>
  <h1>{{ t('privacy.title') }}</h1>
  <section v-for="(s, i) in tm('privacy.sections')" :key="i">
    <h2>{{ s.h }}</h2>
    <p>{{ s.p }}</p>
  </section>
</template>
