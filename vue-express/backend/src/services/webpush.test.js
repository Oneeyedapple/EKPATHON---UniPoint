// Web Push: η κρυπτογράφηση ελέγχεται με το παράδειγμα του RFC 8291 (Παράρτημα A),
// με αντίστροφη αποκρυπτογράφηση από την πλευρά του browser, και η υπογραφή VAPID με το δημόσιο κλειδί.
import crypto from 'node:crypto';
import { describe, it, expect, beforeAll } from 'vitest';

const RFC = {
  plaintext: 'When I grow up, I want to be a watermelon',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  body:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

// Αποκρυπτογράφηση όπως ο browser (ua = user agent): ανεξάρτητος έλεγχος της ροής.
function decrypt(body, uaPrivate, uaPublic, auth) {
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const asPublic = body.subarray(21, 21 + idlen);
  const ct = body.subarray(21 + idlen);
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(uaPrivate, 'base64url'));
  const shared = ecdh.computeSecret(asPublic);
  const ua = Buffer.from(uaPublic, 'base64url');
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.from(auth, 'base64url'), info, 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  expect(out.at(-1)).toBe(2); // οριοθέτης τελευταίας εγγραφής
  return out.subarray(0, -1).toString();
}

let wp;
beforeAll(async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  process.env.VAPID_PRIVATE_KEY = jwk.d;
  process.env.VAPID_PUBLIC_KEY = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  process.env.VAPID_SUBJECT = 'mailto:test@unipoint.test';
  wp = await import('./webpush.js');
  wp._pub = publicKey;
});

describe('Web Push (RFC 8291 / RFC 8292)', () => {
  it('παράγει ακριβώς το σώμα του παραδείγματος του RFC 8291', () => {
    const body = wp.encryptPayload(RFC.plaintext, { p256dh: RFC.uaPublic, auth: RFC.auth }, { asPrivate: RFC.asPrivate, salt: RFC.salt });
    expect(body.toString('base64url')).toBe(RFC.body);
  });

  it('με τυχαία κλειδιά: ο browser το αποκρυπτογραφεί σωστά (και ελληνικά)', () => {
    const msg = JSON.stringify({ title: 'Λειτουργεί ξανά: Ανελκυστήρας', url: 'https://unipoint.gr/p/X' });
    const body = wp.encryptPayload(msg, { p256dh: RFC.uaPublic, auth: RFC.auth });
    expect(body.readUInt32BE(16)).toBe(4096);
    expect(decrypt(body, RFC.uaPrivate, RFC.uaPublic, RFC.auth)).toBe(msg);
  });

  it('το VAPID JWT υπογράφεται ES256 και επαληθεύεται με το δημόσιο κλειδί', () => {
    const jwt = wp.vapidJwt('https://fcm.googleapis.com/fcm/send/abc', 1_700_000_000_000);
    const [h, c, s] = jwt.split('.');
    expect(JSON.parse(Buffer.from(h, 'base64url'))).toEqual({ typ: 'JWT', alg: 'ES256' });
    const claims = JSON.parse(Buffer.from(c, 'base64url'));
    expect(claims.aud).toBe('https://fcm.googleapis.com');
    expect(claims.sub).toBe('mailto:test@unipoint.test');
    expect(claims.exp).toBe(1_700_000_000 + 12 * 3600);
    const ok = crypto.verify('sha256', Buffer.from(`${h}.${c}`), { key: wp._pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
    expect(ok).toBe(true);
  });
});
