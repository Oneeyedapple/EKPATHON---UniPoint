<script setup>
// Χάρτης Leaflet + OpenStreetMap (χωρίς κλειδί API), φορτώνεται μόνο σε αυτή την οθόνη.
//
// Πληκτρολόγιο και αναγνώστης οθόνης (από το main, «Improve UniPoint keyboard and screen-reader
// navigation», μεταφερμένο σε Vue):
//  · Κάθε pin είναι πραγματικό <button> με πλήρη ετικέτα (όνομα, όροφος, κτίριο, ίδρυμα, κατάσταση)
//    και aria-expanded. Enter/Space ανοίγει τις λεπτομέρειες και πηγαίνει την εστίαση στον σύνδεσμο.
//  · Στο popup: τίτλος, πού είναι, κατάσταση, «Σελίδα σημείου: …», «Κλείσιμο».
//    Esc ή «Κλείσιμο» κλείνει και γυρίζει την εστίαση στο pin.
//  · Όταν ένα pin πάρει εστίαση, ο χάρτης μετακινείται ώστε να φαίνεται.
//  · Στις ζωντανές ενημερώσεις τα pins ΔΕΝ ξαναφτιάχνονται: αλλάζει μόνο η κατάστασή τους, άρα
//    η εστίαση και η σειρά Tab μένουν ίδιες. Ο χάρτης κεντράρεται μόνο την πρώτη φορά.
// Κουμπιά ζουμ ΚΑΙ μετακίνησης, ώστε να μη χρειάζεται σύρσιμο (WCAG 2.5.7).
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LEVEL_STYLE } from '@unipoint/shared/status';
import { t, pick, lp } from '@/i18n';
import { motionOk } from '@/composables/useA11ySettings';

const props = defineProps({
  places: { type: Array, default: () => [] },
  institutions: { type: Array, default: () => [] },
  // Μέγιστο ζουμ του αρχικού κάδρου (19 για ένα κτίριο, 16 για όλη την Αθήνα).
  maxFitZoom: { type: Number, default: 16 },
});

const el = ref(null);
let map = null;
let fitted = false;
const pins = new Map(); // id → { marker, control, title, context, status, link }

const ICON_SVG = {
  'check-circle': '<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="3"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  'alert-triangle': '<path d="M12 2.5L1.5 21h21L12 2.5z" fill="#fff" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M12 9.5v5.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="18" r="1.6" fill="currentColor"/>',
  'x-circle': '<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="3"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  'x-badge': '<circle cx="12" cy="12" r="10" fill="#fff" stroke="currentColor" stroke-width="3"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="19.5" cy="4.5" r="4" fill="currentColor"/>',
};

function createPin(latlng) {
  const control = document.createElement('button');
  control.type = 'button';
  control.setAttribute('aria-expanded', 'false');
  L.DomEvent.disableClickPropagation(control);
  // Το <button> μετατρέπει ήδη Enter/Space σε click. Χωρίς αυτό, ο Leaflet κάνει το Enter ΚΑΙ
  // δικό του click στο marker, οπότε το popup ανοίγει και κλείνει αμέσως.
  control.addEventListener('keypress', (e) => e.stopPropagation());

  const icon = L.divIcon({ className: 'up-pin-wrap', html: control, iconSize: [44, 44], iconAnchor: [22, 22] });
  const marker = L.marker(latlng, { icon, keyboard: false, riseOnHover: true });

  const panel = document.createElement('div');
  panel.className = 'map-point-popup';
  const title = document.createElement('strong');
  const context = document.createElement('p');
  const status = document.createElement('p');
  const link = document.createElement('a');
  link.dataset.internal = '1';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn btn-small';
  close.textContent = t('map.closePopup');
  panel.append(title, context, status, link, close);
  marker.bindPopup(panel, { closeButton: false, closeOnEscapeKey: false, offset: [0, -18], autoPanPaddingTopLeft: [64, 16] });
  marker.on('popupopen', () => control.setAttribute('aria-expanded', 'true'));
  marker.on('popupclose', () => control.setAttribute('aria-expanded', 'false'));

  const closeAndRestore = () => {
    marker.closePopup();
    control.focus({ preventScroll: true });
  };
  const onEscape = (e) => {
    if (e.key !== 'Escape' || !marker.isPopupOpen()) return;
    e.preventDefault();
    e.stopPropagation();
    closeAndRestore();
  };
  close.addEventListener('click', closeAndRestore);
  panel.addEventListener('keydown', onEscape);
  control.addEventListener('keydown', onEscape);
  control.addEventListener('focus', () => map?.panInside(marker.getLatLng(), { padding: [24, 24], animate: false }));
  control.addEventListener('click', (e) => {
    marker.togglePopup();
    // Από πληκτρολόγιο (detail = 0): η εστίαση πηγαίνει στον σύνδεσμο του popup.
    if (e.detail === 0 && marker.isPopupOpen()) link.focus({ preventScroll: true });
  });

  return { marker, control, title, context, status, link };
}

function updatePin(pin, { lat, lng, level, label, titleText, contextText, href, linkText }) {
  const s = LEVEL_STYLE[level] ?? LEVEL_STYLE[0];
  pin.control.className = `up-pin tone-${s.tone}`;
  pin.control.innerHTML = `<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true" focusable="false">${ICON_SVG[s.icon]}</svg>`;
  pin.control.setAttribute('aria-label', label);
  pin.title.textContent = titleText;
  pin.context.textContent = contextText;
  pin.status.textContent = t(`levels.${level}.label`);
  pin.link.href = href;
  pin.link.textContent = linkText;
  if (!pin.marker.getLatLng().equals([lat, lng], 0)) pin.marker.setLatLng([lat, lng]);
  pin.marker.setZIndexOffset(level * 1000); // τα προβλήματα πάντα πάνω από τα πράσινα
}

