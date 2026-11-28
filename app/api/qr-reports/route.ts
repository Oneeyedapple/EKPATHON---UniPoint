import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';
import { REPORTER_COOKIE, reporterHash } from '@/lib/crypto';
import { QR_PROBLEMS } from '@/lib/text';

const PROBLEMS = new Set<string>(QR_PROBLEMS.map((p) => p.id));

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const code = typeof body.code === 'string' ? body.code.toUpperCase().slice(0, 40) : '';
  const problem = typeof body.problem === 'string' ? body.problem : '';
  if (!code || !PROBLEMS.has(problem)) return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400 });

  const reporter = await reporterHash(req.cookies.get(REPORTER_COOKIE)?.value);
  if (!reporter) return NextResponse.json({ ok: false, error: 'no_token' }, { status: 400 });

  const sb = db();
  const { data: place } = await sb.from('places').select('id').eq('code', code).maybeSingle();
  if (!place) return NextResponse.json({ ok: false, error: 'unknown_place' }, { status: 404 });

  // Μία δήλωση ανά συσκευή και σημείο όσο το QR δεν έχει αντικατασταθεί
  const { data: existing } = await sb
    .from('qr_reports')
    .select('id')
    .eq('place_id', place.id)
    .eq('reporter_hash', reporter)
    .neq('status', 'replaced')
    .limit(1);
  if (existing && existing.length > 0) return NextResponse.json({ ok: true, duplicate: true });

  const { error } = await sb.from('qr_reports').insert({ place_id: place.id, problem, reporter_hash: reporter });
  if (error) return NextResponse.json({ ok: false, error: 'server_error' }, { status: 500 });
  await sb.from('places').update({ qr_status: 'reported' }).eq('id', place.id);
  return NextResponse.json({ ok: true });
}
