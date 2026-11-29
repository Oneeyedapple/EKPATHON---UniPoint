<script setup>
// Καρτέλα συμβάντος: σημείο, ιστορικό, ιδιωτικά κείμενα, χρόνοι, κουμπιά ανά ρόλο, σημείωση προς τους χρήστες.
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { get, patch } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { staff } from '@/composables/useStaff';
import { dateTimeOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import Breadcrumbs from '@/components/layout/Breadcrumbs.vue';

const route = useRoute();
const api = useApi(() => get(`/staff/incidents/${route.params.id}`));
const inc = computed(() => api.data.value);
const note = ref('');
const eta = ref('');
const busy = ref(false);
const err = ref(null);
const canEdit = computed(() => staff.me && staff.me.role !== 'ops');

usePageTitle(() => (inc.value ? `${t('staff.incident')}: ${pick(inc.value.place.name)}` : t('staff.incident')));
onMounted(() => api.load());
watch(inc, (v) => {
  if (v) {
    note.value = v.publicNote ?? '';
    eta.value = v.eta ?? '';
  }
});
useLive('place', (d) => {
  if (d.resync || d.place?.incident?.id === route.params.id || d.place?.code === inc.value?.place.code) api.load();
});

async function change(body, message) {
  busy.value = true;
  err.value = null;
  try {
    api.data.value = await patch(`/staff/incidents/${route.params.id}`, body);
    announce(message);
  } catch (e) {
    err.value = e;
    announce(t(e.code), 'assertive');
  } finally {
    busy.value = false;
  }
}
const setStatus = (s) =>
  change({ status: s, ...(s === 'in_progress' && eta.value ? { eta: eta.value } : {}) }, t('staff.statusChanged', { status: t(`status.${s}.label`) }));
const saveNote = () => change({ publicNote: note.value || null, eta: eta.value || null }, t('staff.saved'));
</script>

<template>
  <Breadcrumbs :items="[{ label: t('staff.incidents'), to: lp('/staff') }, { label: inc ? pick(inc.place.name) : '…' }]" />
  <PageState :loading="api.loading.value && !inc" :error="api.error.value" @retry="api.load()">
    <template v-if="inc">
      <h1>{{ pick(inc.place.name) }}</h1>
      <p class="muted">
        {{ pick(inc.institution) }} · {{ pick(inc.place.building.name) }}<template v-if="inc.place.floor"> · {{ pick(inc.place.floor) }}</template> ·
        <RouterLink :to="lp(`/p/${inc.place.code}`)">{{ inc.place.code }}</RouterLink>
      </p>
      <p class="row">
        <StatusBadge :level="inc.level" />
        <OfficialTag :status="inc.officialStatus" with-label />
        <span>{{ t(`categories.${inc.category}.label`) }}</span>
      </p>

      <section v-if="canEdit" aria-labelledby="actions-title" class="card">
        <h2 id="actions-title" class="first">{{ t('staff.actions') }}</h2>
        <p v-if="err" class="callout-danger" role="alert">{{ t(err.code) }}</p>
        <div class="field eta-field">
          <label for="eta">{{ t('staff.eta') }} <span class="muted">({{ t('common.optional') }})</span></label>
          <input id="eta" v-model="eta" type="date" />
        </div>
        <div v-if="inc.allowedActions.length" class="row">
          <button v-for="s in inc.allowedActions" :key="s" type="button" class="btn" :disabled="busy" @click="setStatus(s)">
            {{ t(`status.${s}.label`) }}
          </button>
        </div>
        <p v-else class="muted">{{ t('staff.noActions') }}</p>

        <div class="field">
          <label for="pnote">{{ t('staff.publicNote') }}</label>
          <span id="pnote-hint" class="hint">{{ t('staff.publicNoteHint') }}</span>
          <textarea id="pnote" v-model="note" rows="3" maxlength="500" aria-describedby="pnote-hint" />
        </div>
        <button type="button" class="btn btn-primary" :disabled="busy" @click="saveNote">{{ t('staff.saveNote') }}</button>
      </section>

      <h2>{{ t('staff.times') }}</h2>
      <dl class="times">
        <div><dt>{{ t('staff.opened') }}</dt><dd>{{ dateTimeOf(inc.openedAt) }}</dd></div>
        <div v-if="inc.sentAt"><dt>{{ t('staff.sent') }}</dt><dd>{{ dateTimeOf(inc.sentAt) }}</dd></div>
        <div v-if="inc.firstResponseAt"><dt>{{ t('staff.firstResponse') }}</dt><dd>{{ dateTimeOf(inc.firstResponseAt) }}</dd></div>
        <div v-if="inc.closedAt"><dt>{{ t('staff.closedAt') }}</dt><dd>{{ dateTimeOf(inc.closedAt) }}</dd></div>
      </dl>

      <h2>{{ t('staff.reportsTitle') }} ({{ inc.reportsList.length }})</h2>
      <ol class="reports">
        <li v-for="r in inc.reportsList" :key="r.id" class="card">
          <p class="row">
            <strong>{{ t(`staff.reportKinds.${r.kind}`) }}</strong>
            <time :datetime="r.at" class="muted">{{ dateTimeOf(r.at) }}</time>
            <span v-if="r.review !== 'ok'" class="tag">{{ r.review }}</span>
          </p>
          <p v-if="r.details.length" class="muted">{{ r.details.map((d) => t(`details.${d}`)).join(' · ') }}</p>
          <p v-if="r.text">«{{ r.text }}»</p>
          <p v-else class="muted">{{ t('staff.noText') }}</p>
        </li>
      </ol>

      <h2>{{ t('staff.timeline') }}</h2>
      <ol class="timeline">
        <li v-for="(e, i) in inc.events" :key="i">
          <time :datetime="e.at">{{ dateTimeOf(e.at) }}</time>
          {{ t(`place.events.${e.kind}`, { status: e.status ? t(`status.${e.status}.label`) : '' }) }}
          <span class="muted">· {{ e.actorName || t(`staff.actor.${e.actorType}`) }}<template v-if="e.actorRole && !e.actorName"> ({{ t(`staff.roles.${e.actorRole}`) }})</template></span>
          <template v-if="e.note && (e.kind === 'note' || e.kind === 'eta')">: «{{ e.note }}»</template>
        </li>
      </ol>
    </template>
  </PageState>
</template>

<style scoped>
.first { margin-top: 0; }
.eta-field { max-width: 16rem; }
.times { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: 0.5rem; }
.times dt { font-weight: 700; }
.times dd { margin: 0; }
.reports { padding-left: 1.4rem; }
.reports p { margin: 0.2rem 0; }
</style>
