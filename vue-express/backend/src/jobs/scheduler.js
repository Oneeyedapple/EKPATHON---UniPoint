// Χρονοπρογραμματισμός χωρίς εξωτερικό πακέτο (όπως στην Ανάσα).
//   Κάθε 15 λεπτά (:00, :15, :30, :45): σύνοψη email.
//   Κάθε ώρα (:07): συμβάντα μίας αναφοράς χωρίς επιβεβαίωση → πράσινο μετά από 72 ώρες.
//   Κάθε νύχτα 03:30 ώρα Αθήνας: διαγραφή hash IP > 30 ημερών, ληγμένων tokens/sessions.
// Με SCHEDULER_ENABLED=false δεν τρέχει τίποτα (π.χ. όταν τρέχουν πολλά instances και
// τη σύνοψη την καλεί εξωτερικό cron στο POST /api/jobs/digest).
import { DIGEST_MINUTES } from '@unipoint/shared/constants';
import { pool, getSetting } from '../db.js';
import { config } from '../config.js';
import { runDigest } from '../services/digest.js';
import { processFollowAlerts } from '../services/follows.js';

const timers = new Set();

function nextEvery(minutes, offset = 0, now = new Date()) {
  const next = new Date(now);
  next.setUTCSeconds(0, 0);
  const m = next.getUTCMinutes();
  let add = (offset - (m % minutes) + minutes) % minutes;
  if (add === 0) add = minutes;
  next.setUTCMinutes(m + add);
  return next;
}

function nextAthens(hour, minute, now = new Date()) {
  // Η Αθήνα απέχει ακέραιες ώρες από το UTC: βρίσκουμε την επόμενη στιγμή με ώρα Αθήνας hour:minute.
  for (let i = 0; i < 48 * 4; i++) {
    const t = new Date(now.getTime() + i * 15 * 60000);
    t.setUTCSeconds(0, 0);
    t.setUTCMinutes(Math.floor(t.getUTCMinutes() / 15) * 15);
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(t)
      .reduce((o, p) => ({ ...o, [p.type]: Number(p.value) }), {});
    if (parts.hour === hour && parts.minute === minute && t > now) return t;
  }
  return new Date(now.getTime() + 24 * 3600 * 1000);
}

function schedule(name, nextFn, job) {
  const plan = () => {
    const at = nextFn();
    const t = setTimeout(async () => {
      timers.delete(t);
      plan();
      try {
        const out = await job();
        if (out && Object.keys(out).length) console.log(`[scheduler] ${name}:`, JSON.stringify(out));
      } catch (err) {
        console.error(`[scheduler] ${name} απέτυχε:`, err.message);
      }
    }, at - Date.now());
    timers.add(t);
  };
  plan();
}

export async function runMaintenance() {
  const hours = Number(await getSetting('auto_expire_hours', 72)) || 72;
  const { rows: e } = await pool.query('SELECT expire_stale_incidents($1) AS n', [hours]);
  const { rows: p } = await pool.query('SELECT * FROM prune_private_data()');
  return { expired: e[0].n, pruned: Object.fromEntries(p.map((x) => [x.what, x.n])) };
}

export function startScheduler() {
  if (!config.schedulerEnabled) {
    console.log('[scheduler] Απενεργοποιημένος (SCHEDULER_ENABLED=false).');
    return;
  }
  schedule('digest', () => nextEvery(DIGEST_MINUTES, 0), async () => {
    const out = await runDigest('cron');
    return out.emails || out.errors?.length ? out : null;
  });
  schedule('expire', () => nextEvery(60, 7), async () => {
    const hours = Number(await getSetting('auto_expire_hours', 72)) || 72;
    const { rows } = await pool.query('SELECT expire_stale_incidents($1) AS n', [hours]);
    return rows[0].n ? { expired: rows[0].n } : null;
  });
  // Δίχτυ ασφαλείας για τις ειδοποιήσεις όσων ακολουθούν σημεία (κανονικά τρέχουν αμέσως μετά το NOTIFY).
  schedule('follows', () => nextEvery(2, 1), async () => {
    const out = await processFollowAlerts();
    return out.sent || out.errors ? out : null;
  });
  schedule('nightly', () => nextAthens(3, 30), runMaintenance);
  console.log(`[scheduler] Σύνοψη κάθε ${DIGEST_MINUTES}′, λήξη συμβάντων ωριαία, καθαρισμός 03:30.`);
}

export function stopScheduler() {
  for (const t of timers) clearTimeout(t);
  timers.clear();
}
