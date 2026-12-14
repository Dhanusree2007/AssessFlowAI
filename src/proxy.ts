import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  getDashboardPathForRole,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";

const ROLE_ROUTE_PREFIXES: Record<string, string> = {
  "/admin": "ADMIN",
  "/hod": "HOD",
  "/teacher": "TEACHER",
  "/student": "STUDENT",
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL(getDashboardPathForRole(session.role), request.url));
  }

  const isProtectedDashboard =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/hod") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/student") ||
    pathname.startsWith("/settings");

  if (isProtectedDashboard && !session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (session) {
    for (const [prefix, requiredRole] of Object.entries(ROLE_ROUTE_PREFIXES)) {
      if (pathname.startsWith(prefix) && session.role !== requiredRole) {
        return NextResponse.redirect(new URL(getDashboardPathForRole(session.role), request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/admin/:path*", "/hod/:path*", "/teacher/:path*", "/student/:path*", "/settings/:path*"],
};
