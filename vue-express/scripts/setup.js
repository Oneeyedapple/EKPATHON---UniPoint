// Στήσιμο με μία εντολή (για κάθε μέλος της ομάδας, μετά το npm install):
//   npm run setup          → .env + βάση/Mailpit στο Docker + migrations + δεδομένα επίδειξης
//   npm run setup:full     → τα ίδια + όλη η εφαρμογή σε containers (http://localhost:8080)
// Αν το .env υπάρχει ήδη, συμπληρώνει μόνο ό,τι λείπει (δεν πειράζει τις τιμές σας).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envPath = path.join(root, '.env');
const full = process.argv.includes('--full');
const isWin = process.platform === 'win32';
const say = (m) => console.log(`\x1b[36m▸\x1b[0m ${m}`);
const fail = (m) => {
  console.error(`\x1b[31m✗ ${m}\x1b[0m`);
  process.exit(1);
};

const [major] = process.versions.node.split('.').map(Number);
if (major < 22) fail(`Χρειάζεται Node.js 22 ή νεότερο (έχετε ${process.versions.node}).`);
if (!fs.existsSync(path.join(root, 'node_modules'))) fail('Τρέξτε πρώτα: npm install');

// ---------- 1. .env ----------
const rand = (n = 24) => crypto.randomBytes(n).toString('base64url');
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const totp = () => [...crypto.randomBytes(20)].map((b) => B32[b & 31]).join('');
const generated = {
  TOKEN_HMAC_SECRET: rand(32),
  JOB_SECRET: rand(24),
  DEMO_PASSWORD: `UniPoint-${rand(6)}`,
  DEMO_TOTP_SECRET: totp(),
};
const PLACEHOLDER = /^(|change-me.*)$/;

let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : fs.readFileSync(path.join(root, '.env.example'), 'utf8');
const created = !fs.existsSync(envPath);
const filled = [];
for (const [key, value] of Object.entries(generated)) {
  const re = new RegExp(`^${key}=(.*)$`, 'm');
  const m = env.match(re);
  if (!m) {
    env += `\n${key}=${value}`;
    filled.push(key);
  } else if (PLACEHOLDER.test(m[1].trim())) {
    env = env.replace(re, `${key}=${value}`);
    filled.push(key);
  }
}
fs.writeFileSync(envPath, env.endsWith('\n') ? env : `${env}\n`);
say(created ? 'Δημιουργήθηκε το .env με τυχαία μυστικά.' : filled.length ? `Συμπληρώθηκαν στο .env: ${filled.join(', ')}` : 'Το .env υπάρχει ήδη και είναι πλήρες.');
const read = (k) => env.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim() ?? '';

// ---------- 2. Docker: βάση + Mailpit ----------
const docker = (args) => spawnSync('docker', args, { cwd: root, stdio: 'inherit', shell: isWin });
if (spawnSync('docker', ['info'], { stdio: 'ignore', shell: isWin }).status !== 0) {
  fail('Το Docker δεν απαντά. Ανοίξτε το Docker Desktop (να γράφει «Engine running») και ξανατρέξτε npm run setup.');
}
say('Ξεκινούν η βάση (PostgreSQL 16) και το Mailpit στο Docker…');
if (docker(['compose', 'up', '-d', 'db', 'mailpit']).status !== 0) fail('Απέτυχε το docker compose up.');

// ---------- 3. Αναμονή για τη βάση ----------
const { default: pg } = await import('pg');
say('Περιμένω τη βάση να είναι έτοιμη…');
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  const c = new pg.Client({ connectionString: read('DATABASE_URL') || 'postgres://unipoint:unipoint@localhost:5432/unipoint' });
  try {
    await c.connect();
    await c.query('SELECT 1');
    ready = true;
  } catch {
    await new Promise((r) => setTimeout(r, 1000));
  } finally {
    await c.end().catch(() => {});
  }
}
if (!ready) fail('Η βάση δεν απάντησε σε 60″. Δείτε: docker compose logs db');

// ---------- 4. Migrations + δεδομένα επίδειξης ----------
const { migrate } = await import('../backend/src/scripts/migrate.js');
const { seedDemo } = await import('../backend/src/scripts/seed.js');
const { pool } = await import('../backend/src/db.js');
await migrate();
await seedDemo();
await pool.end();

// ---------- 5. (προαιρετικά) όλη η εφαρμογή σε containers ----------
if (full) {
  say('Χτίζονται και ξεκινούν backend + frontend (nginx) στο Docker…');
  if (docker(['compose', '--profile', 'full', 'up', '-d', '--build']).status !== 0) fail('Απέτυχε το build των containers.');
}

const url = full ? 'http://localhost:8080' : 'http://localhost:5173';
console.log(`
\x1b[32m✓ Έτοιμο!\x1b[0m
${full ? '' : '  Ξεκινήστε την εφαρμογή:  npm run dev\n'}  Εφαρμογή:               ${url}
  Email (Mailpit):         http://localhost:8025
  Σύνδεση προσωπικού:      ${url}/staff/login
    π.χ. typa.ekpa@demo.unipoint · ops@demo.unipoint
    Κωδικός:               ${read('DEMO_PASSWORD')}
    Κλειδί για την εφαρμογή αυθεντικοποίησης (μία φορά, ισχύει για όλους τους λογαριασμούς demo):
                           ${read('DEMO_TOTP_SECRET')}
  (Τα στοιχεία είναι στο .env, που ΔΕΝ ανεβαίνει στο GitHub.)
`);
