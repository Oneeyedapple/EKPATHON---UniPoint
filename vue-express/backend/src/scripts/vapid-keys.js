// Νέο ζεύγος κλειδιών VAPID για Web Push (P-256). Αντιγράψτε τις δύο γραμμές στο .env.
//   node backend/src/scripts/vapid-keys.js
// Το npm run setup το κάνει μόνο του όταν λείπουν. ΜΗΝ τα αλλάζετε μετά: οι υπάρχουσες συνδρομές θα σταματήσουν.
import crypto from 'node:crypto';

export function vapidKeys() {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]);
  return { VAPID_PUBLIC_KEY: pub.toString('base64url'), VAPID_PRIVATE_KEY: jwk.d };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('vapid-keys.js')) {
  const k = vapidKeys();
  console.log(`VAPID_PUBLIC_KEY=${k.VAPID_PUBLIC_KEY}\nVAPID_PRIVATE_KEY=${k.VAPID_PRIVATE_KEY}`);
}
