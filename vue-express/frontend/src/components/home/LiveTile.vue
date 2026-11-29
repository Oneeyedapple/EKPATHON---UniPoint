<script setup>
// Πλακίδιο «Τώρα»: πόσα ανοιχτά προβλήματα υπάρχουν και τα 3 πιο πρόσφατα, σε μία γραμμή το καθένα.
// Πραγματικά δεδομένα: GET /api/places?status=open (όπως η Λίστα) και οι αριθμοί του /api/institutions.
// Ενημερώνεται ζωντανά (SSE) χωρίς ανακοινώσεις, ώστε να μη διακόπτεται ο αναγνώστης οθόνης.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { ago } from '@/utils/format';
import StatusBadge from '@/components/status/StatusBadge.vue';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ institutions: { type: Array, default: null } });

const places = useApi(() => get('/places', { status: 'open', sort: 'newest' }), { announceLoading: false });
onMounted(() => places.load());
useLive('place', () => places.load());

const open = computed(() => places.data.value?.length ?? null);
const latest = computed(() => (places.data.value || []).slice(0, 3));
const totals = computed(() => {
  const list = (props.institutions || []).filter((i) => i.active);
  return {
    places: list.reduce((s, i) => s + (i.buildings || []).reduce((n, b) => n + (b.places || 0), 0), 0),
    institutions: list.length,
  };
});
const when = (p) => p.incident.lastReportAt || p.incident.openedAt;

// Ήπια ενημέρωση για αναγνώστες οθόνης: όταν αλλάζει ο αριθμός, το πολύ ΜΙΑ ανακοίνωση ανά λεπτό
// (όχι σε κάθε γεγονός SSE, για να μη «πλημμυρίζει» ο αναγνώστης). Η πρώτη φόρτωση δεν ανακοινώνεται.
const THROTTLE_MS = 60_000;
const liveMsg = ref('');
let lastSaid = 0;
let pending = null;
watch(open, (n, prev) => {
  if (prev == null || n == null || n === prev) return;
  const say = () => {
    pending = null;
    lastSaid = Date.now();
    liveMsg.value = t('home.liveChanged', { n: open.value });
  };
  const wait = THROTTLE_MS - (Date.now() - lastSaid);
  if (wait <= 0) say();
  else if (!pending) pending = setTimeout(say, wait);
});
onBeforeUnmount(() => clearTimeout(pending));
</script>

<template>
  <section class="bento-tile tile-live" aria-labelledby="live-title">
    <div class="live-head">
      <h2 id="live-title" class="bento-label">
        <span class="live-dot" aria-hidden="true"></span>{{ t('home.liveTitle') }}
      </h2>
      <RouterLink :to="lp('/list')" class="live-all">
        {{ t('home.liveAll') }} <AppIcon name="arrow-right" size="1rem" />
      </RouterLink>
    </div>

    <p class="live-number">
      <span class="live-n">{{ open ?? '–' }}</span>
      <span class="live-label">{{ t('home.statOpen', { n: open ?? 0 }) }}</span>
    </p>
    <p v-if="institutions" class="live-totals">
      {{ t('home.liveTotals', { places: totals.places, institutions: totals.institutions }) }}
    </p>

    <ul v-if="latest.length" class="live-list">
      <li v-for="p in latest" :key="p.code" class="live-item">
        <RouterLink :to="lp(`/p/${p.code}`)" class="live-name" :aria-describedby="`live-meta-${p.code}`">{{ pick(p.name) }}</RouterLink>
        <span :id="`live-meta-${p.code}`" class="live-meta">
          <StatusBadge :level="p.level" class="live-badge" />
          <span class="live-where">{{ pick(p.institution.short) }} · <time :datetime="when(p)">{{ ago(when(p)) }}</time></span>
        </span>
      </li>
    </ul>
    <p v-else-if="open === 0" class="live-empty"><AppIcon name="check-circle" size="1.25rem" /> {{ t('home.recentEmpty') }}</p>
    <p class="sr-only" aria-live="polite">{{ liveMsg }}</p>
  </section>
</template>

<style scoped>
.tile-live {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  background: var(--tint-ink);
  color: var(--tint-ink-text);
  border-color: transparent;
}
.live-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
.tile-live .bento-label { color: var(--tint-ink-text-2); display: inline-flex; align-items: center; gap: 0.5rem; }
.live-dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: #4ade80; box-shadow: 0 0 0 4px rgb(74 222 128 / 0.15); }
.live-all {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  min-height: var(--target);
  color: #ffffff;
  font-size: var(--fs-sm);
  font-weight: 600;
  text-decoration: underline;
  text-decoration-color: rgb(255 255 255 / 0.35);
  text-underline-offset: 0.2em;
}
.live-all:hover { color: #fff; text-decoration-color: #fff; }
.tile-live :focus-visible { outline-color: #fff; }
.live-number { display: flex; align-items: baseline; gap: var(--space-3); margin: 0; flex-wrap: wrap; }
.live-n {
  font-family: var(--font-display);
  font-size: clamp(3.5rem, 2.5rem + 3vw, 5rem);
  font-weight: 700;
  line-height: 0.9;
  letter-spacing: -0.05em;
  font-variant-numeric: tabular-nums;
}
.live-label { color: var(--tint-ink-text); font-size: var(--fs-lg); font-weight: 600; }
.live-totals { margin: 0; color: var(--tint-ink-text-2); font-size: var(--fs-sm); }
.live-list { list-style: none; margin: var(--space-2) 0 0; padding: 0; border-top: 1px solid rgb(255 255 255 / 0.1); }
.live-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-3);
  padding: var(--space-3) 0;
  border-bottom: 1px solid rgb(255 255 255 / 0.08);
}
.live-name { color: #fff; font-weight: 600; text-decoration: none; }
.live-name:hover { color: #fff; text-decoration: underline; text-underline-offset: 0.18em; }
[data-a11y-links='on'] .live-name { text-decoration: underline; }
.live-meta { display: inline-flex; align-items: center; flex-wrap: wrap; gap: var(--space-2); }
.live-badge { font-size: var(--fs-xs); }
.live-where { color: var(--tint-ink-text-2); font-size: var(--fs-xs); }
.live-empty { display: flex; align-items: center; gap: 0.5rem; margin: 0; color: #bbf7d0; }
:root[data-theme='contrast'] .tile-live { border: 2px solid #fff; }
</style>
