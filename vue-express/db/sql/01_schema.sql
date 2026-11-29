-- =====================================================================
-- 01_schema.sql · Πίνακες του UniPoint
-- Κανόνες (όπως στην Ανάσα):
--   · Ώρες TIMESTAMPTZ σε UTC· μετατροπή σε Europe/Athens μόνο στην εμφάνιση.
--   · Τιμές λίστας με CHECK (… IN (…)), όχι ENUM: αλλάζουν εύκολα.
--   · Αρχείο που μπήκε στο main δεν αλλάζει· οι αλλαγές πάνε σε νέο αρχείο.
-- =====================================================================

-- ---------- Κατάλογος ----------

CREATE TABLE IF NOT EXISTS institutions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,40}$'),
  short_el      TEXT NOT NULL,
  short_en      TEXT NOT NULL,
  name_el       TEXT NOT NULL,
  name_en       TEXT NOT NULL,
  porter_phone  TEXT,
  lat           DOUBLE PRECISION,
  lng           DOUBLE PRECISION,
  active        BOOLEAN NOT NULL DEFAULT true,
  left_at       TIMESTAMPTZ,                       -- «Αποχώρησε στις…»
  work_start    SMALLINT NOT NULL DEFAULT 8  CHECK (work_start BETWEEN 0 AND 23),
  work_end      SMALLINT NOT NULL DEFAULT 16 CHECK (work_end BETWEEN 1 AND 24),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buildings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id  UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  slug            TEXT NOT NULL CHECK (slug ~ '^[a-z0-9-]{2,60}$'),
  name_el         TEXT NOT NULL,
  name_en         TEXT NOT NULL,
  dept_el         TEXT,                              -- π.χ. «Τμ. Πληροφορικής»
  dept_en         TEXT,
  porter_phone    TEXT,
  lat             DOUBLE PRECISION,
  lng             DOUBLE PRECISION,
  UNIQUE (institution_id, slug)
);

CREATE TABLE IF NOT EXISTS floors (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id  UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  level        SMALLINT NOT NULL,                    -- 0 = ισόγειο, -1 = υπόγειο
  name_el      TEXT NOT NULL,
  name_en      TEXT NOT NULL,
  UNIQUE (building_id, level)
);

CREATE TABLE IF NOT EXISTS places (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code         TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{3,40}$'),
  building_id  UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  floor_id     UUID REFERENCES floors(id) ON DELETE SET NULL,
  type         TEXT NOT NULL CHECK (type IN ('elevator','stairlift','ramp','toilet','room','escalator','entrance')),
  name_el      TEXT NOT NULL,
  name_en      TEXT NOT NULL,
  lat          DOUBLE PRECISION,
  lng          DOUBLE PRECISION,
  qr_status    TEXT NOT NULL DEFAULT 'ok' CHECK (qr_status IN ('ok','reported','scheduled','replaced')),
  active       BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS places_building_idx ON places (building_id);
-- Αναζήτηση χωρίς τόνους και κεφαλαία γίνεται στο backend με unaccent-όμοια συνάρτηση (03).

-- ---------- Συμβάντα και αναφορές ----------

CREATE TABLE IF NOT EXISTS incidents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id           UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  institution_id     UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE, -- για το RLS
  category           TEXT NOT NULL CHECK (category IN ('elevator','stairlift','ramp','toilet','room','escalator','other')),
  official_status    TEXT NOT NULL DEFAULT 'new'
                     CHECK (official_status IN ('new','received','seen','under_review','tech_confirmed',
                                                'in_progress','resolved','not_found','recheck_requested')),
  opened_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at          TIMESTAMPTZ,
  closed_reason      TEXT CHECK (closed_reason IN ('resolved','not_found','expired','rejected')),
  first_report_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_report_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at            TIMESTAMPTZ,                  -- πρώτη φορά στη σύνοψη
  first_response_at  TIMESTAMPTZ,                  -- πρώτη ενέργεια του ιδρύματος
  confirmed_at       TIMESTAMPTZ,                  -- επίσημη επιβεβαίωση (επίπεδο 3)
  resolved_at        TIMESTAMPTZ,
  reporters          INTEGER NOT NULL DEFAULT 0,   -- διαφορετικές συσκευές (εγκεκριμένες αναφορές)
  reports_count      INTEGER NOT NULL DEFAULT 0,
  works_count        INTEGER NOT NULL DEFAULT 0,   -- «Λειτουργεί κανονικά»
  reopen_count       INTEGER NOT NULL DEFAULT 0,
  public_note        TEXT,
  eta                DATE,
  CHECK ((closed_at IS NULL) = (closed_reason IS NULL))
);
-- Ένα ανοιχτό συμβάν ανά σημείο.
CREATE UNIQUE INDEX IF NOT EXISTS incidents_one_open_per_place ON incidents (place_id) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS incidents_inst_idx ON incidents (institution_id, closed_at);
CREATE INDEX IF NOT EXISTS incidents_place_idx ON incidents (place_id, opened_at DESC);

