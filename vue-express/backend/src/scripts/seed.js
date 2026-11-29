// Φορτώνει τα δεδομένα επίδειξης (db/seed/demo.sql) και βάζει κωδικούς στους
// λογαριασμούς επίδειξης από το .env (DEMO_PASSWORD, προαιρετικά DEMO_TOTP_SECRET).
//   npm run db:seed
// Ίδια συνάρτηση καλεί και το κουμπί «Επαναφορά δεδομένων επίδειξης» στο /ops/demo.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, tx } from '../db.js';
import { config } from '../config.js';
import { hashPassword } from '../services/security.js';

const SEED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../db/seed/demo.sql');

export async function seedDemo({ quiet = false } = {}) {
  const sql = await fs.readFile(SEED, 'utf8');
  await tx(async (client) => {
    await client.query('SET LOCAL client_min_messages = warning');
    await client.query(sql);
    if (config.demoPassword) {
      const hash = await hashPassword(config.demoPassword);
      await client.query(
        `UPDATE staff_users SET password_hash = $1 WHERE email LIKE '%@demo.unipoint'`,
        [hash],
      );
    }
    if (config.demoTotpSecret) {
      await client.query(
        `UPDATE staff_users SET totp_secret = $1, totp_enabled = true, totp_last_step = NULL
         WHERE email LIKE '%@demo.unipoint'`,
        [config.demoTotpSecret.toUpperCase()],
      );
    }
  });
  if (!quiet) {
    console.log('✓ Δεδομένα επίδειξης φορτώθηκαν (3 κτίρια, 22 σημεία, 5 λογαριασμοί).');
    if (!config.demoPassword) console.warn('⚠  Δεν ορίστηκε DEMO_PASSWORD: οι λογαριασμοί επίδειξης δεν έχουν κωδικό.');
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    await seedDemo();
  } catch (err) {
    console.error('Απέτυχε το seed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
