// Δημόσιος κατάλογος: ιδρύματα, κτίρια, σημεία, Δείκτης, ρυθμίσεις για το frontend.
import { Router } from 'express';
import { pool, getSetting } from '../db.js';
import { ah, HttpError } from '../middleware/http.js';
import { publicEvent, publicPlace, groupEvents } from '../services/placeView.js';
import { config } from '../config.js';
import { CATEGORIES, REOPEN_WINDOW_DAYS } from '@unipoint/shared/constants';
import { turnstileEnabled } from '../services/antispam.js';
import { reliabilityOf, uptimeMany } from '../services/reliability.js';

const r = Router();

// Ό,τι χρειάζεται το frontend στην εκκίνηση.
r.get(
  '/config',
  ah(async (req, res) => {
    res.json({
      demoMode: config.demoMode,
      demoBanner: config.demoMode && (await getSetting('demo_banner', true)) === true,
      turnstileSiteKey: turnstileEnabled() ? config.turnstileSiteKey : null,
      publicUrl: config.publicUrl,
    });
  }),
);

// GET /api/institutions → ιδρύματα με κτίρια και αριθμό ανοιχτών προβλημάτων.
r.get(
  '/institutions',
  ah(async (req, res) => {
    const { rows } = await pool.query(`
      SELECT i.slug, i.short_el, i.short_en, i.name_el, i.name_en, i.active, i.left_at, i.porter_phone, i.lat, i.lng,
             coalesce(json_agg(json_build_object(
               'slug', b.slug, 'name', json_build_object('el', b.name_el, 'en', b.name_en),
               'dept', json_build_object('el', b.dept_el, 'en', b.dept_en),
               'porterPhone', b.porter_phone, 'lat', b.lat, 'lng', b.lng,
               'open', (SELECT count(*) FROM v_place_status v WHERE v.building_id = b.id AND v.active AND v.listed AND v.level > 0),
               'places', (SELECT count(*) FROM places p WHERE p.building_id = b.id AND p.active AND p.listed)
             ) ORDER BY b.name_el) FILTER (WHERE b.id IS NOT NULL), '[]') AS buildings,
             (SELECT count(*) FROM v_place_status v WHERE v.institution_id = i.id AND v.active AND v.listed AND v.level > 0) AS open
      FROM institutions i
      LEFT JOIN buildings b ON b.institution_id = i.id
      GROUP BY i.id
      ORDER BY i.active DESC, i.short_el`);
    res.json(
      rows.map((i) => ({
        slug: i.slug,
        short: { el: i.short_el, en: i.short_en },
        name: { el: i.name_el, en: i.name_en },
        active: i.active && !i.left_at,
        leftAt: i.left_at,
        porterPhone: i.porter_phone,
        lat: i.lat,
        lng: i.lng,
        open: i.open,
        buildings: i.buildings,
      })),
    );
  }),
);

