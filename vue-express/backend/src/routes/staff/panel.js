// Πίνακας προσωπικού: συμβάντα, καρτέλα συμβάντος, σημεία/QR, ρυθμίσεις ιδρύματος.
// Όλα τα queries τρέχουν μέσα στο withStaffScope → η βάση (RLS) κρύβει τα άλλα ιδρύματα.
import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { ROLE_ACTIONS, CATEGORIES } from '@unipoint/shared/constants';
import { canTransition, businessHours } from '@unipoint/shared/status';
import { incidentUpdateSchema, routingSchema, inviteSchema } from '@unipoint/shared/validation';
import { pool, withStaffScope } from '../../db.js';
import { config } from '../../config.js';
import { ah, parse, HttpError } from '../../middleware/http.js';
import { requireRole } from '../../middleware/auth.js';
import { updateIncident } from '../../services/incidents.js';
import { randomToken, sha256 } from '../../services/security.js';
import { sendMail, layout, button, esc } from '../../services/mailer.js';

const r = Router();

// Η ομάδα (ops) μπορεί να δει τον πίνακα οποιουδήποτε ιδρύματος με ?institution=slug.
async function scopeUser(req) {
  if (req.user.role !== 'ops' || !req.query.institution) return req.user;
  const { rows } = await pool.query('SELECT id FROM institutions WHERE slug = $1', [String(req.query.institution)]);
  if (!rows[0]) throw new HttpError(404, 'errors.notFound');
  return { ...req.user, role: 'inst_admin', institutionId: rows[0].id };
}

const placeJson = (x) => ({
  code: x.code,
  name: { el: x.name_el, en: x.name_en },
  building: { slug: x.building_slug, name: { el: x.building_el, en: x.building_en } },
  floor: x.floor_el ? { el: x.floor_el, en: x.floor_en } : null,
});

// ---------- Συμβάντα ----------
r.get(
  '/incidents',
  ah(async (req, res) => {
    const user = await scopeUser(req);
    const out = await withStaffScope(user, async (c) => {
      const vals = [];
      const where = [`(i.closed_at IS NULL OR i.closed_at > now() - interval '30 days')`];
      if (req.query.building) {
        vals.push(String(req.query.building));
        where.push(`b.slug = $${vals.length}`);
      }
      if (req.query.category && CATEGORIES.includes(String(req.query.category))) {
        vals.push(String(req.query.category));
        where.push(`i.category = $${vals.length}`);
      }
      const { rows } = await c.query(
        `SELECT i.*, community_level(i.closed_at IS NULL, i.reporters, i.official_status) AS level,
                p.code, p.name_el, p.name_en, b.slug AS building_slug, b.name_el AS building_el, b.name_en AS building_en,
                f.name_el AS floor_el, f.name_en AS floor_en, ins.work_start, ins.work_end, ins.short_el AS inst_el
         FROM incidents i JOIN places p ON p.id = i.place_id JOIN buildings b ON b.id = p.building_id
         JOIN institutions ins ON ins.id = i.institution_id LEFT JOIN floors f ON f.id = p.floor_id
         WHERE ${where.join(' AND ')}
         ORDER BY i.opened_at ASC`,
        vals,
      );
      const { rows: buildings } = await c.query(
        `SELECT DISTINCT b.slug, b.name_el, b.name_en FROM buildings b
         WHERE ($1::uuid IS NULL OR b.institution_id = $1) ORDER BY b.name_el`,
        [user.role === 'ops' ? null : user.institutionId],
      );
      return { rows, buildings };
    });
    const now = new Date();
    const items = out.rows.map((x) => ({
      id: x.id,
      place: placeJson(x),
      institution: x.inst_el,
      category: x.category,
      level: x.level,
      officialStatus: x.official_status,
      reports: x.reports_count,
      reporters: x.reporters,
      openedAt: x.opened_at,
      closedAt: x.closed_at,
      firstResponseAt: x.first_response_at,
      openBusinessHours: businessHours(x.opened_at, x.closed_at ?? now, { start: x.work_start, end: x.work_end }),
    }));
    res.json({
      groups: {
        needsResponse: items.filter((i) => !i.closedAt && !i.firstResponseAt),
        inProgress: items.filter((i) => !i.closedAt && i.firstResponseAt),
        closed: items.filter((i) => i.closedAt).reverse(),
      },
      buildings: out.buildings.map((b) => ({ slug: b.slug, name: { el: b.name_el, en: b.name_en } })),
    });
  }),
);

