// Κρυπτογραφία μόνο με το node:crypto (χωρίς εξωτερικά πακέτα):
// hashes, HMAC, τυχαία tokens, scrypt για κωδικούς, TOTP (RFC 6238) για το MFA.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { config } from '../config.js';

const scryptAsync = promisify(crypto.scrypt);

export const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

// HMAC με το TOKEN_HMAC_SECRET: για IP, cookie συσκευής κ.λπ. (ποτέ η τιμή αυτούσια στη βάση).
export const hmac = (s, purpose = 'generic') =>
  crypto.createHmac('sha256', config.tokenSecret).update(`${purpose}:${s}`).digest('base64url');

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');

// ---------- Κωδικοί (scrypt) ----------
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt$')) {
    // Ίδιος χρόνος και όταν δεν υπάρχει χρήστης/κωδικός (δεν αποκαλύπτουμε ποιο email υπάρχει).
    await scryptAsync('x', 'salt-salt-salt-1', SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
    return false;
  }
  const [, N, r, p, saltB64, keyB64] = stored.split('$');
  const expected = Buffer.from(keyB64, 'base64url');
  const key = await scryptAsync(password.normalize('NFKC'), Buffer.from(saltB64, 'base64url'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return crypto.timingSafeEqual(key, expected);
}

// ---------- TOTP (Google Authenticator, Authy, 1Password, …) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(str) {
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export const newTotpSecret = () => base32Encode(crypto.randomBytes(20));

export function totpAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const off = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(off) & 0x7fffffff) % 1_000_000).toString();
  return code.padStart(6, '0');
}

/**
 * Ελέγχει κωδικό TOTP με ανοχή ±1 βήμα (30″). Επιστρέφει το βήμα που ταίριαξε ή null.
 * lastStep: το τελευταίο βήμα που χρησιμοποιήθηκε (ο ίδιος κωδικός δεν ξαναδουλεύει).
 */
export function verifyTotp(secret, code, lastStep = null, now = Date.now()) {
  if (!secret || !/^\d{6}$/.test(code)) return null;
  const step = Math.floor(now / 30000);
  for (const s of [step, step - 1, step + 1]) {
    if (lastStep !== null && s <= Number(lastStep)) continue;
    const expected = totpAt(secret, s);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return s;
  }
  return null;
}

export const totpUri = (secret, email) =>
  `otpauth://totp/${encodeURIComponent(`UniPoint:${email}`)}?secret=${secret}&issuer=UniPoint&algorithm=SHA1&digits=6&period=30`;
