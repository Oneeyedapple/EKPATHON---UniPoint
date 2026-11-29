<script setup>
// «Ειδοποιήσεις» για ένα σημείο: email (με επιβεβαίωση) ή push σε αυτή τη συσκευή.
// Προσβασιμότητα:
//  · Κλειστό στην αρχή στη σελίδα σημείου (λιγότερος θόρυβος): κουμπί με aria-expanded/aria-controls.
//    Ανοιχτό απευθείας στη σελίδα «Ευχαριστούμε» (startOpen), όπου η ανάγκη είναι προφανής.
//  · Εγγενή radio σε fieldset/legend, ορατή ετικέτα στο email, βοήθεια με aria-describedby,
//    σφάλμα δίπλα στο πεδίο (aria-invalid) και εστίαση πάνω του.
//  · Όταν η φόρμα αντικαθίσταται από το αποτέλεσμα, η εστίαση πηγαίνει στον τίτλο του και το πλήρες μήνυμα
//    ανακοινώνεται μία φορά (announce), ώστε να μη χαθεί κανείς.
//  · Η άδεια ειδοποιήσεων ζητείται μόνο μετά από ρητό πάτημα, ποτέ μόνη της.
import { computed, nextTick, ref } from 'vue';
import { post, del } from '@/api/client';
import { t, locale, lp } from '@/i18n';
import { announce } from '@/composables/core';
import { pushSupport, subscribePush, localFollow, rememberFollow, forgetFollow } from '@/composables/usePush';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({
  code: { type: String, required: true },
  hasProblem: { type: Boolean, default: false },
  startOpen: { type: Boolean, default: false },
  // Ο τίτλος της ενότητας (h2 στη σελίδα σημείου, h2 και στη σελίδα «Ευχαριστούμε»).
  headingLevel: { type: Number, default: 2 },
});

const uid = `follow-${props.code}`;
const open = ref(props.startOpen);
const support = pushSupport();
const channel = ref('email');
const mode = ref(props.hasProblem ? 'until_fixed' : 'all');
const email = ref('');
const hp = ref('');
const error = ref('');
const sending = ref(false);
const done = ref(null); // { kind: 'email', email } | { kind: 'push', mode }
const local = ref(localFollow(props.code));
const emailInput = ref(null);
const resultHeading = ref(null);
const startBtn = ref(null);

const lead = computed(() => (props.hasProblem ? t('follow.leadOpen') : t('follow.leadOk')));
const H = computed(() => `h${props.headingLevel}`);

async function toggle() {
  open.value = !open.value;
  if (open.value) {
    await nextTick();
    document.getElementById(`${uid}-form`)?.querySelector('input:checked, input')?.focus();
  }
}

async function showResult(value) {
  done.value = value;
  open.value = false;
  await nextTick();
  resultHeading.value?.focus();
  // Ολόκληρο το μήνυμα, μία φορά, από την κοινή περιοχή ανακοινώσεων.
  announce(
    value.kind === 'email'
      ? `${t('follow.sentTitle')}. ${t('follow.sentText', { email: value.email })}`
      : value.mode === 'until_fixed'
        ? t('follow.pushOnUntilFixed')
        : t('follow.pushOnText'),
  );
}

async function submit() {
  error.value = '';
  if (channel.value === 'email') {
    const v = email.value.trim();
    if (!v) error.value = t('errors.emailRequired');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) error.value = t('errors.badEmail');
    if (error.value) {
      emailInput.value?.focus();
      return;
    }
  }
  sending.value = true;
  announce(t('follow.sending'));
  try {
    if (channel.value === 'push') {
      const sub = await subscribePush();
      const r = await post('/follows', { placeCode: props.code, channel: 'push', mode: mode.value, push: sub, lang: locale.value, hp: hp.value });
      rememberFollow(props.code, { token: r.data.token, mode: r.data.mode });
      local.value = localFollow(props.code);
      await showResult({ kind: 'push', mode: r.data.mode });
    } else {
      await post('/follows', { placeCode: props.code, channel: 'email', mode: mode.value, email: email.value.trim(), lang: locale.value, hp: hp.value });
      await showResult({ kind: 'email', email: email.value.trim() });
    }
  } catch (e) {
    if (e.message === 'denied') error.value = t('follow.denied');
    else if (e.message === 'unavailable') error.value = t('errors.pushUnavailable');
    else error.value = t(e.data?.fields?.email || e.code || 'errors.server');
    await nextTick();
    if (channel.value === 'email') emailInput.value?.focus();
    else document.getElementById(`${uid}-error`)?.focus();
  } finally {
    sending.value = false;
  }
}

