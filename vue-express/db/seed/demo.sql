-- =====================================================================
-- seed/demo.sql · Δεδομένα επίδειξης (ξανατρέχει από το /ops/demo → «Επαναφορά»)
-- Τα συμβάντα και ο Δείκτης ΔΕΝ είναι πραγματικά. Οι ώρες είναι σχετικές με το now(),
-- ώστε η εικόνα να είναι πάντα «φρέσκια» μετά την επαναφορά.
-- Οι κωδικοί των λογαριασμών μπαίνουν από το backend (npm run seed) από το .env.
-- =====================================================================

-- Καθαρισμός δυναμικών δεδομένων (ο κατάλογος ξαναγράφεται με upsert).
TRUNCATE notification_outbox, incident_events, action_tokens, reports, incidents,
         qr_reports, abuse_events, outbound_emails, digest_runs, place_follows, follow_alerts RESTART IDENTITY CASCADE;

-- ---------- Ιδρύματα ----------
INSERT INTO institutions (slug, short_el, short_en, name_el, name_en, porter_phone, lat, lng, active, left_at)
VALUES
  ('ekpa', 'ΕΚΠΑ', 'NKUA', 'Εθνικό και Καποδιστριακό Πανεπιστήμιο Αθηνών',
   'National and Kapodistrian University of Athens', '+302107275000', 37.9685, 23.7670, true, NULL),
  ('aueb', 'ΟΠΑ', 'AUEB', 'Οικονομικό Πανεπιστήμιο Αθηνών',
   'Athens University of Economics and Business', '+302108203911', 37.9941, 23.7323, true, NULL)
ON CONFLICT (slug) DO UPDATE SET
  short_el = EXCLUDED.short_el, short_en = EXCLUDED.short_en, name_el = EXCLUDED.name_el,
  name_en = EXCLUDED.name_en, porter_phone = EXCLUDED.porter_phone, lat = EXCLUDED.lat,
  lng = EXCLUDED.lng, active = true, left_at = NULL;

-- ---------- Κτίρια ----------
INSERT INTO buildings (institution_id, slug, name_el, name_en, dept_el, dept_en, porter_phone, lat, lng)
SELECT i.id, v.slug, v.name_el, v.name_en, v.dept_el, v.dept_en, v.phone, v.lat, v.lng
FROM (VALUES
  ('ekpa', 'di',   'Κτίριο Πληροφορικής, Πανεπιστημιούπολη Ιλισίων', 'Informatics Building, Ilissia Campus',
           'Τμ. Πληροφορικής και Τηλεπικοινωνιών', 'Dept. of Informatics and Telecommunications', '+302107275100', 37.9681, 23.7667),
  ('ekpa', 'med',  'Ιατρική Σχολή, Γουδί', 'School of Medicine, Goudi',
           'Ιατρική Σχολή', 'School of Medicine', '+302107462000', 37.9832, 23.7772),
  ('aueb', 'main', 'Κεντρικό κτίριο, Πατησίων 76', 'Main building, 76 Patision St',
           NULL, NULL, '+302108203911', 37.9941, 23.7323)
) AS v(inst, slug, name_el, name_en, dept_el, dept_en, phone, lat, lng)
JOIN institutions i ON i.slug = v.inst
ON CONFLICT (institution_id, slug) DO UPDATE SET
  name_el = EXCLUDED.name_el, name_en = EXCLUDED.name_en, dept_el = EXCLUDED.dept_el,
  dept_en = EXCLUDED.dept_en, porter_phone = EXCLUDED.porter_phone, lat = EXCLUDED.lat, lng = EXCLUDED.lng;

