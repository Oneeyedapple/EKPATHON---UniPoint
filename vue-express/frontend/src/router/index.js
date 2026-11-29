import { createRouter, createWebHistory } from 'vue-router';
import { nextTick } from 'vue';
import { setLocale } from '@/i18n';
import { staff, loadMe, isReady } from '@/composables/useStaff';
import HomeView from '@/views/HomeView.vue';

// Κάθε οθόνη και κάθε βήμα έχει δικό του URL. Τα αγγλικά ζουν κάτω από το /en.
const L = '/:lang(en)?';

const routes = [
  // ---------- Δημόσια ----------
  { path: `${L}`, name: 'home', component: HomeView, meta: { tab: 'report', fullBleed: true } },
  { path: `${L}/i/:inst`, name: 'institution', component: () => import('@/views/InstitutionView.vue'), meta: { tab: 'report' } },
  { path: `${L}/i/:inst/:building`, name: 'building', component: () => import('@/views/BuildingView.vue'), meta: { tab: 'report' } },
  { path: `${L}/p/:code`, name: 'place', component: () => import('@/views/PlaceView.vue'), meta: { tab: 'report' } },
  { path: `${L}/p/:code/report`, name: 'report', component: () => import('@/views/report/ReportStart.vue'), meta: { tab: 'report' } },
  { path: `${L}/p/:code/report/category`, name: 'report-category', component: () => import('@/views/report/ReportCategory.vue'), meta: { tab: 'report' } },
  { path: `${L}/p/:code/report/details`, name: 'report-details', component: () => import('@/views/report/ReportDetails.vue'), meta: { tab: 'report' } },
  { path: `${L}/p/:code/report/done`, name: 'report-done', component: () => import('@/views/report/ReportDone.vue'), meta: { tab: 'report' } },
  { path: `${L}/p/:code/qr`, name: 'qr', component: () => import('@/views/QrReportView.vue'), meta: { tab: 'report' } },
  { path: `${L}/map`, name: 'map', component: () => import('@/views/MapView.vue'), meta: { tab: 'map', wide: true } },
  { path: `${L}/list`, name: 'list', component: () => import('@/views/ListView.vue'), meta: { tab: 'list' } },
  { path: `${L}/index`, name: 'index', component: () => import('@/views/IndexView.vue'), meta: { tab: 'index', wide: true } },
  { path: `${L}/help`, name: 'help', component: () => import('@/views/HelpView.vue'), meta: { tab: 'help' } },
  { path: `${L}/accessibility`, name: 'accessibility', component: () => import('@/views/AccessibilityView.vue') },
  { path: `${L}/privacy`, name: 'privacy', component: () => import('@/views/PrivacyView.vue') },
  { path: `${L}/f/:token`, name: 'follow', component: () => import('@/views/FollowView.vue') },
  { path: `${L}/a/:token`, name: 'action', component: () => import('@/views/ActionView.vue'), meta: { bare: true } },

  // ---------- Προσωπικό ----------
  { path: `${L}/staff/login`, name: 'staff-login', component: () => import('@/views/staff/StaffLogin.vue'), meta: { bare: true } },
  { path: `${L}/staff/reset/:token`, name: 'staff-reset', component: () => import('@/views/staff/StaffReset.vue'), meta: { bare: true } },
  {
    path: `${L}/staff`,
    component: () => import('@/views/staff/StaffLayout.vue'),
    meta: { staff: true, bare: true },
    children: [
      { path: '', name: 'staff', component: () => import('@/views/staff/StaffIncidents.vue') },
      { path: 'incidents/:id', name: 'staff-incident', component: () => import('@/views/staff/StaffIncident.vue') },
      { path: 'places', name: 'staff-places', component: () => import('@/views/staff/StaffPlaces.vue') },
      { path: 'places/:code/print', name: 'staff-print', component: () => import('@/views/staff/StaffPrintQr.vue') },
      { path: 'settings', name: 'staff-settings', component: () => import('@/views/staff/StaffSettings.vue'), meta: { roles: ['inst_admin', 'ops'] } },
    ],
  },

  // ---------- Ομάδα UniPoint ----------
  {
    path: `${L}/ops`,
    component: () => import('@/views/staff/StaffLayout.vue'),
    meta: { staff: true, bare: true, roles: ['ops'] },
    children: [
      { path: '', name: 'ops', component: () => import('@/views/ops/OpsOverview.vue') },
      { path: 'qr', name: 'ops-qr', component: () => import('@/views/ops/OpsQr.vue') },
      { path: 'review', name: 'ops-review', component: () => import('@/views/ops/OpsReview.vue') },
      { path: 'institutions', name: 'ops-institutions', component: () => import('@/views/ops/OpsInstitutions.vue') },
      { path: 'demo', name: 'ops-demo', component: () => import('@/views/ops/OpsDemo.vue') },
    ],
  },

  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('@/views/NotFoundView.vue') },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, saved) {
    return saved || { top: 0 };
  },
});

router.beforeEach(async (to) => {
  setLocale(to.params.lang === 'en' ? 'en' : 'el');
  if (to.matched.some((r) => r.meta.staff)) {
    if (!staff.loaded) await loadMe();
    const prefix = to.params.lang === 'en' ? '/en' : '';
    if (!isReady()) return { path: `${prefix}/staff/login`, query: { next: to.fullPath } };
    const roles = to.matched.flatMap((r) => r.meta.roles ?? []);
    if (roles.length && !roles.includes(staff.me.role)) return { path: staff.me.role === 'ops' ? `${prefix}/ops` : `${prefix}/staff` };
  }
});

// Σε κάθε αλλαγή σελίδας η εστίαση πηγαίνει στην κύρια επικεφαλίδα (όχι στο πρώτο φόρτωμα:
// εκεί το πρώτο Tab πρέπει να βρίσκει το «Μετάβαση στο περιεχόμενο»).
let first = true;
router.afterEach((to, from) => {
  if (first) {
    first = false;
    return;
  }
  if (to.path === from.path) return;
  nextTick(() => focusHeading());
});

// Οι σελίδες φορτώνουν δεδομένα: η επικεφαλίδα μπορεί να εμφανιστεί (ή να αλλάξει) λίγο μετά.
// Παρακολουθούμε το <main> έως 3″ και εστιάζουμε στη νέα h1, εκτός αν ο χρήστης έχει ήδη μετακινηθεί.
let stopWatching = null;
function focusHeading() {
  stopWatching?.();
  const main = document.querySelector('main');
  if (!main) return;
  let focused = null;
  const userMoved = () => {
    const a = document.activeElement;
    return a && a !== document.body && a !== main && a !== focused && a.tagName !== 'H1';
  };
  const tryFocus = () => {
    const h1 = main.querySelector('h1');
    if (!h1 || h1 === focused || userMoved()) return;
    h1.setAttribute('tabindex', '-1');
    h1.focus({ preventScroll: false });
    focused = h1;
  };
  const obs = new MutationObserver(tryFocus);
  obs.observe(main, { childList: true, subtree: true });
  const timer = setTimeout(() => stopWatching?.(), 3000);
  stopWatching = () => {
    obs.disconnect();
    clearTimeout(timer);
    stopWatching = null;
  };
  tryFocus();
}

export default router;
