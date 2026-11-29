// Ζωντανές ενημερώσεις χωρίς εξωτερική υπηρεσία:
//   Postgres NOTIFY (trigger στα incidents, db/sql/02) → LISTEN εδώ → Server-Sent Events στον browser.
// Δύο κανάλια: 'public' (χάρτης, λίστα, σελίδα σημείου) και 'ops' (ουρά QR, inbox επίδειξης).
import pg from 'pg';
import { config } from '../config.js';
import { pool } from '../db.js';
import { publicPlace } from './placeView.js';
import { scheduleFollowRun } from './follows.js';

const clients = { public: new Set(), ops: new Set() };
let listener = null;
let stopped = false;

function send(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export function broadcast(channel, event, data) {
  for (const res of clients[channel]) send(res, event, data);
}

// GET /api/events (public) και /api/ops/events (ops): κρατά τη σύνδεση ανοιχτή.
export function sseHandler(channel) {
  return (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // nginx: χωρίς buffering
    });
    res.flushHeaders();
    res.write('retry: 5000\n\n');
    send(res, 'hello', { at: new Date().toISOString() });
    clients[channel].add(res);
    // Παλμός κάθε 25″: κρατά ανοιχτή τη σύνδεση (proxies) ΚΑΙ επιβεβαιώνει στον browser ότι τα στοιχεία
    // είναι τρέχοντα («Ζωντανά · ενημερώθηκε 09:42»).
    const ping = setInterval(() => send(res, 'ping', { at: new Date().toISOString() }), 25000);
    req.on('close', () => {
      clearInterval(ping);
      clients[channel].delete(res);
    });
  };
}

async function onNotify(msg) {
  let payload;
  try {
    payload = JSON.parse(msg.payload);
  } catch {
    return;
  }
  if (payload.t === 'place') {
    const { rows } = await pool.query('SELECT * FROM v_place_status WHERE id = $1', [payload.placeId]);
    if (!rows[0]) return;
    const data = { change: payload.change, place: publicPlace(rows[0]) };
    broadcast('public', 'place', data);
    broadcast('ops', 'place', data);
  } else if (payload.t === 'follow') {
    scheduleFollowRun();
  } else if (payload.t === 'qr' || payload.t === 'inbox') {
    broadcast('ops', payload.t, {});
  }
}

export async function startRealtime() {
  stopped = false;
  const connect = async () => {
    if (stopped) return;
    try {
      listener = new pg.Client({ connectionString: config.databaseUrl });
      listener.on('notification', (m) => onNotify(m).catch((e) => console.error('[realtime]', e.message)));
      listener.on('error', (err) => {
        console.error('[realtime] Η σύνδεση LISTEN έπεσε:', err.message);
        retry();
      });
      await listener.connect();
      await listener.query('LISTEN unipoint_events');
      console.log('[realtime] LISTEN unipoint_events');
    } catch (err) {
      console.error('[realtime] Δεν συνδέθηκε:', err.message);
      retry();
    }
  };
  let timer = null;
  const retry = () => {
    if (stopped || timer) return;
    listener?.end().catch(() => {});
    timer = setTimeout(() => {
      timer = null;
      connect();
    }, 5000);
  };
  await connect();
}

export async function stopRealtime() {
  stopped = true;
  for (const set of Object.values(clients)) for (const res of set) res.end();
  await listener?.end().catch(() => {});
}

export const sseCounts = () => ({ public: clients.public.size, ops: clients.ops.size });
