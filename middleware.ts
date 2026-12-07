import { NextResponse, type NextRequest } from 'next/server';

// Cheap gate only: it checks that a session cookie exists. Every admin page
// re-checks the session and the admin_users row server-side.
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const hasSession = request.cookies
      .getAll()
      .some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin/login';
      url.search = '?error=session';
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
