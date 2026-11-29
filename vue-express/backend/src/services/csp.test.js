// Η πολιτική CSP του nginx πρέπει να είναι ΑΚΡΙΒΩΣ αυτή που υπολογίζεται από το index.html:
// αν αλλάξει το inline script και ξεχαστεί το nginx.conf, οι ρυθμίσεις προσβασιμότητας θα μπλοκάρονταν.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { cspFor, inlineScriptHashes } from './csp.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const html = fs.readFileSync(path.join(root, 'frontend/index.html'), 'utf8');
const nginx = fs.readFileSync(path.join(root, 'frontend/nginx.conf'), 'utf8');

describe('Content-Security-Policy', () => {
  it('επιτρέπει το inline script μόνο με το hash του (όχι unsafe-inline για scripts)', () => {
    const csp = cspFor(html);
    expect(inlineScriptHashes(html)).toHaveLength(2); // ένα script, σε LF και CRLF
    expect(inlineScriptHashes(html.replace(/\n/g, '\r\n'))).toEqual(inlineScriptHashes(html)); // ίδιο αποτέλεσμα σε Windows
    expect(csp).toMatch(/script-src 'self' 'sha256-[A-Za-z0-9+/=]+' 'sha256-[A-Za-z0-9+/=]+' https:\/\/challenges\.cloudflare\.com;/);
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('το nginx.conf έχει ακριβώς την ίδια πολιτική', () => {
    const m = nginx.match(/add_header Content-Security-Policy "([^"]+)" always;/);
    expect(m?.[1]).toBe(cspFor(html));
  });
});
