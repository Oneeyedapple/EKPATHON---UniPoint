// «Ακολουθήστε ένα σημείο» (δημόσια, χωρίς λογαριασμό).
//   POST   /api/follows                 → νέα εγγραφή (email: στέλνει σύνδεσμο επιβεβαίωσης· push: ενεργή αμέσως)
//   GET    /api/follows/:token          → σύνοψη για τη σελίδα διαχείρισης. ΔΕΝ αλλάζει τίποτα.
//   POST   /api/follows/:token/confirm  → επιβεβαίωση (από κουμπί της σελίδας, όχι από το άνοιγμα του συνδέσμου)
//   DELETE /api/follows/:token          → διακοπή: η εγγραφή σβήνεται
//   GET    /api/push/key                → δημόσιο κλειδί VAPID (null όταν το push δεν είναι ρυθμισμένο)
// Η «διακοπή με ένα κλικ» των προγραμμάτων email (RFC 8058) είναι στο followOneClick, πριν από τον έλεγχο CSRF.
import express, { Router } from 'express';
import { followSchema } from '@unipoint/shared/validation';
import { ah, parse } from '../middleware/http.js';
import { config } from '../config.js';
import { createFollow, getFollow, confirmFollow, deleteFollow } from '../services/follows.js';
import { pushConfigured } from '../services/webpush.js';

const r = Router();

r.get('/push/key', (req, res) => res.json({ publicKey: pushConfigured() ? config.vapidPublicKey : null }));

r.post(
  '/follows',
  ah(async (req, res) => {
    const input = parse(followSchema, req.body);
    const out = await createFollow(input, { deviceHash: req.deviceHash, ipHash: req.ipHash });
    res.status(out.http).json(out.body);
  }),
);

r.get('/follows/:token', ah(async (req, res) => res.json(await getFollow(req.params.token))));
r.post('/follows/:token/confirm', ah(async (req, res) => res.json(await confirmFollow(req.params.token))));
r.delete('/follows/:token', ah(async (req, res) => res.json(await deleteFollow(req.params.token))));

export default r;

// RFC 8058: το πρόγραμμα email στέλνει POST «List-Unsubscribe=One-Click» χωρίς cookies ή δικές μας κεφαλίδες.
export const followOneClick = Router();
followOneClick.post(
  '/follows/:token/one-click',
  express.urlencoded({ extended: false, limit: '1kb' }),
  ah(async (req, res) => res.json(await deleteFollow(req.params.token))),
);
