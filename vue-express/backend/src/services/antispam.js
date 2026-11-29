// Anti-spam χωρίς CAPTCHA για όλους: πρόληψη με αόρατα σήματα, challenge (Turnstile)
// ΜΟΝΟ σε ύποπτη συμπεριφορά, και πάντα εναλλακτική χωρίς challenge («υπό έλεγχο»).
//
// Οι 8 έλεγχοι του POST /api/reports (σειρά εκτέλεσης):
//   1. Σχήμα (Zod)                         → 400
//   2. Honeypot                            → καταχώριση «υπό έλεγχο» (ο χρήστης βλέπει επιτυχία)
//   3. Idempotency key                     → ίδια απάντηση, καμία νέα εγγραφή (διπλό πάτημα)
//   4. Γνωστό, ενεργό σημείο/ίδρυμα        → 404 / 410
//   5. Μία συσκευή = μία μέτρηση ανά συμβάν → 200 duplicate
//   6. Όριο νέων συμβάντων (συσκευή + IP)  → 202 challenge
//   7. Απότομη αύξηση στο ίδιο σημείο      → «υπό έλεγχο»
//   8. Turnstile (όταν ζητηθεί)            → αποτυχία ή «Αποστολή χωρίς έλεγχο» → «υπό έλεγχο»
import { config } from '../config.js';

async function settingNumber(client, key, fallback) {
  const { rows } = await client.query('SELECT value FROM app_settings WHERE key = $1', [key]);
  const n = Number(rows[0]?.value);
  return Number.isFinite(n) ? n : fallback;
}

export async function isAllowlisted(client, deviceHash) {
  const { rowCount } = await client.query('SELECT 1 FROM rate_allowlist WHERE device_hash = $1', [deviceHash]);
  return rowCount > 0;
}

export async function logAbuse(client, kind, { ipHash = null, deviceHash = null, placeId = null } = {}) {
  await client.query('INSERT INTO abuse_events (kind, ip_hash, device_hash, place_id) VALUES ($1, $2, $3, $4)', [
    kind,
    ipHash,
    deviceHash,
    placeId,
  ]);
}

// Έλεγχος 6: πόσα νέα συμβάντα άνοιξε αυτή η συσκευή ή IP πρόσφατα.
export async function overNewIncidentLimit(client, { ipHash, deviceHash }) {
  const per10 = await settingNumber(client, 'rate_new_10min', 3);
  const per24 = await settingNumber(client, 'rate_new_24h', 10);
  const ip10 = await settingNumber(client, 'rate_ip_new_10min', 15);
  const ip24 = await settingNumber(client, 'rate_ip_new_24h', 60);
  const { rows } = await client.query(
    `SELECT
       count(*) FILTER (WHERE device_hash = $1 AND at > now() - interval '10 minutes') AS d10,
       count(*) FILTER (WHERE device_hash = $1)                                        AS d24,
       count(*) FILTER (WHERE ip_hash = $2 AND at > now() - interval '10 minutes')     AS i10,
       count(*) FILTER (WHERE ip_hash = $2)                                            AS i24
     FROM abuse_events
     WHERE kind = 'new_incident' AND at > now() - interval '24 hours'
       AND (device_hash = $1 OR ($2::text IS NOT NULL AND ip_hash = $2))`,
    [deviceHash, ipHash],
  );
  const x = rows[0];
  return x.d10 >= per10 || x.d24 >= per24 || x.i10 >= ip10 || x.i24 >= ip24;
}

// Έλεγχος 7: πολλές διαφορετικές συσκευές στο ίδιο σημείο σε 10 λεπτά.
export async function isSpike(client, placeId) {
  const limit = await settingNumber(client, 'spike_devices_10min', 20);
  const { rows } = await client.query(
    `SELECT count(DISTINCT device_hash) AS n FROM reports
     WHERE place_id = $1 AND created_at > now() - interval '10 minutes'`,
    [placeId],
  );
  return rows[0].n >= limit;
}

// Έλεγχος 8: Cloudflare Turnstile. Χωρίς κλειδιά (τοπικά/demo) δεν υπάρχει challenge.
export const turnstileEnabled = () => Boolean(config.turnstileSecret && config.turnstileSiteKey);

export async function verifyTurnstile(token, ip) {
  if (!turnstileEnabled()) return false;
  try {
    const body = new URLSearchParams({ secret: config.turnstileSecret, response: token });
    if (ip) body.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = await res.json();
    return data.success === true;
  } catch (err) {
    console.warn('[turnstile] Αποτυχία ελέγχου:', err.message);
    return false;
  }
}