-- ---------- Όροφοι ----------
INSERT INTO floors (building_id, level, name_el, name_en)
SELECT b.id, v.level, v.name_el, v.name_en
FROM (VALUES
  ('di', 0, 'Ισόγειο', 'Ground floor'), ('di', 1, '1ος όροφος', '1st floor'),
  ('med', 0, 'Ισόγειο', 'Ground floor'),
  ('main', 0, 'Ισόγειο', 'Ground floor'), ('main', 2, '2ος όροφος', '2nd floor')
) AS v(bslug, level, name_el, name_en)
JOIN buildings b ON b.slug = v.bslug
ON CONFLICT (building_id, level) DO UPDATE SET name_el = EXCLUDED.name_el, name_en = EXCLUDED.name_en;

-- ---------- Σημεία (22) ----------
-- Τα 8 σημεία του Τμήματος Πληροφορικής με τις πραγματικές τους θέσεις (από το main,
-- «Use mapped UniPoint campus demo locations»). Τα 7 παλιά σημεία του κτιρίου μένουν με το
-- ιστορικό τους και ανοίγουν από το QR τους, αλλά δεν εμφανίζονται στον κατάλογο (listed = false).
INSERT INTO places (code, building_id, floor_id, type, name_el, name_en, lat, lng, qr_status, listed, hint_el, hint_en)
SELECT v.code, b.id, f.id, v.type, v.name_el, v.name_en, v.lat, v.lng, v.qr, v.listed, v.hint_el, v.hint_en
FROM (VALUES
  ('EKPA-DI-STAIR-MAIN',    'di', 0, 'other',    'Κεντρική σκάλα εισόδου',    'Main entrance staircase', 37.96840365610029, 23.766817368808407, 'ok', true, 'Στάθμη εισόδου', 'Entrance level'),
  ('EKPA-DI-AMPH',          'di', 0, 'room',     'Αμφιθέατρο',                'Lecture theatre',         37.96840700758864, 23.766114892619935, 'ok', true, 'Προαύλιος χώρος', 'Courtyard'),
  ('EKPA-DI-WC-YARD',       'di', 0, 'toilet',   'Τουαλέτες προαυλίου',       'Courtyard toilets',       37.96857957370716, 23.76639156732554,  'ok', true, 'Προαύλιος χώρος', 'Courtyard'),
  ('EKPA-DI-ENTRY-MAIN',    'di', 0, 'entrance', 'Είσοδος κεντρικού κτιρίου', 'Main building entrance',  37.96851810846129, 23.7668220319682,   'ok', true, 'Στάθμη εισόδου', 'Entrance level'),
  ('EKPA-DI-ENTRY-READING', 'di', 0, 'entrance', 'Είσοδος αναγνωστηρίου',     'Reading room entrance',   37.96842348378537, 23.766881711117826, 'ok', true, 'Στάθμη εισόδου', 'Entrance level'),
  ('EKPA-DI-ROOM-A56',      'di', 1, 'room',     'Αίθουσα Α56',               'Room A56',                37.96856227482732, 23.766908166451387, 'ok', true, NULL, NULL),
  ('EKPA-DI-ROOM-A03',      'di', 1, 'room',     'Αίθουσα Α03',               'Room A03',                37.96860667963437, 23.767169681837956, 'ok', true, NULL, NULL),
  ('EKPA-DI-ENTRY-SIDE',    'di', 0, 'entrance', 'Πλαϊνή είσοδος',            'Side entrance',           37.968483323478914, 23.76738662016901, 'ok', true, 'Στάθμη εισόδου', 'Entrance level'),
  ('EKPA-DI-ELV-A',  'di',   0, 'elevator',  'Ανελκυστήρας κεντρικής εισόδου', 'Main entrance elevator',        37.96815, 23.76668, 'ok', false, NULL, NULL),
  ('EKPA-DI-ELV-B',  'di',   0, 'elevator',  'Ανελκυστήρας πτέρυγας Β',        'Wing B elevator',               37.96798, 23.76705, 'ok', false, NULL, NULL),
  ('EKPA-DI-RMP-1',  'di',   0, 'ramp',      'Ράμπα εισόδου αμφιθεάτρου',      'Lecture hall entrance ramp',    37.96830, 23.76640, 'ok', false, NULL, NULL),
  ('EKPA-DI-WC-0',   'di',   0, 'toilet',    'Τουαλέτα ΑμεΑ ισογείου',         'Accessible toilet, ground floor', 37.96805, 23.76655, 'ok', false, NULL, NULL),
  ('EKPA-DI-WC-1',   'di',   1, 'toilet',    'Τουαλέτα ΑμεΑ 1ου ορόφου',       'Accessible toilet, 1st floor',  37.96808, 23.76660, 'ok', false, NULL, NULL),
  ('EKPA-DI-RM-A1',  'di',   1, 'room',      'Αίθουσα διδασκαλίας Α',          'Classroom A',                   37.96790, 23.76680, 'ok', false, NULL, NULL),
  ('EKPA-DI-LFT-1',  'di',   0, 'stairlift', 'Αναβατόριο σκάλας βιβλιοθήκης',  'Library stairlift',             37.96840, 23.76690, 'reported', false, NULL, NULL),
  ('EKPA-MED-ELV-1', 'med',  0, 'elevator',  'Ανελκυστήρας Ιατρικής',          'Medical School elevator',       37.98325, 23.77715, 'ok', true, NULL, NULL),
  ('EKPA-MED-RMP-1', 'med',  0, 'ramp',      'Ράμπα κεντρικής εισόδου Ιατρικής', 'Medical School main entrance ramp', 37.98305, 23.77735, 'ok', true, NULL, NULL),
  ('AUEB-MAIN-ELV-1','main', 0, 'elevator',  'Ανελκυστήρας κεντρικού κτιρίου', 'Main building elevator',        37.99412, 23.73228, 'ok', true, NULL, NULL),
  ('AUEB-MAIN-ELV-2','main', 0, 'elevator',  'Ανελκυστήρας πτέρυγας Δεριγνύ',  'Derigny wing elevator',         37.99435, 23.73262, 'ok', true, NULL, NULL),
  ('AUEB-MAIN-RMP-1','main', 0, 'ramp',      'Ράμπα εισόδου Πατησίων',         'Patision St entrance ramp',     37.99398, 23.73205, 'ok', true, NULL, NULL),
  ('AUEB-MAIN-WC-2', 'main', 2, 'toilet',    'Τουαλέτα ΑμεΑ 2ου ορόφου',       'Accessible toilet, 2nd floor',  37.99420, 23.73240, 'ok', true, NULL, NULL),
  ('AUEB-MAIN-RM-A', 'main', 0, 'room',      'Αμφιθέατρο Α',                   'Lecture hall A',                37.99425, 23.73215, 'ok', true, NULL, NULL)
) AS v(code, bslug, level, type, name_el, name_en, lat, lng, qr, listed, hint_el, hint_en)
JOIN buildings b ON b.slug = v.bslug
LEFT JOIN floors f ON f.building_id = b.id AND f.level = v.level
ON CONFLICT (code) DO UPDATE SET
  building_id = EXCLUDED.building_id, floor_id = EXCLUDED.floor_id, type = EXCLUDED.type,
  name_el = EXCLUDED.name_el, name_en = EXCLUDED.name_en, lat = EXCLUDED.lat, lng = EXCLUDED.lng,
  qr_status = EXCLUDED.qr_status, active = true, listed = EXCLUDED.listed,
  hint_el = EXCLUDED.hint_el, hint_en = EXCLUDED.hint_en;
