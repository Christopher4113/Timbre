import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Optimistic gate: bounces requests with no session cookie before they render.
// Real checks (session in DB, consent, rate limits) happen in lib/session.ts.
// /api/mcp checks its own bearer tokens; /.well-known is public OAuth discovery.
const PUBLIC_API = ["/api/auth", "/api/webhooks", "/api/inngest", "/api/mcp", "/.well-known"];
const PUBLIC_PAGES = ["/login", "/signup", "/forgot-password", "/reset-password", "/sample"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_API.some((p) => pathname.startsWith(p))) return NextResponse.next();
  if (PUBLIC_PAGES.includes(pathname)) return NextResponse.next();
  if (getSessionCookie(req)) return NextResponse.next();

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  // Everything except the landing page, Next internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|ico|webp|mp4|txt)$|$).+)"],
};
