import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { json, num, errorResponse } from "@/lib/api";
import { upsertWearable } from "@/lib/wearables/whoop";
import { saveWeight } from "@/lib/agent/progress";
import { localDay } from "@/lib/time";

/**
 * Apple Health → here, from an iOS Shortcut run each morning (Garmin and the
 * Xiaomi scale both sync into Apple Health). Auth: "Authorization: Bearer <token>"
 * with the person's ingest token from Settings. Body (JSON, numbers or strings):
 * { day?, hrv?, rhr?, sleepHours?, steps?, weightKg? }
 */
export async function POST(req: Request) {
  await connection();
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (!token) return json({ error: "missing token" }, 401);
    const db = await getDb();
    const u = (await db.select().from(schema.users).where(sql`${schema.users.settings}->>'ingestToken' = ${token}`).limit(1))[0];
    if (!u) return json({ error: "bad token" }, 401);
    const b = await req.json();
    const day = typeof b.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : localDay();
    const row = { day, hrv: num(b.hrv), rhr: num(b.rhr), sleepHours: num(b.sleepHours), steps: num(b.steps) };
    const saved: string[] = [];
    if (row.hrv != null || row.rhr != null || row.sleepHours != null || row.steps != null) {
      await upsertWearable(u.id, "apple_health", [row]);
      saved.push("health");
    }
    const kg = num(b.weightKg);
    if (kg != null && kg >= 30 && kg <= 250) { await saveWeight(u.id, kg, "apple_health", day); saved.push("weight"); }
    return json({ ok: true, user: u.initial, day, saved });
  } catch (e) {
    return errorResponse(e);
  }
}
