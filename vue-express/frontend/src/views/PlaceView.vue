<script setup>
// Η σημαντικότερη οθόνη: εδώ οδηγεί το QR και εδώ ξεκινά κάθε αναφορά.
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { get } from '@/api/client';
import { t, pick, lp } from '@/i18n';
import { useApi, usePageTitle } from '@/composables/core';
import { useLive } from '@/composables/useLive';
import { useSubmitReport } from '@/composables/useSubmitReport';
import { ago, timeOf, dateOf, dateTimeOf } from '@/utils/format';
import { LEVEL_STYLE } from '@unipoint/shared/status';
import PageState from '@/components/layout/PageState.vue';
import Breadcrumbs from '@/components/layout/Breadcrumbs.vue';
import StatusBadge from '@/components/status/StatusBadge.vue';
import OfficialTag from '@/components/status/OfficialTag.vue';
import AppIcon from '@/components/AppIcon.vue';
import FollowPlace from '@/components/follow/FollowPlace.vue';
import ReliabilityTile from '@/components/place/ReliabilityTile.vue';
import { getDraft, saveDraft } from '@/utils/reportDraft';
import { PUBLIC_STATUS } from '@/utils/statusText';
import LiveStatus from '@/components/layout/LiveStatus.vue';

const route = useRoute();
const code = () => String(route.params.code).toUpperCase();
const api = useApi(() => get(`/places/${code()}`));
const p = computed(() => api.data.value);
const inc = computed(() => p.value?.incident);
const { submit, sending } = useSubmitReport(code);

// Αίθουσες: μία ερώτηση «Είναι προσβάσιμη η αίθουσα;» με Ναι / Όχι (όπως στο main, εκεί για το
// Αμφιθέατρο του Τμήματος Πληροφορικής· εδώ για κάθε αίθουσα).
//  · Ναι, χωρίς ανοιχτό πρόβλημα → μόνο ευχαριστούμε (δεν στέλνεται τίποτα).
//  · Ναι, με ανοιχτό πρόβλημα → «Λειτουργεί κανονικά».   · Όχι → νέα αναφορά ή «Ισχύει ακόμη».
const isRoom = computed(() => p.value?.type === 'room');
const roomThanks = ref('');
function roomYes() {
  if (inc.value) submit({ kind: 'works' });
  else roomThanks.value = t('place.roomThanks');
}

const subtitle = computed(() =>
  p.value
    ? [pick(p.value.institution.short), pick(p.value.building.dept), pick(p.value.building.name), p.value.floor && pick(p.value.floor.name)]
        .filter(Boolean)
        .join(' · ')
    : '',
);
const levelHelp = computed(() => {
  const x = p.value;
  if (!x) return '';
  const i = x.incident;
  return t(`levels.${x.level}.help`, {
    time: timeOf(x.level === 3 ? i?.confirmedAt : i?.lastReportAt),
    n: i?.reporters,
    institution: pick(x.institution.short),
  });
});

usePageTitle(() => (p.value ? `${pick(p.value.name)}, ${pick(p.value.building.name)}` : api.error.value ? t('notFound.title') : t('common.loading')));
onMounted(() => api.load());
watch(() => route.params.code, () => {
  roomThanks.value = '';
  api.load();
});
useLive('place', (d) => {
  if (d.resync || d.place?.code === code()) api.load();
});

// «28 Νοε, 03:04–03:25» (ίδια μέρα) ή «28 Νοε, 23:50 – 29 Νοε, 00:10».
function rangeOf(from, to) {
  const a = dateTimeOf(from);
  const b = dateTimeOf(to);
  const sameDay = dateOf(from) === dateOf(to);
  return sameDay ? `${a}–${timeOf(to)}` : `${a} – ${b}`;
}

// «Άλλο πρόβλημα» μετά από πρόσφατη διόρθωση: νέα αναφορά, χωρίς να ξαναρωτηθεί «Ίδιο πρόβλημα;».
const router = useRouter();
function otherAfterFix() {
  const c = p.value.code;
  saveDraft(c, { ...getDraft(c), sameProblem: 'no' });
  router.push(lp(`/p/${c}/report/category`));
}
</script>

