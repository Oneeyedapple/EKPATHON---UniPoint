# UniPoint

Αναφορές προβλημάτων προσβασιμότητας στα πανεπιστήμια: σκανάρεις το QR δίπλα στον ανελκυστήρα,
αναφέρεις σε 3 πατήματα χωρίς λογαριασμό, το pin αλλάζει ζωντανά στον χάρτη, και η ΤΥΠΑ παίρνει
σύνοψη με email κάθε 15 λεπτά και απαντά με ένα κουμπί..

**Stack:** Vue 3 + Vite · Node.js + Express 5 · PostgreSQL 16 · Docker · Playwright + axe.
Αρχιτεκτονική: [`docs/architecture.md`](docs/architecture.md) · Επόμενα βήματα: [`docs/roadmap.md`](docs/roadmap.md).

```
unipoint/
├─ frontend/   Vue 3 (οθόνες, πάνελ προσβασιμότητας, Leaflet, i18n el/en)
├─ backend/    Express API, σύνοψη email, SSE, scheduler, scripts
├─ shared/     σταθερές, κανόνες κατάστασης, σχήματα Zod (κοινά front/back)
├─ db/sql/     αριθμημένα migrations (σχήμα, λογική, RLS)
├─ db/seed/    δεδομένα επίδειξης (14 σημεία, ΕΚΠΑ + ΟΠΑ)
└─ tests/      Playwright: ροές μόνο με πληκτρολόγιο + axe σε 3 θέματα
```

## Εκκίνηση (Windows, πρώτη φορά)

Χρειάζεστε: **Node.js 22+**, **Docker Desktop** (ανοιχτό, «Engine running»), Git / GitHub Desktop, VS Code.
Στο terminal του VS Code, στον φάκελο του repo:

```powershell
npm install        # πακέτα για όλο το monorepo (μία φορά, και μετά από κάθε pull που αλλάζει package.json)
npm run setup      # .env με τυχαία μυστικά + βάση & Mailpit στο Docker + migrations + δεδομένα demo
npm run dev        # backend (3000) + frontend (5173)
```

Το `npm run setup` τυπώνει στο τέλος τον κωδικό των λογαριασμών demo και το κλειδί για την εφαρμογή
αυθεντικοποίησης. Ανοίξτε **http://localhost:5173**. Τα email της σύνοψης: **http://localhost:8025** (Mailpit)
και «Εισερχόμενα επίδειξης» στο `/ops/demo`. Ξανατρέχει χωρίς πρόβλημα (δεν πειράζει το `.env` σας).

**Από κινητό στο ίδιο Wi‑Fi:** βάλτε στο `.env` `PUBLIC_URL=http://<IP-του-υπολογιστή>:5173`,
ξανατρέξτε `npm run dev` και ανοίξτε αυτή τη διεύθυνση στο κινητό (τα QR δείχνουν εκεί).

### Όλα σε Docker (σαν server)

```powershell
npm run setup:full   # όπως το setup + backend και frontend (nginx) σε containers → http://localhost:8080
npm run down         # σταματά τα containers της εφαρμογής
```

## Δημόσια έκδοση (Render, δωρεάν)

Ένα container (το Express σερβίρει και το frontend) και μια βάση PostgreSQL, από το `render.yaml` στη ρίζα του repo.
Δεν χρειάζεται Supabase: η βάση είναι η PostgreSQL του Render.

1. render.com → **Sign in with GitHub**.
2. **New → Blueprint** → επιλέξτε το repo → **Apply**.
3. Όταν ζητηθούν, συμπληρώστε `DEMO_PASSWORD` και `DEMO_TOTP_SECRET` (τις ίδιες τιμές με το δικό σας `.env`,
   για να δουλεύει η ίδια εφαρμογή 6ψήφιου κωδικού).
4. Στο πρώτο deploy γίνονται μόνα τους τα migrations και φορτώνονται τα δεδομένα επίδειξης (μόνο σε άδεια βάση).
   Η διεύθυνση είναι `https://unipoint-xxxx.onrender.com` (τη δείχνει το Render).
