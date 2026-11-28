import { NextResponse, type NextRequest } from 'next/server';
import { STAFF_COOKIE } from '@/lib/crypto';

export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL('/', req.url), 303);
  res.cookies.delete(STAFF_COOKIE);
  return res;
}
