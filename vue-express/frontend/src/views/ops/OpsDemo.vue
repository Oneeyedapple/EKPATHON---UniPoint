<script setup>
// Εργαλεία demo: «Αποστολή σύνοψης τώρα», «Επαναφορά δεδομένων επίδειξης», λωρίδα demo,
// συσκευή χωρίς όρια, και τα «Εισερχόμενα επίδειξης» (ζωντανά).
import { onMounted, ref } from 'vue';
import { get, post, put } from '@/api/client';
import { t } from '@/i18n';
import { useApi, usePageTitle, announce, appConfig, loadConfig } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { dateTimeOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';

usePageTitle(() => t('ops.demo'));
const inbox = useApi(() => get('/ops/demo/inbox'), { announceLoading: false });
onMounted(() => inbox.load());
useLive('inbox', () => inbox.load(), '/ops/events');

const msg = ref('');
const busy = ref(false);
const confirmReset = ref(false);
const open = ref(null);
const mode = ref('html');

async function run(fn, okMsg) {
  busy.value = true;
  msg.value = '';
  try {
    const out = await fn();
    msg.value = typeof okMsg === 'function' ? okMsg(out) : okMsg;
    announce(msg.value);
    inbox.load();
  } catch (e) {
    msg.value = t(e.code);
    announce(msg.value, 'assertive');
  } finally {
    busy.value = false;
  }
}
const digest = () => run(async () => (await post('/ops/demo/digest-now')).data, (o) => t('ops.digestDone', { emails: o.emails ?? 0, incidents: o.incidents ?? 0 }));
function reset() {
  if (!confirmReset.value) {
    confirmReset.value = true;
    announce(t('ops.resetConfirm'));
    return;
  }
  confirmReset.value = false;
  run(() => post('/ops/demo/reset'), t('ops.resetDone'));
}
const banner = (e) => run(async () => {
  await put('/ops/demo/banner', { on: e.target.checked });
  await loadConfig();
}, t('staff.saved'));
const allow = () => run(() => post('/ops/demo/allowlist'), t('ops.allowlistDone'));
</script>

<template>
  <h1>{{ t('ops.demo') }}</h1>
  <p v-if="msg" class="callout" role="status">{{ msg }}</p>
  <div class="row tools">
    <button type="button" class="btn btn-primary" :disabled="busy" @click="digest">{{ t('ops.digestNow') }}</button>
    <button type="button" class="btn btn-danger" :disabled="busy" @click="reset">{{ confirmReset ? t('ops.resetConfirm') : t('ops.reset') }}</button>
    <button type="button" class="btn" :disabled="busy" @click="allow">{{ t('ops.allowlist') }}</button>
  </div>
  <label class="check"><input type="checkbox" role="switch" :checked="appConfig.demoBanner" @change="banner" />{{ t('ops.banner') }}</label>

  <h2>{{ t('ops.inbox') }}</h2>
  <PageState :loading="inbox.loading.value && !inbox.data.value" :error="inbox.error.value" :empty="inbox.data.value && !inbox.data.value.length" :empty-text="t('ops.inboxEmpty')" @retry="inbox.load()">
    <ul class="plain">
      <li v-for="m in inbox.data.value || []" :key="m.id" class="card mail">
        <button type="button" class="mail-head" :aria-expanded="open === m.id ? 'true' : 'false'" @click="open = open === m.id ? null : m.id">
          <strong>{{ m.subject }}</strong>
          <span class="muted">{{ t('ops.to') }}: {{ m.to_email }} · {{ dateTimeOf(m.created_at) }} · {{ m.kind }}</span>
        </button>
        <div v-if="open === m.id" class="mail-body">
          <div class="row" role="group">
            <button type="button" class="btn btn-small" :aria-pressed="mode === 'html' ? 'true' : 'false'" @click="mode = 'html'">{{ t('ops.showHtml') }}</button>
            <button type="button" class="btn btn-small" :aria-pressed="mode === 'text' ? 'true' : 'false'" @click="mode = 'text'">{{ t('ops.showText') }}</button>
          </div>
          <!-- Το HTML του email σε απομονωμένο iframe (χωρίς scripts). Οι σύνδεσμοι ανοίγουν σε νέα καρτέλα. -->
          <iframe v-if="mode === 'html'" :srcdoc="m.html.replace('<head>', '<head><base target=&quot;_blank&quot;>')" sandbox="allow-popups allow-popups-to-escape-sandbox" :title="m.subject" class="frame" />
          <pre v-else class="text">{{ m.text }}</pre>
        </div>
      </li>
    </ul>
  </PageState>
</template>

<style scoped>
.tools { margin-bottom: 0.75rem; }
.mail { padding: 0; }
.mail-head { width: 100%; text-align: left; background: none; border: 0; padding: 0.9rem 1rem; color: var(--text); font: inherit; display: flex; flex-direction: column; gap: 0.2rem; cursor: pointer; min-height: 2.75rem; }
.mail-body { padding: 0 1rem 1rem; }
.frame { width: 100%; height: 34rem; border: 1px solid var(--border-soft); border-radius: 0.5rem; background: #fff; margin-top: 0.5rem; }
.text { white-space: pre-wrap; font-size: 0.85rem; background: var(--surface-2); padding: 0.75rem; border-radius: 0.5rem; margin-top: 0.5rem; }
</style>
