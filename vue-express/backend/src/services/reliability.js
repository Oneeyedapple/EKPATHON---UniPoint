// Αξιοπιστία ενός σημείου: πόσο συχνά και για πόσο έχει πρόβλημα, από το ιστορικό των συμβάντων.
//
// Τι μετράει ως «χρόνος με πρόβλημα»: από την πρώτη εγκεκριμένη αναφορά ως το κλείσιμο (ή ως τώρα).
//   · Μετράνε: ανοιχτά, «Αποκαταστάθηκε», και όσα έκλεισαν μόνα τους χωρίς νέες αναφορές.
//   · ΔΕΝ μετράνε: «Δεν διαπιστώθηκε» και «Απορρίφθηκε» (το ίδρυμα έλεγξε και δεν βρήκε πρόβλημα).
// Παράθυρο: οι τελευταίες 30 ημέρες, ή από τότε που μπήκε το σημείο, αν είναι πιο πρόσφατο.
// Κάτω από 7 ημέρες παρακολούθησης δεν δείχνουμε ποσοστό (λίγα δεδομένα θα παραπλανούσαν).
import { pool } from '../db.js';

export const WINDOW_DAYS = 30;
export const MIN_DAYS = 7;
const COUNTED = `i.reporters >= 1 AND coalesce(i.closed_reason, '') NOT IN ('not_found', 'rejected')`;

const ivCte = `
  p AS (SELECT id, greatest(created_at, now() - make_interval(days => $2)) AS since FROM places WHERE id = ANY($1::uuid[])),
  iv AS (
    SELECT i.place_id, greatest(coalesce(i.first_report_at, i.opened_at), p.since) AS s, coalesce(i.closed_at, now()) AS e
    FROM incidents i JOIN p ON p.id = i.place_id
    WHERE ${COUNTED} AND coalesce(i.closed_at, now()) > p.since
  )`;

/** Σύνοψη για πολλά σημεία (λίστες κτιρίων). Map: placeId → { uptimePct|null, trackedDays } */
export async function uptimeMany(placeIds, client = pool) {
  if (!placeIds.length) return new Map();
  const { rows } = await client.query(
    `WITH ${ivCte}
     SELECT p.id, extract(epoch FROM now() - p.since)::float AS total_s,
            coalesce((SELECT sum(extract(epoch FROM iv.e - iv.s)) FROM iv WHERE iv.place_id = p.id AND iv.e > iv.s), 0)::float AS down_s
     FROM p`,
    [placeIds, WINDOW_DAYS],
  );
  return new Map(rows.map((r) => [r.id, summarize(r.total_s, r.down_s)]));
}

function summarize(totalS, downS) {
  const trackedDays = Math.floor(totalS / 86400);
  if (trackedDays < MIN_DAYS) return { uptimePct: null, trackedDays };
  // Στρογγυλοποίηση προς τα κάτω: «100%» μόνο όταν πραγματικά δεν υπήρξε κανένα πρόβλημα.
  const pct = downS <= 0 ? 100 : Math.min(99, Math.floor((1 - downS / totalS) * 100));
  return { uptimePct: pct, trackedDays };
}

/** Πλήρης εικόνα για τη σελίδα σημείου. */
export async function reliabilityOf(placeId, client = pool) {
  const [sum, days, stats] = await Promise.all([
    client.query(
      `WITH ${ivCte}
       SELECT p.since, extract(epoch FROM now() - p.since)::float AS total_s,
              coalesce((SELECT sum(extract(epoch FROM iv.e - iv.s)) FROM iv WHERE iv.e > iv.s), 0)::float AS down_s
       FROM p`,
      [[placeId], WINDOW_DAYS],
    ),
    // Ημέρα προς ημέρα (ώρα Αθήνας): πόσες ώρες με πρόβλημα κάθε μέρα.
    client.query(
      `WITH ${ivCte},
       days AS (
         SELECT d::date AS day,
                (d::timestamp AT TIME ZONE 'Europe/Athens') AS ds,
                ((d + interval '1 day')::timestamp AT TIME ZONE 'Europe/Athens') AS de
         FROM generate_series((now() AT TIME ZONE 'Europe/Athens')::date - ($2::int - 1),
                              (now() AT TIME ZONE 'Europe/Athens')::date, interval '1 day') d
       )
       SELECT to_char(days.day, 'YYYY-MM-DD') AS day, (days.de <= (SELECT since FROM p)) AS before_tracking,
              -- FILTER: χωρίς συμβάν η least()/greatest() αγνοούν τα NULL και θα έδιναν ολόκληρη μέρα.
              coalesce(sum(extract(epoch FROM least(iv.e, days.de) - greatest(iv.s, days.ds))) FILTER (WHERE iv.s IS NOT NULL), 0)::float AS down_s
       FROM days LEFT JOIN iv ON iv.s < days.de AND iv.e > days.ds
       GROUP BY days.day, days.ds, days.de ORDER BY days.day`,
      [[placeId], WINDOW_DAYS],
    ),
    client.query(
      `SELECT
         (SELECT count(*) FROM incidents i WHERE i.place_id = $1 AND ${COUNTED}
            AND coalesce(i.first_report_at, i.opened_at) > now() - interval '90 days')::int AS problems_90d,
         (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM i.resolved_at - coalesce(i.first_report_at, i.opened_at)) / 3600)
            FROM incidents i WHERE i.place_id = $1 AND i.closed_reason = 'resolved' AND i.resolved_at > now() - interval '90 days')::float AS median_fix_h,
         (SELECT max(coalesce(i.first_report_at, i.opened_at)) FROM incidents i WHERE i.place_id = $1 AND ${COUNTED}) AS last_problem_at,
         (SELECT max(created_at) FROM reports WHERE place_id = $1 AND kind = 'works' AND review_status <> 'rejected') AS last_works_at`,
      [placeId],
    ),
  ]);
  const s = sum.rows[0];
  const st = stats.rows[0];
  return {
    windowDays: WINDOW_DAYS,
    since: s.since,
    ...summarize(s.total_s, s.down_s),
    days: days.rows.map((d) => ({
      day: d.day,
      // none: πριν μπει το σημείο · ok: καμία αναφορά · problem: ώρες με πρόβλημα (στρογγυλές, τουλάχιστον 1)
      state: d.before_tracking ? 'none' : d.down_s > 0 ? 'problem' : 'ok',
      hours: d.down_s > 0 ? Math.max(1, Math.round(d.down_s / 3600)) : 0,
    })),
    problems90d: st.problems_90d,
    medianFixHours: st.median_fix_h,
    lastProblemAt: st.last_problem_at,
    lastWorksAt: st.last_works_at,
  };
}