// GET /api/institutions/:inst/:building → κτίριο με ορόφους και σημεία.
r.get(
  '/institutions/:inst/:building',
  ah(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT * FROM v_place_status WHERE institution_slug = $1 AND building_slug = $2 AND active AND listed
       ORDER BY floor_level NULLS LAST, name_el`,
      [req.params.inst, req.params.building],
    );
    if (!rows.length) {
      const b = await pool.query(
        `SELECT 1 FROM buildings b JOIN institutions i ON i.id = b.institution_id WHERE i.slug = $1 AND b.slug = $2`,
        [req.params.inst, req.params.building],
      );
      if (!b.rowCount) throw new HttpError(404, 'errors.notFound');
    }
    // Και η αξιοπιστία 30 ημερών κάθε σημείου (π.χ. ποιος από τους δύο ανελκυστήρες χαλάει λιγότερο).
    const up = await uptimeMany(rows.map((x) => x.id));
    const floors = [];
    for (const row of rows) {
      const p = { ...publicPlace(row), reliability: up.get(row.id) ?? null };
      const key = p.floor ? p.floor.level : null;
      let f = floors.find((x) => x.level === key);
      if (!f) floors.push((f = { level: key, name: p.floor?.name ?? null, places: [] }));
      f.places.push(p);
    }
    res.json({ floors, building: rows[0] ? publicPlace(rows[0]).building : null, institution: rows[0] ? publicPlace(rows[0]).institution : null });
  }),
);

// GET /api/places?institution=&building=&q=&status=open|all&category=&level=1,2&sort=newest|oldest
r.get(
  '/places',
  ah(async (req, res) => {
    // Μόνο τα σημεία του δημόσιου καταλόγου (τα παλιά ανοίγουν μόνο από το QR τους).
    const where = ['active', 'listed'];
    const vals = [];
    const add = (sql, v) => {
      vals.push(v);
      where.push(sql.replace('$?', `$${vals.length}`));
    };
    const { institution, building, q, status = 'all', category, level, sort = 'newest' } = req.query;
    if (institution) add('institution_slug = $?', String(institution));
    if (building) add('building_slug = $?', String(building));
    if (category && CATEGORIES.includes(String(category))) add('category = $?', String(category));
    if (status === 'open') where.push('level > 0');
    if (level) {
      const lv = String(level)
        .split(',')
        .map(Number)
        .filter((n) => [0, 1, 2, 3].includes(n));
      if (lv.length) add('level = ANY($?::smallint[])', lv);
    }
    if (q && String(q).trim()) {
      for (const word of String(q).trim().slice(0, 80).split(/\s+/).slice(0, 5)) {
        add("search_text LIKE '%' || norm_text($?) || '%'", word);
      }
    }
    const order =
      status === 'open'
        ? `opened_at ${sort === 'oldest' ? 'ASC' : 'DESC'} NULLS LAST`
        : 'institution_short_el, building_el, floor_level NULLS LAST, name_el';
    const { rows } = await pool.query(
      `SELECT * FROM v_place_status WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 300`,
      vals,
    );
    res.json(rows.map(publicPlace));
  }),
);

// GET /api/places/:code → σελίδα σημείου.
r.get(
  '/places/:code',
  ah(async (req, res) => {
    const code = String(req.params.code).toUpperCase();
    const { rows } = await pool.query('SELECT * FROM v_place_status WHERE code = $1', [code]);
    if (!rows[0] || !rows[0].active) throw new HttpError(404, 'errors.unknownPlace');
    const place = publicPlace(rows[0]);

    const [history, mine, recent, reliability] = await Promise.all([
      // Ιστορικό = η πορεία του τρέχοντος (ή του τελευταίου) προβλήματος, ΟΛΗ, από την πρώτη αναφορά.
      // Οι εσωτερικοί έλεγχοι (review) δεν είναι δημόσιοι.
      pool.query(
        `SELECT e.at, e.kind, e.status, e.note FROM incident_events e
         WHERE e.incident_id = (SELECT id FROM incidents WHERE place_id = $1 ORDER BY (closed_at IS NULL) DESC, opened_at DESC LIMIT 1)
           AND e.kind <> 'review'
         ORDER BY e.at, e.id LIMIT 200`,
        [rows[0].id],
      ),
      place.incident
        ? pool.query(
            `SELECT kind FROM reports WHERE incident_id = $1 AND device_hash = $2 AND review_status <> 'rejected'`,
            [place.incident.id, req.deviceHash],
          )
        : { rows: [] },
      place.incident
        ? { rows: [] }
        : pool.query(
            `SELECT official_status, closed_at, category FROM incidents
             WHERE place_id = $1 AND closed_reason IN ('resolved','not_found')
               AND closed_at > now() - make_interval(days => $2)
             ORDER BY closed_at DESC LIMIT 1`,
            [rows[0].id, REOPEN_WINDOW_DAYS],
          ),
      reliabilityOf(rows[0].id),
    ]);

    res.json({
      ...place,
      history: groupEvents(history.rows.map(publicEvent)),
      you: {
        reported: mine.rows.some((m) => m.kind !== 'works'),
        confirmedWorks: mine.rows.some((m) => m.kind === 'works'),
      },
      reliability,
      recentlyClosed: recent.rows[0]
        ? { status: recent.rows[0].official_status, at: recent.rows[0].closed_at, category: recent.rows[0].category }
        : null,
    });
  }),
);

// GET /api/index → Δείκτης Ανταπόκρισης.
r.get(
  '/index',
  ah(async (req, res) => {
    const { rows } = await pool.query('SELECT * FROM v_response_index ORDER BY short_el');
    const map = (x) => ({
      slug: x.slug,
      short: { el: x.short_el, en: x.short_en },
      name: { el: x.name_el, en: x.name_en },
      places: x.places,
      openIncidents: x.open_incidents,
      incidents90d: x.incidents_90d,
      medianFirstResponseMin: x.median_first_response_min,
      pctNoResponse: x.pct_no_response,
      medianResolutionH: x.median_resolution_h,
      pctWithin72h: x.pct_within_72h,
      reopens: x.reopens,
    });
    res.json({
      demo: config.demoMode,
      rows: rows.filter((x) => x.active && !x.left_at).map(map),
      departed: rows.filter((x) => !x.active || x.left_at).map((x) => ({ ...map(x), leftAt: x.left_at })),
    });
  }),
);

export default r;
