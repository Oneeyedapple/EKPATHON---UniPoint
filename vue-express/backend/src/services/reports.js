// Η καρδιά του UniPoint: μια αναφορά γίνεται νέο συμβάν, επιβεβαίωση υπάρχοντος,
// επανάνοιγμα («Ακόμη δεν λειτουργεί») ή «Λειτουργεί κανονικά».
import { REOPEN_WINDOW_DAYS } from '@unipoint/shared/constants';
import { tx } from '../db.js';
import { HttpError } from '../middleware/http.js';
import {
  isAllowlisted,
  isSpike,
  logAbuse,
  overNewIncidentLimit,
  turnstileEnabled,
  verifyTurnstile,
} from './antispam.js';
import { config } from '../config.js';

const TYPE_TO_CATEGORY = {
  elevator: 'elevator',
  stairlift: 'stairlift',
  ramp: 'ramp',
  toilet: 'toilet',
  room: 'room',
  escalator: 'escalator',
  entrance: 'other',
  other: 'other',
};

export async function findPlace(client, code) {
  const { rows } = await client.query(
    `SELECT p.*, b.institution_id, i.active AS institution_active, i.left_at, i.short_el, i.short_en
     FROM places p JOIN buildings b ON b.id = p.building_id JOIN institutions i ON i.id = b.institution_id
     WHERE p.code = $1`,
    [code],
  );
  const place = rows[0];
  if (!place || !place.active) throw new HttpError(404, 'errors.unknownPlace');
  if (!place.institution_active || place.left_at) {
    throw new HttpError(410, 'errors.institutionLeft', {
      institution: { el: place.short_el, en: place.short_en },
      date: place.left_at,
    });
  }
  return place;
}

async function openIncident(client, placeId) {
  const { rows } = await client.query('SELECT * FROM incidents WHERE place_id = $1 AND closed_at IS NULL', [placeId]);
  return rows[0] ?? null;
}

async function reopenable(client, placeId) {
  const { rows } = await client.query(
    `SELECT * FROM incidents
     WHERE place_id = $1 AND closed_reason IN ('resolved','not_found')
       AND closed_at > now() - make_interval(days => $2)
     ORDER BY closed_at DESC LIMIT 1`,
    [placeId, REOPEN_WINDOW_DAYS],
  );
  return rows[0] ?? null;
}

