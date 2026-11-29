<script setup>
// Δείκτης Ανταπόκρισης: πίνακας (όχι μόνο γράφημα), ταξινόμηση που ανακοινώνεται (aria-sort).
import { computed, onMounted, ref } from 'vue';
import { get } from '@/api/client';
import { t, tm, pick, localeTag } from '@/i18n';
import { useApi, usePageTitle, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { minutesHuman, dateOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';

usePageTitle(() => t('index.title'));
const api = useApi(() => get('/index'));
onMounted(() => api.load());
useLive('place', (d) => {
  if (d.change === 'status' || d.change === 'closed') api.load();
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
  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <div class="table-wrap">
      <table>
        <caption>{{ t('index.caption') }}</caption>
        <thead>
          <tr>
            <th v-for="c in cols" :key="c.key" scope="col" :aria-sort="sortKey === c.key ? dir : 'none'" :class="{ num: !c.text }">
              <button type="button" class="sort" @click="sortBy(c.key)">
                {{ t(`index.cols.${c.key}`) }}
                <span aria-hidden="true">{{ sortKey === c.key ? (dir === 'ascending' ? '▲' : '▼') : '↕' }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.slug">
            <th scope="row">{{ pick(r.short) }}<br /><span class="muted">{{ pick(r.name) }}</span></th>
            <td v-for="c in cols.slice(1)" :key="c.key" class="num">{{ c.fmt ? c.fmt(r) : c.get(r) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2>{{ t('index.how') }}</h2>
    <ul>
      <li v-for="(item, i) in tm('index.howItems')" :key="i">{{ item }}</li>
    </ul>

    <template v-if="api.data.value?.departed?.length">
      <h2>{{ t('index.departed') }}</h2>
      <ul>
        <li v-for="d in api.data.value.departed" :key="d.slug">{{ t('index.departedOn', { institution: pick(d.short), date: dateOf(d.leftAt) }) }}</li>
      </ul>
    </template>
  </PageState>
</template>