CREATE TABLE IF NOT EXISTS reports (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id      UUID REFERENCES incidents(id) ON DELETE CASCADE,
  place_id         UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  institution_id   UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  kind             TEXT NOT NULL CHECK (kind IN ('new','still_broken','works')),
  category         TEXT CHECK (category IN ('elevator','stairlift','ramp','toilet','room','escalator','other')),
  details          TEXT[] NOT NULL DEFAULT '{}',
  text             TEXT NOT NULL DEFAULT '' CHECK (char_length(text) <= 500),
  device_hash      TEXT NOT NULL,                  -- HMAC του ανώνυμου cookie αναφοράς
  ip_hash          TEXT,                           -- HMAC της IP· σβήνεται μετά από 30 ημέρες
  idempotency_key  UUID NOT NULL UNIQUE,
  review_status    TEXT NOT NULL DEFAULT 'ok' CHECK (review_status IN ('ok','pending','approved','rejected')),
  review_reason    TEXT CHECK (review_reason IN ('honeypot','spike','challenge_failed','rate_limit','manual')),
  reviewed_by      UUID,
  reviewed_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reports_incident_idx ON reports (incident_id, created_at);
CREATE INDEX IF NOT EXISTS reports_review_idx ON reports (review_status) WHERE review_status = 'pending';
CREATE INDEX IF NOT EXISTS reports_device_idx ON reports (device_hash, incident_id);

-- Ιστορικό συμβάντος. Κάθε αλλαγή καταγράφεται.
CREATE TABLE IF NOT EXISTS incident_events (
  id              BIGSERIAL PRIMARY KEY,
  incident_id     UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  institution_id  UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind            TEXT NOT NULL CHECK (kind IN ('report','confirm','works','sent','status','note','eta','reopen','expired','review')),
  status          TEXT,                            -- νέα επίσημη κατάσταση (για kind = status)
  actor_type      TEXT NOT NULL CHECK (actor_type IN ('public','staff','email','system','ops')),
  actor_id        UUID,
  actor_role      TEXT,
  note            TEXT
);
CREATE INDEX IF NOT EXISTS incident_events_inc_idx ON incident_events (incident_id, at);

-- Ό,τι περιμένει να μπει στην επόμενη σύνοψη.
CREATE TABLE IF NOT EXISTS notification_outbox (
  id              BIGSERIAL PRIMARY KEY,
  incident_id     UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  institution_id  UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  report_id       UUID REFERENCES reports(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at         TIMESTAMPTZ,
  attempts        SMALLINT NOT NULL DEFAULT 0,
  last_error      TEXT,
  digest_run_id   BIGINT
);
CREATE INDEX IF NOT EXISTS outbox_pending_idx ON notification_outbox (institution_id) WHERE sent_at IS NULL;

-- ---------- QR ----------

CREATE TABLE IF NOT EXISTS qr_reports (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id         UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  problem          TEXT NOT NULL CHECK (problem IN ('missing','damaged','unscannable','tampered')),
  text             TEXT NOT NULL DEFAULT '' CHECK (char_length(text) <= 500),
  device_hash      TEXT NOT NULL,
  ip_hash          TEXT,
  idempotency_key  UUID NOT NULL UNIQUE,
  status           TEXT NOT NULL DEFAULT 'reported' CHECK (status IN ('reported','scheduled','replaced','rejected')),
  assignee         TEXT,
  sent_at          TIMESTAMPTZ,
  resolved_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS qr_reports_open_idx ON qr_reports (place_id) WHERE status IN ('reported','scheduled');

-- ---------- Προσωπικό ----------

CREATE TABLE IF NOT EXISTS staff_users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT NOT NULL,
  name            TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('typa','mopro','inst_admin','ops')),
  institution_id  UUID REFERENCES institutions(id) ON DELETE CASCADE,
  password_hash   TEXT,                            -- scrypt· NULL μέχρι να ορίσει κωδικό από την πρόσκληση
  totp_secret     TEXT,                            -- base32· NULL μέχρι την ενεργοποίηση MFA
  totp_enabled    BOOLEAN NOT NULL DEFAULT false,
  totp_last_step  BIGINT,                          -- ο ίδιος κωδικός δεν ξαναδουλεύει
  active          BOOLEAN NOT NULL DEFAULT true,
  invite_hash     TEXT,
  invite_expires  TIMESTAMPTZ,
  failed_logins   SMALLINT NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((role = 'ops') = (institution_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_users_email_idx ON staff_users (lower(email));

CREATE TABLE IF NOT EXISTS staff_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash  TEXT NOT NULL UNIQUE,
  user_id     UUID NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  mfa_ok      BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,
  user_agent  TEXT
);
CREATE INDEX IF NOT EXISTS staff_sessions_user_idx ON staff_sessions (user_id);

-- Δρομολόγηση ανά κατηγορία: ποιοι παίρνουν τη σύνοψη.
CREATE TABLE IF NOT EXISTS routing_rules (
  institution_id  UUID NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  category        TEXT NOT NULL CHECK (category IN ('elevator','stairlift','ramp','toilet','room','escalator','other')),
  to_emails       TEXT[] NOT NULL DEFAULT '{}',
  cc_emails       TEXT[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (institution_id, category)
);

-- Σύνδεσμοι ενεργειών του email. Αποθηκεύεται μόνο το hash του token.
CREATE TABLE IF NOT EXISTS action_tokens (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   TEXT NOT NULL UNIQUE,
  incident_id  UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  action       TEXT NOT NULL CHECK (action IN ('seen','in_progress','resolved','open')),
  recipient    TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ NOT NULL,
  used_at      TIMESTAMPTZ
);

-- ---------- Anti-spam, εργασίες, demo ----------

-- Όρια ρυθμού στην Postgres (καμία άλλη υπηρεσία).
CREATE TABLE IF NOT EXISTS abuse_events (
  id           BIGSERIAL PRIMARY KEY,
  at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind         TEXT NOT NULL CHECK (kind IN ('new_incident','report','qr','honeypot','challenge_failed','spike','login_failed')),
  ip_hash      TEXT,
  device_hash  TEXT,
  place_id     UUID
);
CREATE INDEX IF NOT EXISTS abuse_events_ip_idx ON abuse_events (ip_hash, kind, at DESC);
CREATE INDEX IF NOT EXISTS abuse_events_dev_idx ON abuse_events (device_hash, kind, at DESC);
CREATE INDEX IF NOT EXISTS abuse_events_place_idx ON abuse_events (place_id, kind, at DESC);

CREATE TABLE IF NOT EXISTS digest_runs (
  id           BIGSERIAL PRIMARY KEY,
  trigger      TEXT NOT NULL CHECK (trigger IN ('cron','manual','job')),
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ,
  emails_sent  INTEGER NOT NULL DEFAULT 0,
  incidents    INTEGER NOT NULL DEFAULT 0,
  error        TEXT
);

-- Κάθε email που «φεύγει». Στο demo, αυτό είναι το «Εισερχόμενα επίδειξης».
CREATE TABLE IF NOT EXISTS outbound_emails (
  id              BIGSERIAL PRIMARY KEY,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  kind            TEXT NOT NULL CHECK (kind IN ('digest','qr_digest','test','invite','alert')),
  institution_id  UUID REFERENCES institutions(id) ON DELETE CASCADE,
  to_email        TEXT NOT NULL,
  cc              TEXT[] NOT NULL DEFAULT '{}',
  subject         TEXT NOT NULL,
  html            TEXT NOT NULL,
  text            TEXT NOT NULL,
  delivered       BOOLEAN NOT NULL DEFAULT false,  -- στάλθηκε και μέσω SMTP
  error           TEXT
);

-- Ρυθμίσεις που αλλάζουν χωρίς deploy.
CREATE TABLE IF NOT EXISTS app_settings (
  key    TEXT PRIMARY KEY,
  value  JSONB NOT NULL
);
INSERT INTO app_settings (key, value) VALUES
  ('demo_banner',        'true'),
  ('auto_expire_hours',  '72'),
  ('rate_new_10min',     '3'),   -- ανά συσκευή
  ('rate_new_24h',       '10'),
  ('rate_ip_new_10min',  '15'),  -- ανά IP: πολλοί φοιτητές πίσω από το ίδιο NAT (eduroam)
  ('rate_ip_new_24h',    '60'),
  ('spike_devices_10min','6')
ON CONFLICT (key) DO NOTHING;

-- Συσκευές της ομάδας στο demo: χωρίς όρια ρυθμού.
CREATE TABLE IF NOT EXISTS rate_allowlist (
  device_hash  TEXT PRIMARY KEY,
  label        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