async function addEvent(client, inc, kind, extra = {}) {
  await client.query(
    `INSERT INTO incident_events (incident_id, institution_id, kind, status, actor_type, note)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [inc.id, inc.institution_id, kind, extra.status ?? null, extra.actor ?? 'public', extra.note ?? null],
  );
}

async function queueForDigest(client, inc, reportId) {
  await client.query('INSERT INTO notification_outbox (incident_id, institution_id, report_id) VALUES ($1, $2, $3)', [
    inc.id,
    inc.institution_id,
    reportId,
  ]);
}

/**
 * Εφαρμόζει μια (εγκεκριμένη) αναφορά: τη δένει σε συμβάν και ενημερώνει μετρητές.
 * Χρησιμοποιείται και όταν η ομάδα εγκρίνει αναφορά «υπό έλεγχο».
 * Προϋπόθεση: έχει κλειδωθεί η γραμμή του σημείου (FOR UPDATE).
 * @returns {{outcome:'created'|'confirmed'|'reopened'|'works', incidentId:string|null}}
 */
export async function applyReport(client, report, place) {
  const open = await openIncident(client, place.id);

  if (report.kind === 'works') {
    if (open) {
      await client.query('UPDATE reports SET incident_id = $1 WHERE id = $2', [open.id, report.id]);
      await addEvent(client, open, 'works');
      await client.query('SELECT refresh_incident_counts($1)', [open.id]);
    }
    return { outcome: 'works', incidentId: open?.id ?? null };
  }

  if (open) {
    await client.query('UPDATE reports SET incident_id = $1 WHERE id = $2', [open.id, report.id]);
    await addEvent(client, open, 'confirm');
    await queueForDigest(client, open, report.id);
    await client.query('SELECT refresh_incident_counts($1)', [open.id]);
    return { outcome: 'confirmed', incidentId: open.id };
  }

  if (report.kind === 'still_broken') {
    const prev = await reopenable(client, place.id);
    if (prev) {
      await client.query(
        `UPDATE incidents SET closed_at = NULL, closed_reason = NULL, resolved_at = NULL,
           official_status = 'recheck_requested', reopen_count = reopen_count + 1
         WHERE id = $1`,
        [prev.id],
      );
      await client.query('UPDATE reports SET incident_id = $1 WHERE id = $2', [prev.id, report.id]);
      await addEvent(client, prev, 'reopen', { status: 'recheck_requested' });
      await queueForDigest(client, prev, report.id);
      await client.query('SELECT refresh_incident_counts($1)', [prev.id]);
      return { outcome: 'reopened', incidentId: prev.id };
    }
  }

  const category = report.category || TYPE_TO_CATEGORY[place.type] || 'other';
  const { rows } = await client.query(
    `INSERT INTO incidents (place_id, institution_id, category) VALUES ($1, $2, $3) RETURNING *`,
    [place.id, place.institution_id, category],
  );
  const inc = rows[0];
  await client.query('UPDATE reports SET incident_id = $1, category = coalesce(category, $2) WHERE id = $3', [
    inc.id,
    category,
    report.id,
  ]);
  await addEvent(client, inc, 'report');
  await queueForDigest(client, inc, report.id);
  await client.query('SELECT refresh_incident_counts($1)', [inc.id]);
  await logAbuse(client, 'new_incident', { ipHash: report.ip_hash, deviceHash: report.device_hash, placeId: place.id });
  return { outcome: 'created', incidentId: inc.id };
}

async function insertReport(client, input, place, ctx, review = { status: 'ok', reason: null }) {
  const { rows } = await client.query(
    `INSERT INTO reports (place_id, institution_id, kind, category, details, text, device_hash, ip_hash,
                          idempotency_key, review_status, review_reason)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
    [
      place.id,
      place.institution_id,
      input.kind,
      input.category ?? null,
      input.details ?? [],
      input.text ?? '',
      ctx.deviceHash,
      ctx.ipHash,
      input.idempotencyKey,
      review.status,
      review.reason,
    ],
  );
  return rows[0];
}

/**
 * POST /api/reports
 * @returns {{http:number, body:object}}
 */
