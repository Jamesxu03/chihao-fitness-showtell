import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { localDay } from "../time";

/**
 * WHOOP official API (OAuth 2.0, v2 endpoints). Needs a free developer app:
 * https://developer.whoop.com → set WHOOP_CLIENT_ID / WHOOP_CLIENT_SECRET in
 * .env.local and add <APP_URL>/api/whoop/callback as the redirect URL.
 */
const AUTH = "https://api.prod.whoop.com/oauth/oauth2/auth";
const TOKEN = "https://api.prod.whoop.com/oauth/oauth2/token";
const API = "https://api.prod.whoop.com/developer/v2";
export const WHOOP_SCOPES = "offline read:recovery read:sleep read:cycles";

export function whoopConfigured() {
  return Boolean(process.env.WHOOP_CLIENT_ID && process.env.WHOOP_CLIENT_SECRET);
}

export function authorizeUrl(redirectUri: string, state: string) {
  const p = new URLSearchParams({
    response_type: "code", client_id: process.env.WHOOP_CLIENT_ID!, redirect_uri: redirectUri, scope: WHOOP_SCOPES, state,
  });
  return `${AUTH}?${p}`;
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number };

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...body, client_id: process.env.WHOOP_CLIENT_ID!, client_secret: process.env.WHOOP_CLIENT_SECRET! }),
  });
  if (!res.ok) throw new Error(`WHOOP token ${res.status}`);
  return res.json();
}

async function saveToken(userId: number, t: TokenResponse) {
  const db = await getDb();
  const v = { accessToken: t.access_token, refreshToken: t.refresh_token ?? null, expiresAt: new Date(Date.now() + (t.expires_in - 60) * 1000) };
  await db.insert(schema.oauthTokens).values({ userId, provider: "whoop", ...v })
    .onConflictDoUpdate({ target: [schema.oauthTokens.userId, schema.oauthTokens.provider], set: v });
}

export async function exchangeCode(userId: number, code: string, redirectUri: string) {
  await saveToken(userId, await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri }));
}

async function accessToken(userId: number): Promise<string | null> {
  const db = await getDb();
  const row = (await db.select().from(schema.oauthTokens)
    .where(and(eq(schema.oauthTokens.userId, userId), eq(schema.oauthTokens.provider, "whoop"))).limit(1))[0];
  if (!row) return null;
  if (row.expiresAt && row.expiresAt > new Date()) return row.accessToken;
  if (!row.refreshToken) return null;
  const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: row.refreshToken, scope: "offline" });
  await saveToken(userId, { ...t, refresh_token: t.refresh_token ?? row.refreshToken });
  return t.access_token;
}

export async function whoopConnected(userId: number) {
  const db = await getDb();
  const r = await db.select({ id: schema.oauthTokens.id }).from(schema.oauthTokens)
    .where(and(eq(schema.oauthTokens.userId, userId), eq(schema.oauthTokens.provider, "whoop"))).limit(1);
  return r.length > 0;
}

type Recovery = { created_at: string; score_state: string; score?: { recovery_score: number; resting_heart_rate: number; hrv_rmssd_milli: number } };
type Sleep = { end: string; nap: boolean; score_state: string; score?: { stage_summary?: { total_in_bed_time_milli: number; total_awake_time_milli: number } } };

async function get<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`WHOOP ${path} ${res.status}`);
  return res.json();
}

/** Pull the last ~10 days of recovery and sleep into wearable_daily. */
export async function syncWhoop(userId: number): Promise<number> {
  const token = await accessToken(userId);
  if (!token) return 0;
  const rec = await get<{ records: Recovery[] }>(token, "/recovery?limit=10");
  const sleep = await get<{ records: Sleep[] }>(token, "/activity/sleep?limit=15");
  const byDay = new Map<string, { recovery?: number; hrv?: number; rhr?: number; sleepHours?: number }>();
  for (const r of rec.records ?? []) {
    if (r.score_state !== "SCORED" || !r.score) continue;
    const d = localDay(new Date(r.created_at));
    byDay.set(d, { ...byDay.get(d), recovery: r.score.recovery_score, hrv: r.score.hrv_rmssd_milli, rhr: r.score.resting_heart_rate });
  }
  for (const s of sleep.records ?? []) {
    const st = s.score?.stage_summary;
    if (s.nap || s.score_state !== "SCORED" || !st) continue;
    const d = localDay(new Date(s.end));
    const hours = (st.total_in_bed_time_milli - st.total_awake_time_milli) / 3_600_000;
    byDay.set(d, { ...byDay.get(d), sleepHours: +hours.toFixed(2) });
  }
  await upsertWearable(userId, "whoop", [...byDay].map(([day, v]) => ({ day, ...v })));
  return byDay.size;
}

export type WearableInput = { day: string; recovery?: number | null; hrv?: number | null; rhr?: number | null; sleepHours?: number | null; steps?: number | null; strain?: number | null };

export async function upsertWearable(userId: number, source: string, rows: WearableInput[]) {
  const db = await getDb();
  for (const r of rows) {
    const v = {
      recovery: r.recovery ?? null, hrv: r.hrv ?? null, rhr: r.rhr ?? null,
      sleepHours: r.sleepHours ?? null, steps: r.steps == null ? null : Math.round(r.steps), strain: r.strain ?? null,
    };
    await db.insert(schema.wearableDaily).values({ userId, day: r.day, source, ...v })
      .onConflictDoUpdate({ target: [schema.wearableDaily.userId, schema.wearableDaily.day, schema.wearableDaily.source], set: v });
  }
}
