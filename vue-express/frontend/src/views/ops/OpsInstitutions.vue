<script setup>
// Ιδρύματα: συμμετοχή («Αποχώρησε στις…»), κτίρια, σημεία, προσθήκη/επεξεργασία, εισαγωγή από CSV.
import { computed, onMounted, reactive, ref } from 'vue';
import { PLACE_TYPES } from '@unipoint/shared/constants';
import { get, post, patch } from '@/api/client';
import { t, pick } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { dateOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';

usePageTitle(() => t('ops.institutions'));
const api = useApi(() => get('/ops/institutions'));
onMounted(() => api.load());

const leaveDates = reactive({});
const csv = ref('institution,building,building_name_el,building_name_en,floor_level,floor_name_el,floor_name_en,code,type,name_el,name_en,lat,lng\n');
const importResult = ref(null);
const form = reactive({ code: '', buildingId: '', floorId: '', type: 'elevator', nameEl: '', nameEn: '', lat: '', lng: '' });
const buildings = computed(() => (api.data.value ?? []).flatMap((i) => i.buildings.map((b) => ({ ...b, inst: pick(i.short) }))));
const floors = computed(() => buildings.value.find((b) => b.id === form.buildingId)?.floors ?? []);
const msg = ref('');
const err = ref(null);

async function run(fn, ok) {
  msg.value = '';
  err.value = null;
  try {
    const out = await fn();
    msg.value = typeof ok === 'function' ? ok(out) : ok;
    announce(msg.value);
    api.load();
  } catch (e) {
    err.value = e;
    announce(t(e.code), 'assertive');
  }
}
const leave = (i) => run(() => post(`/ops/institutions/${i.slug}/leave`, { date: leaveDates[i.slug] || new Date().toISOString().slice(0, 10) }), t('staff.saved'));
const rejoin = (i) => run(() => post(`/ops/institutions/${i.slug}/leave`, { date: null }), t('staff.saved'));
const togglePlace = (p) => run(() => patch(`/ops/places/${p.id}`, { active: !p.active }), t('staff.saved'));
const doImport = () =>
  run(async () => {
    importResult.value = null;
    try {
      const { data } = await post('/ops/institutions/import', { csv: csv.value });
      return data;
    } catch (e) {
      importResult.value = e.data;
      throw e;
    }
  }, (out) => t('ops.importDone', out));
const savePlace = () =>
  run(
    () =>
      post('/ops/places', {
        code: form.code,
        buildingId: form.buildingId,
        floorId: form.floorId || null,
        type: form.type,
        nameEl: form.nameEl,
        nameEn: form.nameEn,
        lat: form.lat === '' ? null : Number(form.lat),
        lng: form.lng === '' ? null : Number(form.lng),
      }),
    t('staff.saved'),
  );
function edit(b, p) {
  Object.assign(form, { code: p.code, buildingId: b.id, floorId: p.floorId ?? '', type: p.type, nameEl: p.name.el, nameEn: p.name.en, lat: p.lat ?? '', lng: p.lng ?? '' });
  document.getElementById('pl-code')?.focus();
}
</script>

<template>
  <h1>{{ t('ops.institutions') }}</h1>
  <p v-if="msg" class="callout callout-ok" role="status">{{ msg }}</p>
  <p v-if="err" class="callout-danger" role="alert">{{ t(err.code) }}<template v-if="err.data?.fields"> ({{ Object.entries(err.data.fields).map(([k, v]) => `${k}: ${t(v)}`).join(', ') }})</template></p>

  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <section v-for="i in api.data.value || []" :key="i.id" class="card">
      <h2 class="first">{{ pick(i.short) }} <span class="muted">· {{ pick(i.name) }}</span></h2>
      <p v-if="i.leftAt" class="callout callout-warn">
        {{ t('ops.leftOn') }} {{ dateOf(i.leftAt) }} <button type="button" class="btn btn-small" @click="rejoin(i)">{{ t('ops.rejoin') }}</button>
      </p>
      <form v-else class="row" @submit.prevent="leave(i)">
        <label :for="`lv-${i.slug}`">{{ t('ops.leftOn') }}</label>
        <input :id="`lv-${i.slug}`" v-model="leaveDates[i.slug]" type="date" class="date" />
        <button type="submit" class="btn btn-small btn-danger">{{ t('ops.leave') }}</button>
      </form>
      <details v-for="b in i.buildings" :key="b.id" class="bld">
        <summary>{{ pick(b.name) }} ({{ t('catalog.places', { n: b.places.length }) }})</summary>
        <ul class="plain">
          <li v-for="p in b.places" :key="p.id" class="place-row">
            <span class="name">{{ pick(p.name) }} <span class="muted">· {{ p.code }} · {{ t(`placeTypes.${p.type}`) }}</span></span>
            <span v-if="!p.active" class="tag">{{ t('ops.deactivatePlace') }}</span>
            <button type="button" class="btn btn-small" @click="edit(b, p)">{{ t('common.save') }}…<span class="sr-only"> {{ pick(p.name) }}</span></button>
            <button type="button" class="btn btn-small" @click="togglePlace(p)">{{ p.active ? t('ops.deactivatePlace') : t('ops.activatePlace') }}<span class="sr-only"> {{ pick(p.name) }}</span></button>
          </li>
        </ul>
      </details>
    </section>

    <section class="card">
      <h2 class="first">{{ t('ops.addPlace') }}</h2>
      <form class="grid-form" @submit.prevent="savePlace">
        <div><label for="pl-code">Code</label><input id="pl-code" v-model="form.code" type="text" required autocapitalize="characters" /></div>
        <div>
          <label for="pl-b">{{ t('staff.building') }}</label>
          <select id="pl-b" v-model="form.buildingId" required>
            <option value="" disabled>—</option>
            <option v-for="b in buildings" :key="b.id" :value="b.id">{{ b.inst }} · {{ pick(b.name) }}</option>
          </select>
        </div>
        <div>
          <label for="pl-f">{{ t('catalog.floors') }}</label>
          <select id="pl-f" v-model="form.floorId">
            <option value="">{{ t('catalog.noFloor') }}</option>
            <option v-for="f in floors" :key="f.id" :value="f.id">{{ pick(f.name) }}</option>
          </select>
        </div>
        <div>
          <label for="pl-t">{{ t('staff.cols.category') }}</label>
          <select id="pl-t" v-model="form.type">
            <option v-for="x in PLACE_TYPES" :key="x" :value="x">{{ t(`placeTypes.${x}`) }}</option>
          </select>
        </div>
        <div><label for="pl-el">Όνομα (ΕΛ)</label><input id="pl-el" v-model="form.nameEl" type="text" required lang="el" /></div>
        <div><label for="pl-en">Name (EN)</label><input id="pl-en" v-model="form.nameEn" type="text" required lang="en" /></div>
        <div><label for="pl-lat">Lat</label><input id="pl-lat" v-model="form.lat" type="text" inputmode="decimal" /></div>
        <div><label for="pl-lng">Lng</label><input id="pl-lng" v-model="form.lng" type="text" inputmode="decimal" /></div>
        <div class="full"><button type="submit" class="btn btn-primary">{{ t('common.save') }}</button></div>
      </form>
    </section>

    <section class="card">
      <h2 class="first">{{ t('ops.import') }}</h2>
      <form @submit.prevent="doImport">
        <label for="csv">{{ t('ops.csv') }}</label>
        <span id="csv-hint" class="hint">{{ t('ops.importHint') }}</span>
        <textarea id="csv" v-model="csv" rows="8" aria-describedby="csv-hint" spellcheck="false" class="mono" />
        <div v-if="importResult?.errors?.length" class="callout-danger">
          <p>{{ t('ops.importErrors') }}</p>
          <ul><li v-for="e in importResult.errors" :key="e.line">#{{ e.line }}: {{ e.error }}</li></ul>
        </div>
        <button type="submit" class="btn btn-primary">{{ t('ops.import') }}</button>
      </form>
    </section>
  </PageState>
</template>

<style scoped>
.first { margin-top: 0; }
.card { margin-bottom: 1rem; }
.date { max-width: 12rem; }
.bld { margin-top: 0.5rem; }
.bld summary { cursor: pointer; font-weight: 700; min-height: 2.75rem; display: flex; align-items: center; }
.grid-form { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); }
.grid-form label { display: block; font-size: 0.95rem; }
.full { grid-column: 1 / -1; }
.mono { font-family: ui-monospace, Consolas, monospace; font-size: 0.85rem; }
</style>
