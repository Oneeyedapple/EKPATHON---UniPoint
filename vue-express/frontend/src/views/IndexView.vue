<script setup>
// Δείκτης Ανταπόκρισης: πίνακας (όχι μόνο γράφημα), ταξινόμηση που ανακοινώνεται (aria-sort).
import { computed, onMounted, ref } from 'vue';
import { get } from '@/api/client';
import { t, tm, pick, localeTag } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { minutesHuman, dateOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';
import UiSelect from '@/components/ui/UiSelect.vue';
import { vScrollRegion } from '@/utils/scrollRegion';
import LiveStatus from '@/components/layout/LiveStatus.vue';

usePageTitle(() => t('index.title'));
const api = useApi(() => get('/index'));
onMounted(() => api.load());
useLive('place', (d) => {
  if (d.resync || d.change === 'status' || d.change === 'closed') api.load();
});

const cols = [
  { key: 'institution', get: (r) => pick(r.short), text: true },
  { key: 'places', get: (r) => r.places },
  { key: 'open', get: (r) => r.openIncidents },
  { key: 'firstResponse', get: (r) => r.medianFirstResponseMin, fmt: (r) => minutesHuman(r.medianFirstResponseMin) },
  { key: 'noResponse', get: (r) => r.pctNoResponse, fmt: (r) => pct(r.pctNoResponse) },
  { key: 'resolution', get: (r) => r.medianResolutionH, fmt: (r) => (r.medianResolutionH == null ? t('index.noData') : minutesHuman(r.medianResolutionH * 60)) },
  { key: 'within72', get: (r) => r.pctWithin72h, fmt: (r) => pct(r.pctWithin72h) },
  { key: 'reopens', get: (r) => r.reopens },
];
// Δύο «κατατάξεις» με μπάρες για την πρώτη ματιά. Η τιμή γράφεται πάντα ως κείμενο· οι μπάρες είναι
// διακοσμητικές (aria-hidden). Ο πλήρης πίνακας από κάτω μένει η πηγή όλων των στοιχείων.
const rankings = computed(() => {
  const list = api.data.value?.rows ?? [];
  const within = [...list].sort((a, b) => (b.pctWithin72h ?? -1) - (a.pctWithin72h ?? -1));
  const maxFirst = Math.max(1, ...list.map((r) => r.medianFirstResponseMin ?? 0));
  const first = [...list].sort((a, b) => (a.medianFirstResponseMin ?? Infinity) - (b.medianFirstResponseMin ?? Infinity));
  return [
    {
      id: 'within72',
      title: t('index.rankWithin72'),
      note: t('index.higherBetter'),
      rows: within.map((r) => ({ r, value: pct(r.pctWithin72h), width: r.pctWithin72h ?? 0 })),
    },
    {
      id: 'first',
      title: t('index.rankFirst'),
      note: t('index.lowerBetter'),
      rows: first.map((r) => ({
        r,
        value: minutesHuman(r.medianFirstResponseMin),
        width: r.medianFirstResponseMin == null ? 0 : Math.max(4, (r.medianFirstResponseMin / maxFirst) * 100),
      })),
    },
  ];
});

const pct = (v) => (v == null ? t('index.noData') : new Intl.NumberFormat(localeTag(), { style: 'percent' }).format(v / 100));

const sortKey = ref('institution');
const dir = ref('ascending');
const rows = computed(() => {
  const col = cols.find((c) => c.key === sortKey.value);
  const list = [...(api.data.value?.rows ?? [])];
  list.sort((a, b) => {
    const x = col.get(a);
    const y = col.get(b);
    if (x == null) return 1;
    if (y == null) return -1;
    const c = col.text ? String(x).localeCompare(String(y), localeTag()) : x - y;
    return dir.value === 'ascending' ? c : -c;
  });
  return list;
});

const sortIcon = (key) => (sortKey.value === key ? (dir.value === 'ascending' ? '▲' : '▼') : '↕');

// Στις κάρτες (στενή οθόνη) η ταξινόμηση γίνεται από λίστα επιλογής με έτοιμες, κατανοητές επιλογές.
const PRESETS = [
  ['institution', 'ascending'],
  ['within72', 'descending'],
  ['firstResponse', 'ascending'],
  ['resolution', 'ascending'],
  ['noResponse', 'ascending'],
  ['open', 'descending'],
];
const sortOptions = computed(() => PRESETS.map(([k, d]) => ({ value: `${k}:${d}`, label: t(`index.sortPresets.${k}`) })));
const sortPreset = computed({
  get: () => `${sortKey.value}:${dir.value}`,
  set: (v) => {
    const [k, d] = v.split(':');
    sortKey.value = k;
    dir.value = d;
  },
});

function sortBy(key) {
  if (sortKey.value === key) dir.value = dir.value === 'ascending' ? 'descending' : 'ascending';
  else {
    sortKey.value = key;
    dir.value = 'ascending';
  }
  announce(`${t(`index.cols.${key}`)}: ${dir.value === 'ascending' ? t('index.sortedAsc') : t('index.sortedDesc')}`);
}
</script>

<template>
  <p v-if="api.data.value?.demo" class="callout callout-warn">{{ t('index.demo') }}</p>
  <h1>{{ t('index.title') }}</h1>
  <p class="lead">{{ t('index.lead') }}</p>
  <LiveStatus class="page-live" />
  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <div class="rank-grid">
      <section v-for="k in rankings" :key="k.id" class="bento-tile" :aria-labelledby="`rank-${k.id}`">
        <h2 :id="`rank-${k.id}`" class="bento-label">{{ k.title }}</h2>
        <p class="rank-note">{{ k.note }}</p>
        <ol class="rank-list">
          <li v-for="row in k.rows" :key="row.r.slug" class="rank-row">
            <span class="rank-name">{{ pick(row.r.short) }}</span>
            <span class="rank-value">{{ row.value }}</span>
            <span class="rank-bar" aria-hidden="true"><span class="rank-fill" :style="{ width: `${row.width}%` }"></span></span>
          </li>
        </ol>
      </section>
    </div>

    <!-- Όλα τα στοιχεία. Ένα σύνολο δεδομένων, δύο μορφές ανάλογα με τον διαθέσιμο χώρο (container query):
         φαρδύ → πίνακας με σύντομες ορατές επικεφαλίδες· στενό → κάρτα ανά ίδρυμα με ζεύγη «όρος: τιμή».
         Η κρυμμένη μορφή είναι display:none, άρα δεν διαβάζεται δύο φορές. Ποτέ οριζόντια κύλιση στη σελίδα. -->
    <section class="all-data" aria-labelledby="all-data-h">
      <div class="all-head">
        <h2 id="all-data-h" class="bento-label table-h">{{ t('index.allData') }}</h2>
        <div class="card-sort">
          <UiSelect id="index-sort" v-model="sortPreset" :label="t('index.sortLabel')" :options="sortOptions" />
        </div>
      </div>

      <div class="data-wide">
        <div v-scroll-region="t('index.caption')" class="table-wrap">
          <table class="index-table">
            <caption>{{ t('index.caption') }}</caption>
            <thead>
              <tr>
                <th v-for="c in cols" :key="c.key" scope="col" :aria-sort="sortKey === c.key ? dir : 'none'" :class="{ num: !c.text }">
                  <button type="button" class="sort" :aria-describedby="c.text ? undefined : `def-${c.key}`" @click="sortBy(c.key)">
                    <span v-if="!c.text" class="sort-icon" aria-hidden="true">{{ sortIcon(c.key) }}</span>
                    <span>{{ t(`index.colsShort.${c.key}`) }}</span>
                    <span v-if="c.text" class="sort-icon" aria-hidden="true">{{ sortIcon(c.key) }}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.slug">
                <th scope="row"><span class="inst-short">{{ pick(r.short) }}</span><span class="inst-full">{{ pick(r.name) }}</span></th>
                <td v-for="c in cols.slice(1)" :key="c.key" class="num">{{ c.fmt ? c.fmt(r) : c.get(r) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <ul class="data-narrow plain">
        <li v-for="r in rows" :key="r.slug" class="bento-tile inst-card">
          <h3 class="inst-card-h"><span class="inst-short">{{ pick(r.short) }}</span><span class="inst-full">{{ pick(r.name) }}</span></h3>
          <dl class="metric-list">
            <div v-for="c in cols.slice(1)" :key="c.key" class="metric">
              <dt>{{ t(`index.cols.${c.key}`) }}</dt>
              <dd>{{ c.fmt ? c.fmt(r) : c.get(r) }}</dd>
            </div>
          </dl>
        </li>
      </ul>

      <details class="faq col-defs">
        <summary>{{ t('index.defsShow') }}</summary>
        <dl class="defs">
          <div v-for="c in cols.slice(1)" :id="`def-${c.key}`" :key="c.key" class="def">
            <dt>{{ t(`index.colsShort.${c.key}`) }}</dt>
            <dd>{{ t(`index.colsDef.${c.key}`) }}</dd>
          </div>
        </dl>
      </details>
    </section>

    <!-- Η μέθοδος είναι διαθέσιμη, αλλά κλειστή: λιγότερο κείμενο με την πρώτη ματιά. -->
    <h2 class="bento-label index-how-h">{{ t('index.how') }}</h2>
    <details class="faq">
      <summary>{{ t('index.howShow') }}</summary>
      <ul class="index-how">
        <li v-for="(item, i) in tm('index.howItems')" :key="i">{{ item }}</li>
      </ul>
    </details>

    <template v-if="api.data.value?.departed?.length">
      <h2>{{ t('index.departed') }}</h2>
      <ul>
        <li v-for="d in api.data.value.departed" :key="d.slug">{{ t('index.departedOn', { institution: pick(d.short), date: dateOf(d.leftAt) }) }}</li>
      </ul>
    </template>
  </PageState>
</template>

<style scoped>
.rank-grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr)); margin: var(--space-6) 0 var(--space-8); }
.rank-note { margin: calc(-1 * var(--space-2)) 0 var(--space-4); font-size: var(--fs-sm); color: var(--text-2); }
.rank-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-4); }
.rank-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-1) var(--space-3); align-items: baseline; }
.rank-name { font-family: var(--font-display); font-size: var(--fs-lg); font-weight: 700; }
.rank-value { font-size: var(--fs-md); font-weight: 650; font-variant-numeric: tabular-nums; }
.rank-bar { grid-column: 1 / -1; height: 0.5rem; border-radius: var(--radius-pill); background: var(--surface-2); overflow: hidden; }
.rank-fill { display: block; height: 100%; border-radius: inherit; background: var(--primary); }
.table-h { margin: 0; }
.all-data { container-type: inline-size; }
.all-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--space-3); margin-bottom: var(--space-3); }
.inst-short { display: block; font-weight: 700; }
.inst-full { display: block; font-weight: 400; font-size: var(--fs-sm); color: var(--text-2); }

