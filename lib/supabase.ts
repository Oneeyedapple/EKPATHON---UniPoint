import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let admin: SupabaseClient | null = null;

/** Client με service role: μόνο στον server. Όλες οι αλλαγές περνούν από εδώ. */
export function db(): SupabaseClient {
  if (admin) return admin;
  const url = supabaseUrl();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new Error('Λείπουν NEXT_PUBLIC_SUPABASE_URL ή SUPABASE_SERVICE_ROLE_KEY');
  }
  admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

/**
 * Κρατά μόνο τη βασική διεύθυνση (https://xxxx.supabase.co), ακόμη κι αν στη Vercel
 * μπήκε με διαδρομή όπως /rest/v1/. Αλλιώς η Supabase απαντά PGRST125.
 */
export function supabaseUrl(): string | undefined {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return undefined;
  try {
    return new URL(raw).origin;
  } catch {
    return raw.replace(/\/(rest|auth|realtime)\/v1.*$/, '').replace(/\/+$/, '');
  }
}
