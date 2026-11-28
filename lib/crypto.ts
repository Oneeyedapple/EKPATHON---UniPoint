// Web Crypto: δουλεύει και στο proxy και στα route handlers.

const enc = new TextEncoder();

function secret(): string {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 16) throw new Error('Λείπει ή είναι πολύ μικρό το APP_SECRET');
  return s;
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmac(value: string, purpose: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(`${purpose}:${secret()}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(value)));
}

export async function sha256(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(value)));
}

export function randomHex(bytes = 32): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export const STAFF_COOKIE = 'up_staff';
export const REPORTER_COOKIE = 'up_rt';
const STAFF_HOURS = 12;

export async function makeStaffSession(): Promise<string> {
  const exp = Date.now() + STAFF_HOURS * 3600 * 1000;
  return `${exp}.${await hmac(String(exp), 'staff')}`;
}

export async function verifyStaffSession(value: string | undefined): Promise<boolean> {
  if (!value) return false;
  const [exp, sig] = value.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(exp, 'staff'));
}

export async function checkPassword(input: string): Promise<boolean> {
  const expected = process.env.DEMO_STAFF_PASSWORD;
  if (!expected) return false;
  return safeEqual(await sha256(input), await sha256(expected));
}

/** Το token της συσκευής δεν αποθηκεύεται ποτέ: μόνο το HMAC του. */
export async function reporterHash(token: string | undefined): Promise<string | null> {
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  return hmac(token, 'reporter');
}
