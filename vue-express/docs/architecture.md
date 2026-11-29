# UniPoint · Αρχιτεκτονική

## Με μια ματιά

```
 Κινητό/Laptop (Vue 3 SPA) ──HTTP /api──► Express 5 ──pg──► PostgreSQL 16
        ▲                                   │  ▲                │
        └──────── SSE /api/events ◄─────────┘  └── LISTEN ◄─────┘ NOTIFY (trigger στα incidents)
                                            │
                       scheduler (15′) ─────┴──► SMTP (Mailpit στο dev, Resend/Postmark στην παραγωγή)
```

| Προδιαγραφή PDF (Next.js) | Υλοποίηση (Vue/Express) | Γιατί |
|---|---|---|
| Next.js App Router | Vue 3 + Vite + vue-router | Ίδιο stack με την Ανάσα· κάθε βήμα με δικό του URL |
| API routes | Express 5 (`backend/src/routes`) | Ένα backend για web, cron, μελλοντική εφαρμογή |
| Supabase Postgres + RLS | PostgreSQL 16 + RLS με `SET LOCAL app.institution_id` | Ίδια προστασία, χωρίς εξάρτηση από πάροχο |
| Supabase Realtime | `pg_notify` → SSE | Καμία επιπλέον υπηρεσία· δουλεύει πίσω από nginx |
| Supabase Auth + MFA | scrypt + TOTP (RFC 6238) με `node:crypto`, συνεδρίες στη βάση | Χωρίς εξωτερικό πάροχο |
| pg_cron → `/api/jobs/digest` | Ενσωματωμένος scheduler **ή** εξωτερικό cron στο `/api/jobs/digest` | Ένα instance: scheduler· πολλά: cron + `SCHEDULER_ENABLED=false` |
| next-intl | `frontend/src/i18n` (el.json/en.json, πρόθεμα `/en`) | Χωρίς πακέτο |
| Zod | Zod στο `shared/` | Ίδιο σχήμα σε φόρμα και server |
| Resend/Postmark | nodemailer (SMTP) + `outbound_emails` | Οποιοσδήποτε πάροχος SMTP· το demo inbox είναι ο ίδιος πίνακας |
| Vercel | Docker (nginx + node + postgres) | Οποιοσδήποτε VPS/PaaS στην ΕΕ |

## Ροή μιας αναφοράς

1. `POST /api/reports` → 8 έλεγχοι (`services/antispam.js`, `services/reports.js`).
2. Κλείδωμα γραμμής σημείου (`FOR UPDATE`): δύο ταυτόχρονες αναφορές δεν ανοίγουν δύο συμβάντα.
3. Νέο συμβάν / επιβεβαίωση / επανάνοιγμα → `notification_outbox`.
4. Trigger → `NOTIFY` → όλοι οι ανοιχτοί browsers βλέπουν το pin να αλλάζει.
5. Κάθε 15′ η σύνοψη (`services/digest.js`) στέλνει ένα email ανά ίδρυμα και παραλήπτη, με action tokens.
6. `GET /a/:token` δείχνει, `POST /a/:token` αλλάζει (μίας χρήσης, 7 ημέρες).

## Πίνακες

`institutions` → `buildings` → `floors` → `places` · `incidents` (ένα ανοιχτό ανά σημείο) → `reports`,
`incident_events` (ιστορικό), `notification_outbox` · `qr_reports` · `staff_users`, `staff_sessions`,
`routing_rules`, `action_tokens` · `abuse_events` (όρια ρυθμού), `digest_runs`, `outbound_emails`,
`app_settings`, `rate_allowlist`. Views: `v_place_status`, `v_response_index`.

## Ασφάλεια

- Στη βάση ποτέ τιμές αυτούσιες: IP και cookie συσκευής ως HMAC, tokens ως SHA-256, κωδικοί ως scrypt.
- CSRF: `SameSite=Lax` cookies + υποχρεωτική κεφαλίδα `X-Requested-With` σε κάθε αλλαγή.
- Login: κλείδωμα λογαριασμού μετά από 5 αποτυχίες (15′), όριο 20 αποτυχιών/IP, TOTP χωρίς επανάληψη κωδικού.
- RLS με `FORCE` σε `incidents`, `reports`, `incident_events`, `notification_outbox`.
- CSP στο `frontend/nginx.conf`. Turnstile φορτώνεται ΜΟΝΟ όταν ο server ζητήσει challenge.