export async function submitReport(input, ctx) {
  // Ο έλεγχος Turnstile γίνεται ΕΞΩ από τη συναλλαγή (δίκτυο).
  const turnstileOk = input.turnstileToken ? await verifyTurnstile(input.turnstileToken, ctx.ip) : null;

  return tx(async (client) => {
    // 3. Idempotency: το ίδιο κλειδί (διπλό πάτημα, ουρά offline) δίνει την ίδια απάντηση.
    const dup = await client.query('SELECT incident_id, review_status FROM reports WHERE idempotency_key = $1', [
      input.idempotencyKey,
    ]);
    if (dup.rows[0]) {
      return {
        http: 200,
        body: { duplicate: true, incidentId: dup.rows[0].incident_id, review: dup.rows[0].review_status === 'pending' },
      };
    }

    // 4. Γνωστό και ενεργό σημείο. Κλείδωμα: δύο ταυτόχρονες αναφορές δεν ανοίγουν δύο συμβάντα.
    const place = await findPlace(client, input.placeCode);
    await client.query('SELECT 1 FROM places WHERE id = $1 FOR UPDATE', [place.id]);
    await logAbuse(client, 'report', { ipHash: ctx.ipHash, deviceHash: ctx.deviceHash, placeId: place.id });

    // 2. Honeypot: δεν λέμε στο bot ότι πιάστηκε.
    if (input.hp) {
      await logAbuse(client, 'honeypot', { ipHash: ctx.ipHash, deviceHash: ctx.deviceHash, placeId: place.id });
      await insertReport(client, input, place, ctx, { status: 'pending', reason: 'honeypot' });
      return { http: 201, body: { status: 'review' } };
    }

    const open = await openIncident(client, place.id);

    // 5. Η ίδια συσκευή δεν μετρά δύο φορές στο ίδιο συμβάν.
    if (open) {
      const kinds = input.kind === 'works' ? ['works'] : ['new', 'still_broken'];
      const seen = await client.query(
        `SELECT 1 FROM reports WHERE incident_id = $1 AND device_hash = $2 AND kind = ANY($3)
           AND review_status <> 'rejected' LIMIT 1`,
        [open.id, ctx.deviceHash, kinds],
      );
      if (seen.rowCount) return { http: 200, body: { duplicate: true, incidentId: open.id } };
    }

    // «Ίδιο πρόβλημα;» Νέα αναφορά λίγες μέρες αφού το ίδρυμα δήλωσε «Αποκαταστάθηκε» / «Δεν διαπιστώθηκε»:
    // ρωτάμε πρώτα αν χάλασε ξανά το ίδιο. Αλλιώς θα άνοιγε δεύτερο συμβάν, το ιστορικό θα χανόταν
    // και τα «Επανανοίγματα» του Δείκτη θα έδειχναν λιγότερα από τα πραγματικά.
    if (input.kind === 'new' && !open && input.sameProblem !== 'no') {
      const prev = await reopenable(client, place.id);
      if (prev) {
        return {
          http: 409,
          body: { error: 'errors.sameProblem', sameAs: { category: prev.category, status: prev.official_status, closedAt: prev.closed_at } },
        };
      }
    }

    const allow = config.demoMode && (await isAllowlisted(client, ctx.deviceHash));
    const opensNew = input.kind !== 'works' && !open && !(input.kind === 'still_broken' && (await reopenable(client, place.id)));

    // 6. + 8. Όριο νέων συμβάντων → challenge μόνο τότε, με εναλλακτική χωρίς challenge.
    if (opensNew && !allow && (await overNewIncidentLimit(client, ctx))) {
      if (turnstileOk === true) {
        // πέρασε τον έλεγχο: συνεχίζει κανονικά
      } else if (turnstileOk === false) {
        await logAbuse(client, 'challenge_failed', { ipHash: ctx.ipHash, deviceHash: ctx.deviceHash, placeId: place.id });
        await insertReport(client, input, place, ctx, { status: 'pending', reason: 'challenge_failed' });
        return { http: 201, body: { status: 'review' } };
      } else if (input.skipChallenge) {
        await insertReport(client, input, place, ctx, { status: 'pending', reason: 'rate_limit' });
        return { http: 201, body: { status: 'review' } };
      } else {
        return {
          http: 202,
          body: { challenge: true, siteKey: turnstileEnabled() ? config.turnstileSiteKey : null },
        };
      }
    }

    // 7. Απότομη αύξηση από πολλές συσκευές στο ίδιο σημείο.
    if (input.kind !== 'works' && !allow && (await isSpike(client, place.id))) {
      await logAbuse(client, 'spike', { placeId: place.id });
      await insertReport(client, input, place, ctx, { status: 'pending', reason: 'spike' });
      return { http: 201, body: { status: 'review' } };
    }

    const report = await insertReport(client, input, place, ctx);
    const { outcome, incidentId } = await applyReport(client, report, place);
    return { http: 201, body: { status: outcome, incidentId } };
  });
}

/**
 * Έγκριση/απόρριψη αναφοράς «υπό έλεγχο» από την ομάδα (/ops/review).
 */
export async function reviewReport(reportId, decision, opsUserId) {
  return tx(async (client) => {
    const { rows } = await client.query('SELECT * FROM reports WHERE id = $1 FOR UPDATE', [reportId]);
    const report = rows[0];
    if (!report) throw new HttpError(404, 'errors.notFound');
    if (report.review_status !== 'pending') throw new HttpError(409, 'errors.alreadyReviewed');

    if (decision === 'reject') {
      await client.query(
        `UPDATE reports SET review_status = 'rejected', reviewed_by = $2, reviewed_at = now() WHERE id = $1`,
        [reportId, opsUserId],
      );
      if (report.incident_id) await client.query('SELECT refresh_incident_counts($1)', [report.incident_id]);
      return { outcome: 'rejected' };
    }

    await client.query(
      `UPDATE reports SET review_status = 'approved', reviewed_by = $2, reviewed_at = now() WHERE id = $1`,
      [reportId, opsUserId],
    );
    const { rows: pr } = await client.query(
      `SELECT p.*, b.institution_id FROM places p JOIN buildings b ON b.id = p.building_id WHERE p.id = $1 FOR UPDATE OF p`,
      [report.place_id],
    );
    const result = await applyReport(client, { ...report, review_status: 'approved' }, pr[0]);
    return result;
  });
}
