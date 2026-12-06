import { NextResponse, type NextRequest } from "next/server";

/**
 * Pages need a session cookie; without one, go to /login (which sends to /setup
 * on first run). This only checks the cookie is present: every API route checks
 * the session properly against the database.
 */
export function proxy(req: NextRequest) {
  if (req.cookies.has("fs_session")) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/", "/today", "/settings", "/workout/:path*"],
};
