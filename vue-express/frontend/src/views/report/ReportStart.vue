<script setup>
// Βήμα 1: «Τι συμβαίνει εδώ;» με την ερώτηση «Ίδιο πρόβλημα;» πριν από οτιδήποτε άλλο:
//  1α. Ανοιχτό συμβάν: «Ισχύει ακόμη;» → ένα πάτημα, επιβεβαίωση στην ίδια αναφορά (όχι νέα).
//  1β. Διορθώθηκε πρόσφατα: «Χάλασε ξανά;» → ξανανοίγει την ίδια αναφορά με το ιστορικό της.
//      «Άλλο πρόβλημα» συνεχίζει σε νέα αναφορά και το θυμάται (sameProblem: 'no').
//  1γ. Τίποτα από τα δύο: «Ναι, υπάρχει πρόβλημα» / «Όχι, λειτουργεί».
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { t, lp, pick } from '@/i18n';
import { usePageTitle } from '@/composables/core';
import { usePlace } from '@/composables/usePlace';
import { useSubmitReport } from '@/composables/useSubmitReport';
import { ago } from '@/utils/format';
import { getDraft, saveDraft } from '@/utils/reportDraft';
import PageState from '@/components/layout/PageState.vue';
import StepProgress from '@/components/report/StepProgress.vue';

const router = useRouter();
const { code, place, error, loading, load, placeLabel } = usePlace();
const { submit, sending } = useSubmitReport(code);

const recent = computed(() => (!place.value?.incident ? place.value?.recentlyClosed : null));
usePageTitle(() => (place.value?.incident ? t('report.q1aTitle') : recent.value ? t('report.q1rTitle') : t('report.q1')));
const next = () => router.push(lp(`/p/${code()}/report/category`));
function otherProblem() {
  saveDraft(code(), { ...getDraft(code()), sameProblem: 'no' });
  next();
}
</script>

<template>
  <StepProgress :step="1" />
  <PageState :loading="loading && !place" :error="error" @retry="load">
    <template v-if="place">
      <template v-if="place.incident">
        <h1>{{ t('report.q1aTitle') }}</h1>
        <p>{{ t('report.q1aLead', { category: t(`categories.${place.incident.category}.label`), time: ago(place.incident.lastReportAt) }) }}</p>
        <p v-if="place.incident.reporters > 1" class="muted">{{ t('report.q1aCount', { n: place.incident.reporters }) }}</p>
        <p class="muted">{{ t('report.place', { place: placeLabel }) }}</p>
        <p id="q1a-why" class="why">{{ t('report.q1aWhy') }}</p>
        <div class="actions">
          <button type="button" class="btn btn-primary btn-block btn-big" aria-describedby="q1a-why" :disabled="sending" @click="submit({ kind: 'still_broken' })">
            {{ t('report.q1aYes') }}
          </button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="submit({ kind: 'works' })">{{ t('report.q1aNo') }}</button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="next">{{ t('report.q1aOther') }}</button>
        </div>
      </template>
      <template v-else-if="recent">
        <h1>{{ t('report.q1rTitle') }}</h1>
        <p>
          {{ t('report.q1rLead', { category: t(`categories.${recent.category}.label`), status: t(`status.${recent.status}.label`), time: ago(recent.at) }) }}
        </p>
        <p class="muted">{{ t('report.place', { place: placeLabel }) }}</p>
        <p id="q1r-why" class="why">{{ t('report.sameWhy') }}</p>
        <div class="actions">
          <button type="button" class="btn btn-primary btn-block btn-big" aria-describedby="q1r-why" :disabled="sending" @click="submit({ kind: 'still_broken' })">
            {{ t('report.q1rYes') }}
          </button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="otherProblem">{{ t('report.q1rOther') }}</button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="submit({ kind: 'works' })">{{ t('report.q1rWorks') }}</button>
        </div>
      </template>
      <template v-else>
        <h1>{{ t('report.q1') }}</h1>
        <p class="muted">{{ t('report.place', { place: placeLabel }) }}</p>
        <div class="actions">
          <button type="button" class="btn btn-primary btn-block btn-big" @click="next">{{ t('report.q1yes') }}</button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="submit({ kind: 'works' })">{{ t('report.q1no') }}</button>
        </div>
      </template>
      <RouterLink :to="lp(`/p/${code()}`)">{{ t('common.back') }}: {{ pick(place.name) }}</RouterLink>
    </template>
  </PageState>
</template>

<style scoped>
.why { padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--tint-blue); color: var(--text); }
</style>
