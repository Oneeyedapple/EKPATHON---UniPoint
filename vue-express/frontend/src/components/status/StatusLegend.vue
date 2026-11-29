<script setup>
import { t } from '@/i18n';
import StatusBadge from './StatusBadge.vue';
</script>

<template>
  <section aria-labelledby="legend-title" class="legend">
    <h2 id="legend-title" class="h-small">{{ t('map.legend') }}</h2>
    <ul class="plain row">
      <li v-for="lv in [0, 1, 2, 3]" :key="lv"><StatusBadge :level="lv" /></li>
      <li><span class="tag">{{ t('status.in_progress.label') }}</span> <span class="muted">= {{ t('place.officialLabel') }}</span></li>
    </ul>
  </section>
</template>

<style scoped>
.h-small { font-size: 1rem; margin: 0 0 0.4rem; }
.legend { margin: 0.75rem 0; }
</style>
