import { NextResponse, connection } from "next/server";
import { createSession, currentUser } from "@/lib/auth";
import { DEMO_SESSION_DAYS, demoMode } from "@/lib/demo/mode";
import { DemoGuardError, ensureDemo } from "@/lib/demo/seed";
import { isLang, LANG_COOKIE, LANG_MAX_AGE } from "@/lib/i18n";
import { cookies } from "next/headers";

/**
 * The open door. With DEMO_MODE on, seeds the made-up household if needed and signs the
 * visitor in as the first made-up person, with no password, and opens the Tonight screen.
 * With it off, this page does not exist.
 */
export async function GET(req: Request) {
  await connection();
  if (!demoMode()) return new NextResponse("Not found", { status: 404 });
  try {
    const people = await ensureDemo();
    const me = await currentUser();
    if (!me || !people.some((p) => p.id === me.id)) await createSession(people[0].id, DEMO_SESSION_DAYS);
    const res = NextResponse.redirect(new URL("/tonight", req.url), 303);
    // The demo opens in English. A visitor who picked Chinese with the switch keeps it.
    if (!isLang((await cookies()).get(LANG_COOKIE)?.value)) res.cookies.set(LANG_COOKIE, "en", { path: "/", maxAge: LANG_MAX_AGE, sameSite: "lax" });
    return res;
  } catch (e) {
    if (e instanceof DemoGuardError) return new NextResponse(e.message, { status: 409 });
    console.error("demo", e);
    return new NextResponse("The demo could not start. Try again in a minute.", { status: 500 });
  }
}
