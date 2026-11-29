<script setup>
// «● Ζωντανά · ενημερώθηκε 09:42» / «Χωρίς σύνδεση · στοιχεία από 09:40».
// Δεμένο με την πραγματική σύνδεση (Server-Sent Events + παλμός κάθε 25″): «Ζωντανά» μόνο όταν ισχύει.
// Δεν είναι live region (αλλάζει ώρα κάθε 25″)· οι αλλαγές κατάστασης ανακοινώνονται μία φορά από το App.
// Η κατάσταση γράφεται και ως κείμενο, όχι μόνο με το χρώμα της τελείας.
import { computed } from 'vue';
import { t } from '@/i18n';
import { liveStatus } from '@/composables/useLive';
import { timeOf } from '@/utils/format';

defineProps({ dark: { type: Boolean, default: false } });
const text = computed(() => {
  if (liveStatus.state === 'live') return t('live.on', { time: timeOf(liveStatus.checkedAt) });
  if (liveStatus.state === 'offline')
    return liveStatus.offlineSince ? t('live.offSince', { time: timeOf(liveStatus.offlineSince) }) : t('live.off');
  return t('live.connecting');
});
</script>

<template>
  <p class="live-status" :class="[`ls-${liveStatus.state}`, { 'ls-dark': dark }]">
    <span class="ls-dot" aria-hidden="true"></span>{{ text }}
  </p>
</template>

<style scoped>
.live-status { display: inline-flex; align-items: center; gap: 0.45rem; margin: 0; font-size: var(--fs-sm); font-weight: 600; color: var(--text-2); font-variant-numeric: tabular-nums; }
.ls-dark { color: var(--tint-ink-text); }
.ls-dot { flex: none; width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--text-2); }
.ls-live .ls-dot { background: var(--ok); box-shadow: 0 0 0 4px color-mix(in srgb, var(--ok) 18%, transparent); animation: ls-pulse 2.4s ease-in-out infinite; }
.ls-dark.ls-live .ls-dot { background: #4ade80; }
.ls-offline { color: var(--warn); }
.ls-dark.ls-offline { color: #fbbf24; }
.ls-offline .ls-dot { background: currentColor; border-radius: 2px; } /* τετράγωνο: διαφορά και στο σχήμα */
@keyframes ls-pulse { 50% { box-shadow: 0 0 0 7px color-mix(in srgb, var(--ok) 5%, transparent); } }
:root[data-motion='reduce'] .ls-dot { animation: none; }
@media (forced-colors: active) { .ls-dot { background: CanvasText; } }
</style>
