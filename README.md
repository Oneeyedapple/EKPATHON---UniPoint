# UniPoint

Αναφορά προβλημάτων προσβασιμότητας στα πανεπιστήμια σε 3 πατήματα, με QR σε κάθε σημείο.
ΕΚΠΑΘΟΝ 2026. m

## Τι χρειάζεται

- Ένα project στο [Supabase](https://supabase.com) (περιοχή ΕΕ, π.χ. Frankfurt).
- Ένα project στη [Vercel](https://vercel.com) συνδεδεμένο με αυτό το repo.

## 1. Βάση δεδομένων (Supabase, μία φορά)

1. Supabase → το project σας → **SQL Editor** → **New query**.
2. Ανοίξτε το αρχείο [`supabase/schema.sql`](supabase/schema.sql), αντιγράψτε **όλο** το περιεχόμενο, επικολλήστε και πατήστε **Run**.
3. Στο τέλος πρέπει να δείτε `Success`. Το script φτιάχνει τους πίνακες, τους κανόνες χρώματος, τη σύνοψη
   κάθε 15 λεπτών και τα δεδομένα επίδειξης. Μπορεί να ξανατρέξει όποτε θέλετε: ξεκινά από την αρχή.

## 2. Vercel (μία φορά)

1. vercel.com → **Add New → Project** → **Import** το repo.
2. Πριν πατήσετε Deploy, ανοίξτε **Environment Variables** και βάλτε:

| Όνομα | Από πού |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → API Keys → **Publishable key** (ή «anon public») |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → API Keys → **Secret key** (ή «service_role»). Μόνο εδώ, ποτέ στο GitHub. |
| `APP_SECRET` | Ένα τυχαίο μακρύ κείμενο, 40+ χαρακτήρες |
| `DEMO_STAFF_PASSWORD` | Ο κοινός κωδικός επίδειξης για το προσωπικό |
| `NEXT_PUBLIC_SITE_URL` | Η δημόσια διεύθυνση, π.χ. `https://unipoint-xxx.vercel.app` (για τα QR) |
| `NEXT_PUBLIC_DEMO_MODE` | `true` |

3. **Deploy**. Μετά το πρώτο deploy, βάλτε τη σωστή διεύθυνση στο `NEXT_PUBLIC_SITE_URL` και κάντε **Redeploy**.

## 3. Έλεγχος

- `/` αρχική · `/p/EKPA-DI-ELV-A` σελίδα σημείου · `/map` · `/list` · `/deiktis` (Δείκτης)
- `/staff` (με τον κωδικό επίδειξης) · `/staff/places` εκτύπωση QR · `/ops` κουμπιά demo · `/ops/inbox` email

## Τοπικά (προαιρετικό)

```bash
npm install
cp .env.example .env.local   # και συμπληρώστε τις τιμές
npm run dev                  # http://localhost:3000
```

## Πώς δουλεύει το χρώμα

- Κίτρινο: μία αναφορά. Κόκκινο: αναφορές από 2+ συσκευές.
- Ξανά πράσινο: «Αποκαταστάθηκε» από το προσωπικό ή 3 «Όχι, λειτουργεί» από διαφορετικές συσκευές.
- Νέα αναφορά μηδενίζει τα «λειτουργεί».
- Όλοι οι κανόνες είναι στη συνάρτηση `submit_report` του `supabase/schema.sql`.

Η γραμματοσειρά OpenDyslexic (με ελληνικούς χαρακτήρες) διανέμεται με την άδεια SIL OFL 1.1 (`public/fonts/OpenDyslexic-OFL.txt`).
