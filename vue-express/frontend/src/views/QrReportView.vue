<script setup>
// Δήλωση χαλασμένου QR: μία οθόνη.
import { ref } from 'vue';
import { QR_PROBLEMS, TEXT_MAX } from '@unipoint/shared/constants';
import { qrReportSchema, fieldErrors } from '@unipoint/shared/validation';
import { post } from '@/api/client';
import { t, lp } from '@/i18n';
import { usePageTitle, announce, uuid } from '@/composables/core';
import { usePlace } from '@/composables/usePlace';
import { enqueue } from '@/utils/offlineQueue';
import ErrorSummary from '@/components/report/ErrorSummary.vue';

const { code, placeLabel } = usePlace();
const problem = ref(null);
const text = ref('');
const hp = ref('');
const errors = ref({});
const done = ref(false);
const sending = ref(false);
const sendError = ref(null);
const key = uuid();
const heading = ref(null);

usePageTitle(() => (done.value ? t('qr.done') : t('qr.title')));

async function send() {
  const body = { placeCode: code(), problem: problem.value ?? undefined, text: text.value, idempotencyKey: key, hp: hp.value };
  const check = qrReportSchema.safeParse(body);
  if (!check.success) {
    errors.value = fieldErrors(check.error);
    return;
  }
  errors.value = {};
  sending.value = true;
  sendError.value = null;
  try {
    await post('/qr-reports', body);
  } catch (err) {
    if (err.offline) await enqueue('/qr-reports', body);
    else {
      sendError.value = err;
      announce(t(err.code), 'assertive');
      sending.value = false;
      return;
    }
  }
  sending.value = false;
  done.value = true;
  requestAnimationFrame(() => document.querySelector('main h1')?.focus());
}
</script>

<template>
  <template v-if="done">
    <h1 ref="heading" tabindex="-1">{{ t('qr.done') }}</h1>
    <p role="status" class="callout callout-ok">{{ t('qr.done') }}</p>
    <p>{{ t('qr.alsoReport') }}</p>
    <div class="actions">
      <RouterLink class="btn btn-primary btn-block btn-big" :to="lp(`/p/${code()}`)">{{ t('report.seePlace') }}</RouterLink>
    </div>
  </template>
  <form v-else novalidate @submit.prevent="send">
    <ErrorSummary :errors="errors" />
    <fieldset>
      <legend><h1 class="legend-h1">{{ t('qr.title') }}</h1></legend>
      <p class="muted">{{ t('report.place', { place: placeLabel }) }}</p>
      <p v-if="errors.problem" id="problem-error" class="field-error">{{ t(errors.problem) }}</p>
      <div class="tiles">
        <label v-for="(p, i) in QR_PROBLEMS" :key="p" class="tile">
          <input :id="i === 0 ? 'field-problem' : undefined" v-model="problem" type="radio" name="qr-problem" :value="p" />
          <span class="tile-title">{{ t(`qr.${p}`) }}</span>
        </label>
      </div>
    </fieldset>
    <div class="field">
      <label for="field-text">{{ t('qr.comment') }} <span class="muted">({{ t('common.optional') }})</span></label>
      <textarea id="field-text" v-model="text" :maxlength="TEXT_MAX" rows="3" />
    </div>
    <div class="hp" aria-hidden="true">
      <label for="website">{{ t('report.honeypot') }}</label>
      <input id="website" v-model="hp" type="text" tabindex="-1" autocomplete="off" />
    </div>
    <p v-if="sendError" class="callout-danger" role="alert">{{ t(sendError.code) }}</p>
    <div class="actions">
      <button type="submit" class="btn btn-primary btn-block btn-big" :disabled="sending">{{ t('qr.submit') }}</button>
      <RouterLink class="btn btn-block" :to="lp(`/p/${code()}`)">{{ t('common.back') }}</RouterLink>
    </div>
  </form>
</template>

<style scoped>
.legend-h1 { margin: 0; font-size: 1.6rem; }
</style>