<template>
  <PageState :loading="api.loading.value && !p" :error="api.error.value && api.error.value.status !== 404 ? api.error.value : null" @retry="api.load()">
    <!-- Άγνωστος κωδικός (παλιό QR) -->
    <template v-if="api.error.value?.status === 404">
      <h1>{{ t('notFound.title') }}</h1>
      <p class="callout callout-warn">{{ t('place.unknown') }}</p>
      <div class="actions">
        <RouterLink class="btn btn-primary btn-block btn-big" :to="lp('/')">{{ t('place.chooseFromList') }}</RouterLink>
      </div>
    </template>

    <template v-else-if="p">
      <Breadcrumbs
        :items="[
          { label: pick(p.institution.short), to: lp(`/i/${p.institution.slug}`) },
          { label: pick(p.building.dept) || pick(p.building.name), to: lp(`/i/${p.institution.slug}/${p.building.slug}`) },
          { label: p.floor ? pick(p.floor.name) : pick(p.name) },
        ]"
      />
      <!-- Τύπος σημείου ως μικρή ετικέτα πάνω από τον τίτλο. -->
      <p class="type-chip"><AppIcon :name="p.type" size="1.125rem" />{{ t(`placeTypes.${p.type}`) }}</p>
      <!-- Ο τίτλος διαβάζεται μαζί με το πού βρίσκεται και την κατάσταση. -->
      <h1 aria-describedby="point-context point-status">{{ pick(p.name) }}</h1>
      <p v-if="p.hint" class="hint-line">{{ pick(p.hint) }}</p>
      <p id="point-context" class="muted subtitle">{{ subtitle }}</p>

      <!-- Κάρτα κατάστασης -->
      <section class="bento-tile status-tile status-card" :class="`st-${LEVEL_STYLE[p.level].tone}`" aria-labelledby="status-title">
        <h2 id="status-title" class="sr-only">{{ t('place.officialLabel') }}</h2>
        <p><span id="point-status"><StatusBadge :level="p.level" /></span></p>
        <p>{{ levelHelp }}</p>
        <template v-if="inc">
          <!-- «Στάλθηκε στο ίδρυμα» το λέει ήδη η γραμμή με την ώρα παρακάτω· όχι δύο φορές. -->
          <p v-if="inc.officialStatus !== 'new' && inc.officialStatus !== 'received'">
            <OfficialTag :status="inc.officialStatus" with-label />
          </p>
          <p v-else-if="inc.officialStatus === 'new'" class="muted">{{ t('status.new.help') }}</p>
          <ul class="plain meta">
            <li v-if="inc.sentAt">{{ t('place.sentTo', { time: timeOf(inc.sentAt) }) }}</li>
            <li v-if="inc.eta">{{ t('place.eta', { date: dateOf(inc.eta) }) }}</li>
          </ul>
          <div v-if="inc.publicNote" class="callout note">
            <strong>{{ t('place.noteTitle') }}:</strong> {{ inc.publicNote }}
          </div>
        </template>
        <p v-else-if="p.recentlyClosed" class="muted">
          {{ t('place.recentlyClosed', { status: t(`status.${p.recentlyClosed.status}.label`), time: ago(p.recentlyClosed.at) }) }}
        </p>
        <LiveStatus class="status-live" />
      </section>

      <p v-if="!p.institution.active" class="callout callout-warn">
        {{ t('place.left', { institution: pick(p.institution.short), date: dateOf(p.institution.leftAt) }) }}
      </p>

      <!-- Αίθουσα: «Είναι προσβάσιμη η αίθουσα;» -->
      <section v-else-if="isRoom" class="room-q" aria-labelledby="room-q-title">
        <h2 id="room-q-title">{{ t('place.roomQuestion') }}</h2>
        <p v-if="p.you.reported" class="callout callout-ok">{{ t('place.youReported') }}</p>
        <div class="actions room-actions">
          <button type="button" class="btn btn-big" aria-describedby="room-q-title" :disabled="sending" @click="roomYes">
            {{ t('place.roomYes') }}
          </button>
          <button
            v-if="inc && !p.you.reported"
            type="button"
            class="btn btn-primary btn-big"
            aria-describedby="room-q-title"
            :disabled="sending"
            @click="submit({ kind: 'still_broken' })"
          >
            {{ t('place.roomNo') }}
          </button>
          <RouterLink v-else-if="!inc" class="btn btn-primary btn-big" aria-describedby="room-q-title" :to="lp(`/p/${p.code}/report/category`)">
            {{ t('place.roomNo') }}
          </RouterLink>
        </div>
        <p role="status" class="room-thanks">{{ roomThanks }}</p>
        <p v-if="inc"><RouterLink :to="lp(`/p/${p.code}/report/category`)">{{ t('place.otherProblem') }}</RouterLink></p>
      </section>

      <template v-else>
        <p v-if="p.you.reported" class="callout callout-ok">{{ t('place.youReported') }}</p>
        <div class="actions">
          <!-- Ένα κύριο κουμπί, πάντα στην ίδια θέση και σε πλήρες πλάτος -->
          <RouterLink v-if="inc && !p.you.reported" class="btn btn-primary btn-block btn-big" :to="lp(`/p/${p.code}/report`)">
            {{ t('place.reportAgain') }}
          </RouterLink>
          <button
            v-else-if="!inc && p.recentlyClosed"
            type="button"
            class="btn btn-primary btn-block btn-big"
            :disabled="sending"
            @click="submit({ kind: 'still_broken' })"
          >
            {{ t('place.stillBroken') }}
          </button>
          <RouterLink v-else-if="!inc" class="btn btn-primary btn-block btn-big" :to="lp(`/p/${p.code}/report/category`)">
            {{ t('place.report') }}
          </RouterLink>
          <!-- «Ίδιο πρόβλημα;» μετά από διόρθωση: δύο σαφείς επιλογές, «χάλασε ξανά» ή «άλλο πρόβλημα». -->
          <button v-if="!inc && p.recentlyClosed" type="button" class="btn btn-block" @click="otherAfterFix">
            {{ t('place.otherProblemAfterFix') }}
          </button>
          <button v-if="!p.you.confirmedWorks" type="button" class="btn btn-block" :disabled="sending" @click="submit({ kind: 'works' })">
            {{ t('place.works') }}
          </button>
        </div>
      </template>

      <!-- Αξιοπιστία 30 ημερών: για να αποφασίσει κανείς αν θα βασιστεί σε αυτό το σημείο. -->
      <ReliabilityTile v-if="p.reliability" :rel="p.reliability" />

      <!-- Ειδοποιήσεις: μόνο όταν το ίδρυμα συμμετέχει ακόμη. -->
      <FollowPlace v-if="p.institution.active" :code="p.code" :has-problem="Boolean(inc)" />

      <section aria-labelledby="history-title">
        <h2 id="history-title">{{ t('place.history') }}</h2>
        <!-- Η πορεία του προβλήματος από την πρώτη αναφορά· οι συνεχόμενες επιβεβαιώσεις σε μία γραμμή. -->
        <p v-if="p.history.length && !inc" class="muted history-sub">{{ t('place.historyLast') }}</p>
        <ol v-if="p.history.length" class="timeline">
          <li v-for="(e, i) in p.history" :key="i">
            <time :datetime="e.at">{{ e.count > 1 ? rangeOf(e.at, e.until) : dateTimeOf(e.at) }}</time>
            <template v-if="e.count > 1">{{ t('place.events.confirmMany', { n: e.count }) }}</template>
            <template v-else-if="e.kind === 'status' && PUBLIC_STATUS.includes(e.status)">{{ t(`status.${e.status}.public`) }}</template>
            <template v-else>{{ t(`place.events.${e.kind}`, { status: e.status ? t(`status.${e.status}.label`) : '' }) }}</template>
          </li>
        </ol>
        <p v-else class="muted">{{ t('place.noHistory') }}</p>
      </section>

      <p class="qr-link"><RouterLink :to="lp(`/p/${p.code}/qr`)">{{ t('place.qrBroken') }}</RouterLink></p>
      <!-- Ο κωδικός χρησιμεύει όταν κάποιος αναφέρει τηλεφωνικά ή στη θυρωρία· γι' αυτό λέει τι είναι. -->
      <p class="muted place-code">{{ t('place.codeLabel') }}: <span class="code-value">{{ p.code }}</span></p>
    </template>
  </PageState>
