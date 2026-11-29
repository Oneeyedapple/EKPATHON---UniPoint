<script setup>
// Ρυθμίσεις ιδρύματος (διαχειριστής ιδρύματος· η ομάδα επιλέγει ίδρυμα).
import { onMounted, reactive, ref, watch } from 'vue';
import { STAFF_ROLES } from '@unipoint/shared/constants';
import { get, post, put, patch } from '@/api/client';
import { t, pick } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { staff } from '@/composables/useStaff';
import PageState from '@/components/layout/PageState.vue';
import UiSelect from '@/components/ui/UiSelect.vue';
import { vScrollRegion } from '@/utils/scrollRegion';

usePageTitle(() => t('staff.settings'));
const isOps = staff.me?.role === 'ops';
const instSlug = ref(isOps ? '' : null);
const institutions = useApi(() => get('/institutions'), { announceLoading: false });
const api = useApi(() => get('/staff/settings', instSlug.value ? { institution: instSlug.value } : undefined));
const q = () => (instSlug.value ? `?institution=${encodeURIComponent(instSlug.value)}` : '');

const hours = reactive({ workStart: 8, workEnd: 16, porterPhone: '' });
const routing = ref([]);
const invite = reactive({ email: '', name: '', role: 'typa' });
const msg = ref('');
const err = ref(null);

function fill(s) {
  if (!s) return;
  Object.assign(hours, { workStart: s.institution.workStart, workEnd: s.institution.workEnd, porterPhone: s.institution.porterPhone ?? '' });
  routing.value = s.routing.map((r) => ({ category: r.category, to: r.toEmails.join(', '), cc: r.ccEmails.join(', ') }));
}
watch(() => api.data.value, fill);
onMounted(() => {
  if (isOps) institutions.load();
  else api.load();
});
watch(instSlug, (v) => v && api.load());

async function run(fn, okMessage) {
  err.value = null;
  msg.value = '';
  try {
    const out = await fn();
    if (out && out.institution) api.data.value = out;
    msg.value = okMessage(out);
    announce(msg.value);
  } catch (e) {
    err.value = e;
    announce(t(e.code), 'assertive');
  }
}
const split = (s) => s.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
const saveHours = () => run(() => put(`/staff/settings/hours${q()}`, { ...hours, porterPhone: hours.porterPhone || null }), () => t('staff.saved'));
const saveRouting = () =>
  run(() => put(`/staff/settings/routing${q()}`, routing.value.map((r) => ({ category: r.category, toEmails: split(r.to), ccEmails: split(r.cc) }))), () => t('staff.saved'));
const sendInvite = () =>
  run(async () => {
    const { data } = await post(`/staff/settings/users${q()}`, invite);
    Object.assign(invite, { email: '', name: '', role: 'typa' });
    return data;
  }, () => t('staff.saved'));
const toggleUser = (u) => run(() => patch(`/staff/settings/users/${u.id}${q()}`, { active: !u.active }), () => t('staff.saved'));
const testEmail = () => run(async () => (await post(`/staff/settings/test-email${q()}`)).data, (out) => t('staff.testSent', { n: out.sent }));
</script>

