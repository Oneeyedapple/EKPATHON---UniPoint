// «Ακολουθήστε ένα σημείο»: εγγραφή, επιβεβαίωση, διακοπή και αποστολή ειδοποιήσεων.
//
// Ασφάλεια και ιδιωτικότητα:
//  · Email με ΔΙΠΛΗ επιβεβαίωση: τίποτα δεν στέλνεται πριν πατηθεί ο σύνδεσμος. Το API απαντά πάντα το ίδιο
//    («στείλαμε email»), ώστε να μη φαίνεται αν μια διεύθυνση ακολουθεί ήδη κάποιο σημείο.
//  · Ο σύνδεσμος διαχείρισης είναι «id.HMAC(id)»: δεν αποθηκεύεται, δεν μαντεύεται, δουλεύει για επιβεβαίωση
//    και διακοπή. Η επιβεβαίωση γίνεται με POST από τη σελίδα (τα φίλτρα των email «ανοίγουν» τους συνδέσμους).
//  · Διακοπή με ένα κλικ (RFC 8058, List-Unsubscribe-Post) και σβήσιμο της εγγραφής.
//  · Όρια: 5 εγγραφές/ώρα ανά συσκευή, 20/ώρα ανά IP, 6 ειδοποιήσεις/24ωρο ανά εγγραφή (εκτός από το «λειτουργεί ξανά»).
import crypto from 'node:crypto';
import { config } from '../config.js';
import { pool, tx } from '../db.js';
import { HttpError } from '../middleware/http.js';
import { hmac } from './security.js';
import { findPlace } from './reports.js';
import { logAbuse } from './antispam.js';
import { sendMail, layout, button, esc } from './mailer.js';
import { FOLLOW_TEXT } from './followText.js';
import { sendPush, pushConfigured } from './webpush.js';

const DAILY_CAP = 6;
const COALESCE_SECONDS = 60; // αλλαγές μέσα σε 1 λεπτό γίνονται μία ειδοποίηση

// ---------- Σύνδεσμος διαχείρισης ----------
export const followToken = (id) => `${id}.${hmac(id, 'follow')}`;

function idFromToken(token) {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{20,100})$/.exec(String(token ?? ''));
  if (!m) throw new HttpError(404, 'errors.linkInvalid');
  const want = Buffer.from(hmac(m[1], 'follow'));
  const got = Buffer.from(m[2]);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) throw new HttpError(404, 'errors.linkInvalid');
  return m[1];
}

const langPrefix = (lang) => (lang === 'en' ? '/en' : '');
const manageUrl = (f) => `${config.publicUrl}${langPrefix(f.lang)}/f/${followToken(f.id)}`;
const placeUrl = (f, code) => `${config.publicUrl}${langPrefix(f.lang)}/p/${encodeURIComponent(code)}`;
const oneClickUrl = (f) => `${config.publicUrl}/api/follows/${followToken(f.id)}/one-click`;

const pickL = (lang, el, en) => (lang === 'en' ? en || el : el);
const whereOf = (lang, p) =>
  [pickL(lang, p.building_el, p.building_en), pickL(lang, p.floor_el, p.floor_en), pickL(lang, p.institution_short_el, p.institution_short_en)]
    .filter(Boolean)
    .join(' · ');
const dateL = (lang, d) =>
  new Date(d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'el-GR', { timeZone: 'Europe/Athens', day: 'numeric', month: 'long', year: 'numeric' });
// Μασκαρισμένο email για τη σελίδα διαχείρισης: «a•••@uni.gr».
const mask = (e) => (e ? e.replace(/^(.)[^@]*(@.*)$/, '$1•••$2') : null);

async function placeStatus(client, placeId) {
  const { rows } = await client.query('SELECT * FROM v_place_status WHERE id = $1', [placeId]);
  return rows[0];
}

// ---------- Εγγραφή ----------
/**
 * @returns {Promise<{http:number, body:object}>}
 */
