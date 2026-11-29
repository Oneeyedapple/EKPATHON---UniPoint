// POST /api/reports και POST /api/qr-reports (δημόσια, χωρίς λογαριασμό).
import { Router } from 'express';
import { reportSchema, qrReportSchema } from '@unipoint/shared/validation';
import { ah, parse } from '../middleware/http.js';
import { submitReport, findPlace } from '../services/reports.js';
import { tx } from '../db.js';
import { logAbuse } from '../services/antispam.js';

const r = Router();

r.post(
  '/reports',
  ah(async (req, res) => {
    const input = parse(reportSchema, req.body);
    const out = await submitReport(input, { deviceHash: req.deviceHash, ipHash: req.ipHash, ip: req.ip });
    res.status(out.http).json(out.body);
  }),
);

r.post(
  '/qr-reports',
  ah(async (req, res) => {
    const input = parse(qrReportSchema, req.body);
    const out = await tx(async (client) => {
      const dup = await client.query('SELECT id FROM qr_reports WHERE idempotency_key = $1', [input.idempotencyKey]);
      if (dup.rowCount) return { http: 200, body: { duplicate: true } };
      const place = await findPlace(client, input.placeCode);

      // Ίδια συσκευή, ίδιο σημείο, ανοιχτή δήλωση: δεν τη διπλομετράμε.
      const same = await client.query(
        `SELECT 1 FROM qr_reports WHERE place_id = $1 AND device_hash = $2 AND status IN ('reported','scheduled')`,
        [place.id, req.deviceHash],
      );
      if (same.rowCount) return { http: 200, body: { duplicate: true } };

      // Όριο: έως 10 δηλώσεις QR ανά συσκευή/IP την ημέρα.
      const { rows } = await client.query(
        `SELECT count(*) AS n FROM abuse_events WHERE kind = 'qr' AND at > now() - interval '24 hours'
           AND (device_hash = $1 OR ($2::text IS NOT NULL AND ip_hash = $2))`,
        [req.deviceHash, req.ipHash],
      );
      const status = input.hp || rows[0].n >= 10 ? 'rejected' : 'reported';
      await logAbuse(client, input.hp ? 'honeypot' : 'qr', { ipHash: req.ipHash, deviceHash: req.deviceHash, placeId: place.id });
      await client.query(
        `INSERT INTO qr_reports (place_id, problem, text, device_hash, ip_hash, idempotency_key, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [place.id, input.problem, input.text, req.deviceHash, req.ipHash, input.idempotencyKey, status],
      );
      if (status === 'reported') {
        await client.query(`UPDATE places SET qr_status = 'reported' WHERE id = $1 AND qr_status IN ('ok','replaced')`, [place.id]);
      }
      return { http: 201, body: { status: 'received' } };
    });
    res.status(out.http).json(out.body);
  }),
);

export default r;
