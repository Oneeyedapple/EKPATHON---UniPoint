// Η εργασία σύνοψης (κάθε 15 λεπτά ή «Αποστολή σύνοψης τώρα»).
//  1. Advisory lock: δύο ταυτόχρονες κλήσεις δεν στέλνουν διπλό email.
//  2. Διαβάζει το notification_outbox (όσα δεν στάλθηκαν).
//  3. Ομαδοποιεί ανά ίδρυμα → ανά σημείο/συμβάν.
//  4. Παραλήπτες από τη δρομολόγηση του ιδρύματος (ανά κατηγορία).
//  5. Action tokens (στη βάση μόνο το hash) για «Το είδαμε», «Σε εξέλιξη», «Αποκαταστάθηκε».
//  6. Ένα email ανά ίδρυμα και παραλήπτη (HTML + απλό κείμενο).
//  7. Σημειώνει ως σταλμένα, κατάσταση «Ελήφθη». Αποτυχία → ξανά στο επόμενο 15λεπτο, έως 3 φορές, μετά ειδοποίηση στο /ops.
//  8. Στο ίδιο πέρασμα: σύνοψη αναφορών QR προς την ομάδα UniPoint.
import { ACTION_TOKEN_DAYS, EMAIL_ACTIONS } from '@unipoint/shared/constants';
import { pool } from '../db.js';
import { config } from '../config.js';
import { randomToken, sha256 } from './security.js';
import { sendMail, layout, esc, athens, button } from './mailer.js';
import { CATEGORY_EL, LEVEL_EL, STATUS_EL, ACTION_EL, QR_PROBLEM_EL, DETAIL_EL, FOOTER_EL } from './emailText.js';

const LOCK_KEY = 'unipoint_digest';
const MAX_ATTEMPTS = 3;

export async function createActionToken(client, incidentId, action, recipient) {
  const token = randomToken(32);
  await client.query(
    `INSERT INTO action_tokens (token_hash, incident_id, action, recipient, expires_at)
     VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))`,
    [sha256(token), incidentId, action, recipient, ACTION_TOKEN_DAYS],
  );
  return token;
}

async function loadIncidents(client, ids, reportIds) {
  const { rows } = await client.query(
    `SELECT i.id, i.category, i.official_status, i.opened_at, i.first_report_at, i.last_report_at, i.sent_at,
            i.reporters, i.reports_count, i.closed_at, i.reopen_count,
            community_level(i.closed_at IS NULL, i.reporters, i.official_status) AS level,
            p.code, p.name_el, b.name_el AS building_el, b.dept_el, f.name_el AS floor_el, b.id AS building_id
     FROM incidents i JOIN places p ON p.id = i.place_id JOIN buildings b ON b.id = p.building_id
     LEFT JOIN floors f ON f.id = p.floor_id
     WHERE i.id = ANY($1)
     ORDER BY i.first_report_at`,
    [ids],
  );
  const { rows: reps } = await client.query(
    `SELECT incident_id, text, details, created_at FROM reports
     WHERE id = ANY($1) ORDER BY created_at`,
    [reportIds],
  );
  for (const inc of rows) {
    const mine = reps.filter((r) => r.incident_id === inc.id);
    inc.newReports = mine.length;
    inc.texts = mine.map((r) => r.text).filter(Boolean);
    inc.details = [...new Set(mine.flatMap((r) => r.details))];
  }
  return rows;
}

