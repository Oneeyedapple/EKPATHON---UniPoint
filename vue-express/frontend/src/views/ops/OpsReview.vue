<script setup>
// Έλεγχος ύποπτων αναφορών: έγκριση (μπαίνει στην ένδειξη) ή απόρριψη (μένει εκτός).
import { onMounted } from 'vue';
import { get, post } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { dateTimeOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';

usePageTitle(() => t('ops.review'));
const api = useApi(() => get('/ops/review'));
onMounted(() => api.load());

async function decide(r, decision) {
  try {
    await post(`/ops/review/${r.id}`, { decision });
    announce(t(decision === 'approve' ? 'ops.approve' : 'ops.reject') + ': ' + pick(r.place.name));
    api.load();
  } catch (e) {
    announce(t(e.code), 'assertive');
  }
}
</script>

<template>
  <h1>{{ t('ops.review') }}</h1>
  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" :empty="api.data.value && !api.data.value.length" :empty-text="t('ops.reviewEmpty')" @retry="api.load()">
    <ul class="plain">
      <li v-for="r in api.data.value || []" :key="r.id" class="card">
        <h2 class="first"><RouterLink :to="lp(`/p/${r.place.code}`)">{{ pick(r.place.name) }}</RouterLink> <span class="muted">· {{ r.institution }}</span></h2>
        <p>
          <strong>{{ t('ops.reason') }}:</strong> {{ t(`ops.reasons.${r.reason}`) }} ·
          {{ t(`staff.reportKinds.${r.kind}`) }}<template v-if="r.category"> · {{ t(`categories.${r.category}.label`) }}</template> ·
          <time :datetime="r.at">{{ dateTimeOf(r.at) }}</time>
        </p>
        <p v-if="r.text">«{{ r.text }}»</p>
        <p class="muted">{{ t('ops.device24h', { n: r.device24h }) }}</p>
        <div class="row">
          <button type="button" class="btn btn-primary btn-small" @click="decide(r, 'approve')">{{ t('ops.approve') }}</button>
          <button type="button" class="btn btn-danger btn-small" @click="decide(r, 'reject')">{{ t('ops.reject') }}</button>
        </div>
      </li>
    </ul>
  </PageState>
</template>

<style scoped>
.first { margin-top: 0; font-size: 1.15rem; }
li.card { margin-bottom: 0.75rem; }
</style>
