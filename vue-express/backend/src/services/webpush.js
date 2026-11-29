// Web Push χωρίς εξωτερικό πακέτο: μόνο node:crypto και fetch.
//   · Κρυπτογράφηση του περιεχομένου: RFC 8291 (aes128gcm, RFC 8188), ώστε η υπηρεσία push
//     (Google, Mozilla, Apple) να μη βλέπει τι γράφει η ειδοποίηση.
//   · Ταυτοποίηση του server: VAPID (RFC 8292), JWT ES256 με τα κλειδιά του .env.
// Δημιουργία κλειδιών: npm run setup (τα γράφει στο .env) ή node backend/src/scripts/vapid-keys.js
import crypto from 'node:crypto';
import { config } from '../config.js';

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const unb64u = (s) => Buffer.from(String(s), 'base64url');

export const pushConfigured = () => Boolean(config.vapidPublicKey && config.vapidPrivateKey);

let privateKeyObj = null;
function vapidKey() {
  if (privateKeyObj) return privateKeyObj;
  const pub = unb64u(config.vapidPublicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID_PUBLIC_KEY: μη έγκυρο κλειδί P-256.');
  privateKeyObj = crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: config.vapidPrivateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: 'jwk',
  });
  return privateKeyObj;
}

/** VAPID JWT για το origin της υπηρεσίας push. */
export function vapidJwt(endpoint, now = Date.now()) {
  const aud = new URL(endpoint).origin;
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: config.vapidSubject }));
  const sig = crypto.sign('sha256', Buffer.from(`${header}.${claims}`), { key: vapidKey(), dsaEncoding: 'ieee-p1363' });
  return `${header}.${claims}.${b64u(sig)}`;
}

/**
 * Κρυπτογράφηση RFC 8291. Τα asPrivate/salt δίνονται μόνο στα tests (διανύσματα του RFC).
 * @returns {Buffer} σώμα aes128gcm: salt(16) | rs(4) | idlen(1) | as_public(65) | ciphertext
 */
export function encryptPayload(plaintext, { p256dh, auth }, { asPrivate, salt } = {}) {
  const uaPublic = unb64u(p256dh);
  const authSecret = unb64u(auth);
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error('Μη έγκυρα κλειδιά συνδρομής push.');
  const ecdh = crypto.createECDH('prime256v1');
  if (asPrivate) ecdh.setPrivateKey(unb64u(asPrivate));
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const saltBuf = salt ? unb64u(salt) : crypto.randomBytes(16);

  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, authSecret, keyInfo, 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, saltBuf, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, saltBuf, Buffer.from('Content-Encoding: nonce\0'), 12));

  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  // Μία εγγραφή: περιεχόμενο + οριοθέτης τελευταίας εγγραφής (0x02).
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(plaintext), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([saltBuf, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

/**
 * Στέλνει μία ειδοποίηση. Επιστρέφει true όταν η συνδρομή δεν υπάρχει πια (404/410) και πρέπει να σβηστεί.
 * @param {{endpoint:string, keys:{p256dh:string, auth:string}}} sub
 * @param {{title:string, body:string, url:string, tag?:string, lang?:string}} msg
 */
export async function sendPush(sub, msg, { ttl = 24 * 3600 } = {}) {
  if (!pushConfigured()) throw new Error('Δεν έχουν οριστεί VAPID κλειδιά.');
  const body = encryptPayload(JSON.stringify(msg), sub.keys);
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      TTL: String(ttl),
      Urgency: 'normal',
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      Authorization: `vapid t=${vapidJwt(sub.endpoint)}, k=${config.vapidPublicKey}`,
    },
    body,
    signal: AbortSignal.timeout(10_000),
  });
  if (res.status === 404 || res.status === 410) return true;
  if (!res.ok) throw new Error(`push ${res.status}`);
  return false;
}
