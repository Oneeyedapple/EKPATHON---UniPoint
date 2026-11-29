<script setup>
// Σελίδα ενέργειας από το email: το GET δεν αλλάζει τίποτα· η αλλαγή γίνεται μόνο με το κουμπί (POST).
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { get, post } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import PageState from '@/components/layout/PageState.vue';

const route = useRoute();
const api = useApi(() => get(`/a/${route.params.token}`));
const a = computed(() => api.data.value);
const note = ref('');
const eta = ref('');
const done = ref(false);
const sending = ref(false);
const err = ref(null);

usePageTitle(() => t('action.title'));
onMounted(() => api.load());

const blocked = computed(() => {
  if (api.error.value) return api.error.value.status === 404 ? 'invalid' : null;
  if (!a.value) return null;
  if (a.value.expired) return 'expired';
  if (a.value.used && !done.value) return 'used';
  if (a.value.incident.closed && !done.value) return 'closed';
  return null;
});

async function confirm() {
  sending.value = true;
  err.value = null;
  try {
    const { data } = await post(`/a/${route.params.token}`, { note: note.value || undefined, eta: eta.value || null });
    api.data.value = data;
    done.value = true;
    announce(t('action.done', { status: t(`status.${data.incident.officialStatus}.label`) }));
  } catch (e) {
    err.value = e;
    announce(t(e.code), 'assertive');
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="container">
    <h1>{{ t('action.title') }}</h1>
    <PageState :loading="api.loading.value && !a" :error="blocked ? null : api.error.value" @retry="api.load()">
      <template v-if="blocked">
        <p class="callout callout-warn">{{ t(`action.${blocked}`) }}</p>
        <RouterLink class="btn btn-primary btn-block" :to="lp('/staff/login')">{{ t('action.login') }}</RouterLink>
      </template>

      <template v-else-if="a">
        <section class="card">
          <h2 class="inc-title">{{ pick(a.incident.place.name) }}</h2>
          <p class="muted">
            {{ pick(a.incident.place.institution) }} · {{ pick(a.incident.place.building) }}<template v-if="a.incident.place.floor"> · {{ pick(a.incident.place.floor) }}</template> · {{ a.incident.place.code }}
          </p>
          <p>{{ t(`categories.${a.incident.category}.label`) }} · {{ t('action.reporters', { n: a.incident.reporters }) }}</p>
          <p class="row"><StatusBadge :level="a.incident.level" /> <OfficialTag :status="a.incident.officialStatus" with-label /></p>
        </section>

        <p v-if="done" role="status" class="callout callout-ok">{{ t('action.done', { status: t(`status.${a.incident.officialStatus}.label`) }) }}</p>

        <form v-else @submit.prevent="confirm">
          <p>{{ t('action.lead') }} <strong>{{ t(`status.${a.action}.label`) }}</strong></p>
          <div v-if="a.action === 'in_progress'" class="field">
            <label for="eta">{{ t('action.etaLabel') }} <span class="muted">({{ t('common.optional') }})</span></label>
            <input id="eta" v-model="eta" type="date" />
          </div>
          <div class="field">
            <label for="note">{{ t('action.noteLabel') }} <span class="muted">({{ t('common.optional') }})</span></label>
            <span id="note-hint" class="hint">{{ t('action.noteHint') }}</span>
            <textarea id="note" v-model="note" rows="3" maxlength="500" aria-describedby="note-hint" />
          </div>
          <p v-if="err" class="callout-danger" role="alert">{{ t(err.code) }}</p>
          <div class="actions">
            <button type="submit" class="btn btn-primary btn-block btn-big" :disabled="sending">
              {{ t('action.confirm', { action: t(`status.${a.action}.label`) }) }}
            </button>
          </div>
        </form>
      </template>
    </PageState>
  </div>
</template>

<style scoped>
.inc-title { margin-top: 0; }
</style>
