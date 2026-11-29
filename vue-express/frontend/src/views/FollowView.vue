<script setup>
// Σελίδα του συνδέσμου από το email (/f/:token): επιβεβαίωση ή διακοπή ειδοποιήσεων.
// Το άνοιγμα της σελίδας ΔΕΝ αλλάζει τίποτα (τα φίλτρα των email ανοίγουν συνδέσμους μόνα τους).
// Κάθε ενέργεια είναι κουμπί· μετά, η εστίαση πηγαίνει στον νέο τίτλο και το μήνυμα ανακοινώνεται
// ΜΙΑ φορά, από την κοινή περιοχή ανακοινώσεων (όχι και από role=status που μόλις εμφανίστηκε).
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { get, post, del } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { usePageTitle, announce } from '@/composables/core';
import { dateOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import AppIcon from '@/components/AppIcon.vue';

const route = useRoute();
const data = ref(null);
const loading = ref(true);
const error = ref(null);
const state = ref('view'); // view | stopped | gone
const busy = ref(false);
const heading = ref(null);
const actionError = ref('');

usePageTitle(() => t('follow.manage.pageTitle'));

const title = computed(() => {
  if (state.value === 'stopped') return t('follow.manage.stoppedTitle');
  if (state.value === 'gone') return t('follow.manage.goneTitle');
  if (!data.value) return t('follow.manage.pageTitle');
  return data.value.confirmed ? t('follow.manage.activeTitle') : t('follow.manage.confirmTitle');
});

async function load() {
  loading.value = true;
  error.value = null;
  try {
    data.value = await get(`/follows/${encodeURIComponent(route.params.token)}`);
  } catch (e) {
    if (e.status === 404) state.value = 'gone';
    else error.value = e;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function focusTitle(msg) {
  await nextTick();
  heading.value?.focus();
  if (msg) announce(msg);
}

async function confirm() {
  busy.value = true;
  actionError.value = '';
  try {
    const r = await post(`/follows/${encodeURIComponent(route.params.token)}/confirm`);
    data.value = r.data;
    await focusTitle(t('follow.manage.confirmed'));
  } catch (e) {
    if (e.status === 404) state.value = 'gone';
    else actionError.value = t(e.code || 'errors.server');
    await focusTitle();
  } finally {
    busy.value = false;
  }
}

async function stop() {
  busy.value = true;
  actionError.value = '';
  try {
    await del(`/follows/${encodeURIComponent(route.params.token)}`);
    state.value = 'stopped';
    announce(t('follow.manage.stoppedText'));
  } catch (e) {
    if (e.status === 404) state.value = 'gone';
    else actionError.value = t(e.code || 'errors.server');
  } finally {
    busy.value = false;
    await focusTitle();
  }
}
</script>

<template>
  <div class="follow-page">
    <h1 ref="heading" tabindex="-1">{{ title }}</h1>
    <PageState :loading="loading" :error="error" @retry="load">
      <template v-if="state === 'stopped'">
        <p class="callout callout-ok">{{ t('follow.manage.stoppedText') }}</p>
        <p v-if="data"><RouterLink :to="lp(`/p/${data.place.code}`)">{{ t('follow.manage.openPlace') }}: {{ pick(data.place.name) }}</RouterLink></p>
      </template>

      <template v-else-if="state === 'gone'">
        <p class="callout callout-warn">{{ t('follow.manage.goneText') }}</p>
        <p><RouterLink :to="lp('/')">{{ t('follow.manage.home') }}</RouterLink></p>
      </template>

      <template v-else-if="data">
        <p v-if="data.confirmed" class="callout callout-ok confirmed-line">
          <AppIcon name="check-circle" size="1.125rem" />{{ t('follow.manage.confirmed') }}
        </p>

        <dl class="bento-tile follow-facts">
          <div>
            <dt>{{ t('follow.manage.for') }}</dt>
            <dd>
              <strong>{{ pick(data.place.name) }}</strong>
              <span class="muted"> · {{ pick(data.place.building) }} · {{ pick(data.place.institution) }}</span>
              <span class="facts-status"><StatusBadge :level="data.place.level" /></span>
            </dd>
          </div>
          <div v-if="data.email">
            <dt>{{ t('follow.manage.to') }}</dt>
            <dd>{{ data.email }}</dd>
          </div>
          <div v-if="data.confirmed">
            <dt>{{ t('follow.manage.until') }}</dt>
            <dd><time :datetime="data.expiresAt">{{ dateOf(data.expiresAt) }}</time></dd>
          </div>
        </dl>
        <p>{{ data.mode === 'until_fixed' ? t('follow.manage.whatUntilFixed') : t('follow.manage.whatAll') }}</p>

        <p v-if="actionError" class="field-error" role="alert">{{ actionError }}</p>

        <div class="actions">
          <template v-if="!data.confirmed">
            <button type="button" class="btn btn-primary btn-block btn-big" :disabled="busy" @click="confirm">{{ t('follow.manage.confirm') }}</button>
            <button type="button" class="btn btn-block" :disabled="busy" @click="stop">{{ t('follow.manage.decline') }}</button>
          </template>
          <template v-else>
            <RouterLink class="btn btn-primary btn-block btn-big" :to="lp(`/p/${data.place.code}`)">{{ t('follow.manage.openPlace') }}</RouterLink>
            <button type="button" class="btn btn-block" :disabled="busy" @click="stop">
              <AppIcon name="bell-off" size="1.125rem" />{{ t('follow.manage.stop') }}
            </button>
          </template>
        </div>
      </template>
    </PageState>
  </div>
</template>

<style scoped>
.follow-page h1:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.confirmed-line { display: flex; gap: 0.4rem; align-items: center; }
.follow-facts { display: grid; gap: var(--space-3); margin: var(--space-4) 0; }
.follow-facts div { display: grid; gap: 0.15rem; }
.follow-facts dt { font-size: var(--fs-sm); color: var(--text-2); font-weight: 600; }
.follow-facts dd { margin: 0; }
.facts-status { display: block; margin-top: var(--space-2); }
.actions .btn { display: inline-flex; justify-content: center; align-items: center; gap: 0.5rem; }
</style>
