// Το σημείο της ροής αναφοράς (κρατιέται στη μνήμη ανάμεσα στα βήματα).
import { computed, onMounted, shallowRef, ref } from 'vue';
import { useRoute } from 'vue-router';
import { get } from '@/api/client';
import { pick } from '@/i18n';

const cache = new Map();

export function usePlace() {
  const route = useRoute();
  const code = () => String(route.params.code).toUpperCase();
  const place = shallowRef(cache.get(code()) ?? null);
  const error = ref(null);
  const loading = ref(!place.value);

  async function load() {
    loading.value = true;
    error.value = null;
    try {
      place.value = await get(`/places/${code()}`);
      cache.set(code(), place.value);
    } catch (err) {
      error.value = err;
    } finally {
      loading.value = false;
    }
  }
  onMounted(load);

  const placeLabel = computed(() => (place.value ? `${pick(place.value.name)} · ${pick(place.value.building.name)}` : ''));
  return { code, place, error, loading, load, placeLabel };
}
