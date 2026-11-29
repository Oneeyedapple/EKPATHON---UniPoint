<script setup>
import { onMounted } from 'vue';
import { get } from '@/api/client';
import { t, lp } from '@/i18n';
import { useApi, usePageTitle } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { dateTimeOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';

usePageTitle(() => t('ops.overview'));
const api = useApi(() => get('/ops/overview'), { announceLoading: false });
onMounted(() => api.load());
for (const ev of ['place', 'qr', 'inbox']) useLive(ev, () => api.load(), '/ops/events');

const cards = [
  ['open_incidents', 'ops.openIncidents', '/staff'],
  ['unanswered', 'ops.unanswered', '/staff'],
  ['qr_pending', 'ops.qrPending', '/ops/qr'],
  ['review_pending', 'ops.reviewPending', '/ops/review'],
  ['outbox_pending', 'ops.outboxPending', '/ops/demo'],
  ['outbox_failed', 'ops.outboxFailed', '/ops/demo'],
];
</script>

<template>
  <h1>{{ t('ops.overview') }}</h1>
  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <template v-if="api.data.value">
      <ul class="plain grid">
        <li v-for="[key, label, to] in cards" :key="key">
          <RouterLink :to="lp(to)" class="card card-link stat">
            <span class="num-big">{{ api.data.value[key] }}</span>
            <span>{{ t(label) }}</span>
          </RouterLink>
        </li>
      </ul>
      <p class="muted">{{ t('ops.live') }}: {{ api.data.value.live.public }} / {{ api.data.value.live.ops }}</p>
      <h2>{{ t('ops.lastRuns') }}</h2>
      <p v-if="!api.data.value.lastRuns.length" class="muted">{{ t('ops.neverRan') }}</p>
      <ul v-else class="plain card">
        <li v-for="r in api.data.value.lastRuns" :key="r.id" class="place-row">
          <span class="name">{{ dateTimeOf(r.started_at) }}</span>
          <span>{{ r.trigger }}</span>
          <span>{{ t('ops.emails', { n: r.emails_sent }) }}</span>
          <span v-if="r.error" class="field-error">{{ r.error }}</span>
        </li>
      </ul>
    </template>
  </PageState>
</template>

<style scoped>
.grid { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); }
.stat { flex-direction: column; align-items: flex-start; height: 100%; }
.num-big { font-size: 2rem; font-weight: 800; color: var(--primary); }
</style>
