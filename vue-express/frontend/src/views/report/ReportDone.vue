<script setup>
// Βήμα 4: επιβεβαίωση. Η εστίαση πηγαίνει στην επικεφαλίδα και το μήνυμα ανακοινώνεται (role="status").
// Εδώ γίνεται και το challenge, μόνο όταν το ζητήσει ο server (ποτέ οπτικός γρίφος υποχρεωτικά).
import { computed, onMounted, ref, nextTick } from 'vue';
import { t, lp, pick } from '@/i18n';
import { usePageTitle } from '@/composables/core';
import { usePlace } from '@/composables/usePlace';
import { useSubmitReport } from '@/composables/useSubmitReport';
import { getOutcome } from '@/utils/reportDraft';
import BrandMark from '@/components/layout/BrandMark.vue';
import FollowPlace from '@/components/follow/FollowPlace.vue';

const { code, place } = usePlace();
const outcome = ref(getOutcome(code()));
const { submit, sending } = useSubmitReport(code);
const isChallenge = computed(() => outcome.value?.status === 'challenge');

const message = computed(() => {
  const o = outcome.value;
  const inst = place.value ? pick(place.value.institution.short) : '';
  switch (o?.status) {
    case 'created':
      return t('report.doneNew', { institution: inst });
    case 'confirmed':
      return t('report.doneConfirmed');
    case 'reopened':
      return t('report.doneReopened');
    case 'works':
      return t('report.doneWorks');
    case 'review':
      return t('report.doneReview');
    case 'duplicate':
      return t('report.doneDuplicate');
    case 'queued':
      return t('report.doneQueued');
    default:
      return '';
  }
});
const showWhatNow = computed(() => ['created', 'confirmed', 'reopened'].includes(outcome.value?.status));

usePageTitle(() => (isChallenge.value ? t('report.challengeTitle') : t('report.doneTitle')));

// ---------- Turnstile, μόνο όταν το ζητήσει ο server ----------
const widget = ref(null);
onMounted(async () => {
  if (!isChallenge.value || !outcome.value.siteKey) return;
  await new Promise((resolve) => {
    if (window.turnstile) return resolve();
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = resolve;
    s.onerror = resolve;
    document.head.appendChild(s);
  });
  await nextTick();
  window.turnstile?.render(widget.value, {
    sitekey: outcome.value.siteKey,
    language: document.documentElement.lang,
    callback: (token) => submit({ ...outcome.value.payload, turnstileToken: token }),
  });
});
function skipChallenge() {
  submit({ ...outcome.value.payload, skipChallenge: true });
}
</script>

<template>
  <template v-if="isChallenge">
    <h1>{{ t('report.challengeTitle') }}</h1>
    <p>{{ t('report.challengeText') }}</p>
    <div ref="widget" class="turnstile" />
    <div class="actions">
      <button type="button" class="btn btn-primary btn-block btn-big" :disabled="sending" @click="skipChallenge">{{ t('report.skipChallenge') }}</button>
    </div>
  </template>

  <template v-else>
    <!-- Στιγμή ευχαριστίας: το σήμα, ένας τίτλος, ένα μήνυμα. -->
    <div class="done-hero">
      <span class="done-mark" aria-hidden="true"><BrandMark size="4.5rem" /></span>
      <h1>{{ t('report.doneTitle') }}</h1>
      <p role="status" class="done-msg">{{ message || t('report.doneTitle') }}</p>
    </div>
    <section v-if="showWhatNow" class="bento-tile bento-blue done-next" aria-labelledby="what-now">
      <h2 id="what-now" class="bento-label">{{ t('report.whatNow') }}</h2>
      <p class="done-next-text">{{ t('report.whatNowText') }}</p>
    </section>
    <!-- Η πιο φυσική στιγμή για «πείτε μου πότε θα φτιαχτεί»: ανοιχτό απευθείας, «μέχρι να λειτουργήσει ξανά». -->
    <FollowPlace v-if="showWhatNow && place?.institution.active" :code="code()" :has-problem="true" start-open />
    <div class="actions">
      <RouterLink class="btn btn-primary btn-block btn-big" :to="lp(`/p/${code()}`)">{{ t('report.seePlace') }}</RouterLink>
      <RouterLink class="btn btn-block" :to="lp('/')">{{ t('common.home') }}</RouterLink>
    </div>
  </template>
</template>

<style scoped>
.done-hero { display: flex; flex-direction: column; align-items: center; text-align: center; padding: var(--space-6) 0 var(--space-4); }
.done-mark { display: grid; place-items: center; width: 7rem; height: 7rem; margin-bottom: var(--space-4); border-radius: 50%; background: var(--tint-green); }
.done-msg { margin: 0; max-width: 32rem; color: var(--text-2); font-size: var(--fs-md); }
.done-next { margin: var(--space-6) 0; }
.done-next-text { margin: 0; }
@media (prefers-reduced-motion: no-preference) {
  :root:not([data-motion='reduce']) .done-mark { animation: done-pop 0.5s var(--ease) both; }
}
@keyframes done-pop { from { transform: scale(0.85); opacity: 0; } to { transform: none; opacity: 1; } }
.turnstile { margin: 1rem 0; min-height: 65px; }
</style>
