// Σύνδεση προσωπικού: email + κωδικός, μετά κωδικός 6 ψηφίων (TOTP).
// Συνεδρίες στη βάση (staff_sessions): στο cookie μόνο τυχαίο token, στη βάση μόνο το hash του.
import { pool } from '../db.js';
import { config } from '../config.js';
import { randomToken, sha256 } from './security.js';

export const SESSION_COOKIE = 'up_sess';
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function createSession(userId, { mfaOk, userAgent }) {
  const token = randomToken(32);
  await pool.query(
    `INSERT INTO staff_sessions (token_hash, user_id, mfa_ok, expires_at, user_agent)
     VALUES ($1, $2, $3, now() + make_interval(hours => $4), $5)`,
    [sha256(token), userId, mfaOk, config.sessionHours, (userAgent || '').slice(0, 300)],
  );
  return token;
}

export async function loadSession(token) {
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT s.id AS session_id, s.mfa_ok, u.id, u.email, u.name, u.role, u.institution_id, u.totp_enabled,
            i.slug AS institution_slug, i.short_el, i.short_en
     FROM staff_sessions s JOIN staff_users u ON u.id = s.user_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`,
    [sha256(token)],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    sessionId: r.session_id,
    mfaOk: r.mfa_ok,
    id: r.id,
    email: r.email,
    name: r.name,
    role: r.role,
    institutionId: r.institution_id,
    institution: r.institution_id ? { slug: r.institution_slug, short: { el: r.short_el, en: r.short_en } } : null,
    totpEnabled: r.totp_enabled,
  };
}

export async function destroySession(token) {
  if (token) await pool.query('DELETE FROM staff_sessions WHERE token_hash = $1', [sha256(token)]);
}

export async function recordFailedLogin(userId) {
  await pool.query(
    `UPDATE staff_users SET failed_logins = failed_logins + 1,
       locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END
     WHERE id = $1`,
    [userId, MAX_FAILED, LOCK_MINUTES],
  );
}

export const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  institution: u.institution,
  mfaOk: u.mfaOk,
  totpEnabled: u.totpEnabled,
});