function incidentSection(inc, tokens, html) {
  const where = [inc.building_el, inc.floor_el].filter(Boolean).join(', ');
  const staffUrl = `${config.publicUrl}/staff/incidents/${inc.id}`;
  const lines = [
    ['Κατηγορία', CATEGORY_EL[inc.category]],
    ['Αναφορές', `${inc.reports_count} συνολικά (${inc.newReports} νέες σε αυτή τη σύνοψη)`],
    ['Πρώτη και τελευταία', `${athens(inc.first_report_at)} – ${athens(inc.last_report_at)}`],
    ['Ένδειξη', LEVEL_EL[inc.level]],
    ['Επίσημη κατάσταση', STATUS_EL[inc.official_status] + (inc.reopen_count ? ` · ξανάνοιξε ${inc.reopen_count}×` : '')],
  ];
  if (inc.details.length) lines.push(['Επιλογές', inc.details.map((d) => DETAIL_EL[d] ?? d).join(', ')]);

  if (!html) {
    return [
      `## ${inc.name_el} (${where}) · ${inc.code}`,
      ...lines.map(([k, v]) => `${k}: ${v}`),
      ...(inc.texts.length ? ['Κείμενα:', ...inc.texts.map((t) => `  «${t}»`)] : []),
      ...EMAIL_ACTIONS.map((a) => `${ACTION_EL[a]}: ${config.publicUrl}/a/${tokens[a]}`),
      `Άνοιγμα συμβάντος: ${staffUrl}`,
      '',
    ].join('\n');
  }
  return `<section style="border-top:1px solid #e5e7eb;padding-top:16px;margin-top:16px">
<h2 style="font-size:19px;margin:0 0 8px">${esc(inc.name_el)} <span style="font-weight:400;color:#4B5563">(${esc(where)} · ${esc(inc.code)})</span></h2>
<ul style="padding-left:20px;margin:0 0 8px">${lines.map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v)}</li>`).join('')}</ul>
${
  inc.texts.length
    ? `<h3 style="font-size:16px;margin:8px 0 4px">Κείμενα χρηστών</h3><ul style="padding-left:20px;margin:0 0 8px">${inc.texts
        .map((t) => `<li>«${esc(t)}»</li>`)
        .join('')}</ul>`
    : ''
}
<p style="margin:8px 0 0">${EMAIL_ACTIONS.map((a, i) => button(`${config.publicUrl}/a/${tokens[a]}`, ACTION_EL[a], i === 0)).join('')}
<a href="${esc(staffUrl)}" style="color:#1D4ED8">Άνοιγμα συμβάντος</a></p>
</section>`;
}

async function buildAndSend(client, inst, incidents, recipient, isCc, window) {
  const newCount = incidents.filter((i) => !i.sent_at).length;
  const reportCount = incidents.reduce((s, i) => s + i.newReports, 0);
  const depts = [...new Set(incidents.map((i) => i.dept_el).filter(Boolean))];
  const who = [inst.short_el, depts.length === 1 ? depts[0] : null].filter(Boolean).join(', ');
  const subject = `UniPoint · ${who} · ${newCount} ${newCount === 1 ? 'νέο συμβάν' : 'νέα συμβάντα'}, ${reportCount} ${
    reportCount === 1 ? 'αναφορά' : 'αναφορές'
  } · ${window}`;

  const tokensByIncident = {};
  for (const inc of incidents) {
    tokensByIncident[inc.id] = {};
    for (const a of EMAIL_ACTIONS) tokensByIncident[inc.id][a] = await createActionToken(client, inc.id, a, recipient);
  }
  const panel = `${config.publicUrl}/staff`;
  const footerText = `${FOOTER_EL}${isCc ? ' (κοινοποίηση)' : ''}`;
  const html = layout(
    subject,
    `<p>Νέες αναφορές προσβασιμότητας για το ${esc(inst.name_el)}. Πατήστε ένα κουμπί για να ενημερώσετε την κατάσταση· θα σας ζητηθεί επιβεβαίωση.</p>
${incidents.map((i) => incidentSection(i, tokensByIncident[i.id], true)).join('\n')}`,
    `<p><a href="${esc(panel)}" style="color:#1D4ED8">Πίνακας συμβάντων UniPoint</a></p><p>${esc(footerText)}</p>`,
  );
  const text = [
    subject,
    '',
    `Νέες αναφορές προσβασιμότητας για το ${inst.name_el}.`,
    '',
    ...incidents.map((i) => incidentSection(i, tokensByIncident[i.id], false)),
    `Πίνακας: ${panel}`,
    footerText,
  ].join('\n');
  await sendMail({ kind: 'digest', institutionId: inst.id, to: recipient, subject, html, text }, client);
}

async function qrDigest(client) {
  const { rows } = await client.query(
    `SELECT q.id, q.problem, q.text, q.created_at, p.code, p.name_el, b.name_el AS building_el, i.short_el
     FROM qr_reports q JOIN places p ON p.id = q.place_id JOIN buildings b ON b.id = p.building_id
     JOIN institutions i ON i.id = b.institution_id
     WHERE q.sent_at IS NULL AND q.status = 'reported' ORDER BY q.created_at`,
  );
  if (!rows.length) return 0;
  const subject = `UniPoint · Ουρά QR · ${rows.length} ${rows.length === 1 ? 'νέα δήλωση' : 'νέες δηλώσεις'}`;
  const item = (q) => `${q.short_el} · ${q.building_el} · ${q.name_el} (${q.code}): ${QR_PROBLEM_EL[q.problem]}${q.text ? ` · «${q.text}»` : ''}`;
  const html = layout(
    subject,
    `<ul style="padding-left:20px">${rows.map((q) => `<li>${esc(item(q))} · ${esc(athens(q.created_at))}</li>`).join('')}</ul>
