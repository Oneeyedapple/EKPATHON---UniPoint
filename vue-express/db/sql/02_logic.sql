-- =====================================================================
-- 02_logic.sql · Κανόνες που ζουν στη βάση (μία πηγή αλήθειας):
--   community_level(), norm_text(), refresh_incident_counts(),
--   expire_stale_incidents(), prune_private_data(), ζωντανές ειδοποιήσεις
--   (LISTEN/NOTIFY → SSE στο backend), views για σημεία και Δείκτη.
-- Ξανατρέχει χωρίς σφάλμα (CREATE OR REPLACE).
-- =====================================================================

-- Επίπεδο κοινότητας (ίδιος κανόνας με το shared/status.js).
CREATE OR REPLACE FUNCTION community_level(is_open BOOLEAN, reporters INTEGER, status TEXT)
RETURNS SMALLINT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN NOT coalesce(is_open, false)               THEN 0
    WHEN status IN ('tech_confirmed','in_progress') THEN 3
    WHEN coalesce(reporters, 0) >= 2                THEN 2
    ELSE 1
  END::smallint
$$;

-- Κείμενο για αναζήτηση: πεζά, χωρίς τόνους/διαλυτικά (ελληνικά), χωρίς διπλά κενά.
CREATE OR REPLACE FUNCTION norm_text(t TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(
           translate(lower(coalesce(t, '')),
                     'άέήίόύώϊϋΐΰς',
                     'αεηιουωιυιυσ'),
           '\s+', ' ', 'g')
$$;

-- Ξαναμετρά αναφέροντες/αναφορές ενός συμβάντος από τις εγκεκριμένες αναφορές.
CREATE OR REPLACE FUNCTION refresh_incident_counts(p_incident UUID)
RETURNS VOID LANGUAGE sql AS $$
  UPDATE incidents i SET
    reporters      = c.reporters,
    reports_count  = c.reports,
    works_count    = c.works,
    first_report_at = coalesce(c.first_at, i.first_report_at),
    last_report_at  = coalesce(c.last_at, i.last_report_at)
  FROM (
    SELECT
      count(DISTINCT device_hash) FILTER (WHERE kind IN ('new','still_broken')) AS reporters,
      count(*) FILTER (WHERE kind IN ('new','still_broken'))                    AS reports,
      count(*) FILTER (WHERE kind = 'works')                                    AS works,
      min(created_at) FILTER (WHERE kind IN ('new','still_broken'))             AS first_at,
      max(created_at) FILTER (WHERE kind IN ('new','still_broken'))             AS last_at
    FROM reports
    WHERE incident_id = p_incident AND review_status IN ('ok','approved')
  ) c
  WHERE i.id = p_incident
$$;

-- Ένα συμβάν με μία μόνο αναφορά, χωρίς επιβεβαίωση, γυρίζει σε πράσινο
-- αν δεν έρθει άλλη αναφορά για p_hours ώρες. Η αναφορά μένει στο ιστορικό.
CREATE OR REPLACE FUNCTION expire_stale_incidents(p_hours INTEGER DEFAULT 72)
RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE n INTEGER;
BEGIN
  WITH stale AS (
    UPDATE incidents SET closed_at = now(), closed_reason = 'expired'
    WHERE closed_at IS NULL
      AND reporters <= 1
      AND confirmed_at IS NULL
      AND official_status IN ('new','received','seen')
      AND last_report_at < now() - make_interval(hours => p_hours)
    RETURNING id, institution_id
  ), ev AS (
    INSERT INTO incident_events (incident_id, institution_id, kind, actor_type, note)
    SELECT id, institution_id, 'expired', 'system', p_hours || 'h' FROM stale
    RETURNING 1
  )
  SELECT count(*) INTO n FROM ev;
  RETURN n;
END $$;

-- Ιδιωτικά δεδομένα: hash IP μετά από 30 ημέρες, ληγμένα tokens και sessions.
CREATE OR REPLACE FUNCTION prune_private_data()
RETURNS TABLE (what TEXT, n BIGINT) LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY WITH d AS (DELETE FROM abuse_events WHERE at < now() - interval '30 days' RETURNING 1)
    SELECT 'abuse_events'::text, count(*) FROM d;
  RETURN QUERY WITH u AS (UPDATE reports SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < now() - interval '30 days' RETURNING 1)
    SELECT 'reports.ip_hash'::text, count(*) FROM u;
  RETURN QUERY WITH u AS (UPDATE qr_reports SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < now() - interval '30 days' RETURNING 1)
    SELECT 'qr_reports.ip_hash'::text, count(*) FROM u;
  RETURN QUERY WITH d AS (DELETE FROM action_tokens WHERE expires_at < now() - interval '1 day' RETURNING 1)
    SELECT 'action_tokens'::text, count(*) FROM d;
  RETURN QUERY WITH d AS (DELETE FROM staff_sessions WHERE expires_at < now() RETURNING 1)
    SELECT 'staff_sessions'::text, count(*) FROM d;
END $$;

-- ---------- Ζωντανές ενημερώσεις ----------
-- Κάθε αλλαγή σε συμβάν στέλνει NOTIFY· το backend (LISTEN) τη μεταδίδει με SSE.

CREATE OR REPLACE FUNCTION notify_incident_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  kind TEXT := CASE
    WHEN TG_OP = 'INSERT' THEN 'new'
    WHEN NEW.closed_at IS NOT NULL AND OLD.closed_at IS NULL THEN 'closed'
    WHEN NEW.closed_at IS NULL AND OLD.closed_at IS NOT NULL THEN 'reopened'
    WHEN NEW.official_status IS DISTINCT FROM OLD.official_status THEN 'status'
    WHEN NEW.reporters IS DISTINCT FROM OLD.reporters THEN 'report'
    ELSE 'update'
  END;
BEGIN
  PERFORM pg_notify('unipoint_events',
    json_build_object('t', 'place', 'placeId', NEW.place_id, 'incidentId', NEW.id,
                      'institutionId', NEW.institution_id, 'change', kind)::text);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS incidents_notify ON incidents;
CREATE TRIGGER incidents_notify
  AFTER INSERT OR UPDATE ON incidents
  FOR EACH ROW EXECUTE FUNCTION notify_incident_change();

CREATE OR REPLACE FUNCTION notify_ops_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('unipoint_events', json_build_object('t', TG_ARGV[0])::text);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS qr_reports_notify ON qr_reports;
CREATE TRIGGER qr_reports_notify AFTER INSERT OR UPDATE ON qr_reports
  FOR EACH ROW EXECUTE FUNCTION notify_ops_change('qr');

DROP TRIGGER IF EXISTS outbound_emails_notify ON outbound_emails;
CREATE TRIGGER outbound_emails_notify AFTER INSERT ON outbound_emails
  FOR EACH ROW EXECUTE FUNCTION notify_ops_change('inbox');

-- ---------- Views ----------

-- Κάθε σημείο με την τρέχουσα κατάσταση (ανοιχτό συμβάν, αν υπάρχει).
CREATE OR REPLACE VIEW v_place_status AS
SELECT
  p.id, p.code, p.type, p.name_el, p.name_en, p.qr_status, p.active,
  coalesce(p.lat, b.lat) AS lat, coalesce(p.lng, b.lng) AS lng,
  b.id AS building_id, b.slug AS building_slug, b.name_el AS building_el, b.name_en AS building_en,
  b.dept_el, b.dept_en,
  coalesce(b.porter_phone, i.porter_phone) AS porter_phone,
  f.id AS floor_id, f.level AS floor_level, f.name_el AS floor_el, f.name_en AS floor_en,
  i.id AS institution_id, i.slug AS institution_slug, i.short_el AS institution_short_el,
  i.short_en AS institution_short_en, i.name_el AS institution_el, i.name_en AS institution_en,
  i.active AS institution_active, i.left_at AS institution_left_at,
  inc.id AS incident_id, inc.category, inc.official_status, inc.opened_at, inc.first_report_at,
  inc.last_report_at, inc.sent_at, inc.confirmed_at, inc.reporters, inc.reports_count,
  inc.public_note, inc.eta,
  community_level(inc.id IS NOT NULL, inc.reporters, inc.official_status) AS level,
  norm_text(p.code || ' ' || p.name_el || ' ' || p.name_en || ' ' || b.name_el || ' ' || b.name_en
            || ' ' || coalesce(b.dept_el, '') || ' ' || i.short_el || ' ' || i.short_en) AS search_text
FROM places p
JOIN buildings b     ON b.id = p.building_id
JOIN institutions i  ON i.id = b.institution_id
LEFT JOIN floors f   ON f.id = p.floor_id
LEFT JOIN incidents inc ON inc.place_id = p.id AND inc.closed_at IS NULL;

-- Δείκτης Ανταπόκρισης ανά ίδρυμα, για συμβάντα των τελευταίων 90 ημερών.
-- Χρόνοι σε ημερολογιακές ώρες, από τη στιγμή που το συμβάν στάλθηκε στο ίδρυμα.
CREATE OR REPLACE VIEW v_response_index AS
WITH inc AS (
  SELECT i.*, coalesce(i.sent_at, i.opened_at) AS start_at
  FROM incidents i
  WHERE i.opened_at > now() - interval '90 days'
    AND coalesce(i.closed_reason, '') <> 'rejected'
)
SELECT
  ins.id AS institution_id, ins.slug, ins.short_el, ins.short_en, ins.name_el, ins.name_en,
  ins.active, ins.left_at,
  (SELECT count(*) FROM places p JOIN buildings b ON b.id = p.building_id
    WHERE b.institution_id = ins.id AND p.active)                              AS places,
  count(inc.id) FILTER (WHERE inc.closed_at IS NULL)                           AS open_incidents,
  count(inc.id)                                                                AS incidents_90d,
  round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM inc.first_response_at - inc.start_at) / 60)
         FILTER (WHERE inc.first_response_at IS NOT NULL))::numeric, 0)        AS median_first_response_min,
  round(100.0 * count(inc.id) FILTER (WHERE inc.first_response_at IS NULL AND inc.sent_at IS NOT NULL
                                        AND coalesce(inc.closed_reason, '') <> 'expired')
        / nullif(count(inc.id) FILTER (WHERE inc.sent_at IS NOT NULL), 0), 0)  AS pct_no_response,
  round((percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM inc.resolved_at - inc.opened_at) / 3600)
         FILTER (WHERE inc.resolved_at IS NOT NULL))::numeric, 1)              AS median_resolution_h,
  round(100.0 * count(inc.id) FILTER (WHERE inc.resolved_at IS NOT NULL
                                        AND inc.resolved_at - inc.opened_at <= interval '72 hours')
        / nullif(count(inc.id) FILTER (WHERE inc.resolved_at IS NOT NULL
                                         OR (inc.closed_at IS NULL AND inc.opened_at < now() - interval '72 hours')), 0), 0)
                                                                               AS pct_within_72h,
  coalesce(sum(inc.reopen_count), 0)                                           AS reopens
FROM institutions ins
LEFT JOIN inc ON inc.institution_id = ins.id
GROUP BY ins.id;