5. Το link της Vercel (`ekpathon-uni-point.vercel.app`) στέλνει στο Render: στη Vercel, Settings → Build and Deployment →
   **Root Directory** `vue-express/deploy/vercel`, **Framework Preset** `Other` → Save → Redeploy (βλ. `deploy/vercel/README.md`).

Στο δωρεάν πλάνο η υπηρεσία «κοιμάται» μετά από αδράνεια και το πρώτο άνοιγμα αργεί λίγο:
ανοίξτε τη σελίδα λίγα λεπτά πριν από την παρουσίαση. Χωρίς SMTP, τα email φαίνονται στο `/ops/inbox`.

## Προσβασιμότητα: ενσωματωμένο πάνελ (Alt + A)

Όλες οι λειτουργίες ενός widget τύπου UserWay, **χωρίς script τρίτων** (η προδιαγραφή απαγορεύει overlays):
προφίλ που λένε τι κάνουν (εύκολη πλοήγηση, ανάγνωση φωναχτά, ζωηρά χρώματα, εύκολο διάβασμα, μεγάλο κείμενο και αντίθεση, καθοδηγούμενο διάβασμα, χωρίς κινήσεις, συγκέντρωση στο κείμενο),
ανάγνωση σελίδας και «αναγνώστης οθόνης» κατά την εστίαση (με ταχύτητα), θέματα (ανοιχτό, σκοτεινό, υψηλή αντίθεση,
αναστροφή), έξυπνη αντίθεση, κορεσμός (χαμηλός, υψηλός, ασπρόμαυρο), μέγεθος κειμένου έως 200%, διάστημα
γραμμάτων, διάστιχο, στοίχιση, γραμματοσειρά δυσλεξίας, επισήμανση συνδέσμων, μεγάλος κέρσορας (μαύρος/λευκός),
οδηγός και μάσκα ανάγνωσης, tooltips, έντονη εστίαση, παύση κινήσεων, απόκρυψη εικόνων, «μόνο λίστα», δομή
σελίδας με μετάβαση σε επικεφαλίδες/περιοχές. Δεν υπάρχει «λεξικό» (θα χρειαζόταν εξωτερική υπηρεσία).
Κώδικας: `frontend/src/components/a11y/`, `composables/useA11ySettings.js`. Τεστ: `tests/e2e/a11y-panel.spec.js`.

## Λογαριασμοί επίδειξης

Κωδικός: το `DEMO_PASSWORD` του `.env` (το τυπώνει το `npm run setup`). Μετά ζητείται κωδικός 6 ψηφίων:
προσθέστε **μία φορά** το `DEMO_TOTP_SECRET` στην εφαρμογή αυθεντικοποίησης (Google/Microsoft Authenticator →
«Εισαγωγή κλειδιού») και ισχύει για όλους τους λογαριασμούς demo. Για να έχετε όλοι στην ομάδα τα ίδια,
αντιγράψτε αυτές τις δύο τιμές στο `.env` του καθενός (ποτέ στο GitHub) και ξανατρέξτε `npm run db:seed`.

| Ρόλος | Email | Τι δείχνει |
|---|---|---|
| ΤΥΠΑ ΕΚΠΑ | `typa.ekpa@demo.unipoint` | «Τεχνικά επιβεβαιωμένο», «Αποκαταστάθηκε» |
| Μονάδα Προσβασιμότητας ΕΚΠΑ | `mopro.ekpa@demo.unipoint` | «Το είδαμε», δημόσια σημείωση, «Ζήτησε επανέλεγχο» |
| Διαχειριστής ΕΚΠΑ | `admin.ekpa@demo.unipoint` | Ρυθμίσεις: δρομολόγηση, ωράριο, χρήστες |
| ΤΥΠΑ ΟΠΑ | `typa.aueb@demo.unipoint` | Βλέπει μόνο το δικό του ίδρυμα (RLS) |
| Ομάδα UniPoint | `ops@demo.unipoint` | Ουρά QR, έλεγχος ύποπτων, ιδρύματα, εργαλεία demo |

## Οθόνες