<template>
  <h1>{{ t('staff.settings') }}</h1>

  <div v-if="isOps" class="field narrow">
    <UiSelect
      id="inst"
      v-model="instSlug"
      :label="t('staff.chooseInstitution')"
      placeholder="—"
      :options="[{ value: '', label: '—', disabled: true }, ...(institutions.data.value || []).map((i) => ({ value: i.slug, label: pick(i.short) }))]"
    />
  </div>

  <p v-if="msg" class="callout callout-ok" role="status">{{ msg }}</p>
  <p v-if="err" class="callout-danger" role="alert">{{ t(err.code) }}<template v-if="err.data?.fields"> ({{ Object.values(err.data.fields).map((k) => t(k)).join(', ') }})</template></p>

  <PageState v-if="!isOps || instSlug" :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <template v-if="api.data.value">
      <section class="card">
        <h2 class="first">{{ t('staff.hours') }}</h2>
        <form class="row form-row" @submit.prevent="saveHours">
          <div><label for="ws">{{ t('staff.workStart') }}</label><input id="ws" v-model.number="hours.workStart" type="number" min="0" max="23" /></div>
          <div><label for="we">{{ t('staff.workEnd') }}</label><input id="we" v-model.number="hours.workEnd" type="number" min="1" max="24" /></div>
          <div class="grow"><label for="pp">{{ t('staff.porter') }}</label><input id="pp" v-model="hours.porterPhone" type="tel" autocomplete="tel" /></div>
          <button type="submit" class="btn btn-primary">{{ t('common.save') }}</button>
        </form>
      </section>

      <section class="card">
        <h2 class="first">{{ t('staff.routing') }}</h2>
        <p class="muted">{{ t('staff.routingHint') }}</p>
        <form @submit.prevent="saveRouting">
          <div v-scroll-region="t('staff.routing')" class="table-wrap">
            <table>
              <thead><tr><th scope="col">{{ t('filters.category') }}</th><th scope="col">{{ t('staff.to') }}</th><th scope="col">{{ t('staff.cc') }}</th></tr></thead>
              <tbody>
                <tr v-for="r in routing" :key="r.category">
                  <th scope="row">{{ t(`categories.${r.category}.label`) }}</th>
                  <td><label class="sr-only" :for="`to-${r.category}`">{{ t('staff.to') }}: {{ t(`categories.${r.category}.label`) }}</label><input :id="`to-${r.category}`" v-model="r.to" type="text" inputmode="email" /></td>
                  <td><label class="sr-only" :for="`cc-${r.category}`">{{ t('staff.cc') }}: {{ t(`categories.${r.category}.label`) }}</label><input :id="`cc-${r.category}`" v-model="r.cc" type="text" inputmode="email" /></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="row actions-row">
            <button type="submit" class="btn btn-primary">{{ t('common.save') }}</button>
            <button type="button" class="btn" @click="testEmail">{{ t('staff.testEmail') }}</button>
          </div>
        </form>
      </section>

      <section class="card">
        <h2 class="first">{{ t('staff.users') }}</h2>
        <div v-scroll-region="t('staff.users')" class="table-wrap">
          <table>
            <thead><tr><th scope="col">{{ t('staff.name') }}</th><th scope="col">{{ t('staff.role') }}</th><th scope="col">{{ t('staff.cols.status') }}</th><th scope="col"><span class="sr-only">{{ t('staff.actions') }}</span></th></tr></thead>
            <tbody>
              <tr v-for="u in api.data.value.users" :key="u.id">
                <th scope="row">{{ u.name }}<br /><span class="muted">{{ u.email }}</span></th>
                <td>{{ t(`staff.roles.${u.role}`) }}</td>
                <td>
                  <span v-if="u.invited">{{ t('staff.invited') }}</span>
                  <span v-else-if="u.mfa">{{ t('staff.mfaOn') }}</span>
                  <span v-if="!u.active"> · {{ t('staff.deactivate') }}</span>
                </td>
                <td>
                  <button v-if="u.id !== staff.me?.id" type="button" class="btn btn-small" @click="toggleUser(u)">
                    {{ u.active ? t('staff.deactivate') : t('staff.activate') }}<span class="sr-only">: {{ u.name }}</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <h3>{{ t('staff.invite') }}</h3>
        <form class="row form-row" @submit.prevent="sendInvite">
          <div class="grow"><label for="iv-name">{{ t('staff.name') }}</label><input id="iv-name" v-model="invite.name" type="text" autocomplete="off" required /></div>
          <div class="grow"><label for="iv-email">{{ t('staff.email') }}</label><input id="iv-email" v-model="invite.email" type="email" autocomplete="off" required /></div>
          <UiSelect id="iv-role" v-model="invite.role" :label="t('staff.role')" :options="STAFF_ROLES.map((r) => ({ value: r, label: t(`staff.roles.${r}`) }))" />
          <button type="submit" class="btn btn-primary">{{ t('staff.invite') }}</button>
        </form>
      </section>
    </template>
  </PageState>
</template>

<style scoped>
.first { margin-top: 0; }
.card { margin-bottom: 1rem; }
.narrow { max-width: 20rem; }
.form-row { align-items: flex-end; gap: 0.75rem; }
.form-row label { display: block; font-size: 0.95rem; }
.form-row input[type='number'] { width: 6rem; }
.actions-row { margin-top: 0.75rem; }
</style>