/* Πίνακας: οι αριθμητικές επικεφαλίδες στοιχίζονται δεξιά, όπως οι αριθμοί από κάτω (το βέλος μπαίνει αριστερά). */
.index-table th.num { text-align: right; }
.index-table th.num .sort { justify-content: flex-end; text-align: right; margin-left: auto; }
.index-table thead th { vertical-align: bottom; text-wrap: balance; padding-inline: var(--space-3); }
.index-table tbody th, .index-table td { padding-inline: var(--space-3); }
.index-table tbody th, .index-table td { vertical-align: top; }
.index-table td.num { font-size: var(--fs-md); font-weight: 600; white-space: nowrap; }
.index-table tbody tr:nth-child(even) { background: var(--surface-2); }
.index-table tbody tr:hover { background: var(--tint-blue); }
.sort-icon { font-size: 0.8em; color: var(--text-2); }

/* Κάρτες για στενό χώρο (κινητό, μεγάλη μεγέθυνση). */
.data-narrow { display: none; gap: var(--space-3); }
.card-sort { display: none; min-width: min(100%, 18rem); }
.inst-card-h { font-size: var(--fs-lg); margin: 0 0 var(--space-3); }
.metric-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr)); gap: var(--space-2); margin: 0; }
.metric { display: flex; flex-direction: column; gap: 0.15rem; padding: var(--space-3); border-radius: var(--radius-md); background: var(--surface-2); }
.metric dt { font-size: var(--fs-sm); color: var(--text-2); font-weight: 500; }
.metric dd { margin: 0; font-family: var(--font-display); font-size: var(--fs-lg); font-weight: 700; font-variant-numeric: tabular-nums; }
@container (max-width: 52rem) {
  .data-wide { display: none; }
  .data-narrow { display: grid; }
  .card-sort { display: block; }
}

.col-defs { margin-top: var(--space-3); }
.defs { margin: 0; padding: 0 var(--space-4) var(--space-4); display: grid; gap: var(--space-2); }
.def dt { display: inline; font-weight: 700; }
.def dt::after { content: ': '; }
.def dd { display: inline; margin: 0; color: var(--text-2); }
@media (forced-colors: active) {
  .rank-bar { border: 1px solid CanvasText; }
  .rank-fill { background: Highlight; }
}
.index-how-h { margin-top: var(--space-8); }
.index-how { margin: 0; padding: 0 var(--space-4) var(--space-4) var(--space-8); color: var(--text-2); }
.index-how li { margin: 0 0 var(--space-2); }
</style>
