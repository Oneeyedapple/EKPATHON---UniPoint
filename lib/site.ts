import 'server-only';
import { headers } from 'next/headers';

/** Η δημόσια διεύθυνση για τα QR: NEXT_PUBLIC_SITE_URL ή, αν λείπει, ο host του αιτήματος. */
export async function siteUrl(): Promise<string> {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (env) return env.replace(/\/+$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}
