import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== 'true') {
    return NextResponse.json({ ok: false, error: 'demo_only' }, { status: 403 });
  }
  const { error } = await db().rpc('seed_demo');
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.redirect(new URL('/ops?m=reset', req.url), 303);
}