async function stopLocal() {
  const tok = local.value?.token;
  try {
    if (tok) await del(`/follows/${tok}`);
  } catch (e) {
    if (e.status !== 404) {
      error.value = t(e.code || 'errors.server');
      return;
    }
  }
  forgetFollow(props.code);
  local.value = null;
  done.value = null;
  announce(t('follow.stopped'));
  await nextTick();
  startBtn.value?.focus();
}
</script>

<template>
  <section class="bento-tile follow-tile" :aria-labelledby="`${uid}-h`">
    <div class="follow-head">
      <span class="follow-icon" aria-hidden="true"><AppIcon name="bell" size="1.25rem" /></span>
      <div>
        <component :is="H" :id="`${uid}-h`" class="follow-title">{{ t('follow.title') }}</component>
        <p class="follow-lead">{{ lead }}</p>
      </div>
    </div>

    <!-- Ενεργές σε αυτή τη συσκευή (push) -->
    <div v-if="local && !done" class="follow-on" role="group" :aria-labelledby="`${uid}-on`">
      <p :id="`${uid}-on`" class="follow-on-text">
        <AppIcon name="check-circle" size="1.125rem" />
        {{ local.mode === 'until_fixed' ? t('follow.pushOnUntilFixed') : t('follow.pushOnText') }}
      </p>
      <button type="button" class="btn" @click="stopLocal">{{ t('follow.stop') }}</button>
    </div>

    <!-- Αποτέλεσμα -->
    <div v-else-if="done" class="follow-result">
      <p ref="resultHeading" tabindex="-1" class="follow-result-h">
        <AppIcon :name="done.kind === 'email' ? 'mail' : 'check-circle'" size="1.125rem" />
        {{ done.kind === 'email' ? t('follow.sentTitle') : t('follow.pushOnTitle') }}
      </p>
      <template v-if="done.kind === 'email'">
        <p>{{ t('follow.sentText', { email: done.email }) }}</p>
        <p class="muted">{{ t('follow.sentSpam') }}</p>
      </template>
      <template v-else>
        <p>{{ done.mode === 'until_fixed' ? t('follow.pushOnUntilFixed') : t('follow.pushOnText') }}</p>
        <button type="button" class="btn" @click="stopLocal">{{ t('follow.stop') }}</button>
      </template>
    </div>

    <template v-else>
      <button
        v-if="!startOpen"
        ref="startBtn"
        type="button"
        class="btn btn-block follow-start"
        :aria-expanded="String(open)"
        :aria-controls="`${uid}-form`"
        @click="toggle"
      >
        <AppIcon name="bell" size="1.125rem" />{{ t('follow.start') }}
      </button>

      <form v-show="open" :id="`${uid}-form`" class="follow-form" novalidate @submit.prevent="submit">
        <fieldset v-if="support.supported || support.ios">
          <legend>{{ t('follow.how') }}</legend>
          <div class="tiles follow-tiles">
            <label class="tile">
              <input v-model="channel" type="radio" :name="`${uid}-ch`" value="email" />
              <span>
                <span class="tile-title">{{ t('follow.viaEmail') }}</span>
                <span class="tile-help">{{ t('follow.viaEmailHint') }}</span>
              </span>
            </label>
            <label class="tile" :class="{ 'tile-off': !support.supported }">
              <input v-model="channel" type="radio" :name="`${uid}-ch`" value="push" :disabled="!support.supported" :aria-describedby="`${uid}-push-help`" />
              <span>
                <span class="tile-title">{{ t('follow.viaPush') }}</span>
                <span :id="`${uid}-push-help`" class="tile-help">{{ support.supported ? t('follow.pushHint') : t('follow.pushIos') }}</span>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset v-if="hasProblem">
          <legend>{{ t('follow.howLong') }}</legend>
          <div class="tiles follow-tiles">
            <label class="tile">
              <input v-model="mode" type="radio" :name="`${uid}-mode`" value="until_fixed" :aria-describedby="`${uid}-uf`" />
              <span>
                <span class="tile-title">{{ t('follow.untilFixed') }}</span>
                <span :id="`${uid}-uf`" class="tile-help">{{ t('follow.untilFixedHint') }}</span>
              </span>
            </label>
            <label class="tile">
              <input v-model="mode" type="radio" :name="`${uid}-mode`" value="all" :aria-describedby="`${uid}-all`" />
              <span>
                <span class="tile-title">{{ t('follow.all') }}</span>
                <span :id="`${uid}-all`" class="tile-help">{{ t('follow.allHint') }}</span>
              </span>
            </label>
          </div>
        </fieldset>
        <p v-else class="muted follow-all-note">{{ t('follow.allHint') }}</p>

        <div v-if="channel === 'email'" class="field">
          <label :for="`${uid}-email`">{{ t('follow.email') }}</label>
          <span :id="`${uid}-email-hint`" class="hint">
            {{ t('follow.emailHint') }} <RouterLink :to="lp('/privacy')">{{ t('follow.privacy') }}</RouterLink>
          </span>
          <input
            :id="`${uid}-email`"
            ref="emailInput"
            v-model="email"
            type="email"
            name="email"
            autocomplete="email"
            inputmode="email"
            spellcheck="false"
            required
            :aria-invalid="error ? 'true' : 'false'"
            :aria-describedby="`${uid}-email-hint${error ? ` ${uid}-error` : ''}`"
          />
        </div>
        <p v-if="error" :id="`${uid}-error`" class="field-error" tabindex="-1">
          <AppIcon name="alert-triangle" size="1.125rem" />{{ error }}
        </p>

        <!-- Honeypot: εκτός οθόνης, χωρίς εστίαση, κρυφό από αναγνώστες οθόνης -->
        <div class="hp" aria-hidden="true">
          <label :for="`${uid}-hp`">Website</label>
          <input :id="`${uid}-hp`" v-model="hp" type="text" tabindex="-1" autocomplete="off" />
        </div>

        <div class="follow-actions">
          <button type="submit" class="btn btn-primary" :disabled="sending">{{ sending ? t('follow.sending') : t('follow.submit') }}</button>
          <button v-if="!startOpen" type="button" class="btn btn-ghost" @click="toggle(); startBtn?.focus()">{{ t('follow.cancel') }}</button>
        </div>
      </form>
    </template>
  </section>
