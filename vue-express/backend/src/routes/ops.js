// Ομάδα UniPoint: επισκόπηση, ουρά QR, έλεγχος ύποπτων, ιδρύματα/σημεία, εργαλεία demo.
import { Router } from 'express';
import { z } from 'zod';
import { qrStatusSchema, placeUpsertSchema } from '@unipoint/shared/validation';
import { PLACE_TYPES } from '@unipoint/shared/constants';
import { pool, tx } from '../db.js';
import { config } from '../config.js';
import { ah, parse, HttpError } from '../middleware/http.js';
import { requireDemo } from '../middleware/auth.js';
import { reviewReport } from '../services/reports.js';
import { runDigest } from '../services/digest.js';
import { seedDemo } from '../scripts/seed.js';
import { sseCounts } from '../services/realtime.js';

const r = Router();

r.get(
  '/overview',
  ah(async (req, res) => {
    const { rows } = await pool.query(`
      SELECT
        (SELECT count(*) FROM incidents WHERE closed_at IS NULL)                                   AS open_incidents,
        (SELECT count(*) FROM incidents WHERE closed_at IS NULL AND first_response_at IS NULL)     AS unanswered,
        (SELECT count(*) FROM qr_reports WHERE status IN ('reported','scheduled'))                 AS qr_pending,
        (SELECT count(*) FROM reports WHERE review_status = 'pending')                             AS review_pending,
        (SELECT count(*) FROM notification_outbox WHERE sent_at IS NULL)                           AS outbox_pending,
        (SELECT count(*) FROM notification_outbox WHERE sent_at IS NULL AND attempts >= 3)         AS outbox_failed`);
    const { rows: runs } = await pool.query(
      'SELECT id, trigger, started_at, finished_at, emails_sent, incidents, error FROM digest_runs ORDER BY id DESC LIMIT 5',
    );
    res.json({ ...rows[0], lastRuns: runs, live: sseCounts(), demoMode: config.demoMode });
  }),
);

// ---------- Ουρά QR ----------
r.get(
  '/qr',
  ah(async (req, res) => {
    const { rows } = await pool.query(`
      SELECT p.id AS place_id, p.code, p.name_el, p.name_en, p.qr_status, b.name_el AS building_el, i.short_el,
             count(q.*) AS reports, min(q.created_at) AS first_at, max(q.created_at) AS last_at,
             array_agg(DISTINCT q.problem) AS problems,
             array_remove(array_agg(DISTINCT q.text), '') AS texts,
             max(q.assignee) AS assignee, min(q.id::text) AS any_id
      FROM qr_reports q JOIN places p ON p.id = q.place_id JOIN buildings b ON b.id = p.building_id
      JOIN institutions i ON i.id = b.institution_id
      WHERE q.status IN ('reported','scheduled')
      GROUP BY p.id, b.name_el, i.short_el
      ORDER BY min(q.created_at)`);
    res.json(
      rows.map((x) => ({
        placeId: x.place_id,
        code: x.code,
        name: { el: x.name_el, en: x.name_en },
        building: x.building_el,
        institution: x.short_el,
        qrStatus: x.qr_status,
        reports: x.reports,
        firstAt: x.first_at,
        lastAt: x.last_at,
        problems: x.problems,
        texts: x.texts,
        assignee: x.assignee,
      })),
    );
  }),
);

// Αλλαγή κατάστασης QR ενός σημείου (αναφέρθηκε → προγραμματίστηκε → αντικαταστάθηκε).
r.patch(
  '/qr/:placeId',
  ah(async (req, res) => {
    const b = parse(qrStatusSchema, req.body);
    if (!z.uuid().safeParse(req.params.placeId).success) throw new HttpError(404, 'errors.notFound');
    await tx(async (c) => {
      if (b.assignee !== undefined) {
        await c.query(`UPDATE qr_reports SET assignee = $1 WHERE place_id = $2 AND status IN ('reported','scheduled')`, [
          b.assignee || null,
          req.params.placeId,
        ]);
      }
      if (b.status === 'scheduled') {
        await c.query(`UPDATE qr_reports SET status = 'scheduled' WHERE place_id = $1 AND status = 'reported'`, [req.params.placeId]);
        await c.query(`UPDATE places SET qr_status = 'scheduled' WHERE id = $1`, [req.params.placeId]);
      } else if (b.status === 'replaced' || b.status === 'ok') {
        await c.query(
          `UPDATE qr_reports SET status = 'replaced', resolved_at = now() WHERE place_id = $1 AND status IN ('reported','scheduled')`,
          [req.params.placeId],
        );
        await c.query(`UPDATE places SET qr_status = $2 WHERE id = $1`, [req.params.placeId, b.status]);
      }
    });
    res.json({ ok: true });
  }),
);