function points() {
  const out = [];
  // Πρώτα τα προβλήματα, ώστε να έρχονται πρώτα και στη σειρά του Tab.
  for (const p of [...props.places].sort((a, b) => b.level - a.level)) {
    if (p.lat == null || p.lng == null) continue;
    const where = [p.floor && pick(p.floor.name), p.hint && pick(p.hint), pick(p.building.name), pick(p.institution.short)]
      .filter(Boolean)
      .join(', ');
    out.push({
      id: `p:${p.code}`,
      lat: p.lat,
      lng: p.lng,
      level: p.level,
      label: t('map.pinFull', { place: pick(p.name), where, level: t(`levels.${p.level}.label`) }),
      titleText: pick(p.name),
      contextText: where.replaceAll(', ', ' · '),
      href: lp(`/p/${p.code}`),
      linkText: t('map.placePage', { place: pick(p.name) }),
    });
  }
  // Ιδρύματα χωρίς ανοιχτό πρόβλημα: ένα πράσινο σημάδι το καθένα.
  const withPlaces = new Set(props.places.map((p) => p.institution.slug));
  for (const i of props.institutions) {
    if (withPlaces.has(i.slug) || i.lat == null || !i.active) continue;
    out.push({
      id: `i:${i.slug}`,
      lat: i.lat,
      lng: i.lng,
      level: 0,
      label: t('map.noProblemsInstitution', { institution: pick(i.short) }),
      titleText: pick(i.short),
      contextText: pick(i.name),
      href: lp(`/i/${i.slug}`),
      linkText: t('map.institutionPage', { institution: pick(i.short) }),
    });
  }
  return out;
}

function render() {
  if (!map) return;
  const list = points();
  const ids = new Set(list.map((x) => x.id));
  for (const [id, pin] of pins) {
    if (ids.has(id)) continue;
    pin.marker.remove();
    pins.delete(id);
  }
  for (const x of list) {
    let pin = pins.get(x.id);
    const isNew = !pin;
    if (isNew) pin = createPin([x.lat, x.lng]);
    updatePin(pin, x);
    if (isNew) {
      pin.marker.addTo(map);
      pins.set(x.id, pin);
    }
  }
  if (!fitted && list.length) {
    fitted = true;
    map.fitBounds(
      list.map((x) => [x.lat, x.lng]),
      { padding: [40, 40], maxZoom: props.maxFitZoom, animate: false },
    );
  }
}

function pan(dx, dy) {
  map.panBy([dx, dy], { animate: motionOk() });
}

onMounted(() => {
  map = L.map(el.value, {
    center: [37.98, 23.755],
    zoom: 13,
    keyboard: true,
    zoomControl: false,
    zoomAnimation: motionOk(),
    fadeAnimation: motionOk(),
    markerZoomAnimation: motionOk(),
  });
  L.control.zoom({ zoomInTitle: t('map.zoomIn'), zoomOutTitle: t('map.zoomOut') }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  map.getContainer().setAttribute('aria-label', t('map.title'));
  // Σύνδεσμοι μέσα στα popups: πλοήγηση χωρίς ανανέωση σελίδας.
  map.getContainer().addEventListener('click', (e) => {
    const a = e.target.closest('a[data-internal]');
    if (a) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('up-navigate', { detail: a.getAttribute('href') }));
    }
  });
  render();
});
onBeforeUnmount(() => {
  map?.remove();
  map = null;
  pins.clear();
});
watch(() => [props.places, props.institutions], render);
</script>

<template>
  <div class="map-wrap">
    <div class="pan no-print" role="group" :aria-label="t('map.pan')">
      <button type="button" class="btn btn-small" @click="pan(0, -150)">↑ {{ t('map.panUp') }}</button>
      <button type="button" class="btn btn-small" @click="pan(-150, 0)">← {{ t('map.panLeft') }}</button>
      <button type="button" class="btn btn-small" @click="pan(150, 0)">→ {{ t('map.panRight') }}</button>
      <button type="button" class="btn btn-small" @click="pan(0, 150)">↓ {{ t('map.panDown') }}</button>
    </div>
    <div ref="el" class="map" />
    <p class="hint map-hint">{{ t('map.keyboardHint') }}</p>
  </div>
</template>

<style>
.map { height: min(70vh, 34rem); min-height: 20rem; border-radius: var(--radius-md); border: 1px solid var(--border-soft); }
.pan { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.5rem; }
.map-hint { margin-top: 0.5rem; }
.up-pin-wrap { background: transparent; border: 0; }
.up-pin {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}
.up-pin.tone-ok { color: var(--ok); }
.up-pin.tone-warn { color: var(--warn); }
.up-pin.tone-danger { color: var(--danger); }
.up-pin:focus-visible { outline: 3px solid var(--focus); outline-offset: 1px; }
.map-point-popup { display: grid; gap: 0.25rem; min-width: 12rem; font-size: var(--fs-sm); }
.map-point-popup strong { font-size: var(--fs-base); }
.map-point-popup p { margin: 0; }
.map-point-popup a { font-weight: 600; }
.map-point-popup .btn { justify-self: start; margin-top: 0.25rem; }
.leaflet-container { font: inherit; }
.leaflet-bar a { width: 2.75rem !important; height: 2.75rem !important; line-height: 2.75rem !important; }
[data-theme='dark'] .leaflet-tile-pane, [data-theme='contrast'] .leaflet-tile-pane { filter: brightness(0.75) contrast(1.1); }
@media (forced-colors: active) {
  .up-pin { forced-color-adjust: auto; border: 2px solid ButtonText; }
}
</style>
