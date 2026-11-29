// Μικρά κοινά composables: ανακοινώσεις (aria-live), τίτλος σελίδας, φόρτωση δεδομένων, ρυθμίσεις.
import { reactive, ref, shallowRef, watchEffect } from 'vue';
import { get } from '@/api/client';
import { t } from '@/i18n';

// ---------- Μία κοινή περιοχή aria-live για όλη την εφαρμογή ----------
export const live = reactive({ polite: '', assertive: '' });
let clearTimer = null;
export function announce(message, mode = 'polite') {
  // Αδειάζουμε πρώτα, ώστε το ίδιο μήνυμα δύο φορές να ξαναδιαβαστεί.
  live[mode] = '';
  setTimeout(() => {
    live[mode] = message;
    clearTimeout(clearTimer);
    clearTimer = setTimeout(() => {
      live.polite = '';
      live.assertive = '';
    }, 8000);
  }, 60);
}

// ---------- Τίτλος καρτέλας ----------
// usePageTitle(() => place.value ? pick(place.value.name) : t('common.loading'))
export function usePageTitle(getter) {
  watchEffect(() => {
    const title = getter();
    document.title = title ? t('common.page', { title }) : 'UniPoint';
  });
}

// ---------- Τρεις καταστάσεις: φόρτωση, δεδομένα, σφάλμα ----------
export function useApi(fetcher, { announceLoading = true } = {}) {
  const data = shallowRef(null);
  const loading = ref(false);
  const error = ref(null);
  let token = 0;
  async function load(...args) {
    const mine = ++token;
    loading.value = true;
    error.value = null;
    if (announceLoading) announce(t('common.loading'));
    try {
      const result = await fetcher(...args);
      if (mine === token) data.value = result;
      return result;
    } catch (err) {
      if (mine === token) error.value = err;
      return null;
    } finally {
      if (mine === token) loading.value = false;
    }
  }
  return { data, loading, error, load };
}

// ---------- Ρυθμίσεις από το backend (demo, Turnstile) ----------
export const appConfig = reactive({ loaded: false, demoMode: false, demoBanner: false, turnstileSiteKey: null, publicUrl: '' });
export async function loadConfig() {
  try {
    Object.assign(appConfig, await get('/config'), { loaded: true });
  } catch {
    appConfig.loaded = true;
  }
}

// UUID για idempotency (και σε παλιούς browsers χωρίς crypto.randomUUID).
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
