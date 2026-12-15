import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { allUsers, clearLoginAttempts, createSession, LOGIN_TRIES, LOGIN_WINDOW_MIN, noteLoginAttempt, verifyPassword } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";
import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";
import { auth } from "@/lib/i18n/ui/auth";

/** Who can sign in (for the person picker). */
export async function GET() {
  await connection();
  const users = await allUsers();
  return json({ users: users.map((u) => ({ id: u.id, name: u.name, initial: u.initial, color: u.color })) });
}

export async function POST(req: Request) {
  await connection();
  const s = t(auth, await getLang());
  try {
    const b = z.object({ userId: z.number().int(), password: z.string().min(1) }).parse(await req.json());
    const db = await getDb();
    const u = (await db.select().from(schema.users).where(eq(schema.users.id, b.userId)).limit(1))[0];
    if (!u) return json({ error: s.wrong }, 401);
    // Count first, check second: a locked account never reaches the password check.
    const tries = await noteLoginAttempt(u.id);
    if (tries > LOGIN_TRIES) return json({ error: s.locked(LOGIN_WINDOW_MIN) }, 429);
    if (!verifyPassword(b.password, u.passwordHash)) {
      const left = LOGIN_TRIES - tries;
      return json({ error: left > 0 ? s.wrongLeft(left) : s.wrongWait(LOGIN_WINDOW_MIN) }, 401);
    }
    await clearLoginAttempts(u.id);
    await createSession(u.id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
