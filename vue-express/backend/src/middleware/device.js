// Ανώνυμη ταυτότητα συσκευής για τις αναφορές (το «cookie αναφοράς» της σελίδας απορρήτου).
// Δεν είναι λογαριασμός: ένα τυχαίο id, ώστε η ίδια συσκευή να μη μετρά δύο φορές στο ίδιο συμβάν.
// Στη βάση γράφεται μόνο το HMAC του (και της IP), ποτέ η τιμή αυτούσια.
import { randomToken, hmac } from '../services/security.js';
import { cookieOpts } from './http.js';

const COOKIE = 'up_dev';
const YEAR = 365 * 24 * 3600 * 1000;

export function device(req, res, next) {
  let id = req.cookies?.[COOKIE];
  if (!id || !/^[A-Za-z0-9_-]{20,64}$/.test(id)) {
    id = randomToken(24);
    res.cookie(COOKIE, id, cookieOpts(YEAR));
  }
  req.deviceHash = hmac(id, 'device');
  req.ipHash = req.ip ? hmac(req.ip, 'ip') : null;
  next();
}