async function loadIncident(c, id, role) {
  const { rows } = await c.query(
    `SELECT i.*, community_level(i.closed_at IS NULL, i.reporters, i.official_status) AS level,
            p.code, p.name_el, p.name_en, p.type, b.slug AS building_slug, b.name_el AS building_el, b.name_en AS building_en,
            f.name_el AS floor_el, f.name_en AS floor_en, ins.short_el AS inst_el, ins.short_en AS inst_en
     FROM incidents i JOIN places p ON p.id = i.place_id JOIN buildings b ON b.id = p.building_id
     JOIN institutions ins ON ins.id = i.institution_id LEFT JOIN floors f ON f.id = p.floor_id
     WHERE i.id = $1`,
    [id],
  );
  const x = rows[0];
  if (!x) throw new HttpError(404, 'errors.notFound');
  const [{ rows: events }, { rows: reports }] = await Promise.all([
    c.query(
      `SELECT e.at, e.kind, e.status, e.actor_type, e.actor_role, e.note, u.name AS actor_name
       FROM incident_events e LEFT JOIN staff_users u ON u.id = e.actor_id
       WHERE e.incident_id = $1 ORDER BY e.at, e.id`,
      [id],
    ),
    c.query(
      `SELECT id, kind, category, details, text, review_status, created_at FROM reports
       WHERE incident_id = $1 ORDER BY created_at`,
      [id],
    ),
  ]);
  return {
    id: x.id,
    place: { ...placeJson(x), type: x.type },
    institution: { el: x.inst_el, en: x.inst_en },
    category: x.category,
    level: x.level,
    officialStatus: x.official_status,
    openedAt: x.opened_at,
    sentAt: x.sent_at,
    firstResponseAt: x.first_response_at,
    closedAt: x.closed_at,
    closedReason: x.closed_reason,
    reporters: x.reporters,
    reports: x.reports_count,
    works: x.works_count,
    reopenCount: x.reopen_count,
    publicNote: x.public_note,
    eta: x.eta,
    events: events.map((e) => ({
      at: e.at,
      kind: e.kind,
      status: e.status,
      actorType: e.actor_type,
      actorRole: e.actor_role,
      actorName: e.actor_name,
      note: e.note,
    })),
    reportsList: reports.map((rp) => ({
      id: rp.id,
      kind: rp.kind,
      category: rp.category,
      details: rp.details,
      text: rp.text,
      review: rp.review_status,
      at: rp.created_at,
    })),
    allowedActions: (ROLE_ACTIONS[role] ?? []).filter((s) => canTransition(role, x.official_status, s)),
  };
}

r.get(
  '/incidents/:id',
  ah(async (req, res) => {
    if (!z.uuid().safeParse(req.params.id).success) throw new HttpError(404, 'errors.notFound');
    const role = req.user.role === 'ops' ? 'inst_admin' : req.user.role;
    res.json(await withStaffScope(req.user, (c) => loadIncident(c, req.params.id, role)));
  }),
);

r.patch(
  '/incidents/:id',
  requireRole('typa', 'mopro', 'inst_admin'),
  ah(async (req, res) => {
    if (!z.uuid().safeParse(req.params.id).success) throw new HttpError(404, 'errors.notFound');
    const change = parse(incidentUpdateSchema, req.body);
    const out = await withStaffScope(req.user, async (c) => {
      await updateIncident(c, req.params.id, change, { type: 'staff', id: req.user.id, role: req.user.role });
      return loadIncident(c, req.params.id, req.user.role);
    });
    res.json(out);
  }),
);

// ---------- Σημεία και QR ----------
r.get(
  '/places',
  ah(async (req, res) => {
    const user = await scopeUser(req);
    const { rows } = await pool.query(
      `SELECT v.*, (SELECT count(*) FROM qr_reports q WHERE q.place_id = v.id AND q.status IN ('reported','scheduled')) AS qr_open
       FROM v_place_status v
       WHERE ($1::uuid IS NULL OR v.institution_id = $1)
       ORDER BY v.institution_short_el, v.building_el, v.floor_level NULLS LAST, v.name_el`,
      [user.role === 'ops' ? null : user.institutionId],
    );
    res.json(
      rows.map((x) => ({
        id: x.id,
        code: x.code,
        type: x.type,
        name: { el: x.name_el, en: x.name_en },
        building: { slug: x.building_slug, name: { el: x.building_el, en: x.building_en } },
        floor: x.floor_el ? { el: x.floor_el, en: x.floor_en } : null,
        institution: x.institution_short_el,
        level: x.level,
        qrStatus: x.qr_status,
        qrOpen: x.qr_open,
        active: x.active,
      })),
    );
  }),
);

