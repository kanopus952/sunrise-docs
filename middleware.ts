import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_ADMIN_PATHS = new Set(["/admin/login", "/api/auth/login"]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0];
  const canonicalHost = process.env.CANONICAL_HOST ?? "wiki.team.ss14.org";

  if (host === `www.${canonicalHost}`) {
    const url = request.nextUrl.clone();
    url.host = canonicalHost;
    return NextResponse.redirect(url, 301);
  }

  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (!PUBLIC_ADMIN_PATHS.has(pathname)) {
      const session = request.cookies.get("sunrise_session")?.value;
      if (!session) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/admin/login";
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};