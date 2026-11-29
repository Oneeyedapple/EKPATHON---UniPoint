// Ζωντανές ενημερώσεις με Server-Sent Events (μία σύνδεση για όλη την εφαρμογή).
// Το backend τις στέλνει όταν αλλάζει συμβάν (Postgres NOTIFY → SSE).
import { onBeforeUnmount, reactive } from 'vue';
import { apiBase } from '@/api/client';

const channels = {};

// Κατάσταση της ζωντανής σύνδεσης, για την ένδειξη «Ζωντανά» / «Χωρίς σύνδεση».
//   state: connecting | live | offline
//   checkedAt: πότε επιβεβαιώθηκε τελευταία ότι τα στοιχεία είναι τρέχοντα (σύνδεση, παλμός, αλλαγή)
//   offlineSince: πότε χάθηκε η σύνδεση (για «στοιχεία από 09:40»)
export const liveStatus = reactive({ state: 'connecting', checkedAt: null, offlineSince: null, used: false });
const beat = () => {
  liveStatus.checkedAt = new Date().toISOString();
};
if (typeof window !== 'undefined') {
  window.addEventListener('offline', () => {
    if (liveStatus.state !== 'offline') liveStatus.offlineSince = liveStatus.checkedAt ?? new Date().toISOString();
    liveStatus.state = 'offline';
  });
}

function connect(path) {
  if (channels[path]) return channels[path];
  const ch = { listeners: new Map(), es: null };
  const open = () => {
    ch.es = new EventSource(apiBase + path, { withCredentials: true });
    if (path === '/events') {
      liveStatus.used = true;
      ch.es.onopen = () => {
        const wasOffline = liveStatus.state === 'offline';
        liveStatus.state = 'live';
        liveStatus.offlineSince = null;
        beat();
        // Επανασύνδεση: όσο έλειπε η σύνδεση μπορεί να άλλαξαν πράγματα· κάθε σελίδα ξαναφορτώνει τα δικά της.
        if (wasOffline) for (const cb of ch.listeners.get('place') ?? []) cb({ resync: true });
      };
      ch.es.onerror = () => {
        // Ο browser ξαναδοκιμάζει μόνος του (retry: 5000)· ως τότε τα στοιχεία μπορεί να είναι παλιά.
        if (liveStatus.state !== 'offline') liveStatus.offlineSince = liveStatus.checkedAt ?? new Date().toISOString();
        liveStatus.state = 'offline';
      };
      ch.es.addEventListener('ping', beat);
      ch.es.addEventListener('hello', beat);
    }
    for (const type of ['place', 'qr', 'inbox']) {
      ch.es.addEventListener(type, (e) => {
        if (path === '/events') beat();
        let data = {};
        try {
          data = JSON.parse(e.data);
        } catch {
          /* αγνοούμε */
        }
        for (const cb of ch.listeners.get(type) ?? []) cb(data);
      });
    }
  };
  open();
  channels[path] = ch;
  return ch;
}

/**
 * useLive('place', (data) => …)            δημόσιο κανάλι
 * useLive('qr', cb, '/ops/events')         κανάλι ομάδας
 * Η συνδρομή σταματά μόνη της όταν κλείνει το component.
 */
export function useLive(type, cb, path = '/events') {
  if (typeof EventSource === 'undefined') return () => {};
  const ch = connect(path);
  if (!ch.listeners.has(type)) ch.listeners.set(type, new Set());
  ch.listeners.get(type).add(cb);
  const off = () => ch.listeners.get(type)?.delete(cb);
  onBeforeUnmount(off);
  return off;
}