// ---------- Έλεγχος ύποπτων αναφορών ----------
r.get(
  '/review',
  ah(async (req, res) => {
    const { rows } = await pool.query(`
      SELECT r.id, r.kind, r.category, r.details, r.text, r.review_reason, r.created_at,
             p.code, p.name_el, p.name_en, i.short_el,
             (SELECT count(*) FROM reports r2 WHERE r2.device_hash = r.device_hash AND r2.created_at > now() - interval '24 hours') AS device_24h
      FROM reports r JOIN places p ON p.id = r.place_id JOIN institutions i ON i.id = r.institution_id
      WHERE r.review_status = 'pending' ORDER BY r.created_at`);
    res.json(
      rows.map((x) => ({
        id: x.id,
        kind: x.kind,
        category: x.category,
        details: x.details,
        text: x.text,
        reason: x.review_reason,
        at: x.created_at,
        place: { code: x.code, name: { el: x.name_el, en: x.name_en } },
        institution: x.short_el,
        device24h: x.device_24h,
      })),
    );
  }),
);

r.post(
  '/review/:id',
  ah(async (req, res) => {
    const { decision } = parse(z.object({ decision: z.enum(['approve', 'reject']) }), req.body);
    if (!z.uuid().safeParse(req.params.id).success) throw new HttpError(404, 'errors.notFound');
    res.json(await reviewReport(req.params.id, decision, req.user.id));
  }),
);

// ---------- Ιδρύματα και σημεία ----------
r.get(
  '/institutions',
  ah(async (req, res) => {
    const { rows: inst } = await pool.query('SELECT * FROM institutions ORDER BY short_el');
    const { rows: b } = await pool.query('SELECT * FROM buildings ORDER BY name_el');
    const { rows: f } = await pool.query('SELECT * FROM floors ORDER BY level');
    const { rows: p } = await pool.query('SELECT id, code, building_id, floor_id, type, name_el, name_en, lat, lng, active, qr_status FROM places ORDER BY code');
    res.json(
      inst.map((i) => ({
        id: i.id,
        slug: i.slug,
        short: { el: i.short_el, en: i.short_en },
        name: { el: i.name_el, en: i.name_en },
        active: i.active,
        leftAt: i.left_at,
        buildings: b
          .filter((x) => x.institution_id === i.id)
          .map((x) => ({
            id: x.id,
            slug: x.slug,
            name: { el: x.name_el, en: x.name_en },
            floors: f.filter((y) => y.building_id === x.id).map((y) => ({ id: y.id, level: y.level, name: { el: y.name_el, en: y.name_en } })),
            places: p
              .filter((y) => y.building_id === x.id)
              .map((y) => ({
                id: y.id,
                code: y.code,
                floorId: y.floor_id,
                type: y.type,
                name: { el: y.name_el, en: y.name_en },
                lat: y.lat,
                lng: y.lng,
                active: y.active,
                qrStatus: y.qr_status,
              })),
          })),
      })),
    );
  }),
);

// «Αποχώρησε στις…» (ή επιστροφή με date: null).
r.post(
  '/institutions/:slug/leave',
  ah(async (req, res) => {
    const { date } = parse(z.object({ date: z.iso.date().nullable() }), req.body);
    const { rowCount } = await pool.query(
      `UPDATE institutions SET left_at = $1::date, active = ($1::date IS NULL) WHERE slug = $2`,
      [date, req.params.slug],
    );
    if (!rowCount) throw new HttpError(404, 'errors.notFound');
    res.json({ ok: true });
  }),
);

r.post(
  '/places',
  ah(async (req, res) => {
    const p = parse(placeUpsertSchema, req.body);
    const { rows } = await pool.query(
      `INSERT INTO places (code, building_id, floor_id, type, name_el, name_en, lat, lng)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (code) DO UPDATE SET building_id = EXCLUDED.building_id, floor_id = EXCLUDED.floor_id,
         type = EXCLUDED.type, name_el = EXCLUDED.name_el, name_en = EXCLUDED.name_en, lat = EXCLUDED.lat, lng = EXCLUDED.lng
       RETURNING id, code`,
      [p.code, p.buildingId, p.floorId ?? null, p.type, p.nameEl, p.nameEn, p.lat ?? null, p.lng ?? null],
    );
    res.status(201).json(rows[0]);
  }),
);

r.patch(
  '/places/:id',
  ah(async (req, res) => {
    const { active } = parse(z.object({ active: z.boolean() }), req.body);
    const { rowCount } = await pool.query('UPDATE places SET active = $1 WHERE id = $2', [active, req.params.id]);
    if (!rowCount) throw new HttpError(404, 'errors.notFound');
    res.json({ ok: true });
  }),
);

// Εισαγωγή σημείων από CSV (κείμενο στο σώμα, text/csv ή JSON { csv }).
// Στήλες: institution,building,building_name_el,building_name_en,floor_level,floor_name_el,floor_name_en,code,type,name_el,name_en,lat,lng
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',' || ch === ';') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

