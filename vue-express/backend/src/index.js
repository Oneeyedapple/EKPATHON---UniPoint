import { config } from './config.js';
import { pool } from './db.js';
import { createApp } from './app.js';
import { startRealtime, stopRealtime } from './services/realtime.js';
import { startScheduler, stopScheduler } from './jobs/scheduler.js';
import { migrate } from './scripts/migrate.js';
import { seedDemo } from './scripts/seed.js';

if (config.migrateOnStart) {
  try {
    await migrate();
  } catch (err) {
    console.error('[migrate]', err.message);
    process.exit(1);
  }
}

// Πρώτο deploy: άδεια βάση → δεδομένα επίδειξης. Ποτέ πάνω σε υπάρχοντα δεδομένα.
if (config.seedIfEmpty && config.demoMode) {
  try {
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM places');
    if (rows[0].n === 0) {
      await seedDemo({ quiet: true });
      console.log('[seed] Η βάση ήταν άδεια: φορτώθηκαν τα δεδομένα επίδειξης.');
    }
  } catch (err) {
    console.error('[seed]', err.message);
  }
}

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`UniPoint API στο http://localhost:${config.port} (demo: ${config.demoMode ? 'ναι' : 'όχι'})`);
  startRealtime();
  startScheduler();
});

async function shutdown(signal) {
  console.log(`\n${signal}: κλείσιμο…`);
  stopScheduler();
  await stopRealtime();
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
