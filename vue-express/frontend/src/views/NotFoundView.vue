<script setup>
import { t, lp } from '@/i18n';
import { usePageTitle } from '@/composables/core';
usePageTitle(() => t('notFound.title'));
</script>

<template>
  <h1>{{ t('notFound.title') }}</h1>
  <p>{{ t('notFound.text') }}</p>
  <div class="actions">
    <RouterLink class="btn btn-primary btn-block btn-big" :to="lp('/')">{{ t('common.home') }}</RouterLink>
  </div>
</template>
