// /api/staff/login, /logout, /me, /mfa/*, /password/*
import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { loginSchema, totpSchema } from '@unipoint/shared/validation';
import { pool } from '../../db.js';
import { config } from '../../config.js';
import { ah, parse, HttpError, cookieOpts } from '../../middleware/http.js';
import {
  createSession,
  destroySession,
  recordFailedLogin,
  publicUser,
  SESSION_COOKIE,
} from '../../services/auth.js';
import {
  verifyPassword,
  hashPassword,
  verifyTotp,
  newTotpSecret,
  totpUri,
  randomToken,
  sha256,
} from '../../services/security.js';
import { sendMail, layout, button } from '../../services/mailer.js';
import { logAbuse } from '../../services/antispam.js';

const r = Router();
const sessionCookie = () => cookieOpts(config.sessionHours * 3600 * 1000);

r.post(
  '/login',
  ah(async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);

    // Όριο ανά IP: 20 αποτυχίες σε 15 λεπτά.
    const { rows: ipFails } = await pool.query(
      `SELECT count(*) AS n FROM abuse_events WHERE kind = 'login_failed' AND ip_hash = $1 AND at > now() - interval '15 minutes'`,
      [req.ipHash],
    );
    if (ipFails[0].n >= 20) throw new HttpError(429, 'errors.tooManyAttempts');

    const { rows } = await pool.query('SELECT * FROM staff_users WHERE lower(email) = $1 AND active', [email]);
    const user = rows[0];
    if (user?.locked_until && new Date(user.locked_until) > new Date()) throw new HttpError(429, 'errors.tooManyAttempts');

    const ok = await verifyPassword(password, user?.password_hash);
    if (!user || !ok) {
      if (user) await recordFailedLogin(user.id);
      await logAbuse(pool, 'login_failed', { ipHash: req.ipHash });
      throw new HttpError(401, 'errors.badLogin');
    }
    await pool.query('UPDATE staff_users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user.id]);

    await destroySession(req.cookies?.[SESSION_COOKIE]);
    const mfaOk = !config.mfaRequired;
    const token = await createSession(user.id, { mfaOk, userAgent: req.get('User-Agent') });
    res.cookie(SESSION_COOKIE, token, sessionCookie());
    res.json({ mfa: mfaOk ? 'none' : user.totp_enabled ? 'verify' : 'enroll' });
  }),
);

r.post(
  '/logout',
  ah(async (req, res) => {
    await destroySession(req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  }),
);

r.get('/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'errors.loginRequired' });
  res.json({ ...publicUser(req.user), mfaRequired: config.mfaRequired });
});

// Ενεργοποίηση MFA: φτιάχνει (ή ξαναδείχνει) μυστικό και QR για την εφαρμογή.
r.get(
  '/mfa/setup',
  ah(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'errors.loginRequired');
    if (req.user.totpEnabled) throw new HttpError(409, 'errors.mfaAlreadyEnabled');
    const { rows } = await pool.query('SELECT totp_secret FROM staff_users WHERE id = $1', [req.user.id]);
    let secret = rows[0].totp_secret;
    if (!secret) {
      secret = newTotpSecret();
      await pool.query('UPDATE staff_users SET totp_secret = $1 WHERE id = $2', [secret, req.user.id]);
    }
    const uri = totpUri(secret, req.user.email);
    const qrSvg = await QRCode.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    res.json({ secret: secret.replace(/(.{4})/g, '$1 ').trim(), uri, qrSvg });
  }),
);

r.post(
  '/mfa/verify',
  ah(async (req, res) => {
    if (!req.user) throw new HttpError(401, 'errors.loginRequired');
    const { code } = parse(totpSchema, req.body);
    const { rows } = await pool.query('SELECT totp_secret, totp_last_step FROM staff_users WHERE id = $1', [req.user.id]);
    const step = verifyTotp(rows[0].totp_secret, code, rows[0].totp_last_step);
    if (step === null) {
      await logAbuse(pool, 'login_failed', { ipHash: req.ipHash });
      throw new HttpError(401, 'errors.badCode', { fields: { code: 'errors.badCode' } });
    }
    await pool.query('UPDATE staff_users SET totp_enabled = true, totp_last_step = $1 WHERE id = $2', [step, req.user.id]);
    await pool.query('UPDATE staff_sessions SET mfa_ok = true WHERE id = $1', [req.user.sessionId]);
    res.json({ ok: true });
  }),
);

// «Ξεχάσατε τον κωδικό;» Απαντά πάντα το ίδιο, ώστε να μη φαίνεται ποιο email υπάρχει.
r.post(
  '/password/forgot',
  ah(async (req, res) => {
    const { email } = parse(z.object({ email: z.email().trim().toLowerCase() }), req.body);
    const { rows } = await pool.query('SELECT id, name FROM staff_users WHERE lower(email) = $1 AND active', [email]);
    if (rows[0]) {
      const token = randomToken(32);
      await pool.query(
        `UPDATE staff_users SET invite_hash = $1, invite_expires = now() + interval '2 hours' WHERE id = $2`,
        [sha256(token), rows[0].id],
      );
      const url = `${config.publicUrl}/staff/reset/${token}`;
      await sendMail({
        kind: 'invite',
        to: email,
        subject: 'UniPoint · Νέος κωδικός',
        html: layout('Νέος κωδικός', `<p>Για να ορίσετε νέο κωδικό, πατήστε (ισχύει 2 ώρες):</p><p>${button(url, 'Ορισμός κωδικού', true)}</p><p>Αν δεν το ζητήσατε εσείς, αγνοήστε αυτό το email.</p>`),
        text: `Για να ορίσετε νέο κωδικό (ισχύει 2 ώρες): ${url}\nΑν δεν το ζητήσατε εσείς, αγνοήστε αυτό το email.`,
      });
    }
    res.json({ ok: true });
  }),
);

r.get(
  '/password/token/:token',
  ah(async (req, res) => {
    const { rows } = await pool.query(
      'SELECT email, name FROM staff_users WHERE invite_hash = $1 AND invite_expires > now() AND active',
      [sha256(req.params.token)],
    );
    if (!rows[0]) throw new HttpError(410, 'errors.linkExpired');
    res.json(rows[0]);
  }),
);

r.post(
  '/password/reset',
  ah(async (req, res) => {
    const { token, password } = parse(
      z.object({ token: z.string().min(20).max(200), password: z.string().min(10, 'errors.passwordShort').max(200) }),
      req.body,
    );
    const hash = await hashPassword(password);
    const { rowCount } = await pool.query(
      `UPDATE staff_users SET password_hash = $1, invite_hash = NULL, invite_expires = NULL, failed_logins = 0, locked_until = NULL
       WHERE invite_hash = $2 AND invite_expires > now() AND active`,
      [hash, sha256(token)],
    );
    if (!rowCount) throw new HttpError(410, 'errors.linkExpired');
    res.json({ ok: true });
  }),
);

export default r;

