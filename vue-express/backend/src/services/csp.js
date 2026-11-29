// Content-Security-Policy του frontend, ΙΔΙΑ για τους δύο τρόπους παραγωγής:
//   · nginx (frontend/nginx.conf, docker compose)  · Express με SERVE_FRONTEND=true (ένα container).
// Το μικρό inline script του index.html (εφαρμόζει τις ρυθμίσεις προσβασιμότητας πριν φανεί η σελίδα)
// επιτρέπεται με το sha256 του, όχι με 'unsafe-inline': κανένα άλλο inline script δεν τρέχει.
// Το test csp.test.js ελέγχει ότι το nginx.conf έχει ακριβώς αυτή την πολιτική.
import crypto from 'node:crypto';

const sha = (text) => `'sha256-${crypto.createHash('sha256').update(text).digest('base64')}'`;

// Δύο hashes ανά script: με αλλαγές γραμμής LF και CRLF. Σε checkout στα Windows (core.autocrlf)
// το index.html έχει CRLF και ο browser υπολογίζει το hash στα bytes που λαμβάνει.
export function inlineScriptHashes(html) {
  const out = [];
  for (const m of String(html).replace(/\r\n/g, '\n').matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    out.push(sha(m[1]), sha(m[1].replace(/\n/g, '\r\n')));
  }
  return out;
}

export function cspFor(html) {
  return [
    "default-src 'self'",
    `script-src 'self' ${inlineScriptHashes(html).join(' ')} https://challenges.cloudflare.com`.replace(/\s+/g, ' '),
    // 'unsafe-inline' μόνο για στυλ: ο χάρτης (Leaflet) και το Vue γράφουν στυλ σε στοιχεία.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    'frame-src https://challenges.cloudflare.com',
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
