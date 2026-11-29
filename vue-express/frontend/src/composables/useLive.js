// Ζωντανές ενημερώσεις με Server-Sent Events (μία σύνδεση για όλη την εφαρμογή).
// Το backend τις στέλνει όταν αλλάζει συμβάν (Postgres NOTIFY → SSE).
import { onBeforeUnmount } from 'vue';
import { apiBase } from '@/api/client';

const channels = {};

function connect(path) {
  if (channels[path]) return channels[path];
  const ch = { listeners: new Map(), es: null };
  const open = () => {
    ch.es = new EventSource(apiBase + path, { withCredentials: true });
    for (const type of ['place', 'qr', 'inbox']) {
      ch.es.addEventListener(type, (e) => {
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