export async function createFollow(input, { deviceHash, ipHash }) {
  return tx(async (client) => {
    const place = await findPlace(client, input.placeCode);
    // Honeypot: απαντάμε σαν να πέτυχε, χωρίς να κάνουμε τίποτα.
    if (input.hp) {
      await logAbuse(client, 'honeypot', { ipHash, deviceHash, placeId: place.id });
      return { http: 202, body: { status: 'pending' } };
    }
    const { rows: lim } = await client.query(
      `SELECT count(*) FILTER (WHERE device_hash = $1) AS dev,
              count(*) FILTER (WHERE $2::text IS NOT NULL AND ip_hash = $2) AS ip
       FROM abuse_events WHERE kind = 'follow' AND at > now() - interval '1 hour'`,
      [deviceHash, ipHash],
    );
    if (Number(lim[0].dev) >= 5 || Number(lim[0].ip) >= 20) throw new HttpError(429, 'errors.tooManyAttempts');
    await logAbuse(client, 'follow', { ipHash, deviceHash, placeId: place.id });

    // «Μόνο μέχρι να λειτουργήσει» έχει νόημα μόνο όταν υπάρχει ανοιχτό πρόβλημα.
    const st = await placeStatus(client, place.id);
    const mode = input.mode === 'until_fixed' && st?.incident_id ? 'until_fixed' : 'all';

    if (input.channel === 'push') {
      if (!pushConfigured()) throw new HttpError(503, 'errors.pushUnavailable');
      const { rows } = await client.query(
        `INSERT INTO place_follows (place_id, channel, mode, push_endpoint, push_p256dh, push_auth, lang, device_hash, confirmed_at)
         VALUES ($1, 'push', $2, $3, $4, $5, $6, $7, now())
         ON CONFLICT (place_id, push_endpoint) WHERE channel = 'push'
         DO UPDATE SET mode = EXCLUDED.mode, push_p256dh = EXCLUDED.push_p256dh, push_auth = EXCLUDED.push_auth,
                       lang = EXCLUDED.lang, expires_at = now() + interval '12 months'
         RETURNING id, mode, expires_at`,
        [place.id, mode, input.push.endpoint, input.push.keys.p256dh, input.push.keys.auth, input.lang, deviceHash],
      );
      // Η συσκευή κρατά τον σύνδεσμο διαχείρισης, για να μπορεί να σταματήσει χωρίς email.
      return { http: 201, body: { status: 'active', mode: rows[0].mode, token: followToken(rows[0].id), expiresAt: rows[0].expires_at } };
    }

    const { rows: ex } = await client.query(
      `SELECT * FROM place_follows WHERE place_id = $1 AND channel = 'email' AND lower(email) = $2 FOR UPDATE`,
      [place.id, input.email],
    );
    let f = ex[0];
    if (!f) {
      const { rows } = await client.query(
        `INSERT INTO place_follows (place_id, channel, mode, email, lang, device_hash)
         VALUES ($1, 'email', $2, $3, $4, $5) RETURNING *`,
        [place.id, mode, input.email, input.lang, deviceHash],
      );
      f = rows[0];
    } else if (!f.confirmed_at) {
      await client.query('UPDATE place_follows SET mode = $2, lang = $3 WHERE id = $1', [f.id, mode, input.lang]);
      f = { ...f, mode, lang: input.lang };
    }
    // Επιβεβαιωμένη ήδη: δεν στέλνουμε τίποτα. Εκκρεμής: ξανά email, το πολύ ανά 10 λεπτά.
    const resend = !f.confirmed_at && (!f.confirm_sent_at || Date.now() - new Date(f.confirm_sent_at) > 10 * 60_000);
    if (resend) {
      await sendConfirm(client, f, st);
      await client.query('UPDATE place_follows SET confirm_sent_at = now() WHERE id = $1', [f.id]);
    }
    return { http: 202, body: { status: 'pending' } };
  });
}

