import { HttpError } from './http.js';
import { loadSession, SESSION_COOKIE } from '../services/auth.js';
import { config } from '../config.js';

// Φορτώνει τον χρήστη από το cookie (αν υπάρχει). Δεν απορρίπτει.
export async function attachUser(req, res, next) {
  try {
    req.user = await loadSession(req.cookies?.[SESSION_COOKIE]);
    next();
  } catch (err) {
    next(err);
  }
}

// Συνδεδεμένος ΚΑΙ με ολοκληρωμένο MFA (αν απαιτείται).
export function requireStaff(req, res, next) {
  if (!req.user) return next(new HttpError(401, 'errors.loginRequired'));
  if (config.mfaRequired && !req.user.mfaOk) return next(new HttpError(401, 'errors.mfaRequired'));
  next();
}

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) return next(new HttpError(401, 'errors.loginRequired'));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, 'errors.forbidden'));
    next();
  };

export function requireDemo(req, res, next) {
  if (!config.demoMode) return next(new HttpError(404, 'errors.notFound'));
  next();
}
