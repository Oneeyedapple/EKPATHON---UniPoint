<script setup>
// Εικονίδια γραμμής 24×24 (stroke 2, στρογγυλά άκρα), σε ενιαίο ύφος, inline SVG:
// χωρίς βιβλιοθήκη και χωρίς αιτήματα δικτύου. Πάντα διακοσμητικά (aria-hidden):
// το νόημα το δίνει πάντα το κείμενο δίπλα τους.
// Τα εικονίδια κατάστασης έχουν ΔΙΑΦΟΡΕΤΙΚΟ σχήμα ανά επίπεδο (κύκλος, τρίγωνο, κύκλος με ✕, σήμα),
// ώστε η κατάσταση να διακρίνεται και χωρίς χρώμα.
defineProps({
  name: { type: String, required: true },
  size: { type: String, default: '1.25em' },
  strokeWidth: { type: [String, Number], default: 2 },
});

const PATHS = {
  // ---------- Κατάσταση ----------
  'check-circle': '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  'alert-triangle': '<path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9.5v4"/><path d="M12 17h.01" stroke-width="2.6"/>',
  'x-circle': '<circle cx="12" cy="12" r="9.5"/><path d="m15 9-6 6M9 9l6 6"/>',
  'x-badge': '<path d="M12 2.8 14.4 4.6 17.4 4.5 18.3 7.4 20.7 9.1 19.8 12 20.7 14.9 18.3 16.6 17.4 19.5 14.4 19.4 12 21.2 9.6 19.4 6.6 19.5 5.7 16.6 3.3 14.9 4.2 12 3.3 9.1 5.7 7.4 6.6 4.5 9.6 4.6Z"/><path d="m14.6 9.4-5.2 5.2M9.4 9.4l5.2 5.2"/>',
  // ---------- Πλοήγηση ----------
  report: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/><path d="M12 7v4"/><path d="M12 14h.01" stroke-width="2.6"/>',
  map: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  index: '<path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-7"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01" stroke-width="2.6"/>',
  access: '<circle cx="12" cy="4.5" r="1.8"/><path d="M5 8.5 12 10l7-1.5"/><path d="M12 10v4.5l-3 6.5M12 14.5l3 6.5"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14.5 14.5 0 0 1 0 19M12 2.5a14.5 14.5 0 0 0 0 19"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v.01M14 21h.01M17.5 17.5H21V21h-3.5"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10"/>',
  building: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M9 21.5v-4h6v4M8 6.5h.01M12 6.5h.01M16 6.5h.01M8 10.5h.01M12 10.5h.01M16 10.5h.01M8 14.5h.01M12 14.5h.01M16 14.5h.01" stroke-width="2.4"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
  'bell-off': '<path d="M8.7 3.3A6 6 0 0 1 18 8c0 3 .5 5 1.2 6.4M17 17H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0M3 3l18 18"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  'pointer-tap': '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-4.2-1.8L4.5 16a1.6 1.6 0 0 1 2.3-2.3L9 15.8"/>',
  live: '<circle cx="12" cy="12" r="2.5"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  // ---------- Τύποι σημείων / κατηγορίες ----------
  elevator: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><path d="M12 2.5v19"/><path d="m7 10 1.5-2L10 10M14 14l1.5 2 1.5-2"/>',
  stairlift: '<path d="M3 21h4v-4h4v-4h4V9h6"/><rect x="11" y="3" width="6" height="4" rx="1"/>',
  ramp: '<path d="M3 19h18V8Z"/>',
  toilet: '<circle cx="8" cy="4.5" r="1.8"/><circle cx="16" cy="4.5" r="1.8"/><path d="M8 8.5v12M5.5 9h5M16 8.5l-2 6h4l-2-6v12"/>',
  room: '<path d="M4 21V5a2 2 0 0 1 2-2h8l6 3v15M2 21h20"/><path d="M14 13h.01" stroke-width="2.6"/>',
  escalator: '<path d="M3 19h4l9-11h5"/><circle cx="9" cy="5.5" r="1.6"/>',
  entrance: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  other: '<circle cx="12" cy="12" r="9.5"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="2.8"/>',
};
</script>

<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <svg
    class="status-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    v-html="PATHS[name] || PATHS.other"
  />
</template>