</template>

<style scoped>
.subtitle { margin-top: -0.25rem; }
.code-value { font-variant-numeric: tabular-nums; letter-spacing: 0.02em; font-weight: 600; }
.history-sub { margin: -0.25rem 0 var(--space-3); }
.hint-line { margin: -0.25rem 0 0.25rem; font-weight: 600; color: var(--text-2); }
.room-q h2 { margin-bottom: var(--space-3); }
.room-actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); gap: var(--space-3); }
.room-thanks:empty { margin: 0; }
.type-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  margin: 0 0 var(--space-2);
  padding: 0.25rem 0.625rem 0.25rem 0.5rem;
  border-radius: var(--radius-pill);
  background: var(--tint-blue);
  color: var(--primary);
  font-size: var(--fs-sm);
  font-weight: 600;
}
.status-tile { margin: var(--space-5) 0; border-left: 1px solid transparent; }
.status-tile p:last-child { margin-bottom: 0; }
.status-tile :deep(.badge) { font-size: var(--fs-md); padding: 0.375rem 0.875rem; }
.st-ok { background: var(--tint-green); border-color: transparent; }
.st-warn { background: var(--tint-warm); border-color: transparent; }
.st-danger { background: var(--danger-soft); border-color: transparent; }
.meta li { margin: 0.2rem 0; }
.note { margin-top: 0.75rem; }
.qr-link { margin-top: 1.5rem; }
</style>