async function sendConfirm(client, f, p) {
  const T = FOLLOW_TEXT[f.lang] ?? FOLLOW_TEXT.el;
  const name = pickL(f.lang, p.name_el, p.name_en);
  const where = whereOf(f.lang, p);
  const url = manageUrl(f);
  const what = f.mode === 'until_fixed' ? T.confirmUntilFixed : T.confirmAll;
  const html = layout(
    T.confirmTitle,
    `<p>${esc(T.confirmIntro(name, where))}</p><p>${esc(what)}</p><p>${button(url, T.confirmButton, true)}</p><p style="color:#4B5563">${esc(T.confirmIgnore)}</p>`,
    '',
    f.lang,
  );
  const text = `${T.confirmIntro(name, where)}\n${what}\n\n${T.confirmButton}: ${url}\n\n${T.confirmIgnore}`;
  await sendMail({ kind: 'follow_confirm', to: f.email, subject: T.confirmSubject(name), html, text }, client);
}

// ---------- Σελίδα διαχείρισης (/f/:token) ----------
async function load(client, token, lock = false) {
  const id = idFromToken(token);
  const { rows } = await client.query(`SELECT * FROM place_follows WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`, [id]);
  // Σβησμένη (διακοπή ή λήξη): ίδια απάντηση με άγνωστο σύνδεσμο, χωρίς λεπτομέρειες.
  if (!rows[0]) throw new HttpError(404, 'errors.followGone');
  return rows[0];
}

async function summary(client, f) {
  const p = await placeStatus(client, f.place_id);
  return {
    channel: f.channel,
    mode: f.mode,
    confirmed: Boolean(f.confirmed_at),
    email: mask(f.email),
    expiresAt: f.expires_at,
    place: {
      code: p.code,
      name: { el: p.name_el, en: p.name_en },
      building: { el: p.building_el, en: p.building_en },
      institution: { el: p.institution_short_el, en: p.institution_short_en },
      level: p.level,
      officialStatus: p.incident_id ? p.official_status : null,
    },
  };
}

export const getFollow = (token) => load(pool, token).then((f) => summary(pool, f));

export async function confirmFollow(token) {
  return tx(async (client) => {
    const f = await load(client, token, true);
    if (!f.confirmed_at) {
      await client.query('UPDATE place_follows SET confirmed_at = now() WHERE id = $1', [f.id]);
      f.confirmed_at = new Date();
    }
    return summary(client, f);
  });
}

export async function deleteFollow(token) {
  const id = idFromToken(token);
  const { rowCount } = await pool.query('DELETE FROM place_follows WHERE id = $1', [id]);
  return { deleted: rowCount > 0 };
}

// ---------- Αποστολή ειδοποιήσεων ----------
function message(f, p, alert) {
  const T = FOLLOW_TEXT[f.lang] ?? FOLLOW_TEXT.el;
  const name = pickL(f.lang, p.name_el, p.name_en);
  const statusLabel = alert.status ? T.statusLabel[alert.status] : '';
  const title = alert.kind === 'status' ? T.subject.status(name, statusLabel) : T.subject[alert.kind](name);
  const last = f.mode === 'until_fixed' && (alert.kind === 'resolved' || alert.kind === 'closed');
  const lines = [T.body[alert.kind]];
  if (p.incident_id && p.public_note) lines.push(`${T.note}: ${p.public_note}`);
  if (p.incident_id && p.eta) lines.push(`${T.eta}: ${dateL(f.lang, p.eta)}`);
  if (last) lines.push(T.stopsNow);
  return { T, name, title, lines, last, url: placeUrl(f, p.code), where: whereOf(f.lang, p) };
}

