<script setup>
import { computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle } from '@/composables/core';
import { dateOf } from '@/utils/format';
import PageState from '@/components/layout/PageState.vue';
import Breadcrumbs from '@/components/layout/Breadcrumbs.vue';
import AppIcon from '@/components/AppIcon.vue';

const route = useRoute();
const list = useApi(() => get('/institutions'));
const inst = computed(() => list.data.value?.find((i) => i.slug === route.params.inst) ?? null);
const summary = computed(() => {
  const bs = inst.value?.buildings ?? [];
  const places = bs.reduce((a, b) => a + (b.places ?? 0), 0);
  const open = bs.reduce((a, b) => a + (b.open ?? 0), 0);
  return [t('catalog.buildingsCount', { n: bs.length }), t('catalog.places', { n: places }), t('home.openProblems', { n: open })].join(' · ');
});
const notFound = computed(() => list.data.value && !inst.value);

usePageTitle(() => (inst.value ? pick(inst.value.short) : t('common.loading')));
onMounted(() => list.load());
watch(() => route.params.inst, () => list.load());
</script>

<template>
  <Breadcrumbs :items="[{ label: t('common.home'), to: lp('/') }, { label: inst ? pick(inst.short) : '…' }]" />
  <h1>{{ inst ? pick(inst.name) : notFound ? t('notFound.title') : t('common.loading') }}</h1>
  <PageState :loading="list.loading.value && !list.data.value" :error="list.error.value" :empty="notFound" :empty-text="t('notFound.text')" @retry="list.load()">
    <template v-if="inst">
      <p class="lead">{{ summary }}</p>
      <p v-if="!inst.active" class="callout callout-warn">{{ t('place.left', { institution: pick(inst.short), date: dateOf(inst.leftAt) }) }}</p>
      <h2 class="bento-label b-heading">{{ t('catalog.buildings') }}</h2>
      <ul class="plain building-grid">
        <li v-for="b in inst.buildings" :key="b.slug">
          <RouterLink :to="lp(`/i/${inst.slug}/${b.slug}`)" class="bento-tile building-tile">
            <span class="bt-icon" aria-hidden="true"><AppIcon name="building" size="1.375rem" /></span>
            <span class="bt-name">{{ pick(b.name) }}</span>
            <span v-if="pick(b.dept)" class="bt-dept">{{ pick(b.dept) }}</span>
            <span class="bt-meta">
              <span>{{ t('catalog.places', { n: b.places }) }}</span>
              <span :class="b.open ? 'tone-warn' : 'tone-ok'" class="bt-open">
                <AppIcon :name="b.open ? 'alert-triangle' : 'check-circle'" size="1rem" />{{ t('home.openProblems', { n: b.open }) }}
              </span>
            </span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </PageState>
</template>

<style scoped>
.b-heading { margin-top: var(--space-6); }
.building-grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); }
.building-tile {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  height: 100%;
  color: var(--text);
  text-decoration: none;
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}
.building-tile:hover { color: var(--text); border-color: var(--border); box-shadow: var(--shadow-md); }
.bt-icon { display: grid; place-items: center; width: 2.75rem; height: 2.75rem; margin-bottom: var(--space-3); border-radius: 0.875rem; background: var(--tint-blue); color: var(--primary); }
.bt-name { font-family: var(--font-display); font-size: var(--fs-lg); font-weight: 700; letter-spacing: -0.015em; line-height: 1.25; }
.bt-dept { color: var(--text-2); font-size: var(--fs-sm); }
.bt-meta { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); margin-top: auto; padding-top: var(--space-4); color: var(--text-2); font-size: var(--fs-sm); }
.bt-open { display: inline-flex; align-items: center; gap: 0.25rem; font-weight: 600; }
</style>
