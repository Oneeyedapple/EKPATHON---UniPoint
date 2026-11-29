<script setup>
// Ουρά QR: σημείο, τύπος βλάβης, πότε δηλώθηκε, πόσες δηλώσεις. Ανάθεση, «Εκτύπωση νέου», «Αντικαταστάθηκε».
import { onMounted, reactive } from 'vue';
import { get, patch } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { dateTimeOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';

usePageTitle(() => t('ops.qr'));
const api = useApi(() => get('/ops/qr'));
const assignees = reactive({});
onMounted(() => api.load());
useLive('qr', () => api.load(), '/ops/events');

async function update(q, body, msg) {
  try {
    await patch(`/ops/qr/${q.placeId}`, body);
    announce(msg);
    api.load();
  } catch (e) {
    announce(t(e.code), 'assertive');
  }
}
</script>

<template>
  <h1>{{ t('ops.qr') }}</h1>
  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" :empty="api.data.value && !api.data.value.length" :empty-text="t('ops.qrEmpty')" @retry="api.load()">
    <ul class="plain">
      <li v-for="q in api.data.value || []" :key="q.placeId" class="card">
        <h2 class="first">{{ pick(q.name) }} <span class="muted">· {{ q.code }}</span></h2>
        <p class="muted">{{ q.institution }} · {{ q.building }} · {{ t(`staff.qrStatus.${q.qrStatus}`) }}</p>
        <p>
          <strong>{{ t('ops.problem') }}:</strong> {{ q.problems.map((p) => t(`qr.${p}`)).join(', ') }} ·
          <strong>{{ t('ops.declarations') }}:</strong> {{ q.reports }} ·
          <strong>{{ t('ops.reportedAt') }}:</strong> {{ dateTimeOf(q.firstAt) }}
        </p>
        <ul v-if="q.texts.length"><li v-for="(x, i) in q.texts" :key="i">«{{ x }}»</li></ul>
        <form class="row" @submit.prevent="update(q, { assignee: assignees[q.placeId] ?? q.assignee ?? '' }, t('staff.saved'))">
          <label :for="`as-${q.placeId}`">{{ t('ops.assignee') }}</label>
          <input :id="`as-${q.placeId}`" v-model="assignees[q.placeId]" type="text" :placeholder="q.assignee || ''" class="assignee" />
          <button type="submit" class="btn btn-small">{{ t('ops.assign') }}</button>
        </form>
        <div class="row btns">
          <RouterLink class="btn btn-small" :to="lp(`/staff/places/${q.code}/print`)">{{ t('ops.printNew') }}</RouterLink>
          <button type="button" class="btn btn-small" @click="update(q, { status: 'scheduled' }, t('ops.scheduled'))">{{ t('ops.scheduled') }}</button>
          <button type="button" class="btn btn-small btn-primary" @click="update(q, { status: 'replaced' }, t('ops.replaced'))">{{ t('ops.replaced') }}</button>
        </div>
      </li>
    </ul>
  </PageState>
</template>

<style scoped>
.first { margin-top: 0; font-size: 1.15rem; }
.assignee { max-width: 14rem; }
.btns { margin-top: 0.5rem; }
li.card { margin-bottom: 0.75rem; }
</style>
