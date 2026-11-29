-- =====================================================================
-- 03_rls.sql · Row Level Security: κάθε ίδρυμα βλέπει μόνο τα δικά του.
--
-- Πώς δουλεύει με Express (χωρίς Supabase):
--   · Τα αιτήματα του προσωπικού τρέχουν σε συναλλαγή με
--       SET LOCAL app.institution_id = '<uuid του ιδρύματος του χρήστη>'
--     (backend/src/db.js → withStaffScope). Τότε η βάση κρύβει ό,τι
--     ανήκει σε άλλο ίδρυμα, ακόμα κι αν ένα query ξεχάσει το WHERE.
--   · Δημόσια endpoints, εργασίες και ομάδα UniPoint δεν ορίζουν scope:
--     βλέπουν όλα (το δημόσιο API επιστρέφει μόνο δημόσια πεδία).
-- FORCE: ισχύει και για τον ιδιοκτήτη των πινάκων (τον χρήστη του backend).
-- =====================================================================

CREATE OR REPLACE FUNCTION app_scope_allows(inst UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('app.institution_id', true), ''), inst::text) = inst::text
$$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['incidents','reports','incident_events','notification_outbox'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS scope_by_institution ON %I', t);
    EXECUTE format('CREATE POLICY scope_by_institution ON %I USING (app_scope_allows(institution_id)) WITH CHECK (app_scope_allows(institution_id))', t);
  END LOOP;
END $$;
