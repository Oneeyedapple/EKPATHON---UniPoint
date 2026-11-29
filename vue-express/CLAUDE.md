# UniPoint

## Σκοπός

Web app για αναφορές προβλημάτων προσβασιμότητας στα πανεπιστήμια (ανελκυστήρες, ράμπες, τουαλέτες ΑμεΑ…),
σε 3 πατήματα από QR, χωρίς λογαριασμό. Η προδιαγραφή είναι το PDF «UniPoint — Πρακτικό MVP» και το
`docs/architecture.md`. Όπου το PDF λέει Next.js/Supabase, ισχύει αυτό το αρχείο (Vue/Express/Postgres).

## Stack

- `frontend/`: Vue 3 + Vite, Composition API με `<script setup>`, JavaScript χωρίς TypeScript, vue-router, Leaflet.
- `backend/`: Node.js + Express 5 + `pg`, ES modules, χωρίς ORM.
- `shared/`: σταθερές, κανόνες κατάστασης και σχήματα Zod, κοινά για frontend και backend.
- `db/`: PostgreSQL 16. Αριθμημένα SQL στο `db/sql/`, δεδομένα επίδειξης στο `db/seed/demo.sql`.
- npm workspaces: ένα `npm install` στη ρίζα.

## Κανόνες

- Ένα feature τη φορά. Δεν αλλάζεις αρχεία που δεν σου ζητήθηκαν.
- Κωδικοί και κλειδιά μόνο από `.env` (μέσω `backend/src/config.js`). Στο repo μπαίνει μόνο το `.env.example`.
- Ώρες στη βάση `TIMESTAMPTZ` σε UTC· μετατροπή σε `Europe/Athens` μόνο στην εμφάνιση (`frontend/src/utils/format.js`).
- Στα queries μόνο παράμετροι (`$1`, `$2`), ποτέ κείμενο ενωμένο με τιμές χρήστη.
- Δεν εγκαθιστάς νέο πακέτο npm χωρίς να ρωτήσεις πρώτα.
- Τα κείμενα της διεπαφής ζουν ΜΟΝΟ στα `frontend/src/i18n/el.json` και `en.json`, ποτέ μέσα στον κώδικα.
  Τα σφάλματα του API είναι κλειδιά μετάφρασης (`errors.*`).
- Κάθε φορά που τελειώνεις, λες πώς να ελεγχθεί (και τρέχεις `npm test`, `npm run check`, `npm run test:e2e`).

## Βάση

- Τα `db/sql/NN_*.sql` τρέχουν με τη σειρά (`npm run db:migrate`). Ο πίνακας `schema_migrations` θυμάται τι έτρεξε.
- Αρχείο που μπήκε στο `main` ΔΕΝ αλλάζει. Αλλαγές σχήματος σε νέο αρχείο (`04_…`).
- Ό,τι βγαίνει από κανόνα υπολογίζεται στη βάση: `community_level()`, `v_place_status`, `v_response_index`.
- RLS (`03_rls.sql`): τα αιτήματα προσωπικού τρέχουν με `withStaffScope()`, ώστε κάθε ίδρυμα να βλέπει μόνο τα δικά του.
- Τιμές λίστας με `CHECK (… IN (…))`, όχι ENUM.

## Backend

- `src/app.js` (εφαρμογή), `src/index.js` (εκκίνηση), `routes/`, `services/`, `middleware/`, `jobs/`, `scripts/`.
- Σφάλματα: πάντα JSON `{ error: "errors.…" }` με σωστό status, ο server δεν πέφτει.
- Κάθε POST/PATCH/PUT θέλει την κεφαλίδα `X-Requested-With: unipoint` (CSRF). Το `src/api/client.js` τη στέλνει.
- Ζωντανές ενημερώσεις: trigger → `pg_notify` → `services/realtime.js` → SSE (`/api/events`).

## Frontend

- Όλες οι κλήσεις στο backend από το `src/api/client.js`.
- Ένα view ανά οθόνη, κάθε βήμα με δικό του URL. Αγγλικά κάτω από `/en` (`lp()` για συνδέσμους).
- Προσβασιμότητα (WCAG 2.2 AA) δεν είναι «μετά»: εγγενή στοιχεία HTML, ορατή ετικέτα σε κάθε πεδίο,
  κατάσταση πάντα με κείμενο + εικονίδιο + χρώμα, στόχοι ≥ 44 px, ποτέ `outline: none`,
  μηνύματα μέσω `announce()`. Κάθε νέα σελίδα μπαίνει στο `tests/a11y/axe.spec.js`.
- Πάνελ προσβασιμότητας (Alt + A): `components/a11y/` + `composables/useA11ySettings.js`. Κάθε ρύθμιση γίνεται
  ιδιότητα `data-a11y-*` στο `<html>` και CSS στο τέλος του `styles/base.css`. Νέα ρύθμιση = και στο inline script
  του `index.html` (αλλιώς αναβοσβήνει στο φόρτωμα). Κανένα overlay/script τρίτων.
- Στήσιμο: `npm install && npm run setup` (φτιάχνει `.env`, Docker, migrations, seed).

## Ομάδα

Τρία άτομα στο ίδιο repo. Κανείς δεν κάνει push απευθείας στο `main`: δουλειά σε branch
(π.χ. `feature/staff-mfa`) και Pull Request με πράσινο CI.
Προσωπικές οδηγίες για το Claude στο `CLAUDE.local.md` (δεν ανεβαίνει).