-- Τα σημεία «παρακολουθούνται» εδώ και 4 μήνες, ώστε η αξιοπιστία 30 ημερών να έχει νόημα στην επίδειξη.
UPDATE places SET created_at = now() - interval '120 days';

-- ---------- Λογαριασμοί επίδειξης (χωρίς κωδικό: τον βάζει το npm run seed) ----------
INSERT INTO staff_users (email, name, role, institution_id)
SELECT v.email, v.name, v.role, i.id
FROM (VALUES
  ('typa.ekpa@demo.unipoint',  'ΤΥΠΑ ΕΚΠΑ',                        'typa',       'ekpa'),
  ('mopro.ekpa@demo.unipoint', 'Μονάδα Προσβασιμότητας ΕΚΠΑ',      'mopro',      'ekpa'),
  ('admin.ekpa@demo.unipoint', 'Διαχειριστής ΕΚΠΑ',                'inst_admin', 'ekpa'),
  ('typa.aueb@demo.unipoint',  'ΤΥΠΑ ΟΠΑ',                         'typa',       'aueb'),
  ('ops@demo.unipoint',        'Ομάδα UniPoint',                   'ops',        NULL)
) AS v(email, name, role, inst)
LEFT JOIN institutions i ON i.slug = v.inst
ON CONFLICT (lower(email)) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role,
  institution_id = EXCLUDED.institution_id, active = true, failed_logins = 0, locked_until = NULL;

