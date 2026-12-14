import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, ne, lt, sql } from "drizzle-orm";
import { getDb, schema } from "./db";

const COOKIE = "fs_session";
const DAYS = 180;

export type User = typeof schema.users.$inferSelect;

export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 32);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [, saltHex, keyHex] = stored.split("$");
  if (!saltHex || !keyHex) return false;
  const key = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 32);
  return crypto.timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}

/** Wrong passwords allowed per account in one window before sign-in is locked. */
export const LOGIN_TRIES = 5;
export const LOGIN_WINDOW_MIN = 15;

/**
 * Counts a sign-in attempt before the password is checked, in one atomic update, so
 * parallel guesses can't slip past the limit. Returns the count in this window.
 */
export async function noteLoginAttempt(userId: number): Promise<number> {
  const db = await getDb();
  const fresh = sql`(${schema.users.settings}->>'loginWindow') is not null and (${schema.users.settings}->>'loginWindow')::timestamptz > now() - make_interval(mins => ${LOGIN_WINDOW_MIN})`;
  const rows = await db.update(schema.users).set({
    settings: sql`${schema.users.settings} || jsonb_build_object(
      'loginTries', case when ${fresh} then coalesce((${schema.users.settings}->>'loginTries')::int, 0) + 1 else 1 end,
      'loginWindow', case when ${fresh} then ${schema.users.settings}->'loginWindow' else to_jsonb(now()) end)`,
  }).where(eq(schema.users.id, userId)).returning({ settings: schema.users.settings });
  return rows[0]?.settings.loginTries ?? 0;
}

export async function clearLoginAttempts(userId: number) {
  const db = await getDb();
  await db.update(schema.users)
    .set({ settings: sql`${schema.users.settings} - 'loginTries' - 'loginWindow'` })
    .where(eq(schema.users.id, userId));
}

/** Signs out every other device after a password change. */
export async function dropOtherSessions(userId: number) {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  const db = await getDb();
  await db.delete(schema.sessions)
    .where(and(eq(schema.sessions.userId, userId), ne(schema.sessions.id, token ? sha(token) : "")));
}

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

export async function createSession(userId: number, days = DAYS) {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + days * 86400_000);
  await db.insert(schema.sessions).values({ id: sha(token), userId, expiresAt });
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sha(token)));
  }
  jar.delete(COOKIE);
}

/** The current session's id (sha256 of the cookie token), or null when signed out. Never the token itself. */
export async function sessionKey(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? sha(token) : null;
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const rows = await db
    .select({ user: schema.users, expiresAt: schema.sessions.expiresAt })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.id, sha(token)))
    .limit(1);
  const row = rows[0];
  if (!row || row.expiresAt < new Date()) return null;
  return row.user;
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) throw new AuthError();
  return u;
}

export class AuthError extends Error {
  constructor() { super("not signed in"); }
}

export async function partnerOf(user: User): Promise<User | null> {
  const db = await getDb();
  const rows = await db.select().from(schema.users).where(ne(schema.users.id, user.id)).limit(1);
  return rows[0] ?? null;
}

export async function allUsers(): Promise<User[]> {
  const db = await getDb();
  return db.select().from(schema.users).orderBy(schema.users.id);
}

export function newIngestToken() {
  return crypto.randomBytes(18).toString("base64url");
}
