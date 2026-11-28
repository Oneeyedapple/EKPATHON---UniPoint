import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/supabase';

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const status = String((await req.formData()).get('status') ?? '');
  if (!/^\d+$/.test(id) || !['printed', 'replaced'].includes(status)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const sb = db();
  const { data: row } = await sb.from('qr_reports').update({ status }).eq('id', Number(id)).select('place_id').single();
  if (row) {
    await sb.from('places').update({ qr_status: status === 'replaced' ? 'ok' : 'printed' }).eq('id', row.place_id);
  }
  return NextResponse.redirect(new URL('/ops?m=qr', req.url), 303);
}
