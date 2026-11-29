// Η εφαρμογή Express (χωρίς listen), ώστε να τη χρησιμοποιούν και τα τεστ.
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { pool, isDbUnavailable } from './db.js';
import { cookies, cors, securityHeaders, requireAppHeader, notFound, errorHandler } from './middleware/http.js';
import { device } from './middleware/device.js';
import { attachUser, requireStaff, requireRole } from './middleware/auth.js';
import { sseHandler } from './services/realtime.js';
import catalogRoutes from './routes/catalog.js';
import reportRoutes from './routes/reports.js';
import actionRoutes from './routes/actions.js';
import staffAuthRoutes from './routes/staff/auth.js';
import staffPanelRoutes from './routes/staff/panel.js';
import opsRoutes from './routes/ops.js';
import jobRoutes from './routes/jobs.js';
import followRoutes, { followOneClick } from './routes/follows.js';
import { cspFor } from './services/csp.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');

  app.use(securityHeaders);
  app.use(cors);
  // Η εισαγωγή CSV θέλει μεγαλύτερο σώμα· όλα τα άλλα αιτήματα είναι λίγα πεδία.
  app.use('/api/ops/institutions/import', express.json({ limit: '2mb' }), express.text({ type: 'text/csv', limit: '2mb' }));
  app.use(express.json({ limit: '20kb' }));
  app.use(cookies);

  app.get('/health', async (req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ ok: true, db: true });
    } catch (err) {
      res.status(isDbUnavailable(err) ? 503 : 500).json({ ok: false, db: false });
    }
  });

  const api = express.Router();
  api.use(jobRoutes); // με Bearer token, χωρίς cookies/κεφαλίδα εφαρμογής
  api.use(followOneClick); // RFC 8058: διακοπή με ένα κλικ από το πρόγραμμα email
  api.use(requireAppHeader);
  api.use(device);
  api.use(attachUser);

  api.get('/events', sseHandler('public'));
  api.use(catalogRoutes);
  api.use(reportRoutes);
  api.use(followRoutes);
  api.use(actionRoutes);

  api.use('/staff', staffAuthRoutes);
  api.use('/staff', requireStaff, staffPanelRoutes);

  api.use('/ops', requireStaff, requireRole('ops'));
  api.get('/ops/events', sseHandler('ops'));
  api.use('/ops', opsRoutes);

  api.use(notFound);
  app.use('/api', api);

  // Προαιρετικά: το backend σερβίρει και το build του frontend (ένα container, π.χ. Render/Fly).
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../frontend/dist');
  if (process.env.SERVE_FRONTEND === 'true' && fs.existsSync(dist)) {
    // Ίδια CSP με το nginx.conf (services/csp.js), υπολογισμένη από το index.html του build.
    const csp = cspFor(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'));
    app.use((req, res, next) => {
      if (!req.path.startsWith('/api/')) res.set('Content-Security-Policy', csp);
      next();
    });
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/|health).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
