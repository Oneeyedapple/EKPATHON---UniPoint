// Πριν από τα τεστ: επαναφορά των δεδομένων επίδειξης απευθείας στη βάση.
import { seedDemo } from '../backend/src/scripts/seed.js';
import { pool } from '../backend/src/db.js';

export default async function globalSetup() {
  await seedDemo({ quiet: true });
  await pool.end();
}
