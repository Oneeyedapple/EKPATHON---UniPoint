<script setup>
// Συμβάντα: τρεις ομάδες (Χρειάζονται απάντηση · Σε εξέλιξη · Κλειστά). Πρώτα τα παλαιότερα αναπάντητα.
import { onMounted, reactive, watch } from 'vue';
import { CATEGORIES } from '@unipoint/shared/constants';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { staff } from '@/composables/useStaff';
import PageState from '@/components/layout/PageState.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import UiSelect from '@/components/ui/UiSelect.vue';
import { vScrollRegion } from '@/utils/scrollRegion';

usePageTitle(() => t('staff.incidents'));
const f = reactive({ building: '', category: '' });
const api = useApi(() => get('/staff/incidents', f));
onMounted(() => api.load());
watch(f, () => api.load());
useLive('place', (d) => {
  if (d.resync || staff.me?.role === 'ops' || d.place?.institution.slug === staff.me?.institution?.slug) api.load();
});
</script>

<template>
  <h1>{{ t('staff.incidents') }}</h1>
  <div class="row filters">
    <UiSelect
      id="sf-b"
      v-model="f.building"
      :label="t('staff.building')"
      :options="[{ value: '', label: t('common.all') }, ...(api.data.value?.buildings || []).map((b) => ({ value: b.slug, label: pick(b.name) }))]"
    />
    <UiSelect
      id="sf-c"
      v-model="f.category"
      :label="t('filters.category')"
      :options="[{ value: '', label: t('common.all') }, ...CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}.label`) }))]"
    />
  </div>

  <PageState :loading="api.loading.value && !api.data.value" :error="api.error.value" @retry="api.load()">
    <section v-for="g in ['needsResponse', 'inProgress', 'closed']" :key="g" :aria-labelledby="`grp-${g}`">
      <h2 :id="`grp-${g}`">{{ t(`staff.groups.${g}`) }} ({{ api.data.value?.groups[g].length ?? 0 }})</h2>
      <p v-if="!api.data.value?.groups[g].length" class="muted">{{ t('staff.groupEmpty') }}</p>
      <div v-else v-scroll-region="t(`staff.groups.${g}`)" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('staff.cols.place') }}</th>
              <th scope="col">{{ t('staff.cols.category') }}</th>
              <th scope="col">{{ t('staff.cols.level') }}</th>
              <th scope="col">{{ t('staff.cols.status') }}</th>
              <th scope="col" class="num">{{ t('staff.cols.reports') }}</th>
              <th scope="col">{{ t('staff.cols.open') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="i in api.data.value.groups[g]" :key="i.id">
              <th scope="row">
                <RouterLink :to="lp(`/staff/incidents/${i.id}`)">{{ pick(i.place.name) }}</RouterLink><br />
                <span class="muted">{{ staff.me?.role === 'ops' ? `${i.institution} · ` : '' }}{{ pick(i.place.building.name) }}<template v-if="i.place.floor"> · {{ pick(i.place.floor) }}</template></span>
              </th>
              <td>{{ t(`categories.${i.category}.label`) }}</td>
              <td><StatusBadge :level="i.level" /></td>
              <td><OfficialTag :status="i.officialStatus" /></td>
              <td class="num">{{ i.reports }}</td>
              <td>{{ t('staff.businessHours', { n: i.openBusinessHours }) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </PageState>
</template>

<style scoped>
.filters { gap: 1rem; }
.filters label { display: block; font-size: 0.95rem; }
</style>
