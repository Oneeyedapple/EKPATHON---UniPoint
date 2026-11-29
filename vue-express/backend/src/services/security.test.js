import { describe, it, expect } from 'vitest';
import { base32Encode, totpAt, verifyTotp, hashPassword, verifyPassword } from './security.js';

describe('TOTP (RFC 6238)', () => {
  // Δοκιμαστικό μυστικό του RFC: "12345678901234567890" (SHA1). Ο RFC δίνει 8 ψηφία· κρατάμε τα 6 τελευταία.
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('ταιριάζει με τα διανύσματα του RFC', () => {
    expect(totpAt(secret, Math.floor(59 / 30))).toBe('287082');
    expect(totpAt(secret, Math.floor(1111111109 / 30))).toBe('081804');
    expect(totpAt(secret, Math.floor(1234567890 / 30))).toBe('005924');
  });
  it('δέχεται ±1 βήμα και απορρίπτει επανάληψη', () => {
    const now = 1234567890 * 1000;
    const step = Math.floor(now / 30000);
    expect(verifyTotp(secret, totpAt(secret, step - 1), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totpAt(secret, step), step, now)).toBeNull();
    expect(verifyTotp(secret, '000000', null, now)).toBeNull();
  });
});

describe('κωδικοί (scrypt)', () => {
  it('επαληθεύει σωστό και απορρίπτει λάθος', async () => {
    const h = await hashPassword('σωστός-κωδικός-1');
    expect(h.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('σωστός-κωδικός-1', h)).toBe(true);
    expect(await verifyPassword('λάθος', h)).toBe(false);
    expect(await verifyPassword('οτιδήποτε', null)).toBe(false);
  });
});
