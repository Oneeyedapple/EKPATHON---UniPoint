<script setup>
// Βήμα 2: «Ποιο είναι το πρόβλημα;». Εγγενής ομάδα radio με fieldset/legend.
// Καμία προεπιλογή· πρώτη η κατηγορία που ταιριάζει στο σημείο.
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { CATEGORIES } from '@unipoint/shared/constants';
import { t, lp } from '@/i18n';
import { usePageTitle, announce } from '@/composables/core';
import { usePlace } from '@/composables/usePlace';
import { getDraft, saveDraft } from '@/utils/reportDraft';
import PageState from '@/components/layout/PageState.vue';
import ErrorSummary from '@/components/report/ErrorSummary.vue';
import AppIcon from '@/components/AppIcon.vue';
import StepProgress from '@/components/report/StepProgress.vue';

const router = useRouter();
const { code, place, error, loading, load, placeLabel } = usePlace();
const draft = ref(getDraft(code()));
const errors = ref({});

usePageTitle(() => t('report.q2'));

const ordered = computed(() => {
  const first = place.value?.type && CATEGORIES.includes(place.value.type) ? place.value.type : null;
  return first ? [first, ...CATEGORIES.filter((c) => c !== first)] : CATEGORIES;
});

function next() {
  if (!draft.value.category) {
    errors.value = { category: 'errors.noCategory' };
    announce(t('errors.noCategory'), 'assertive');
    return;
  }
  errors.value = {};
  saveDraft(code(), draft.value);
  router.push(lp(`/p/${code()}/report/details`));
}
function pickCategory() {
  errors.value = {};
  // Αλλαγή κατηγορίας: οι γρήγορες επιλογές της προηγούμενης δεν ισχύουν.
  draft.value.details = [];
  saveDraft(code(), draft.value);
}
</script>

<template>
  <StepProgress :step="2" />
  <PageState :loading="loading && !place" :error="error" @retry="load">
    <form novalidate @submit.prevent="next">
      <ErrorSummary :errors="errors" />
      <fieldset :aria-describedby="errors.category ? 'category-error' : undefined">
        <legend><h1 class="legend-h1">{{ t('report.q2') }}</h1></legend>
        <p class="muted">{{ t('report.place', { place: placeLabel }) }}</p>
        <p v-if="errors.category" id="category-error" class="field-error">{{ t(errors.category) }}</p>
        <div class="tiles">
          <label v-for="(c, i) in ordered" :key="c" class="tile">
            <input
              :id="i === 0 ? 'field-category' : undefined"
              v-model="draft.category"
              type="radio"
              name="category"
              :value="c"
              :aria-invalid="errors.category ? 'true' : undefined"
              @change="pickCategory"
            />
            <AppIcon :name="c" size="1.6em" />
            <span>
              <span class="tile-title">{{ t(`categories.${c}.label`) }}</span>
              <span class="tile-help">{{ t(`categories.${c}.help`) }}</span>
              <span v-if="i === 0 && place?.type === c" class="tile-help"><em>{{ t('report.q2Suggested') }}</em></span>
            </span>
          </label>
        </div>
      </fieldset>
      <div class="actions">
        <button type="submit" class="btn btn-primary btn-block btn-big">{{ t('common.continue') }}</button>
        <button type="button" class="btn btn-block" @click="router.back()">{{ t('common.back') }}</button>
      </div>
    </form>
  </PageState>
</template>

<style scoped>
.legend-h1 { margin: 0 0 var(--space-2); }
</style>
