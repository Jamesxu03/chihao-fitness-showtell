import "server-only";
import { headers } from "next/headers";
import { and, count, eq, gt } from "drizzle-orm";
import { getDb, schema } from "../db";
import { sessionKey } from "../auth";
import { demoMode } from "../demo/mode";
import { aiAvailable } from "./gemini";
import { dict, t, type Lang } from "../i18n";
import { defaultLang } from "../i18n/server";

/**
 * Protects the model key in the public demo. Every model call first takes one unit here.
 * Outside demo mode only the key matters. In demo mode there are three limits:
 * per visitor (session) per hour, per address per hour (3x, for people sharing one),
 * and for the whole demo per day. When any is hit, callers fall back to the fixed rules
 * and say so. The check and the insert are not one atomic step, so a burst of parallel
 * requests can go a call or two over; the limits are a cost guard, not a security boundary.
 */
export type ModelGate = { ok: true } | { ok: false; reason: "no_key" | "limit" };
export type ModelStatus = { mode: "model"; left: number | null } | { mode: "rules"; reason: "no_key" | "limit" };

const positive = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : d;
};
export const perHour = () => positive(process.env.DEMO_AI_PER_HOUR, 10);
export const perDay = () => positive(process.env.DEMO_AI_PER_DAY, 300);

async function who(): Promise<{ visitor: string; ip: string | null }> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || null;
  return { visitor: (await sessionKey()) ?? "anon", ip };
}

async function callsLeft(v: { visitor: string; ip: string | null }): Promise<number> {
  const db = await getDb();
  const t = schema.aiCalls;
  const hourAgo = new Date(Date.now() - 3600_000);
  const dayAgo = new Date(Date.now() - 86400_000);
  const n = async (where: ReturnType<typeof and>) => Number((await db.select({ n: count() }).from(t).where(where))[0]?.n ?? 0);
  const mine = await n(and(eq(t.visitor, v.visitor), gt(t.createdAt, hourAgo)));
  const fromIp = v.ip ? await n(and(eq(t.ip, v.ip), gt(t.createdAt, hourAgo))) : 0;
  const all = await n(gt(t.createdAt, dayAgo));
  return Math.max(0, Math.min(perHour() - mine, perHour() * 3 - fromIp, perDay() - all));
}

/** Take one model call if allowed; records it. Call right before the model, not before. */
export async function takeModelCall(): Promise<ModelGate> {
  if (!aiAvailable()) return { ok: false, reason: "no_key" };
  if (!demoMode()) return { ok: true };
  const v = await who();
  if ((await callsLeft(v)) <= 0) return { ok: false, reason: "limit" };
  const db = await getDb();
  await db.insert(schema.aiCalls).values(v);
  return { ok: true };
}

/** For the interface: is the model in use, and how many calls are left this hour. */
export async function modelStatus(): Promise<ModelStatus> {
  if (!aiAvailable()) return { mode: "rules", reason: "no_key" };
  if (!demoMode()) return { mode: "model", left: null };
  const left = await callsLeft(await who());
  return left > 0 ? { mode: "model", left } : { mode: "rules", reason: "limit" };
}

const NOTE = dict({
  en: "The demo has used up its AI allowance for now, so only the fixed rules are on.",
  zh: "这次演示的 AI 用量到上限了，现在只用固定规则。",
});

/** Said in chat when a model step was skipped because of the demo limit. */
export const limitNote = (lang: Lang) => t(NOTE, lang);

/**
 * The note in the default language, read when used (English once DEMO_MODE is on).
 * Kept for older callers and tests; new code uses limitNote(lang).
 */
export const LIMIT_NOTE = { toString: () => limitNote(defaultLang()) } as unknown as string;
