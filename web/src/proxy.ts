import { NextResponse, type NextRequest } from "next/server";
import { demoMode } from "@/lib/demo/mode";

/**
 * Pages need a session cookie; without one, go to /login (which sends to /setup
 * on first run). This only checks the cookie is present: every API route checks
 * the session properly against the database.
 *
 * In demo mode there is no login and no setup: both go to /demo, which signs the visitor in.
 */
export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const open = path === "/login" || path === "/setup";
  if (demoMode() && (open || !req.cookies.has("fs_session"))) return to(req, "/demo");
  if (open || req.cookies.has("fs_session")) return NextResponse.next();
  return to(req, "/login");
}

function to(req: NextRequest, pathname: string) {
  const url = req.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/tonight", "/today", "/activity", "/settings", "/workout/:path*", "/login", "/setup"],
};
