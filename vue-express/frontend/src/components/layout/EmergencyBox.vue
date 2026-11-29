<script setup>
// Έκτακτη ανάγκη. compact: μικρό σταθερό πλαίσιο της αρχικής.
// trapped: πλαίσιο «Είστε εγκλωβισμένοι;» σε ανελκυστήρες/αναβατόρια.
import { EMERGENCY } from '@unipoint/shared/constants';
import { t } from '@/i18n';
import { telHref } from '@/utils/format';
import AppIcon from '@/components/AppIcon.vue';

defineProps({
  compact: Boolean,
  trapped: Boolean,
  porterPhone: { type: String, default: '' },
});
</script>

<template>
  <p v-if="compact" class="callout-danger">
    <strong>{{ t('emergency.short') }}</strong> {{ t('emergency.shortCall') }}
    <a :href="telHref(EMERGENCY.general)">{{ EMERGENCY.general }}</a>.
  </p>
  <section v-else class="callout-danger" aria-labelledby="emergency-title">
    <h2 id="emergency-title" class="em-title">{{ trapped ? t('emergency.trapped') : t('emergency.title') }}</h2>
    <p>{{ t('emergency.body') }} <template v-if="trapped">{{ t('emergency.elevatorExtra') }}</template></p>
    <div class="em-buttons">
      <a class="btn btn-danger" :href="telHref(EMERGENCY.general)"><AppIcon name="phone" />{{ t('emergency.call112') }}</a>
      <a v-if="trapped" class="btn btn-danger" :href="telHref(EMERGENCY.fire)"><AppIcon name="phone" />{{ t('emergency.call199') }}</a>
      <a v-if="porterPhone" class="btn btn-danger" :href="telHref(porterPhone)">
        <AppIcon name="phone" />{{ t('emergency.callPorter') }}
      </a>
    </div>
    <p class="muted em-note">{{ t('emergency.notEmergency') }}</p>
  </section>
</template>

<style scoped>
.em-title { font-size: 1.1rem; margin: 0 0 0.4rem; }
.em-buttons { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.5rem 0; }
.em-note { margin: 0; }
</style>
