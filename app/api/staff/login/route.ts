import { NextResponse, type NextRequest } from 'next/server';
import { STAFF_COOKIE, checkPassword, makeStaffSession } from '@/lib/crypto';

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const password = String(form.get('password') ?? '');
  const nextRaw = String(form.get('next') ?? '/staff');
  const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '/staff';

  if (!(await checkPassword(password))) {
    const url = new URL('/staff/login', req.url);
    url.searchParams.set('next', next);
    url.searchParams.set('e', '1');
    return NextResponse.redirect(url, 303);
  }
  const res = NextResponse.redirect(new URL(next, req.url), 303);
  res.cookies.set(STAFF_COOKIE, await makeStaffSession(), {
    httpOnly: true,
    secure: req.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 12 * 3600,
  });
  return res;
}
