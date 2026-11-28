import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  const { data, error } = await db().rpc('run_digest');
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  const m = Number(data) > 0 ? 'digest' : 'nodigest';
  const back = req.headers.get('referer')?.includes('/ops/inbox') ? '/ops/inbox' : '/ops';
  return NextResponse.redirect(new URL(`${back}?m=${m}`, req.url), 303);
}