| Διαδρομή | Οθόνη |
|---|---|
| `/` · `/i/ekpa` · `/i/ekpa/di` | Αρχική, κτίρια, όροφοι και σημεία |
| `/p/EKPA-DI-ELV-A` | Σελίδα σημείου (εδώ οδηγεί το QR) |
| `/p/…/report` → `/category` → `/details` → `/done` | Ροή αναφοράς, ένα βήμα ανά URL |
| `/p/…/qr` | Δήλωση χαλασμένου QR |
| `/map` · `/list` · `/index` · `/help` | Χάρτης, Λίστα, Δείκτης Ανταπόκρισης, Βοήθεια |
| `/accessibility` · `/privacy` | Δήλωση προσβασιμότητας, απόρρητο |
| `/a/[token]` | Σελίδα ενέργειας από το email (χωρίς σύνδεση) |
| `/staff/login` · `/staff` · `/staff/incidents/:id` · `/staff/places` · `/staff/settings` | Προσωπικό |
| `/ops` · `/ops/qr` · `/ops/review` · `/ops/institutions` · `/ops/demo` | Ομάδα UniPoint |
| `/en/…` | Ίδιες σελίδες στα αγγλικά |

## Έλεγχοι

```powershell
npm test              # unit (κανόνες κατάστασης, Zod, TOTP, scrypt)
npm run check         # 40 έλεγχοι API από άκρη σε άκρη (με το backend να τρέχει· κάνει επαναφορά demo)
npx playwright install chromium   # μία φορά
npm run test:e2e      # αναφορά μόνο με πληκτρολόγιο, ζωντανή ενημέρωση, όλο το πάνελ, κείμενο 200%, axe σε 16 σελίδες × 3 θέματα
```

Το `npm run check` ελέγχει, μεταξύ άλλων, όσα ζητά η προδιαγραφή: διπλό πάτημα = μία αναφορά, η ίδια
συσκευή δεν μετρά δύο φορές, η 4η νέα αναφορά σε 10′ ζητά challenge και το «Αποστολή χωρίς έλεγχο»
την κρατά «υπό έλεγχο», το GET του email δεν αλλάζει κατάσταση και το token δεν ξαναδουλεύει, πολλές
αναφορές σε 15′ βγάζουν ένα email, η ΤΥΠΑ ΟΠΑ δεν βλέπει το ΕΚΠΑ ούτε με απευθείας κλήση στο API.

## Η μέρα της παρουσίασης

1. `/ops/demo` → **«Επαναφορά δεδομένων επίδειξης»** 10 λεπτά πριν. Πατήστε και **«Χωρίς όρια ρυθμού για αυτή τη συσκευή»** από τα κινητά της ομάδας.
2. Τυπώστε 2–3 QR του `EKPA-DI-ELV-A` από το `/staff/places` → «Εκτύπωση QR» (A5).
3. Laptop: `/map` σε μία καρτέλα, `/ops/demo` (inbox) σε άλλη.
4. Ο κριτής σκανάρει → αναφέρει → το pin αλλάζει στον χάρτη χωρίς ανανέωση.
5. **«Αποστολή σύνοψης τώρα»** → το email εμφανίζεται στο inbox → «Το είδαμε» → επιβεβαίωση → το pin αλλάζει.
6. Σχέδιο β: hotspot κινητού· βίντεο 60–90″ της ροής.

## Μεταβλητές περιβάλλοντος

Όλες με σχόλια στο [`.env.example`](.env.example). Υποχρεωτικές σε παραγωγή: `DATABASE_URL`,
`TOKEN_HMAC_SECRET`, `JOB_SECRET`, `PUBLIC_URL`, `SMTP_URL`, `EMAIL_FROM`, και `DEMO_MODE=false`.

## Συνεργασία

Κανόνες ομάδας και κώδικα: [`CLAUDE.md`](CLAUDE.md). Δουλειά σε branch, Pull Request, πράσινο CI
(unit, build, API check, Playwright + axe). Για να ενεργοποιηθεί στο GitHub, μετακινήστε το
`docs/github-actions-ci.yml` σε `.github/workflows/ci.yml`:

```powershell
mkdir .github\workflows; move docs\github-actions-ci.yml .github\workflows\ci.yml
```
