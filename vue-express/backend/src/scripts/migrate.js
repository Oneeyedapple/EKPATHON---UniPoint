// Τρέχει τα αρχεία db/sql/NN_*.sql με τη σειρά, όπως το run-sql.ps1 της Ανάσας,
// αλλά σε Node ώστε να δουλεύει σε Windows, Mac, Linux και μέσα στο Docker.
//   npm run db:migrate              (από τη ρίζα)
//   node src/scripts/migrate.js --list
//   node src/scripts/migrate.js --force 02   (ξανατρέχει το 02)
// Η βάση θυμάται τι έχει τρέξει (schema_migrations, με checksum).
// Κάθε αρχείο τρέχει σε ΜΙΑ συναλλαγή: αν αποτύχει, δεν μένει τίποτα μισό.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db.js';
import { sha256 } from '../services/security.js';

const SQL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../db/sql');

export async function migrate({ force = [], quiet = false } = {}) {
  const log = quiet ? () => {} : console.log;
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const files = (await fs.readdir(SQL_DIR)).filter((f) => /^\d{2,}_.*\.sql$/.test(f)).sort();
  const { rows } = await pool.query('SELECT filename, checksum FROM schema_migrations');
  const applied = new Map(rows.map((r) => [r.filename, r.checksum]));
  let ran = 0;

  for (const file of files) {
    const sql = await fs.readFile(path.join(SQL_DIR, file), 'utf8');
    const sum = sha256(sql);
    const num = file.split('_')[0];
    const forced = force.includes(num) || force.includes(file);
    if (applied.has(file) && !forced) {
      if (applied.get(file) !== sum) {
        console.warn(`⚠  ${file} άλλαξε μετά την εφαρμογή του. Παραλείπεται: οι αλλαγές πάνε σε ΝΕΟ αρχείο.`);
      }
      continue;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL client_min_messages = warning');
      await client.query(sql);
      await client.query(
        `INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)
         ON CONFLICT (filename) DO UPDATE SET checksum = EXCLUDED.checksum, applied_at = now()`,
        [file, sum],
      );
      await client.query('COMMIT');
      log(`✓ ${file}`);
      ran++;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw new Error(`Απέτυχε το ${file}: ${err.message}`);
    } finally {
      client.release();
    }
  }
  log(ran ? `Εφαρμόστηκαν ${ran} αρχεία.` : 'Η βάση είναι ενημερωμένη.');
  return ran;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  try {
    if (args.includes('--list')) {
      const { rows } = await pool.query('SELECT filename, applied_at FROM schema_migrations ORDER BY filename');
      for (const r of rows) console.log(`${r.filename}  ${r.applied_at.toISOString()}`);
    } else {
      const i = args.indexOf('--force');
      await migrate({ force: i >= 0 ? args.slice(i + 1) : [] });
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
