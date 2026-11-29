import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';
import { REPORTER_COOKIE, reporterHash } from '@/lib/crypto';
import { CATEGORIES, QUICK_DETAILS } from '@/lib/text';

const KINDS = new Set(['problem', 'still_broken', 'works']);

function bad(error: string, status = 400) {
  return NextResponse.json({ ok: false, error }, { status });
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad('bad_json');
  }

  // Παγίδα για bots: αν είναι συμπληρωμένο, απαντάμε «ok» χωρίς να καταγράψουμε τίποτα.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    await db().from('abuse_events').insert({ reason: 'honeypot' });
    return NextResponse.json({ ok: true, held: true });
  }

  const code = typeof body.code === 'string' ? body.code.slice(0, 40) : '';
  const kind = typeof body.kind === 'string' ? body.kind : '';
  if (!code || !KINDS.has(kind)) return bad('bad_request');

  const category = CATEGORIES.find((c) => c.id === body.category)?.id ?? null;
  if (kind === 'problem' && !category) return bad('bad_category');

  const options = category ? QUICK_DETAILS[category] : [];
  const details = Array.isArray(body.details)
    ? body.details.filter((d): d is string => typeof d === 'string' && options.includes(d)).slice(0, 6)
    : [];
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (kind === 'problem' && category === 'other' && !text) return bad('description_required');
  if (text.length > 500) return bad('too_long');
  const idem = typeof body.idempotencyKey === 'string' ? body.idempotencyKey.slice(0, 80) : null;

  const reporter = await reporterHash(req.cookies.get(REPORTER_COOKIE)?.value);
  if (!reporter) return bad('no_token', 400);

  const { data, error } = await db().rpc('submit_report', {
    p_code: code,
    p_kind: kind,
    p_category: category,
    p_details: details,
    p_body: text || null,
    p_reporter: reporter,
    p_idem: idem,
  });
  if (error) {
    console.error('submit_report', error);
    return bad('server_error', 500);
  }
  const result = data as { ok: boolean; error?: string };
  return NextResponse.json(result, { status: result.ok ? 200 : result.error === 'unknown_place' ? 404 : 400 });
}
