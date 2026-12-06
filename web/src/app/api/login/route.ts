import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { allUsers, createSession, verifyPassword } from "@/lib/auth";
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
    if (!u || !verifyPassword(b.password, u.passwordHash)) return json({ error: "密码不对" }, 401);
    await createSession(u.id);
    return json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
