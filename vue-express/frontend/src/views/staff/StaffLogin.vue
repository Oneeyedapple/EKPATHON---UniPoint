<script setup>
// Σύνδεση: email + κωδικός, μετά κωδικός 6 ψηφίων (ενεργοποίηση την πρώτη φορά).
// Επιτρέπονται διαχειριστές κωδικών και επικόλληση (σωστά autocomplete, χωρίς μπλοκάρισμα paste).
import { nextTick, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { get, post } from '@/api/client';
import { t, lp } from '@/i18n';
import { usePageTitle, announce } from '@/composables/core';
import { loadMe, staff } from '@/composables/useStaff';

const route = useRoute();
const router = useRouter();
const step = ref('login'); // login | verify | enroll | forgot | forgotSent
const email = ref('');
const password = ref('');
const code = ref('');
const enroll = ref(null);
const error = ref(null);
const busy = ref(false);

usePageTitle(() => (step.value === 'login' ? t('staff.loginTitle') : step.value === 'enroll' ? t('staff.mfaEnrollTitle') : step.value.startsWith('forgot') ? t('staff.forgot') : t('staff.mfaTitle')));

async function focusHeading() {
  await nextTick();
  document.querySelector('main h1')?.focus();
}

function fail(e) {
  error.value = e;
  announce(t(e.code), 'assertive');
  nextTick(() => document.getElementById(step.value === 'login' ? 'email' : 'code')?.focus());
}

async function done() {
  await loadMe();
  const next = typeof route.query.next === 'string' && route.query.next.startsWith('/') ? route.query.next : null;
  router.replace(next || lp(staff.me?.role === 'ops' ? '/ops' : '/staff'));
}

async function login() {
  busy.value = true;
  error.value = null;
  try {
    const { data } = await post('/staff/login', { email: email.value, password: password.value });
    password.value = '';
    if (data.mfa === 'none') return done();
    if (data.mfa === 'enroll') enroll.value = await get('/staff/mfa/setup');
    step.value = data.mfa;
    focusHeading();
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}

async function verify() {
  busy.value = true;
  error.value = null;
  try {
    await post('/staff/mfa/verify', { code: code.value.replace(/\s/g, '') });
    await done();
  } catch (e) {
    code.value = '';
    fail(e);
  } finally {
    busy.value = false;
  }
}

async function forgot() {
  busy.value = true;
  try {
    await post('/staff/password/forgot', { email: email.value });
    step.value = 'forgotSent';
    focusHeading();
  } catch (e) {
    fail(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="container narrow">
    <!-- 1. Email και κωδικός -->
    <form v-if="step === 'login'" novalidate @submit.prevent="login">
      <h1>{{ t('staff.loginTitle') }}</h1>
      <p v-if="error" class="callout-danger" role="alert">{{ t(error.code) }}</p>
      <div class="field">
        <label for="email">{{ t('staff.email') }}</label>
        <input id="email" v-model="email" type="email" autocomplete="username" required :aria-invalid="error ? 'true' : undefined" />
      </div>
      <div class="field">
        <label for="password">{{ t('staff.password') }}</label>
        <input id="password" v-model="password" type="password" autocomplete="current-password" required />
      </div>
      <div class="actions">
        <button type="submit" class="btn btn-primary btn-block btn-big" :disabled="busy">{{ t('staff.login') }}</button>
      </div>
      <button type="button" class="btn-link" @click="(step = 'forgot'), (error = null), focusHeading()">{{ t('staff.forgot') }}</button>
    </form>

    <!-- 2α. Ενεργοποίηση MFA -->
    <form v-else-if="step === 'enroll' || step === 'verify'" novalidate @submit.prevent="verify">
      <h1 tabindex="-1">{{ step === 'enroll' ? t('staff.mfaEnrollTitle') : t('staff.mfaTitle') }}</h1>
      <template v-if="step === 'enroll' && enroll">
        <p>{{ t('staff.mfaEnrollLead') }}</p>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="qr" role="img" :aria-label="t('staff.mfaEnrollTitle')" v-html="enroll.qrSvg" />
        <p>{{ t('staff.mfaKey') }}: <code class="key">{{ enroll.secret }}</code></p>
      </template>
      <p v-else>{{ t('staff.mfaLead') }}</p>
      <p v-if="error" id="code-error" class="callout-danger" role="alert">{{ t(error.code) }}</p>
      <div class="field">
        <label for="code">{{ t('staff.mfaCode') }}</label>
        <input
          id="code"
          v-model="code"
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          pattern="[0-9 ]*"
          maxlength="7"
          :aria-describedby="error ? 'code-error' : undefined"
          :aria-invalid="error ? 'true' : undefined"
        />
      </div>
      <div class="actions">
        <button type="submit" class="btn btn-primary btn-block btn-big" :disabled="busy">{{ t('staff.verify') }}</button>
      </div>
    </form>

    <!-- Ξεχάσατε τον κωδικό -->
    <form v-else-if="step === 'forgot'" novalidate @submit.prevent="forgot">
      <h1 tabindex="-1">{{ t('staff.forgot') }}</h1>
      <div class="field">
        <label for="email2">{{ t('staff.email') }}</label>
        <input id="email2" v-model="email" type="email" autocomplete="username" />
      </div>
      <div class="actions">
        <button type="submit" class="btn btn-primary btn-block" :disabled="busy">{{ t('staff.sendLink') }}</button>
        <button type="button" class="btn btn-block" @click="step = 'login'">{{ t('common.back') }}</button>
      </div>
    </form>
    <template v-else>
      <h1 tabindex="-1">{{ t('staff.forgot') }}</h1>
      <p role="status" class="callout callout-ok">{{ t('staff.forgotSent') }}</p>
      <button type="button" class="btn" @click="step = 'login'">{{ t('staff.login') }}</button>
    </template>

    <p class="back"><RouterLink :to="lp('/')">{{ t('staff.public') }}</RouterLink></p>
  </div>
</template>

<style scoped>
.narrow {
  max-width: 28rem;
  margin-top: var(--space-10);
  padding: var(--space-8) var(--space-6);
  border: 1px solid var(--border-soft);
  border-radius: 1.25rem;
  background: var(--surface);
  box-shadow: var(--shadow-md);
}
.narrow :deep(h1) { font-size: var(--fs-2xl); }
@media (max-width: 35.99rem) {
  .narrow { margin-top: var(--space-4); padding: var(--space-6) var(--space-4); border-radius: 1rem; }
}
.qr { width: 12rem; height: 12rem; background: #fff; padding: 0.5rem; border-radius: 0.5rem; }
.qr :deep(svg) { width: 100%; height: 100%; }
.key { font-size: 1.05rem; letter-spacing: 0.05em; word-break: break-all; }
.back { margin-top: 2rem; }
</style>