-- ---------- Δρομολόγηση ----------
INSERT INTO routing_rules (institution_id, category, to_emails, cc_emails)
SELECT i.id, c.category,
       CASE i.slug WHEN 'ekpa' THEN ARRAY['typa.ekpa@demo.unipoint'] ELSE ARRAY['typa.aueb@demo.unipoint'] END,
       CASE i.slug WHEN 'ekpa' THEN ARRAY['mopro.ekpa@demo.unipoint'] ELSE ARRAY[]::text[] END
FROM institutions i
CROSS JOIN unnest(ARRAY['elevator','stairlift','ramp','toilet','room','escalator','other']) AS c(category)
ON CONFLICT (institution_id, category) DO UPDATE SET to_emails = EXCLUDED.to_emails, cc_emails = EXCLUDED.cc_emails;

UPDATE app_settings SET value = 'true' WHERE key = 'demo_banner';

-- ---------- Συμβάντα ----------
-- Βοηθητική συνάρτηση μόνο για το seed: ένα συμβάν με Ν αναφορές.
CREATE OR REPLACE FUNCTION pg_temp.seed_incident(
  p_code TEXT, p_category TEXT, p_status TEXT, p_reports INT, p_opened INTERVAL,
  p_texts TEXT[] DEFAULT '{}', p_details TEXT[] DEFAULT '{}',
  p_sent INTERVAL DEFAULT NULL, p_response INTERVAL DEFAULT NULL,
  p_closed INTERVAL DEFAULT NULL, p_reason TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL, p_eta DATE DEFAULT NULL
) RETURNS UUID LANGUAGE plpgsql AS $$
DECLARE
  v_place places%ROWTYPE; v_inst UUID; v_inc UUID; k INT; t TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_place FROM places WHERE code = p_code;
  SELECT b.institution_id INTO v_inst FROM buildings b WHERE b.id = v_place.building_id;
  INSERT INTO incidents (place_id, institution_id, category, official_status, opened_at, first_report_at,
                         last_report_at, sent_at, first_response_at, confirmed_at, resolved_at,
                         closed_at, closed_reason, public_note, eta)
  VALUES (v_place.id, v_inst, p_category, p_status, now() - p_opened, now() - p_opened, now() - p_opened,
          CASE WHEN p_sent IS NOT NULL THEN now() - p_sent END,
          CASE WHEN p_response IS NOT NULL THEN now() - p_response END,
          CASE WHEN p_status IN ('tech_confirmed','in_progress') THEN now() - coalesce(p_response, p_opened) END,
          CASE WHEN p_reason = 'resolved' THEN now() - p_closed END,
          CASE WHEN p_closed IS NOT NULL THEN now() - p_closed END, p_reason, p_note, p_eta)
  RETURNING id INTO v_inc;

  FOR k IN 1..p_reports LOOP
    t := now() - p_opened + (k - 1) * interval '7 minutes';
    INSERT INTO reports (incident_id, place_id, institution_id, kind, category, details, text,
                         device_hash, idempotency_key, created_at)
    VALUES (v_inc, v_place.id, v_inst, CASE WHEN k = 1 THEN 'new' ELSE 'still_broken' END,
            CASE WHEN k = 1 THEN p_category END,
            CASE WHEN k = 1 THEN p_details ELSE '{}' END,
            coalesce(p_texts[k], ''), 'seed-device-' || p_code || '-' || k, gen_random_uuid(), t);
    INSERT INTO incident_events (incident_id, institution_id, at, kind, actor_type)
    VALUES (v_inc, v_inst, t, CASE WHEN k = 1 THEN 'report' ELSE 'confirm' END, 'public');
  END LOOP;

  IF p_sent IS NOT NULL THEN
    INSERT INTO incident_events (incident_id, institution_id, at, kind, status, actor_type)
    VALUES (v_inc, v_inst, now() - p_sent, 'sent', 'received', 'system');
  END IF;
  IF p_response IS NOT NULL THEN
    INSERT INTO incident_events (incident_id, institution_id, at, kind, status, actor_type, actor_role)
    VALUES (v_inc, v_inst, now() - p_response, 'status',
            CASE WHEN p_status IN ('resolved','not_found') THEN 'seen' ELSE p_status END, 'staff', 'typa');
  END IF;
  IF p_closed IS NOT NULL AND p_reason = 'expired' THEN
    INSERT INTO incident_events (incident_id, institution_id, at, kind, actor_type, note)
    VALUES (v_inc, v_inst, now() - p_closed, 'expired', 'system', '72h');
  ELSIF p_closed IS NOT NULL THEN
    INSERT INTO incident_events (incident_id, institution_id, at, kind, status, actor_type, actor_role)
    VALUES (v_inc, v_inst, now() - p_closed, 'status', p_status, 'staff', 'typa');
  END IF;

  PERFORM refresh_incident_counts(v_inc);
  RETURN v_inc;
