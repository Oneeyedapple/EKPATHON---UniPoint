<script setup>
// «Αξιοπιστία»: πόσο συχνά έχει πρόβλημα αυτό το σημείο, ώστε να αποφασίσει κανείς αν θα βασιστεί σε αυτό
// (π.χ. ποιον ανελκυστήρα να προτιμήσει, ή αν χρειάζεται εναλλακτική διαδρομή).
//
// Προσβασιμότητα:
//  · Το συμπέρασμα είναι ΚΕΙΜΕΝΟ («95% του χρόνου χωρίς αναφερόμενο πρόβλημα»), όχι μόνο γράφημα.
//  · Η λωρίδα των 30 ημερών είναι οπτική βοήθεια (aria-hidden) και δεν βασίζεται μόνο στο χρώμα:
//    οι μέρες με πρόβλημα είναι ψηλότερες και σκούρες, οι κανονικές χαμηλές.
//    Η ίδια πληροφορία υπάρχει ως λίστα στο «Ημέρα προς ημέρα».
//  · Η διατύπωση είναι ειλικρινής: «χωρίς αναφερόμενο πρόβλημα», όπως και οι καταστάσεις.
import { computed } from 'vue';
import { t, localeTag } from '@/i18n';
import { ago, dateOf, minutesHuman } from '@/utils/format';

const props = defineProps({
  rel: { type: Object, required: true },
  headingLevel: { type: Number, default: 2 },
});

