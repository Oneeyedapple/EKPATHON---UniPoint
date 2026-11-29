<script setup>
// Πρόσφατες αναφορές: τα σημεία με ανοιχτό πρόβλημα, νεότερα πρώτα, από το GET /api/places?status=open
// (το ίδιο endpoint με τη Λίστα). Ενημερώνεται ζωντανά μέσω SSE χωρίς να διακόπτει τον αναγνώστη οθόνης.
import { computed, onMounted } from 'vue';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { ago, dateTimeOf } from '@/utils/format';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import AppIcon from '@/components/AppIcon.vue';
import UiButton from '@/components/ui/UiButton.vue';
import UiSectionHeader from '@/components/ui/UiSectionHeader.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';

const LIMIT = 6;
const places = useApi(() => get('/places', { status: 'open', sort: 'newest' }), { announceLoading: false });
onMounted(() => places.load());
useLive('place', () => places.load());

const rows = computed(() => (places.data.value || []).slice(0, LIMIT));
const total = computed(() => places.data.value?.length ?? 0);
const when = (p) => p.incident.lastReportAt || p.incident.openedAt;
</script>

<template>
  <section class="recent" aria-labelledby="recent-title">
    <UiSectionHeader id="recent-title" :title="t('home.recentTitle')" :description="t('home.recentLead')">
      <template #action>
        <UiButton :to="lp('/list')" variant="secondary" icon-end="arrow-right">
          {{ t('home.recentAll') }}<span v-if="total" class="recent-total"> ({{ total }})</span>
        </UiButton>
      </template>
    </UiSectionHeader>

    <!-- Φόρτωση -->
    <ul v-if="places.loading.value && !places.data.value" class="recent-grid plain" aria-hidden="true">
      <li v-for="n in 3" :key="n" class="report-card">
        <UiSkeleton width="40%" height="0.875rem" />
        <UiSkeleton width="80%" height="1.25rem" />
        <UiSkeleton width="60%" height="0.875rem" />
      </li>
    </ul>

    <!-- Σφάλμα -->
    <div v-else-if="places.error.value && !places.data.value" class="callout" role="alert">
      <p>{{ t(places.error.value.code) }}</p>
      <UiButton size="sm" @click="places.load()">{{ t('common.retry') }}</UiButton>
    </div>

    <!-- Κανένα ανοιχτό -->
    <UiEmptyState v-else-if="!rows.length" icon="check-circle" tone="ok" :title="t('home.recentEmpty')" :text="t('home.recentEmptyText')" />

    <!-- Αναφορές -->
    <ul v-else class="recent-grid plain">
      <li v-for="p in rows" :key="p.code" class="report-card">
        <span class="rc-top">
          <span class="rc-cat"><AppIcon :name="p.type" size="1.125rem" />{{ t(`categories.${p.incident.category}.label`) }}</span>
          <time class="rc-time" :datetime="when(p)" :title="dateTimeOf(when(p))">{{ ago(when(p)) }}</time>
        </span>
        <RouterLink :to="lp(`/p/${p.code}`)" class="rc-name">{{ pick(p.name) }}</RouterLink>
        <span class="rc-where">{{ pick(p.institution.short) }} · {{ pick(p.building.name) }}<template v-if="p.floor"> · {{ pick(p.floor.name) }}</template><template v-if="p.hint"> · {{ pick(p.hint) }}</template></span>
        <span class="rc-status">
          <StatusBadge :level="p.level" />
          <OfficialTag v-if="p.incident.officialStatus !== 'new'" :status="p.incident.officialStatus" with-label />
        </span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.recent-grid { display: grid; gap: var(--space-4); }
@media (min-width: 48rem) {
  .recent-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (min-width: 72rem) {
  .recent-grid { grid-template-columns: repeat(3, 1fr); }
}
.report-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
  transition: border-color var(--dur) var(--ease), box-shadow var(--dur) var(--ease);
}
.report-card:has(.rc-name:hover) { border-color: var(--border); box-shadow: var(--shadow-md); }
.rc-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--space-1) var(--space-3); font-size: var(--fs-sm); color: var(--text-2); }
.rc-cat { display: inline-flex; align-items: center; gap: 0.375rem; font-weight: 600; }
.rc-cat .status-icon { color: var(--primary); }
.rc-time { font-variant-numeric: tabular-nums; }
.rc-name {
  color: var(--text);
  font-size: var(--fs-lg);
  font-weight: 650;
  line-height: var(--lh-tight, 1.3);
  text-decoration: none;
}
/* Όλη η κάρτα πατιέται, αλλά ο σύνδεσμος (και το όνομά του) είναι μόνο το όνομα του σημείου. */
.rc-name::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
.rc-name:hover { color: var(--primary); text-decoration: underline; text-underline-offset: 0.18em; }
.rc-where { color: var(--text-2); font-size: var(--fs-sm); }
.rc-status { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); margin-top: auto; padding-top: var(--space-2); }
.rc-status :deep(.badge) { font-size: var(--fs-sm); }
.recent-total { font-variant-numeric: tabular-nums; }
[data-a11y-links='on'] .rc-name { text-decoration: underline; }
</style>
