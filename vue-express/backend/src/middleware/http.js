// Μικρά βοηθητικά για το HTTP: σφάλματα, cookies, έλεγχος σώματος, ασφάλεια.
import { STATUS_CODES } from 'node:http';
import { isDbUnavailable } from '../db.js';
import { config } from '../config.js';
import { fieldErrors } from '@unipoint/shared/validation';

// Σφάλμα με status και (προαιρετικά) κλειδί μετάφρασης για τον χρήστη.
export class HttpError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code; // π.χ. 'errors.unknownPlace'
    this.extra = extra;
  }
}

// Express 5 πιάνει μόνο του τα σφάλματα των async handlers· αυτό απλώς κρατά τα routes καθαρά.
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Έλεγχος σώματος με σχήμα Zod → 400 με { error, fields }.
export function parse(schema, data) {
  const r = schema.safeParse(data ?? {});
  if (!r.success) throw new HttpError(400, 'errors.invalid', { fields: fieldErrors(r.error) });
  return r.data;
}

// ---------- Cookies (χωρίς cookie-parser) ----------
export function cookies(req, res, next) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      out[k] = part.slice(i + 1).trim();
    }
  }
  req.cookies = out;
  next();
}

export const cookieOpts = (maxAgeMs) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.cookieSecure,
  path: '/',
  maxAge: maxAgeMs,
});

// ---------- Ασφάλεια ----------
// Κεφαλίδες ασφαλείας χωρίς helmet. Το CSP του frontend: services/csp.js (nginx.conf ή SERVE_FRONTEND).
export function securityHeaders(req, res, next) {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Permissions-Policy': 'geolocation=(), camera=(), microphone=()',
  });
  next();
}

// CSRF για ό,τι αλλάζει δεδομένα με cookie συνεδρίας: θέλουμε μια δική μας κεφαλίδα.
// Ένας ξένος ιστότοπος δεν μπορεί να τη στείλει χωρίς CORS preflight (που δεν επιτρέπουμε).
export function requireAppHeader(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'unipoint') return next(new HttpError(403, 'errors.forbidden'));
  next();
}

// Προαιρετικό CORS μόνο για τις διευθύνσεις του CORS_ORIGINS (π.χ. ξεχωριστό domain για το frontend).
export function cors(req, res, next) {
  const origin = req.get('Origin');
  if (origin && config.corsOrigins.includes(origin)) {
    res.set({
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE',
      Vary: 'Origin',
    });
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
}

// ---------- Χειριστές τέλους ----------
export function notFound(req, res) {
  res.status(404).json({ error: 'errors.notFound' });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.code, ...err.extra });
  }
  if (isDbUnavailable(err)) {
    console.error('[db] Η βάση δεν απαντά:', err.code || err.message);
    return res.status(503).json({ error: 'errors.dbUnavailable' });
  }
  // Σφάλματα που πιάνει το ίδιο το Express (JSON που δεν διαβάζεται, 413 κ.λπ.).
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'errors.server' : STATUS_CODES[status] || 'errors.invalid' });
}
