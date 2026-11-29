-- 05: «Ακολουθήστε ένα σημείο». Ειδοποιήσεις με email (διπλή επιβεβαίωση) ή web push, χωρίς λογαριασμό.
--   place_follows : μία εγγραφή ανά (σημείο, email) ή (σημείο, συσκευή push).
--   follow_alerts : ουρά ειδοποιήσεων· γεμίζει από trigger στα incidents, αδειάζει από το backend.
-- Ελάχιστα δεδομένα: το email χρησιμοποιείται μόνο γι' αυτό, σβήνεται με τη διακοπή,
-- οι ανεπιβεβαίωτες εγγραφές σβήνονται σε 48 ώρες και όλες λήγουν σε 12 μήνες.

CREATE TABLE IF NOT EXISTS place_follows (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id       UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  channel        TEXT NOT NULL CHECK (channel IN ('email','push')),
  -- until_fixed: μόνο για το τρέχον πρόβλημα, σταματά μόλις λειτουργήσει ξανά. all: κάθε αλλαγή.
  mode           TEXT NOT NULL DEFAULT 'all' CHECK (mode IN ('until_fixed','all')),
  email          TEXT CHECK (email IS NULL OR char_length(email) <= 254),
  push_endpoint  TEXT CHECK (push_endpoint IS NULL OR char_length(push_endpoint) <= 1000),
  push_p256dh    TEXT,
  push_auth      TEXT,
  lang           TEXT NOT NULL DEFAULT 'el' CHECK (lang IN ('el','en')),
  device_hash    TEXT NOT NULL,
  confirmed_at   TIMESTAMPTZ,                       -- email: μετά τον σύνδεσμο· push: αμέσως
  confirm_sent_at TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at     TIMESTAMPTZ NOT NULL DEFAULT now() + interval '12 months',
  last_sent_at   TIMESTAMPTZ,
  CHECK ((channel = 'email') = (email IS NOT NULL)),
  CHECK ((channel = 'push') = (push_endpoint IS NOT NULL AND push_p256dh IS NOT NULL AND push_auth IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS place_follows_email_uq ON place_follows (place_id, lower(email)) WHERE channel = 'email';
CREATE UNIQUE INDEX IF NOT EXISTS place_follows_push_uq ON place_follows (place_id, push_endpoint) WHERE channel = 'push';
CREATE INDEX IF NOT EXISTS place_follows_place_idx ON place_follows (place_id) WHERE confirmed_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS follow_alerts (
  id           BIGSERIAL PRIMARY KEY,
  follow_id    UUID NOT NULL REFERENCES place_follows(id) ON DELETE CASCADE,
  incident_id  UUID REFERENCES incidents(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL CHECK (kind IN ('opened','status','resolved','closed','reopened')),
  status       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at      TIMESTAMPTZ,
  skipped      BOOLEAN NOT NULL DEFAULT false,      -- συγχωνεύτηκε σε νεότερη ή ξεπέρασε το όριο
  attempts     SMALLINT NOT NULL DEFAULT 0,
  last_error   TEXT
);
CREATE INDEX IF NOT EXISTS follow_alerts_pending_idx ON follow_alerts (follow_id, created_at) WHERE sent_at IS NULL;

-- Νέα είδη στα υπάρχοντα CHECK.
ALTER TABLE outbound_emails DROP CONSTRAINT IF EXISTS outbound_emails_kind_check;
ALTER TABLE outbound_emails ADD CONSTRAINT outbound_emails_kind_check
  CHECK (kind IN ('digest','qr_digest','test','invite','alert','follow_confirm','follow'));
ALTER TABLE abuse_events DROP CONSTRAINT IF EXISTS abuse_events_kind_check;
ALTER TABLE abuse_events ADD CONSTRAINT abuse_events_kind_check
  CHECK (kind IN ('new_incident','report','qr','honeypot','challenge_failed','spike','login_failed','follow'));

-- Ποιες αλλαγές ενός συμβάντος αξίζουν ειδοποίηση. Όχι το «Ελήφθη» (αυτόματο) ούτε η απόρριψη ως ψεύτικο.
CREATE OR REPLACE FUNCTION enqueue_follow_alerts()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  k TEXT := NULL;
  st TEXT := NULL;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.closed_at IS NOT NULL AND OLD.closed_at IS NULL THEN
      k := CASE NEW.closed_reason WHEN 'resolved' THEN 'resolved' WHEN 'rejected' THEN NULL ELSE 'closed' END;
      st := NEW.closed_reason;
    ELSIF NEW.closed_at IS NULL AND OLD.closed_at IS NOT NULL THEN
      k := 'reopened';
    ELSIF NEW.closed_at IS NULL AND OLD.reporters = 0 AND NEW.reporters >= 1 THEN
      k := 'opened';                                -- η πρώτη εγκεκριμένη αναφορά: το πρόβλημα γίνεται ορατό
    ELSIF NEW.closed_at IS NULL AND NEW.official_status IS DISTINCT FROM OLD.official_status
          AND NEW.official_status IN ('seen','under_review','tech_confirmed','in_progress') THEN
      k := 'status';
      st := NEW.official_status;
    END IF;
  END IF;
  IF k IS NULL THEN RETURN NEW; END IF;

  INSERT INTO follow_alerts (follow_id, incident_id, kind, status)
  SELECT f.id, NEW.id, k, st FROM place_follows f
  WHERE f.place_id = NEW.place_id AND f.confirmed_at IS NOT NULL AND f.expires_at > now()
    -- «μόνο μέχρι να λειτουργήσει»: δεν ενδιαφέρει ένα νέο, άλλο πρόβλημα.
    AND NOT (f.mode = 'until_fixed' AND k = 'opened');
  IF FOUND THEN
    PERFORM pg_notify('unipoint_events', json_build_object('t', 'follow')::text);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS incidents_follow_alerts ON incidents;
CREATE TRIGGER incidents_follow_alerts
  AFTER UPDATE ON incidents
  FOR EACH ROW EXECUTE FUNCTION enqueue_follow_alerts();

-- Ο νυχτερινός καθαρισμός τώρα σβήνει και τις ανεπιβεβαίωτες/ληγμένες εγγραφές και τις παλιές ειδοποιήσεις.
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
  RETURN QUERY WITH d AS (DELETE FROM place_follows
                          WHERE expires_at < now()
                             OR (confirmed_at IS NULL AND created_at < now() - interval '48 hours') RETURNING 1)
    SELECT 'place_follows'::text, count(*) FROM d;
  RETURN QUERY WITH d AS (DELETE FROM follow_alerts WHERE sent_at < now() - interval '30 days' RETURNING 1)
    SELECT 'follow_alerts'::text, count(*) FROM d;
END $$;
