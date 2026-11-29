// Σελίδα ενέργειας από το email (/a/[token]), χωρίς σύνδεση.
//   GET  /api/a/:token → σύνοψη του συμβάντος και της ενέργειας. ΔΕΝ αλλάζει τίποτα
//                        (τα φίλτρα ασφαλείας των email «ανοίγουν» συνδέσμους αυτόματα).
//   POST /api/a/:token → εφαρμόζει την αλλαγή. Το token είναι μίας χρήσης και λήγει σε 7 ημέρες.
import { Router } from 'express';
import { actionConfirmSchema } from '@unipoint/shared/validation';
import { pool, tx } from '../db.js';
import { ah, parse, HttpError } from '../middleware/http.js';
import { sha256 } from '../services/security.js';
import { updateIncident } from '../services/incidents.js';

const r = Router();

async function findToken(client, token, lock = false) {
  if (!/^[A-Za-z0-9_-]{30,100}$/.test(token)) throw new HttpError(404, 'errors.linkInvalid');
  const { rows } = await client.query(
    `SELECT t.*, (t.expires_at < now()) AS expired FROM action_tokens t WHERE t.token_hash = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [sha256(token)],
  );
  if (!rows[0]) throw new HttpError(404, 'errors.linkInvalid');
  return rows[0];
}

async function summary(client, t) {
  const { rows } = await client.query(
    `SELECT i.id, i.category, i.official_status, i.opened_at, i.reporters, i.reports_count, i.closed_at, i.public_note, i.eta,
            community_level(i.closed_at IS NULL, i.reporters, i.official_status) AS level,
            p.code, p.name_el, p.name_en, b.name_el AS building_el, b.name_en AS building_en,
            f.name_el AS floor_el, f.name_en AS floor_en, ins.short_el, ins.short_en
     FROM incidents i JOIN places p ON p.id = i.place_id JOIN buildings b ON b.id = p.building_id
     JOIN institutions ins ON ins.id = i.institution_id LEFT JOIN floors f ON f.id = p.floor_id
     WHERE i.id = $1`,
    [t.incident_id],
  );
  const x = rows[0];
  return {
    action: t.action,
    expired: t.expired,
    used: Boolean(t.used_at),
    usedAt: t.used_at,
    incident: {
      id: x.id,
      category: x.category,
      officialStatus: x.official_status,
      level: x.level,
      openedAt: x.opened_at,
      reporters: x.reporters,
      reports: x.reports_count,
      closed: Boolean(x.closed_at),
      publicNote: x.public_note,
      eta: x.eta,
      place: {
        code: x.code,
        name: { el: x.name_el, en: x.name_en },
        building: { el: x.building_el, en: x.building_en },
        floor: x.floor_el ? { el: x.floor_el, en: x.floor_en } : null,
        institution: { el: x.short_el, en: x.short_en },
      },
    },
  };
}

r.get(
  '/a/:token',
  ah(async (req, res) => {
    const t = await findToken(pool, req.params.token);
    res.json(await summary(pool, t));
  }),
);

r.post(
  '/a/:token',
  ah(async (req, res) => {
    const body = parse(actionConfirmSchema, req.body);
    const out = await tx(async (client) => {
      const t = await findToken(client, req.params.token, true);
      if (t.expired) throw new HttpError(410, 'errors.linkExpired');
      if (t.used_at) throw new HttpError(409, 'errors.linkUsed');
      // Από το email ενεργεί η υπηρεσία του ιδρύματος (ρόλος με όλες τις ενέργειες του email).
      await updateIncident(
        client,
        t.incident_id,
        { status: t.action, publicNote: body.note || undefined, eta: body.eta ?? undefined },
        { type: 'email', role: 'inst_admin' },
      );
      await client.query('UPDATE action_tokens SET used_at = now() WHERE id = $1', [t.id]);
      return summary(client, { ...t, used_at: new Date() });
    });
    res.json(out);
  }),
);

export default r;
