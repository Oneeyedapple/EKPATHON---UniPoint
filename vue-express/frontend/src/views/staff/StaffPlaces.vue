<script setup>
// Σημεία και QR του ιδρύματος (μόνο ανάγνωση στο MVP) + εκτύπωση σελίδας QR.
import { computed, onMounted } from 'vue';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle } from '@/composables/core';
import { staff } from '@/composables/useStaff';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import { vScrollRegion } from '@/utils/scrollRegion';

usePageTitle(() => t('staff.places'));
const api = useApi(() => get('/staff/places'));
onMounted(() => api.load());

const groups = computed(() => {
  const out = [];
  for (const p of api.data.value ?? []) {
    const key = `${p.institution} · ${pick(p.building.name)}`;
    let g = out.find((x) => x.key === key);
    if (!g) out.push((g = { key, places: [] }));
    g.places.push(p);
  }
  return out;
});
</script>

<template>
  <h1>{{ t('staff.places') }}</h1>
  <p class="muted">{{ t('staff.readOnly') }}</p>
  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <section v-for="g in groups" :key="g.key">
      <h2>{{ staff.me?.role === 'ops' ? g.key : g.key.split(' · ').slice(1).join(' · ') }}</h2>
      <div v-scroll-region="staff.me?.role === 'ops' ? g.key : g.key.split(' · ').slice(1).join(' · ')" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('staff.cols.place') }}</th>
              <th scope="col">{{ t('staff.cols.level') }}</th>
              <th scope="col">QR</th>
              <th scope="col"><span class="sr-only">{{ t('staff.printQr') }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in g.places" :key="p.id">
              <th scope="row">
                <RouterLink :to="lp(`/p/${p.code}`)">{{ pick(p.name) }}</RouterLink><br />
                <span class="muted">{{ p.code }}<template v-if="p.floor"> · {{ pick(p.floor) }}</template> · {{ t(`placeTypes.${p.type}`) }}</span>
              </th>
              <td><StatusBadge :level="p.level" /></td>
              <td>{{ t(`staff.qrStatus.${p.qrStatus}`) }}</td>
              <td><RouterLink class="btn btn-small" :to="lp(`/staff/places/${p.code}/print`)">{{ t('staff.printQr') }}<span class="sr-only">: {{ pick(p.name) }}</span></RouterLink></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </PageState>
</template>
