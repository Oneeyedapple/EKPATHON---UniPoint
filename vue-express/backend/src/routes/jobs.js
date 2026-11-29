// POST /api/jobs/digest: για εξωτερικό cron (π.χ. pg_cron, GitHub Actions, cron του server).
// Προστατεύεται με Authorization: Bearer <JOB_SECRET>. Ο ενσωματωμένος scheduler κάνει το ίδιο.
import { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { ah, HttpError } from '../middleware/http.js';
import { runDigest } from '../services/digest.js';
import { runMaintenance } from '../jobs/scheduler.js';

const r = Router();

function checkSecret(req) {
  const got = (req.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const want = config.jobSecret;
  if (!want || got.length !== want.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want))) {
    throw new HttpError(401, 'errors.forbidden');
  }
}

r.post(
  '/jobs/digest',
  ah(async (req, res) => {
    checkSecret(req);
    res.json(await runDigest('job'));
  }),
);

r.post(
  '/jobs/maintenance',
  ah(async (req, res) => {
    checkSecret(req);
    res.json(await runMaintenance());
  }),
);

export default r;
