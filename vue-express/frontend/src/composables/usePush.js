// Ειδοποιήσεις push σε αυτή τη συσκευή (Web Push). Μόνο όταν ο χρήστης το ζητήσει:
// ο service worker γράφεται και η άδεια ζητείται ΜΕΤΑ από το πάτημα του κουμπιού, ποτέ στο φόρτωμα.
// Οι εγγραφές αυτής της συσκευής (σημείο → σύνδεσμος διαχείρισης) μένουν στο localStorage,
// ώστε η σελίδα του σημείου να δείχνει «ενεργές» και να υπάρχει «Διακοπή» χωρίς email.
import { get } from '@/api/client';

const KEY = 'up_follows';

export function pushSupport() {
  if (typeof window === 'undefined') return { supported: false, ios: false };
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const supported = window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  // Στο iOS το push υπάρχει μόνο για εφαρμογή στην αρχική οθόνη.
  return { supported: supported && (!ios || standalone), ios: ios && !standalone, denied: supported && Notification.permission === 'denied' };
}

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}
function writeAll(v) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* ιδιωτική περιήγηση: η εγγραφή ισχύει, απλώς δεν τη θυμόμαστε εδώ */
  }
}
export const localFollow = (code) => readAll()[code] ?? null;
export function rememberFollow(code, data) {
  const all = readAll();
  all[code] = { ...data, at: new Date().toISOString() };
  writeAll(all);
}
export function forgetFollow(code) {
  const all = readAll();
  delete all[code];
  writeAll(all);
}

const toBytes = (b64) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** Ζητά άδεια και επιστρέφει τη συνδρομή {endpoint, keys}. Σφάλματα: 'denied' | 'unavailable'. */
export async function subscribePush() {
  const { publicKey } = await get('/push/key');
  if (!publicKey || !pushSupport().supported) throw new Error('unavailable');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
  const json = sub.toJSON();
  return { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth } };
}