<p>${button(`${config.publicUrl}/ops/qr`, 'Άνοιγμα ουράς QR', true)}</p>`,
  );
  const text = [subject, '', ...rows.map((q) => `- ${item(q)}`), '', `Ουρά QR: ${config.publicUrl}/ops/qr`].join('\n');
  await sendMail({ kind: 'qr_digest', to: config.opsEmail, subject, html, text }, client);
  await client.query('UPDATE qr_reports SET sent_at = now() WHERE id = ANY($1)', [rows.map((q) => q.id)]);
  return rows.length;
}

/**
 * @param {'cron'|'manual'|'job'} trigger
 */
export async function runDigest(trigger = 'cron') {
  const lock = await pool.connect();
  let runId = null;
  try {
    const { rows: l } = await lock.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [LOCK_KEY]);
    if (!l[0].ok) return { skipped: true, reason: 'locked' };

    const { rows: run } = await lock.query('INSERT INTO digest_runs (trigger) VALUES ($1) RETURNING id', [trigger]);
    runId = run[0].id;
    let emails = 0;
    let incidentsTotal = 0;
    const errors = [];

    const { rows: pending } = await lock.query(
      `SELECT o.id, o.incident_id, o.institution_id, o.report_id, o.created_at, o.attempts
       FROM notification_outbox o WHERE o.sent_at IS NULL AND o.attempts < $1 ORDER BY o.created_at`,
      [MAX_ATTEMPTS],
    );

    const byInst = new Map();
    for (const o of pending) {
      if (!byInst.has(o.institution_id)) byInst.set(o.institution_id, []);
      byInst.get(o.institution_id).push(o);
    }

    for (const [instId, rows] of byInst) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows: ir } = await client.query('SELECT * FROM institutions WHERE id = $1', [instId]);
        const inst = ir[0];
        const incidentIds = [...new Set(rows.map((r) => r.incident_id))];
        const incidents = await loadIncidents(client, incidentIds, rows.map((r) => r.report_id).filter(Boolean));
        const { rows: routing } = await client.query('SELECT * FROM routing_rules WHERE institution_id = $1', [instId]);

        // Παραλήπτης → συμβάντα που τον αφορούν (ανά κατηγορία).
        const recipients = new Map();
        for (const inc of incidents) {
          const rule = routing.find((x) => x.category === inc.category) ?? routing.find((x) => x.category === 'other');
          for (const [list, cc] of [
            [rule?.to_emails ?? [], false],
            [rule?.cc_emails ?? [], true],
          ]) {
            for (const email of list) {
              const key = email.toLowerCase();
              if (!recipients.has(key)) recipients.set(key, { cc, incidents: [] });
              const rec = recipients.get(key);
              rec.cc = rec.cc && cc; // αν είναι «προς» σε μία κατηγορία, είναι «προς»
              rec.incidents.push(inc);
            }
          }
        }
        if (!recipients.size) throw new Error(`Το ${inst.short_el} δεν έχει παραλήπτες στη δρομολόγηση.`);

        const from = rows.reduce((m, r) => (r.created_at < m ? r.created_at : m), rows[0].created_at);
        const window = `${athens(from)}–${athens(new Date())}`;
        for (const [email, rec] of recipients) {
          await buildAndSend(client, inst, rec.incidents, email, rec.cc, window);
          emails++;
        }

        await client.query('UPDATE notification_outbox SET sent_at = now(), digest_run_id = $2 WHERE id = ANY($1)', [
          rows.map((r) => r.id),
          runId,
        ]);
        await client.query(
          `UPDATE incidents SET sent_at = coalesce(sent_at, now()),
             official_status = CASE WHEN official_status = 'new' THEN 'received' ELSE official_status END
           WHERE id = ANY($1)`,
          [incidentIds],
        );
        // «Στάλθηκε στην ΤΥΠΑ» στο ιστορικό: μόνο την πρώτη φορά (και μετά από επανάνοιγμα).
        for (const inc of incidents.filter((i) => !i.sent_at || i.official_status === 'recheck_requested')) {
          await client.query(
            `INSERT INTO incident_events (incident_id, institution_id, kind, status, actor_type) VALUES ($1, $2, 'sent', $3, 'system')`,
            [inc.id, instId, inc.official_status === 'new' ? 'received' : null],
          );
        }
        incidentsTotal += incidentIds.length;
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        errors.push(err.message);
        console.error('[digest]', err.message);
        const { rows: failed } = await pool.query(
          `UPDATE notification_outbox SET attempts = attempts + 1, last_error = $2 WHERE id = ANY($1)
           RETURNING attempts`,
          [rows.map((r) => r.id), err.message.slice(0, 500)],
        );
        if (failed.some((f) => f.attempts >= MAX_ATTEMPTS)) {
          await sendMail({
            kind: 'alert',
            to: config.opsEmail,
            subject: 'UniPoint · Η σύνοψη απέτυχε 3 φορές',
            html: layout('Η σύνοψη απέτυχε 3 φορές', `<p>${esc(err.message)}</p><p>Δείτε το ${esc(config.publicUrl)}/ops</p>`),
            text: `Η σύνοψη απέτυχε 3 φορές: ${err.message}\n${config.publicUrl}/ops`,
          }).catch((e) => console.error('[digest] και η ειδοποίηση απέτυχε:', e.message));
        }
      } finally {
        client.release();
      }
    }

    let qr = 0;
    try {
      qr = await qrDigest(lock);
      if (qr) emails++;
    } catch (err) {
      errors.push(`QR: ${err.message}`);
    }

    await lock.query('UPDATE digest_runs SET finished_at = now(), emails_sent = $2, incidents = $3, error = $4 WHERE id = $1', [
      runId,
      emails,
      incidentsTotal,
      errors.length ? errors.join(' | ').slice(0, 1000) : null,
    ]);
    return { runId, emails, incidents: incidentsTotal, qr, errors };
  } finally {
    await lock.query('SELECT pg_advisory_unlock(hashtext($1))', [LOCK_KEY]).catch(() => {});
    lock.release();
  }
}