</template>

<style scoped>
.follow-tile { margin: var(--space-6) 0; }
.follow-head { display: flex; flex-wrap: wrap; gap: var(--space-3); align-items: flex-start; }
.follow-head > div { flex: 1 1 12rem; min-width: 0; }
.follow-icon { display: grid; place-items: center; flex: none; width: 2.5rem; height: 2.5rem; border-radius: 0.75rem; background: var(--tint-blue); color: var(--primary); }
.follow-title { margin: 0; font-size: var(--fs-lg); overflow-wrap: break-word; hyphens: auto; }
.follow-lead { margin: 0.15rem 0 0; color: var(--text-2); }
.follow-start { margin-top: var(--space-4); display: inline-flex; justify-content: center; gap: 0.5rem; }
.follow-form { margin-top: var(--space-2); }
.follow-tiles { grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr)); }
.tile-off { cursor: not-allowed; opacity: 1; background: var(--surface-2); }
.tile-off .tile-title { color: var(--text-2); }
.follow-all-note { margin: var(--space-3) 0 0; font-size: var(--fs-sm); }
.follow-actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-4); }
.follow-on { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); margin-top: var(--space-4); }
.follow-on-text, .follow-result-h { display: flex; gap: 0.4rem; align-items: center; margin: 0; font-weight: 650; color: var(--ok-text, var(--text)); }
.follow-result { margin-top: var(--space-4); }
.follow-result p { margin: 0 0 var(--space-2); }
.follow-result-h:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
</style>
