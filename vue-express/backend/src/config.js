// Όλες οι ρυθμίσεις από το .env, σε ένα σημείο. Κωδικοί και κλειδιά ΜΟΝΟ από εδώ.
import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
// Πρώτα backend/.env, μετά το .env της ρίζας (ό,τι οριστεί πρώτο κερδίζει).
loadEnv({ path: path.join(here, '..', '.env'), quiet: true });
loadEnv({ path: path.join(here, '..', '..', '.env'), quiet: true });

const bool = (v, d = false) => (v === undefined || v === '' ? d : /^(1|true|yes|on)$/i.test(v));
const int = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : d);

const isProd = process.env.NODE_ENV === 'production';

// Το Express δέχεται αριθμό (πόσα proxies εμπιστευόμαστε), true/false ή λίστα διευθύνσεων.
// Από το .env όλα έρχονται ως κείμενο: το '1' θα διαβαζόταν ως «διεύθυνση 1» και ΟΛΟΙ οι επισκέπτες
// θα έμοιαζαν να έχουν την IP του proxy (κοινά όρια ανά IP για όλους). Γι' αυτό μετατρέπουμε εδώ.
export function parseTrustProxy(v, fallback) {
  if (v === undefined || v === null || String(v).trim() === '') return fallback;
  const s = String(v).trim();
  if (/^\d+$/.test(s)) return Number(s);
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  return s;
}

export const config = {
  isProd,
  port: int(process.env.PORT, 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://unipoint:unipoint@localhost:5432/unipoint',
  // Η διεύθυνση που ανοίγει ο χρήστης (για τα QR και τους συνδέσμους των email).
  // Στο Render, χωρίς PUBLIC_URL, η δημόσια διεύθυνση της υπηρεσίας (RENDER_EXTERNAL_URL).
  publicUrl: (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/$/, ''),
  tokenSecret: process.env.TOKEN_HMAC_SECRET || (isProd ? '' : 'dev-only-change-me'),
  jobSecret: process.env.JOB_SECRET || '',
  demoMode: bool(process.env.DEMO_MODE, !isProd),
  demoPassword: process.env.DEMO_PASSWORD || '',
  demoTotpSecret: process.env.DEMO_TOTP_SECRET || '',
  mfaRequired: bool(process.env.MFA_REQUIRED, true),
  smtpUrl: process.env.SMTP_URL || '',
  emailFrom: process.env.EMAIL_FROM || 'UniPoint <no-reply@unipoint.local>',
  opsEmail: process.env.OPS_EMAIL || 'ops@demo.unipoint',
  // Web Push (VAPID). Χωρίς κλειδιά, οι ειδοποιήσεις γίνονται μόνο με email.
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  vapidSubject: process.env.VAPID_SUBJECT || `mailto:${process.env.OPS_EMAIL || 'ops@demo.unipoint'}`,
  turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || '',
  turnstileSecret: process.env.TURNSTILE_SECRET_KEY || '',
  schedulerEnabled: bool(process.env.SCHEDULER_ENABLED, true),
  migrateOnStart: bool(process.env.MIGRATE_ON_START, false),
  // Δεδομένα επίδειξης στην εκκίνηση, ΜΟΝΟ αν η βάση είναι άδεια (π.χ. πρώτο deploy στο Render).
  seedIfEmpty: bool(process.env.SEED_IF_EMPTY, false),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY, isProd ? 1 : 'loopback'),
  cookieSecure: bool(process.env.COOKIE_SECURE, isProd),
  sessionHours: int(process.env.SESSION_HOURS, 12),
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
};

if (!config.tokenSecret) {
  throw new Error('Λείπει το TOKEN_HMAC_SECRET από το .env (υποχρεωτικό σε production).');
}