r.post(
  '/institutions/import',
  ah(async (req, res) => {
    const csv = typeof req.body === 'string' ? req.body : req.body?.csv;
    if (!csv || typeof csv !== 'string') throw new HttpError(400, 'errors.invalid');
    const [header, ...lines] = parseCsv(csv.replace(/^﻿/, ''));
    const cols = header.map((h) => h.toLowerCase());
    const need = ['institution', 'building', 'code', 'type', 'name_el', 'name_en'];
    const missing = need.filter((n) => !cols.includes(n));
    if (missing.length) throw new HttpError(400, 'errors.csvColumns', { missing });
    const get = (row, name) => row[cols.indexOf(name)] ?? '';
    const results = { created: 0, updated: 0, errors: [] };

    await tx(async (c) => {
      for (const [n, row] of lines.entries()) {
        const line = n + 2;
        try {
          const { rows: inst } = await c.query('SELECT id FROM institutions WHERE slug = $1', [get(row, 'institution')]);
          if (!inst[0]) throw new Error(`άγνωστο ίδρυμα «${get(row, 'institution')}»`);
          const bslug = get(row, 'building').toLowerCase();
          const { rows: b } = await c.query(
            `INSERT INTO buildings (institution_id, slug, name_el, name_en) VALUES ($1, $2, $3, $4)
             ON CONFLICT (institution_id, slug) DO UPDATE SET name_el = coalesce(nullif(EXCLUDED.name_el, ''), buildings.name_el),
               name_en = coalesce(nullif(EXCLUDED.name_en, ''), buildings.name_en)
             RETURNING id`,
            [inst[0].id, bslug, get(row, 'building_name_el') || bslug, get(row, 'building_name_en') || bslug],
          );
          let floorId = null;
          if (get(row, 'floor_level') !== '') {
            const level = Number(get(row, 'floor_level'));
            if (!Number.isInteger(level)) throw new Error('floor_level δεν είναι ακέραιος');
            const { rows: f } = await c.query(
              `INSERT INTO floors (building_id, level, name_el, name_en) VALUES ($1, $2, $3, $4)
               ON CONFLICT (building_id, level) DO UPDATE SET name_el = floors.name_el RETURNING id`,
              [b[0].id, level, get(row, 'floor_name_el') || `Όροφος ${level}`, get(row, 'floor_name_en') || `Floor ${level}`],
            );
            floorId = f[0].id;
          }
          const type = get(row, 'type');
          if (!PLACE_TYPES.includes(type)) throw new Error(`άγνωστος τύπος «${type}»`);
          const p = parse(placeUpsertSchema, {
            code: get(row, 'code'),
            buildingId: b[0].id,
            floorId,
            nameEl: get(row, 'name_el'),
            nameEn: get(row, 'name_en'),
            type,
            lat: get(row, 'lat') ? Number(get(row, 'lat')) : null,
            lng: get(row, 'lng') ? Number(get(row, 'lng')) : null,
          });
          const { rows: up } = await c.query(
            `INSERT INTO places (code, building_id, floor_id, type, name_el, name_en, lat, lng)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT (code) DO UPDATE SET building_id = EXCLUDED.building_id, floor_id = EXCLUDED.floor_id, type = EXCLUDED.type,
               name_el = EXCLUDED.name_el, name_en = EXCLUDED.name_en, lat = EXCLUDED.lat, lng = EXCLUDED.lng
             RETURNING (xmax = 0) AS inserted`,
            [p.code, p.buildingId, p.floorId, p.type, p.nameEl, p.nameEn, p.lat, p.lng],
          );
          if (up[0].inserted) results.created++;
          else results.updated++;
        } catch (err) {
          results.errors.push({ line, error: err instanceof HttpError ? JSON.stringify(err.extra.fields) : err.message });
        }
      }
      if (results.errors.length) {
        // Όλα ή τίποτα: με λάθη δεν γράφεται καμία γραμμή.
        throw Object.assign(new HttpError(400, 'errors.csvRows', results), {});
      }
    });
    res.json(results);
  }),
);

// ---------- Demo ----------
const demo = Router();
demo.use(requireDemo);

demo.get(
  '/inbox',
  ah(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT e.id, e.created_at, e.kind, e.to_email, e.cc, e.subject, e.html, e.text, e.delivered, i.short_el AS institution
       FROM outbound_emails e LEFT JOIN institutions i ON i.id = e.institution_id
       ORDER BY e.id DESC LIMIT 50`,
    );
    res.json(rows);
  }),
);

demo.post(
  '/digest-now',
  ah(async (req, res) => {
    res.json(await runDigest('manual'));
  }),
);

demo.post(
  '/reset',
  ah(async (req, res) => {
    await seedDemo({ quiet: true });
    res.json({ ok: true });
  }),
);

demo.put(
  '/banner',
  ah(async (req, res) => {
    const { on } = parse(z.object({ on: z.boolean() }), req.body);
    await pool.query(`UPDATE app_settings SET value = $1::jsonb WHERE key = 'demo_banner'`, [JSON.stringify(on)]);
    res.json({ on });
  }),
);

// Συσκευές της ομάδας χωρίς όρια ρυθμού (η τρέχουσα συσκευή του χρήστη).
demo.post(
  '/allowlist',
  ah(async (req, res) => {
    await pool.query(
      `INSERT INTO rate_allowlist (device_hash, label) VALUES ($1, $2) ON CONFLICT (device_hash) DO UPDATE SET label = EXCLUDED.label`,
      [req.deviceHash, req.user.email],
    );
    res.json({ ok: true });
  }),
);

r.use('/demo', demo);

export default r;
