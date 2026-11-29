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
      <p v-if="!inst.active" class="callout callout-warn">{{ t('place.left', { institution: pick(inst.short), date: dateOf(inst.leftAt) }) }}</p>
      <h2>{{ t('catalog.buildings') }}</h2>
      <ul class="plain stack">
        <li v-for="b in inst.buildings" :key="b.slug">
          <RouterLink :to="lp(`/i/${inst.slug}/${b.slug}`)" class="card card-link">
            <span class="grow">
              <span class="title">{{ pick(b.name) }}</span><br />
              <span v-if="pick(b.dept)" class="muted">{{ pick(b.dept) }} · </span>
              <span class="muted">{{ t('catalog.places', { n: b.places }) }} · {{ t('home.openProblems', { n: b.open }) }}</span>
            </span>
            <AppIcon name="chevron" />
          </RouterLink>
        </li>
      </ul>
    </template>
  </PageState>
</template>