// QR για εκτύπωση: SVG με τον κωδικό σημείου σε κείμενο από κάτω.
r.get(
  '/places/:code/qr.svg',
  ah(async (req, res) => {
    const code = String(req.params.code).toUpperCase();
    const { rows } = await pool.query('SELECT code, name_el, institution_id FROM v_place_status WHERE code = $1', [code]);
    const place = rows[0];
    if (!place) throw new HttpError(404, 'errors.notFound');
    if (req.user.role !== 'ops' && place.institution_id !== req.user.institutionId) throw new HttpError(404, 'errors.notFound');
    const url = `${config.publicUrl}/p/${place.code}`;
    const qr = await QRCode.toString(url, { type: 'svg', margin: 2, errorCorrectionLevel: 'Q' });
    const size = Number(/viewBox="0 0 (\d+) \d+"/.exec(qr)?.[1] ?? 33);
    const inner = qr.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const h = size + 9;
    res.type('image/svg+xml').send(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${h}" role="img" aria-label="QR UniPoint ${esc(place.code)}">
<rect width="${size}" height="${h}" fill="#fff"/>${inner}
<text x="${size / 2}" y="${size + 3}" font-family="system-ui,sans-serif" font-size="2.6" font-weight="700" text-anchor="middle" fill="#000">${esc(place.code)}</text>
<text x="${size / 2}" y="${size + 6.5}" font-family="system-ui,sans-serif" font-size="2" text-anchor="middle" fill="#000">${esc(place.name_el)} · UniPoint</text>
</svg>`,
    );
  }),
);

// ---------- Ρυθμίσεις ιδρύματος (μόνο διαχειριστής ιδρύματος ή ομάδα) ----------
const settingsRouter = Router();
settingsRouter.use(requireRole('inst_admin', 'ops'));

async function settingsFor(user) {
  const id = user.institutionId;
  const [{ rows: inst }, { rows: routing }, { rows: users }] = await Promise.all([
    pool.query('SELECT slug, short_el, short_en, work_start, work_end, porter_phone FROM institutions WHERE id = $1', [id]),
    pool.query('SELECT category, to_emails, cc_emails FROM routing_rules WHERE institution_id = $1', [id]),
    pool.query(
      `SELECT id, email, name, role, active, totp_enabled, last_login_at, password_hash IS NOT NULL AS has_password
       FROM staff_users WHERE institution_id = $1 ORDER BY role, email`,
      [id],
    ),
  ]);
  if (!inst[0]) throw new HttpError(404, 'errors.notFound');
  return {
    institution: {
      slug: inst[0].slug,
      short: { el: inst[0].short_el, en: inst[0].short_en },
      workStart: inst[0].work_start,
      workEnd: inst[0].work_end,
      porterPhone: inst[0].porter_phone,
    },
    routing: CATEGORIES.map((cat) => {
      const rr = routing.find((x) => x.category === cat);
      return { category: cat, toEmails: rr?.to_emails ?? [], ccEmails: rr?.cc_emails ?? [] };
    }),
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      active: u.active,
      mfa: u.totp_enabled,
      invited: !u.has_password,
      lastLoginAt: u.last_login_at,
    })),
  };
}

const needInstitution = async (req) => {
  const user = await scopeUser(req);
  if (!user.institutionId) throw new HttpError(400, 'errors.chooseInstitution');
  return user;
};

settingsRouter.get(
  '/',
  ah(async (req, res) => res.json(await settingsFor(await needInstitution(req)))),
);

settingsRouter.put(
  '/routing',
  ah(async (req, res) => {
    const user = await needInstitution(req);
    const rules = parse(z.array(routingSchema).max(CATEGORIES.length), req.body);
    for (const rule of rules) {
      await pool.query(
        `INSERT INTO routing_rules (institution_id, category, to_emails, cc_emails) VALUES ($1, $2, $3, $4)
         ON CONFLICT (institution_id, category) DO UPDATE SET to_emails = EXCLUDED.to_emails, cc_emails = EXCLUDED.cc_emails`,
        [user.institutionId, rule.category, rule.toEmails, rule.ccEmails],
      );
    }
    res.json(await settingsFor(user));
  }),
);

settingsRouter.put(
  '/hours',
  ah(async (req, res) => {
    const user = await needInstitution(req);
    const b = parse(
      z
        .object({
          workStart: z.number().int().min(0).max(23),
          workEnd: z.number().int().min(1).max(24),
          porterPhone: z.string().trim().max(30).nullable().optional(),
        })
        .refine((x) => x.workEnd > x.workStart, { message: 'errors.badHours', path: ['workEnd'] }),
      req.body,
    );
    await pool.query('UPDATE institutions SET work_start = $1, work_end = $2, porter_phone = $3 WHERE id = $4', [
      b.workStart,
      b.workEnd,
      b.porterPhone ?? null,
      user.institutionId,
    ]);
    res.json(await settingsFor(user));
  }),
);

settingsRouter.post(
  '/users',
  ah(async (req, res) => {
    const user = await needInstitution(req);
    const inv = parse(inviteSchema, req.body);
    const token = randomToken(32);
    try {
      await pool.query(
        `INSERT INTO staff_users (email, name, role, institution_id, invite_hash, invite_expires)
         VALUES ($1, $2, $3, $4, $5, now() + interval '7 days')`,
        [inv.email, inv.name, inv.role, user.institutionId, sha256(token)],
      );
    } catch (err) {
      if (err.code === '23505') throw new HttpError(409, 'errors.emailExists', { fields: { email: 'errors.emailExists' } });
      throw err;
    }
    const url = `${config.publicUrl}/staff/reset/${token}`;
    await sendMail({
      kind: 'invite',
      institutionId: user.institutionId,
      to: inv.email,
      subject: 'UniPoint · Πρόσκληση στον πίνακα συμβάντων',
      html: layout(
        'Πρόσκληση στο UniPoint',
        `<p>${esc(req.user.name)} σας προσκάλεσε στον πίνακα συμβάντων του UniPoint.</p><p>${button(url, 'Ορισμός κωδικού', true)}</p><p>Ο σύνδεσμος ισχύει 7 ημέρες.</p>`,
      ),
      text: `${req.user.name} σας προσκάλεσε στον πίνακα συμβάντων του UniPoint.\nΟρισμός κωδικού (ισχύει 7 ημέρες): ${url}`,
    });
    res.status(201).json(await settingsFor(user));
  }),
);

settingsRouter.patch(
  '/users/:id',
  ah(async (req, res) => {
    const user = await needInstitution(req);
    const b = parse(
      z.object({ active: z.boolean().optional(), role: z.enum(['typa', 'mopro', 'inst_admin']).optional() }),
      req.body,
    );
    if (req.params.id === req.user.id) throw new HttpError(409, 'errors.cannotEditSelf');
    const { rowCount } = await pool.query(
      `UPDATE staff_users SET active = coalesce($1, active), role = coalesce($2, role)
       WHERE id = $3 AND institution_id = $4`,
      [b.active ?? null, b.role ?? null, req.params.id, user.institutionId],
    );
    if (!rowCount) throw new HttpError(404, 'errors.notFound');
    if (b.active === false) await pool.query('DELETE FROM staff_sessions WHERE user_id = $1', [req.params.id]);
    res.json(await settingsFor(user));
  }),
);

// «Αποστολή δοκιμαστικού email» σε όλους τους παραλήπτες της δρομολόγησης.
settingsRouter.post(
  '/test-email',
  ah(async (req, res) => {
    const user = await needInstitution(req);
    const { rows } = await pool.query(
      `SELECT DISTINCT lower(e) AS email FROM routing_rules, unnest(to_emails || cc_emails) e WHERE institution_id = $1`,
      [user.institutionId],
    );
    const list = rows.length ? rows.map((x) => x.email) : [req.user.email];
    for (const to of list) {
      await sendMail({
        kind: 'test',
        institutionId: user.institutionId,
        to,
        subject: 'UniPoint · Δοκιμαστικό email',
        html: layout('Δοκιμαστικό email', '<p>Αν το διαβάζετε, οι συνόψεις του UniPoint φτάνουν σε αυτή τη διεύθυνση.</p>'),
        text: 'Αν το διαβάζετε, οι συνόψεις του UniPoint φτάνουν σε αυτή τη διεύθυνση.',
      });
    }
    res.json({ sent: list.length, to: list });
  }),
);

r.use('/settings', settingsRouter);

export default r;