END $$;

-- Ενεργά συμβάντα (η αρχική εικόνα του demo)
SELECT pg_temp.seed_incident('EKPA-DI-ELV-B', 'elevator', 'seen', 3, '2 hours 10 minutes',
  ARRAY['Σταματά ανάμεσα σε ορόφους.', '', 'Δεν έρχεται στο ισόγειο.'], ARRAY['wrong_floor'],
  p_sent => '1 hour 55 minutes', p_response => '1 hour 20 minutes');
SELECT pg_temp.seed_incident('EKPA-DI-RMP-1', 'ramp', 'received', 1, '50 minutes',
  ARRAY['Φραγμένη από αντικείμενα (καρέκλες).'], ARRAY['blocked'], p_sent => '40 minutes');
SELECT pg_temp.seed_incident('EKPA-DI-WC-0', 'toilet', 'in_progress', 2, '2 days 3 hours',
  ARRAY['Κλειδωμένη, χρησιμοποιείται ως αποθήκη.'], ARRAY['toilet_locked'],
  p_sent => '2 days 2 hours 50 minutes', p_response => '2 days 1 hour',
  p_note => 'Χρησιμοποιήστε την τουαλέτα ΑμεΑ του 1ου ορόφου (ανελκυστήρας κεντρικής εισόδου).',
  p_eta => (now() + interval '2 days')::date);
SELECT pg_temp.seed_incident('AUEB-MAIN-ELV-1', 'elevator', 'received', 5, '1 day 6 hours',
  ARRAY['Εκτός λειτουργίας.', 'Ακόμη χαλασμένος.', '', 'Δεν ανοίγει η πόρτα.', ''], ARRAY['not_working'],
  p_sent => '1 day 5 hours 50 minutes');
SELECT pg_temp.seed_incident('AUEB-MAIN-RMP-1', 'ramp', 'received', 1, '3 hours',
  ARRAY['Παρκαρισμένο μηχανάκι στη ράμπα.'], ARRAY['blocked'], p_sent => '2 hours 50 minutes');

