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
// Μετακίνηση: σύρσιμο ή βέλη του πληκτρολογίου πάνω στον χάρτη. Χωρίς σύρσιμο (WCAG 2.5.7):
// κουμπιά ζουμ, «Επαναφορά προβολής», εστίαση σε pin (ο χάρτης πηγαίνει εκεί) και η λίστα δίπλα
// στον χάρτη, που έχει όλα τα ίδια σημεία.
// Τα σημεία «χωρίς πρόβλημα» έχουν το σχήμα του σήματος UniPoint (καρφίτσα, src/brand/mark.js)·
// τα προβλήματα κρατούν διαφορετικό σχήμα ανά επίπεδο (τρίγωνο, ×), ώστε να μη διακρίνονται μόνο με χρώμα.
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LEVEL_STYLE } from '@unipoint/shared/status';
import { t, pick, lp } from '@/i18n';
import { motionOk } from '@/composables/useA11ySettings';
import { pinSvg } from '@/brand/mark';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({
  places: { type: Array, default: () => [] },
  institutions: { type: Array, default: () => [] },
  // Μέγιστο ζουμ του αρχικού κάδρου (19 για ένα κτίριο, 16 για όλη την Αθήνα).
  maxFitZoom: { type: Number, default: 16 },
  // Πού είναι οι ίδιες πληροφορίες χωρίς χάρτη (για το μήνυμα «ο χάρτης χρειάζεται σύνδεση»).
  listTo: { type: [String, Object], default: null },
});

// Χωρίς internet τα πλακίδια του χάρτη δεν φορτώνουν (γκρι φόντο): το λέμε καθαρά και δείχνουμε τη λίστα.
const tilesDown = ref(false);
let tileErrors = 0;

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

  const marker = L.marker(latlng, { icon: makeIcon('status', control), keyboard: false, riseOnHover: true });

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

  return { marker, control, title, context, status, link, kind: 'status' };
}

// «brand»: καρφίτσα με τη μύτη στο σημείο· «status»: κύκλος/τρίγωνο κεντραρισμένο στο σημείο.
function makeIcon(kind, control) {
  return L.divIcon({
    className: 'up-pin-wrap',
    html: control,
    iconSize: [44, 44],
    iconAnchor: kind === 'brand' ? [22, 42] : [22, 22],
  });
}

function updatePin(pin, { lat, lng, level, label, titleText, contextText, href, linkText }) {
  const s = LEVEL_STYLE[level] ?? LEVEL_STYLE[0];
  const kind = level === 0 ? 'brand' : 'status';
  if (pin.kind !== kind) {
    pin.kind = kind;
    pin.marker.setIcon(makeIcon(kind, pin.control));
    pin.marker.getPopup().options.offset = kind === 'brand' ? [0, -38] : [0, -18];
  }
  pin.control.className = `up-pin tone-${s.tone} is-${kind}`;
  pin.control.innerHTML =
    kind === 'brand'
      ? pinSvg({ height: 40 })
      : `<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true" focusable="false">${ICON_SVG[s.icon]}</svg>`;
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
  lastBounds = list.map((x) => [x.lat, x.lng]);
  if (!fitted && list.length) {
    fitted = true;
    map.fitBounds(lastBounds, { padding: [40, 40], maxZoom: props.maxFitZoom, animate: false });
  }
}

let lastBounds = [];
function fitAll() {
  if (map && lastBounds.length) map.fitBounds(lastBounds, { padding: [40, 40], maxZoom: props.maxFitZoom, animate: motionOk() });
}

// «Επαναφορά προβολής»: ένα κουμπί-εικονίδιο κάτω από το ζουμ, στο ίδιο στυλ με τα κουμπιά του Leaflet.
const ResetControl = L.Control.extend({
  options: { position: 'topleft' },
  onAdd() {
    const bar = L.DomUtil.create('div', 'leaflet-bar up-reset');
    const btn = L.DomUtil.create('button', '', bar);
    btn.type = 'button';
    btn.title = t('map.resetView');
    btn.setAttribute('aria-label', t('map.resetView'));
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="2.5"/></svg>';
    L.DomEvent.disableClickPropagation(bar);
    L.DomEvent.on(btn, 'click', fitAll);
    return bar;
  },
});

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
  new ResetControl().addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    // Ο κανονισμός του OpenStreetMap θέλει Referer· χωρίς αυτόν δίνει πλακίδια «403 Access blocked».
    // Η σελίδα έχει Referrer-Policy: same-origin, οπότε μόνο τα πλακίδια στέλνουν τον τομέα μας (όχι τη διαδρομή).
    referrerPolicy: 'strict-origin-when-cross-origin',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  })
    .on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 3) tilesDown.value = true;
    })
    .on('tileload', () => {
      tileErrors = 0;
      tilesDown.value = false;
    })
    .addTo(map);
  map.getContainer().setAttribute('aria-label', t('map.title'));
  map.getContainer().setAttribute('aria-describedby', 'map-hint');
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
    <div ref="el" class="map" />
    <p v-if="tilesDown" class="map-offline">
      <AppIcon name="alert-triangle" size="1.125rem" />
      <span>
        {{ t('map.tilesDown') }}
        <RouterLink v-if="listTo" :to="listTo">{{ t('map.tilesDownList') }}</RouterLink>
      </span>
    </p>
    <!-- Οδηγίες πληκτρολογίου: τις ακούει ο αναγνώστης οθόνης όταν εστιάζει στον χάρτη (aria-describedby)
         και τις βλέπει όποιος μπαίνει στον χάρτη με το πληκτρολόγιο· για το ποντίκι δεν χρειάζονται. -->
    <p id="map-hint" class="hint map-hint">{{ t('map.keyboardHint') }}</p>
  </div>
</template>

<style>
.map-wrap { position: relative; }
.map-wrap:not(:focus-within) .map-hint { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
.map-offline { position: absolute; z-index: 500; top: var(--space-3); left: 50%; transform: translateX(-50%); width: min(92%, 34rem); display: flex; gap: 0.5rem; align-items: flex-start; margin: 0; padding: var(--space-3) var(--space-4); border-radius: var(--radius-md); background: var(--surface); color: var(--text); border: 2px solid var(--warn); box-shadow: var(--shadow-md, 0 4px 16px rgb(0 0 0 / 0.12)); }
.map-offline svg { flex: none; color: var(--warn); margin-top: 0.15rem; }
.map {
  height: min(72vh, 38rem);
  min-height: 22rem;
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
.map-hint { margin-top: var(--space-2); color: var(--text-2); font-size: var(--fs-xs); }
.up-reset button {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: #fff;
  color: #1f2937;
  cursor: pointer;
}
.up-reset button:hover { background: #f4f4f4; }
.up-reset button:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
.up-pin.is-brand { align-items: end; }
.up-pin.is-brand svg { filter: drop-shadow(0 2px 3px rgb(15 23 42 / 0.35)); }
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
.leaflet-container .leaflet-control-attribution { font-size: 0.6875rem; line-height: 1.6; }
.leaflet-bar a { width: 2.75rem !important; height: 2.75rem !important; line-height: 2.75rem !important; }
[data-theme='dark'] .leaflet-tile-pane, [data-theme='contrast'] .leaflet-tile-pane { filter: brightness(0.75) contrast(1.1); }
@media (forced-colors: active) {
  .up-pin { forced-color-adjust: auto; border: 2px solid ButtonText; }
}
</style>
