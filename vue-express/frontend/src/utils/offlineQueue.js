// Ουρά αναφορών χωρίς σήμα (ανελκυστήρες, υπόγεια): IndexedDB, χωρίς εξωτερικό πακέτο.
// Η αναφορά στέλνεται ξανά με το ΙΔΙΟ idempotency key, οπότε δεν διπλομετράται ποτέ.
import { post } from '@/api/client';

const DB = 'unipoint';
const STORE = 'outbox';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'idempotencyKey' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
  });
}

export async function enqueue(path, body) {
  if (typeof indexedDB === 'undefined') return false;
  await tx('readwrite', (s) => s.put({ ...body, __path: path, __at: Date.now() }));
  return true;
}

export async function pending() {
  if (typeof indexedDB === 'undefined') return [];
  return tx('readonly', (s) => s.getAll());
}

let flushing = false;
// Στέλνει ό,τι περιμένει. Επιστρέφει πόσα στάλθηκαν.
export async function flush() {
  if (flushing || !navigator.onLine) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const item of await pending()) {
      const { __path, __at, ...body } = item;
      try {
        try {
          await post(__path, body);
        } catch (e) {
          // Χωρίς χρήστη δεν μπορούμε να ρωτήσουμε «Ίδιο πρόβλημα;»: κρατάμε την αναφορά όπως τη διάλεξε (νέα).
          if (e.code !== 'errors.sameProblem') throw e;
          await post(__path, { ...body, sameProblem: 'no' });
        }
        sent++;
        await tx('readwrite', (s) => s.delete(item.idempotencyKey));
      } catch (err) {
        if (err.offline) break; // ακόμη χωρίς δίκτυο
        // Το backend απάντησε με λάθος (π.χ. 400/404): δεν θα πετύχει ποτέ, τη βγάζουμε.
        if (err.status && err.status < 500) await tx('readwrite', (s) => s.delete(item.idempotencyKey));
      }
      if (Date.now() - __at > 7 * 24 * 3600 * 1000) await tx('readwrite', (s) => s.delete(item.idempotencyKey));
    }
  } finally {
    flushing = false;
  }
  return sent;
}
