<script setup>
// Βήμα 1: «Τι συμβαίνει εδώ;». Αν υπάρχει ανοιχτό συμβάν (1α): τρία κουμπιά,
// τα δύο πρώτα πάνε απευθείας στην επιβεβαίωση με ένα πάτημα.
import { useRouter } from 'vue-router';
import { t, lp, pick } from '@/i18n';
import { usePageTitle } from '@/composables/core';
import { usePlace } from '@/composables/usePlace';
import { useSubmitReport } from '@/composables/useSubmitReport';
import { ago } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';
import StepProgress from '@/components/report/StepProgress.vue';

const router = useRouter();
const { code, place, error, loading, load, placeLabel } = usePlace();
const { submit, sending } = useSubmitReport(code);

usePageTitle(() => (place.value?.incident ? t('report.q1aTitle') : t('report.q1')));
const next = () => router.push(lp(`/p/${code()}/report/category`));
</script>

<template>
  <StepProgress :step="1" />
  <PageState :loading="loading && !place" :error="error" @retry="load">
    <template v-if="place">
      <template v-if="place.incident">
        <h1>{{ t('report.q1aTitle') }}</h1>
        <p>{{ t('report.q1aLead', { category: t(`categories.${place.incident.category}.label`), time: ago(place.incident.lastReportAt) }) }}</p>
        <p class="muted">{{ t('report.place', { place: placeLabel }) }}</p>
        <div class="actions">
          <button type="button" class="btn btn-primary btn-block btn-big" :disabled="sending" @click="submit({ kind: 'still_broken' })">
            {{ t('report.q1aYes') }}
          </button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="submit({ kind: 'works' })">{{ t('report.q1aNo') }}</button>
          <button type="button" class="btn btn-block btn-big" :disabled="sending" @click="next">{{ t('report.q1aOther') }}</button>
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
