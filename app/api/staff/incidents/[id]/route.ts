import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
  const form = await req.formData();
  const action = String(form.get('action') ?? '');
  const sb = db();
  let ok = 'in_progress';
  if (action === 'resolve') {
    const { error } = await sb.rpc('close_incident', { p_incident: id, p_reason: 'institution' });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    ok = 'resolved';
  } else if (action === 'in_progress') {
    const { error } = await sb.rpc('set_in_progress', { p_incident: id });
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  } else {
    return NextResponse.json({ ok: false, error: 'bad_action' }, { status: 400 });
  }
  return NextResponse.redirect(new URL(`/staff/incidents/${id}?ok=${ok}`, req.url), 303);
}
