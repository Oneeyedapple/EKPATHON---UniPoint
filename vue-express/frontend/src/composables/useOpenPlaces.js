// Ανοιχτά προβλήματα με φίλτρα στο URL (κοινό για Χάρτη και Λίστα), με ζωντανή ενημέρωση.
import { reactive, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { get } from '@/api/client';
import { t, pick } from '@/i18n';
import { useApi, announce } from '@/composables/core';
import { useLive } from '@/composables/useLive';

export function useOpenPlaces() {
  const route = useRoute();
  const router = useRouter();
  const filters = reactive({
    institution: String(route.query.institution ?? ''),
    category: String(route.query.category ?? ''),
    level: String(route.query.level ?? ''),
    sort: String(route.query.sort ?? 'newest'),
    // Χωρίς στοιχείο στη φόρμα: έρχονται από συνδέσμους (π.χ. ο χάρτης του Τμήματος Πληροφορικής
    // ανοίγει τη λίστα με ?building=di&show=all).
    building: String(route.query.building ?? ''),
    show: route.query.show === 'all' ? 'all' : '',
  });
  const places = useApi(() =>
    get('/places', {
      status: filters.show === 'all' ? 'all' : 'open',
      institution: filters.institution,
      building: filters.building,
      category: filters.category,
      level: filters.level,
      sort: filters.sort,
    }),
  );
  const institutions = useApi(() => get('/institutions'), { announceLoading: false });

  watch(filters, () => {
    const query = Object.fromEntries(Object.entries(filters).filter(([k, v]) => v && !(k === 'sort' && v === 'newest')));
    // Το «scope» του χάρτη (Τμήμα Πληροφορικής / όλα τα ιδρύματα) δεν είναι φίλτρο: το κρατάμε.
    if (route.query.scope) query.scope = route.query.scope;
    router.replace({ query });
    places.load();
  });
  onMounted(() => {
    places.load();
    institutions.load();
  });

  // Ήπια ανακοίνωση χωρίς να μετακινείται η εστίαση.
  useLive('place', (d) => {
    places.load();
    institutions.load();
    if (!d.place) return;
    const msg = d.change === 'new' || d.change === 'report' || d.change === 'reopened' ? 'map.newReport' : 'map.statusChange';
    announce(t(msg, { place: pick(d.place.name), building: pick(d.place.building.name) }));
  });

  return { filters, places, institutions };
}
