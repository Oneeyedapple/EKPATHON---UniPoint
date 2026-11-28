import { NextResponse, type NextRequest } from 'next/server';
import { REPORTER_COOKIE, STAFF_COOKIE, randomHex, verifyStaffSession } from '@/lib/crypto';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Σελίδες προσωπικού και ομάδας: κοινός κωδικός επίδειξης
  const isProtected =
    (pathname.startsWith('/staff') && !pathname.startsWith('/staff/login')) ||
    pathname.startsWith('/ops') ||
    (pathname.startsWith('/api/staff') && pathname !== '/api/staff/login') ||
    pathname.startsWith('/api/ops');
  if (isProtected) {
    const ok = await verifyStaffSession(request.cookies.get(STAFF_COOKIE)?.value);
    if (!ok) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
      }
      const url = request.nextUrl.clone();
      url.pathname = '/staff/login';
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }

  const response = NextResponse.next();

  // Ανώνυμο token συσκευής για τον έλεγχο spam (90 ημέρες, μόνο HttpOnly cookie)
  if (!request.cookies.get(REPORTER_COOKIE)) {
    response.cookies.set(REPORTER_COOKIE, randomHex(32), {
      httpOnly: true,
      secure: request.nextUrl.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 90,
    });
  }
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|fonts/|favicon|qr/|manifest).*)'],
};
