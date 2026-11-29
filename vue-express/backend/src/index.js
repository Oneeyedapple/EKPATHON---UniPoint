import { config } from './config.js';
import { pool } from './db.js';
import { createApp } from './app.js';
import { startRealtime, stopRealtime } from './services/realtime.js';
import { startScheduler, stopScheduler } from './jobs/scheduler.js';
import { migrate } from './scripts/migrate.js';

if (config.migrateOnStart) {
  try {
    await migrate();
  } catch (err) {
    console.error('[migrate]', err.message);
    process.exit(1);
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
