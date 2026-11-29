-- 04: Σημεία του Τμήματος Πληροφορικής για την παρουσίαση (από το main:
-- «Use mapped UniPoint campus demo locations»).
--  · listed: τα παλιά σημεία μένουν στη βάση με το ιστορικό τους και ανοίγουν από το QR τους,
--    αλλά δεν εμφανίζονται στον δημόσιο κατάλογο (λίστα, χάρτης, αναζήτηση, αριθμοί).
--  · hint_el / hint_en: πού ακριβώς είναι το σημείο (π.χ. «Προαύλιος χώρος»).
--  · Νέος τύπος σημείου «other» (π.χ. κεντρική σκάλα).
-- Δεν αλλάζει κανένα παλιότερο αρχείο: οι αλλαγές σχήματος μπαίνουν πάντα σε νέο αρχείο.

ALTER TABLE places ADD COLUMN IF NOT EXISTS listed  BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE places ADD COLUMN IF NOT EXISTS hint_el TEXT;
ALTER TABLE places ADD COLUMN IF NOT EXISTS hint_en TEXT;

ALTER TABLE places DROP CONSTRAINT IF EXISTS places_type_check;
ALTER TABLE places ADD CONSTRAINT places_type_check
  CHECK (type IN ('elevator','stairlift','ramp','toilet','room','escalator','entrance','other'));

-- Ίδια όψη με το 02· οι νέες στήλες μπαίνουν στο τέλος (απαίτηση του CREATE OR REPLACE VIEW).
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
            || ' ' || coalesce(b.dept_el, '') || ' ' || i.short_el || ' ' || i.short_en
            || ' ' || coalesce(p.hint_el, '') || ' ' || coalesce(p.hint_en, '')) AS search_text,
  p.listed, p.hint_el, p.hint_en
FROM places p
JOIN buildings b     ON b.id = p.building_id
JOIN institutions i  ON i.id = b.institution_id
LEFT JOIN floors f   ON f.id = p.floor_id
LEFT JOIN incidents inc ON inc.place_id = p.id AND inc.closed_at IS NULL;