async function deliver(client, f, p, alert) {
  const m = message(f, p, alert);
  if (f.channel === 'push') {
    const gone = await sendPush(
      { endpoint: f.push_endpoint, keys: { p256dh: f.push_p256dh, auth: f.push_auth } },
      { title: m.title, body: `${m.where}\n${m.lines[0]}`, url: m.url, tag: `place-${p.code}`, lang: f.lang },
    );
    return { ...m, gone };
  }
  const T = m.T;
  const manage = manageUrl(f);
  const html = layout(
    m.title,
    `<p style="color:#4B5563;margin-top:0">${esc(m.where)}</p>${m.lines.map((l) => `<p>${esc(l)}</p>`).join('')}<p>${button(m.url, T.open, true)}</p>`,
    `<p>${esc(T.why(m.name))}</p><p><a href="${esc(manage)}">${esc(T.unsubscribe)}</a> · ${esc(T.expires(dateL(f.lang, f.expires_at)))}</p>`,
    f.lang,
  );
  const text = `${m.title}\n${m.where}\n\n${m.lines.join('\n')}\n\n${T.open}: ${m.url}\n\n${T.why(m.name)}\n${T.unsubscribe}: ${manage}`;
  await sendMail(
    {
      kind: 'follow',
      to: f.email,
      subject: m.title,
      html,
      text,
      headers: { 'List-Unsubscribe': `<${oneClickUrl(f)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    },
    client,
  );
  return { ...m, gone: false };
}

let running = false;
/** Στέλνει ό,τι περιμένει στην ουρά. Ανά εγγραφή: μόνο η νεότερη αλλαγή (οι προηγούμενες συγχωνεύονται). */
export async function processFollowAlerts({ coalesceSeconds = COALESCE_SECONDS } = {}) {
  if (running) return { skipped: 'running' };
  running = true;
  const out = { sent: 0, merged: 0, capped: 0, stopped: 0, errors: 0 };
  try {
    const { rows: due } = await pool.query(
      `SELECT DISTINCT follow_id FROM follow_alerts
       WHERE sent_at IS NULL AND attempts < 5 AND created_at < now() - make_interval(secs => $1)`,
      [coalesceSeconds],
    );
    for (const { follow_id: fid } of due) {
      try {
        await tx(async (client) => {
          const { rows: fr } = await client.query('SELECT * FROM place_follows WHERE id = $1 FOR UPDATE SKIP LOCKED', [fid]);
          const f = fr[0];
          if (!f) return;
          const { rows: alerts } = await client.query(
            'SELECT * FROM follow_alerts WHERE follow_id = $1 AND sent_at IS NULL ORDER BY created_at, id',
            [fid],
          );
          if (!alerts.length) return;
          const latest = alerts.at(-1);
          const older = alerts.slice(0, -1).map((a) => a.id);
          if (older.length) {
            await client.query('UPDATE follow_alerts SET sent_at = now(), skipped = true WHERE id = ANY($1)', [older]);
            out.merged += older.length;
          }
          const { rows: cnt } = await client.query(
            `SELECT count(*) AS n FROM follow_alerts WHERE follow_id = $1 AND sent_at > now() - interval '24 hours' AND NOT skipped`,
            [fid],
          );
          const important = latest.kind === 'resolved' || latest.kind === 'closed';
          if (Number(cnt[0].n) >= DAILY_CAP && !important) {
            await client.query('UPDATE follow_alerts SET sent_at = now(), skipped = true WHERE id = $1', [latest.id]);
            out.capped++;
            return;
          }
          const p = await placeStatus(client, f.place_id);
          const res = await deliver(client, f, p, latest);
          await client.query('UPDATE follow_alerts SET sent_at = now(), attempts = attempts + 1 WHERE id = $1', [latest.id]);
          await client.query('UPDATE place_follows SET last_sent_at = now() WHERE id = $1', [f.id]);
          out.sent++;
          // Τέλος: «μόνο μέχρι να λειτουργήσει» ή η συσκευή push δεν υπάρχει πια (410/404).
          if (res.last || res.gone) {
            await client.query('DELETE FROM place_follows WHERE id = $1', [f.id]);
            out.stopped++;
          }
        });
      } catch (err) {
        out.errors++;
        await pool.query(
          'UPDATE follow_alerts SET attempts = attempts + 1, last_error = $2 WHERE follow_id = $1 AND sent_at IS NULL',
          [fid, String(err.message).slice(0, 300)],
        );
      }
    }
  } finally {
    running = false;
  }
  return out;
}

// Μετά από NOTIFY 't: follow': μία εκτέλεση λίγο μετά το παράθυρο συγχώνευσης.
let timer = null;
export function scheduleFollowRun() {
  if (timer) return;
  timer = setTimeout(async () => {
    timer = null;
    try {
      const out = await processFollowAlerts();
      if (out.sent || out.errors) console.log('[follows]', JSON.stringify(out));
    } catch (err) {
      console.error('[follows] απέτυχε:', err.message);
    }
  }, (COALESCE_SECONDS + 5) * 1000);
  timer.unref?.();
}