const H = computed(() => `h${props.headingLevel}`);
const problemDays = computed(() => props.rel.days.filter((d) => d.state === 'problem'));
const tracked = computed(() => props.rel.days.filter((d) => d.state !== 'none').length);
const dayLabel = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(localeTag(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/Athens' });
const hours = (h) => new Intl.NumberFormat(localeTag(), { style: 'unit', unit: 'hour', unitDisplay: 'long' }).format(h);
// Συνεχόμενες μέρες με πρόβλημα γίνονται ΜΙΑ περίοδος («Τετ 4 Νοε – Σάβ 14 Νοε: 10 ημέρες»),
// ώστε η λίστα να είναι σύντομη και για όσους την ακούν.
const periods = computed(() => {
  const out = [];
  for (const d of props.rel.days) {
    const last = out.at(-1);
    if (d.state !== 'problem') {
      if (last) last.closed = true;
      continue;
    }
    if (last && !last.closed) {
      last.to = d.day;
      last.hours += d.hours;
    } else out.push({ from: d.day, to: d.day, hours: d.hours, closed: false });
  }
  return out;
});
const tone = computed(() => (props.rel.uptimePct === null ? '' : props.rel.uptimePct >= 95 ? 'good' : props.rel.uptimePct >= 80 ? 'mid' : 'low'));
</script>

<template>
  <section class="bento-tile rel-tile" aria-labelledby="rel-h">
    <component :is="H" id="rel-h" class="rel-title">{{ t('rel.title') }}</component>

    <template v-if="rel.uptimePct !== null">
      <p class="rel-big" :class="`rel-${tone}`">
        <span class="rel-pct">{{ rel.uptimePct }}%</span>
        <span class="rel-pct-text">{{ t('rel.uptime', { days: rel.windowDays }) }}</span>
      </p>

      <div class="rel-strip" aria-hidden="true">
        <span v-for="d in rel.days" :key="d.day" class="rel-day" :class="`d-${d.state}`" :title="d.state === 'problem' ? `${dayLabel(d.day)}: ${hours(d.hours)}` : dayLabel(d.day)" />
      </div>
      <div class="rel-axis" aria-hidden="true">
        <span>{{ t('rel.axisStart', { days: rel.windowDays }) }}</span><span>{{ t('rel.axisToday') }}</span>
      </div>
      <p class="rel-sum">
        {{ problemDays.length ? t('rel.problemDays', { n: problemDays.length, total: tracked }) : t('rel.noProblemDays', { total: tracked }) }}
      </p>
    </template>
    <p v-else class="rel-sum">{{ t('rel.tooNew', { date: dateOf(rel.since), min: 7 }) }}</p>

    <dl class="rel-facts">
      <div>
        <dt>{{ t('rel.problems90') }}</dt>
        <dd>{{ rel.problems90d }}</dd>
      </div>
      <div v-if="rel.medianFixHours !== null">
        <dt>{{ t('rel.medianFix') }}</dt>
        <dd>{{ minutesHuman(rel.medianFixHours * 60) }}</dd>
      </div>
      <div v-if="rel.lastProblemAt">
        <dt>{{ t('rel.lastProblem') }}</dt>
        <dd><time :datetime="rel.lastProblemAt">{{ ago(rel.lastProblemAt) }}</time></dd>
      </div>
      <div v-if="rel.lastWorksAt">
        <dt>{{ t('rel.lastWorks') }}</dt>
        <dd><time :datetime="rel.lastWorksAt">{{ ago(rel.lastWorksAt) }}</time></dd>
      </div>
    </dl>

    <details class="faq rel-more">
      <summary>{{ t('rel.byDay') }}</summary>
      <div class="faq-body">
        <ul v-if="periods.length" class="rel-list">
          <li v-for="pr in periods" :key="pr.from">
            <template v-if="pr.from === pr.to">{{ t('rel.dayLine', { day: dayLabel(pr.from), hours: hours(pr.hours) }) }}</template>
            <template v-else>{{ t('rel.periodLine', { from: dayLabel(pr.from), to: dayLabel(pr.to), time: minutesHuman(pr.hours * 60) }) }}</template>
          </li>
        </ul>
        <p v-else>{{ t('rel.noneInWindow') }}</p>
        <p class="muted">{{ t('rel.how') }}</p>
      </div>
    </details>
  </section>
</template>

<style scoped>
.rel-tile { margin: var(--space-6) 0; }
.rel-title { margin: 0 0 var(--space-3); font-size: var(--fs-lg); }
.rel-big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 0.6rem; margin: 0 0 var(--space-3); }
.rel-pct { font-family: var(--font-display); font-size: clamp(2.25rem, 6vw, 3rem); font-weight: 800; line-height: 1; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.rel-good .rel-pct { color: var(--ok); }
.rel-mid .rel-pct { color: var(--warn); }
.rel-low .rel-pct { color: var(--danger); }
.rel-pct-text { color: var(--text-2); min-width: 0; flex: 1 1 12rem; }

/* 30 μέρες: κανονικές χαμηλές/πράσινες, με πρόβλημα ψηλές/κόκκινες (σχήμα + χρώμα). */
.rel-strip { display: grid; grid-template-columns: repeat(30, minmax(0, 1fr)); gap: 2px; align-items: end; height: 2.25rem; }
.rel-day { display: block; border-radius: 2px; }
.d-ok { height: 45%; background: var(--ok); }
.d-problem { height: 100%; background: var(--danger); }
.d-none { height: 20%; background: var(--border); }
.rel-axis { display: flex; justify-content: space-between; margin-top: 0.3rem; font-size: var(--fs-sm); color: var(--text-2); }
.rel-sum { margin: var(--space-3) 0 0; font-weight: 600; }

.rel-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr)); gap: var(--space-2); margin: var(--space-4) 0 0; }
.rel-facts div { display: flex; flex-direction: column; gap: 0.15rem; padding: var(--space-3); border-radius: var(--radius-md); background: var(--surface-2); }
.rel-facts dt { font-size: var(--fs-sm); color: var(--text-2); font-weight: 500; }
.rel-facts dd { margin: 0; font-weight: 700; }
.rel-more { margin-top: var(--space-3); }
.faq-body { padding: 0 var(--space-4) var(--space-4); }
.rel-list { margin: 0 0 var(--space-3); padding-left: 1.2rem; }

@media (forced-colors: active) {
  .d-ok { background: CanvasText; }
  .d-problem { background: Highlight; }
  .d-none { background: GrayText; }
}
</style>
