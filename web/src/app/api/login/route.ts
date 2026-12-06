import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { allUsers, clearLoginAttempts, createSession, LOGIN_TRIES, LOGIN_WINDOW_MIN, noteLoginAttempt, verifyPassword } from "@/lib/auth";
import { errorResponse, json } from "@/lib/api";

/** Who can sign in (for the person picker). */
export async function GET() {
  await connection();
  const users = await allUsers();
  return json({ users: users.map((u) => ({ id: u.id, name: u.name, initial: u.initial, color: u.color })) });
}

export async function POST(req: Request) {
  await connection();
  try {
    const b = z.object({ userId: z.number().int(), password: z.string().min(1) }).parse(await req.json());
    const db = await getDb();
    const u = (await db.select().from(schema.users).where(eq(schema.users.id, b.userId)).limit(1))[0];
    if (!u) return json({ error: "密码不对" }, 401);
    // Count first, check second: a locked account never reaches the password check.
    const tries = await noteLoginAttempt(u.id);
    if (tries > LOGIN_TRIES) return json({ error: `错太多次了，${LOGIN_WINDOW_MIN} 分钟后再试` }, 429);
    if (!verifyPassword(b.password, u.passwordHash)) {
      const left = LOGIN_TRIES - tries;
      return json({ error: left > 0 ? `密码不对，还能试 ${left} 次` : `密码不对，${LOGIN_WINDOW_MIN} 分钟后再试` }, 401);
    }
    await clearLoginAttempts(u.id);
    await createSession(u.id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
