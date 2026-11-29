<script setup>
import { t, tm } from '@/i18n';
import { usePageTitle } from '@/composables/core';
usePageTitle(() => t('accessibility.title'));
</script>

<template>
  <h1>{{ t('accessibility.title') }}</h1>
  <p v-for="(p, i) in tm('accessibility.body')" :key="i">{{ p }}</p>
</template>
