import pg from 'pg';
import { config } from './config.js';

// Οι ώρες έρχονται ως Date (UTC)· οι DATE (π.χ. eta) ως κείμενο YYYY-MM-DD, χωρίς μετατόπιση ζώνης.
pg.types.setTypeParser(1082, (v) => v);
// NUMERIC (round() στα views) → αριθμός.
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));
// BIGINT (count) → αριθμός (δεν περνάμε το 2^53).
pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 5000,
  max: 15,
});

pool.on('error', (err) => {
  console.error('[db] Σφάλμα αδρανούς σύνδεσης:', err.message);
});

export const query = (text, params) => pool.query(text, params);

// Συναλλαγή: όλα ή τίποτα.
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// Συναλλαγή με το «πεδίο» του χρήστη: η βάση (RLS, db/sql/03_rls.sql) κρύβει
// ό,τι ανήκει σε άλλο ίδρυμα. Η ομάδα UniPoint (ops) δεν έχει πεδίο: βλέπει όλα.
export async function withStaffScope(user, fn) {
  return tx(async (client) => {
    if (user.role !== 'ops') {
      await client.query("SELECT set_config('app.institution_id', $1, true)", [user.institutionId]);
    }
    return fn(client);
  });
}

// Κωδικοί που σημαίνουν «η βάση δεν απαντά» (όπως στην Ανάσα).
const PG_UNAVAILABLE = /^(08|57P0[123])/;
const NET_UNAVAILABLE = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH']);

export function isDbUnavailable(err) {
  if (!err) return false;
  const code = String(err.code ?? '');
  if (NET_UNAVAILABLE.has(code) || PG_UNAVAILABLE.test(code)) return true;
  const msg = String(err.message ?? '');
  if (/timeout exceeded when trying to connect|Connection terminated/i.test(msg)) return true;
  return Array.isArray(err.errors) && err.errors.some(isDbUnavailable);
}

export async function getSetting(key, fallback) {
  const { rows } = await pool.query('SELECT value FROM app_settings WHERE key = $1', [key]);
  return rows.length ? rows[0].value : fallback;
}
