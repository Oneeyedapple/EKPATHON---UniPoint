<script setup>
// Βήμα 3 (προαιρετικό): γρήγορες επιλογές και κείμενο έως 500 χαρακτήρες.
// Η υπόδειξη δένεται με το πεδίο (aria-describedby). Ο μετρητής ανακοινώνεται μόνο κοντά στο όριο.
import { computed, ref, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { DETAIL_OPTIONS, TEXT_MAX, TEXT_WARN_AT, TEXT_REQUIRED_CATEGORIES } from '@unipoint/shared/constants';
import { reportSchema, fieldErrors } from '@unipoint/shared/validation';
import { t, lp } from '@/i18n';
import { usePageTitle, announce } from '@/composables/core';
import { usePlace } from '@/composables/usePlace';
import { useSubmitReport } from '@/composables/useSubmitReport';
import { getDraft, saveDraft } from '@/utils/reportDraft';
import ErrorSummary from '@/components/report/ErrorSummary.vue';
import StepProgress from '@/components/report/StepProgress.vue';

const router = useRouter();
const { code, placeLabel } = usePlace();
const draft = ref(getDraft(code()));
const errors = ref({});
const hp = ref('');
const { submit, sending, error: sendError } = useSubmitReport(code);

// «Άλλο»: χωρίς έτοιμες επιλογές, η περιγραφή είναι υποχρεωτική (όπως στο main).
const textRequired = computed(() => TEXT_REQUIRED_CATEGORIES.includes(draft.value.category));
usePageTitle(() => (textRequired.value ? t('report.q3Other') : t('report.q3')));
onMounted(() => {
  // Χωρίς κατηγορία (π.χ. άνοιξε απευθείας αυτό το URL) → πίσω στο βήμα 2.
  if (!draft.value.category) router.replace(lp(`/p/${code()}/report/category`));
});

const options = computed(() => DETAIL_OPTIONS[draft.value.category] ?? []);
// Επιλογές από παλιότερο πρόχειρο ή άλλη κατηγορία δεν στέλνονται.
watch(
  options,
  (list) => {
    draft.value.details = (draft.value.details ?? []).filter((d) => list.includes(d));
  },
  { immediate: true },
);
// Μόλις γραφτεί περιγραφή, το μήνυμα «Περιγράψτε το πρόβλημα» φεύγει.
watch(
  () => draft.value.text,
  (v) => {
    if (errors.value.text === 'errors.descriptionRequired' && v.trim()) {
      const rest = { ...errors.value };
      delete rest.text;
      errors.value = rest;
    }
  },
);
const left = computed(() => TEXT_MAX - (draft.value.text?.length ?? 0));
const nearLimit = computed(() => draft.value.text.length >= TEXT_WARN_AT);
watch(
  () => draft.value,
  (d) => saveDraft(code(), d),
  { deep: true },
);
let lastBucket = null;
watch(left, (n) => {
  if (!nearLimit.value) return;
  const bucket = n <= 0 ? 0 : Math.ceil(n / 10);
  if (bucket !== lastBucket) {
    lastBucket = bucket;
    announce(n < 0 ? t('errors.textTooLong', { n: draft.value.text.length }) : t('report.charsLeft', { n }));
  }
});

function send(skipText = false) {
  const body = {
    kind: 'new',
    category: draft.value.category,
    details: draft.value.details,
    text: skipText ? '' : draft.value.text,
    idempotencyKey: draft.value.idempotencyKey,
    hp: hp.value,
  };
  const check = reportSchema.safeParse({ ...body, placeCode: code() });
  if (!check.success) {
    errors.value = fieldErrors(check.error);
    return;
  }
  errors.value = {};
  submit(body);
}
</script>

<template>
  <StepProgress :step="3" />
  <form novalidate @submit.prevent="send(false)">
    <h1>{{ textRequired ? t('report.q3Other') : t('report.q3') }}</h1>
    <p class="muted">
      {{ t('report.place', { place: placeLabel }) }}<template v-if="draft.category && !textRequired"> · {{ t(`categories.${draft.category}.label`) }}</template>
    </p>
    <ErrorSummary :errors="errors" :params="{ n: draft.text.length }" />
    <p v-if="sendError" class="callout-danger" role="alert">
      {{ t(sendError.code, { n: draft.text.length }) }}
      <button type="button" class="btn btn-small" @click="send(false)">{{ t('common.retry') }}</button>
    </p>

    <fieldset v-if="options.length">
      <legend>{{ t('report.q3Options') }}</legend>
      <label v-for="o in options" :key="o" class="check">
        <input v-model="draft.details" type="checkbox" :value="o" />
        {{ t(`details.${o}`) }}
      </label>
    </fieldset>

    <div class="field">
      <label for="field-text">
        {{ t('report.q3TextLabel') }} <span class="muted">({{ textRequired ? t('report.q3Required') : t('common.optional') }})</span>
      </label>
      <span id="text-hint" class="hint"><template v-if="textRequired">{{ t('report.q3OtherHint') }} </template>{{ t('report.q3Hint') }}</span>
      <textarea
        id="field-text"
        v-model="draft.text"
        :required="textRequired"
        :aria-describedby="`text-hint${errors.text ? ' text-error' : ''}${nearLimit ? ' text-count' : ''}`"
        :aria-invalid="errors.text ? 'true' : undefined"
        rows="5"
      />
      <p v-if="nearLimit" id="text-count" class="muted" :class="{ 'field-error': left < 0 }">
        {{ left >= 0 ? t('report.charsLeft', { n: left }) : t('errors.textTooLong', { n: draft.text.length }) }}
      </p>
      <p v-if="errors.text" id="text-error" class="field-error">{{ t(errors.text, { n: draft.text.length }) }}</p>
    </div>

    <!-- Honeypot: δεν δέχεται εστίαση και δεν διαβάζεται -->
    <div class="hp" aria-hidden="true">
      <label for="website">{{ t('report.honeypot') }}</label>
      <input id="website" v-model="hp" type="text" name="website" tabindex="-1" autocomplete="off" />
    </div>

    <div class="actions">
      <button type="submit" class="btn btn-primary btn-block btn-big" :disabled="sending">
        {{ sending ? t('report.sending') : t('common.send') }}
      </button>
      <button v-if="!textRequired" type="button" class="btn btn-block" :disabled="sending" @click="send(true)">{{ t('report.skipSend') }}</button>
      <button type="button" class="btn btn-block" @click="router.back()">{{ t('common.back') }}</button>
    </div>
  </form>
</template>