-- Κλειστά (ιστορικό, «Ακόμη δεν λειτουργεί», Δείκτης)
SELECT pg_temp.seed_incident('EKPA-DI-RM-A1', 'room', 'resolved', 2, '1 day 20 hours',
  ARRAY['Σκαλοπάτι στην είσοδο χωρίς ράμπα.'], ARRAY['not_wheelchair_accessible'],
  p_sent => '1 day 19 hours 50 minutes', p_response => '1 day 18 hours', p_closed => '22 hours', p_reason => 'resolved');
SELECT pg_temp.seed_incident('EKPA-MED-RMP-1', 'ramp', 'not_found', 1, '3 days',
  ARRAY['Σπασμένη πλάκα στη μέση της ράμπας.'], ARRAY['damaged'],
  p_sent => '2 days 23 hours 50 minutes', p_response => '2 days 20 hours', p_closed => '1 day', p_reason => 'not_found');

-- Παλαιότερα κλειστά για να έχει ο Δείκτης δεδομένα (ΕΚΠΑ γρήγορο, ΟΠΑ αργό)
SELECT pg_temp.seed_incident('EKPA-DI-ELV-A', 'elevator', 'resolved', 2, '12 days', p_sent => '11 days 23 hours 45 minutes',
  p_response => '11 days 23 hours', p_closed => '11 days 4 hours', p_reason => 'resolved');
SELECT pg_temp.seed_incident('EKPA-DI-WC-1', 'toilet', 'resolved', 1, '20 days', p_sent => '19 days 23 hours 50 minutes',
  p_response => '19 days 22 hours', p_closed => '18 days', p_reason => 'resolved');
SELECT pg_temp.seed_incident('EKPA-MED-ELV-1', 'elevator', 'resolved', 3, '30 days', p_sent => '29 days 23 hours 50 minutes',
  p_response => '29 days 21 hours', p_closed => '27 days 12 hours', p_reason => 'resolved');
SELECT pg_temp.seed_incident('EKPA-DI-LFT-1', 'stairlift', 'resolved', 1, '40 days', p_sent => '39 days 23 hours 50 minutes',
  p_response => '39 days 23 hours', p_closed => '39 days 2 hours', p_reason => 'resolved');
SELECT pg_temp.seed_incident('AUEB-MAIN-ELV-2', 'elevator', 'resolved', 2, '25 days', p_sent => '24 days 23 hours 50 minutes',
  p_response => '21 days', p_closed => '15 days', p_reason => 'resolved');
SELECT pg_temp.seed_incident('AUEB-MAIN-WC-2', 'toilet', 'resolved', 1, '45 days', p_sent => '44 days 23 hours 50 minutes',
  p_response => '40 days', p_closed => '33 days', p_reason => 'resolved');
SELECT pg_temp.seed_incident('AUEB-MAIN-RM-A', 'room', 'received', 1, '60 days', p_sent => '59 days 23 hours 50 minutes',
  p_closed => '57 days', p_reason => 'expired');

-- Ένα επανάνοιγμα στο ιστορικό του ΟΠΑ
UPDATE incidents SET reopen_count = 1
WHERE id = (SELECT i.id FROM incidents i JOIN places p ON p.id = i.place_id
            WHERE p.code = 'AUEB-MAIN-ELV-2' ORDER BY opened_at DESC LIMIT 1);

-- ---------- Χαλασμένο QR ----------
INSERT INTO qr_reports (place_id, problem, text, device_hash, idempotency_key, created_at)
SELECT p.id, 'damaged', 'Το αυτοκόλλητο είναι σκισμένο στη μέση.', 'seed-device-qr-1', gen_random_uuid(), now() - interval '5 hours'
FROM places p WHERE p.code = 'EKPA-DI-LFT-1';
