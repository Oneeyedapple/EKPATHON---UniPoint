import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';
import { sha256 } from '@/lib/crypto';

export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!/^[0-9a-f]{48}$/.test(token)) {
    return NextResponse.redirect(new URL(`/a/${token}?e=1`, req.url), 303);
  }
  const { data, error } = await db().rpc('use_action_token', { p_token_hash: await sha256(token) });
  const ok = !error && (data as { ok?: boolean })?.ok;
  return NextResponse.redirect(new URL(`/a/${token}?${ok ? 'done=1' : 'e=1'}`, req.url), 303);
}
