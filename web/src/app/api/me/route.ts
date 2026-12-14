import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { json, withUser } from "@/lib/api";
import { aiAvailable } from "@/lib/ai/gemini";
import { modelStatus } from "@/lib/ai/budget";
import { demoMode } from "@/lib/demo/mode";
import { pushConfigured } from "@/lib/push";
import { whoopConfigured, whoopConnected } from "@/lib/wearables/whoop";
import { household, ref } from "@/lib/agent/common";
import { t } from "@/lib/i18n";
import { apiText } from "@/lib/i18n/api";
import { getLang } from "@/lib/i18n/server";
import { dropOtherSessions, hashPassword, newIngestToken, verifyPassword } from "@/lib/auth";

export async function GET() {
  return withUser(async (me) => {
    const h = await household(me);
    const db = await getDb();
    const subs = await db.select({ id: schema.pushSubs.id }).from(schema.pushSubs).where(eq(schema.pushSubs.userId, me.id));
    return json({
      me: {
        ...ref(me), name: me.name, sex: me.sex, birthYear: me.birthYear, heightCm: me.heightCm,
        startWeightKg: me.startWeightKg, goalWeightKg: me.goalWeightKg, activity: me.activity,
        excludes: me.excludes, soloExtras: me.soloExtras, settings: me.settings,
      },
      partner: h.partner ? { ...ref(h.partner), name: h.partner.name } : null,
      ai: aiAvailable(),
      push: { configured: pushConfigured(), publicKey: process.env.VAPID_PUBLIC_KEY ?? null, subscribed: subs.length > 0 },
      whoop: { configured: whoopConfigured(), connected: await whoopConnected(me.id) },
      demo: demoMode()
        ? { people: h.both.map((u) => ({ ...ref(u), name: u.name })), model: await modelStatus() }
        : null,
    });
  });
}

const Patch = z.object({
  name: z.string().trim().min(1).max(30).optional(),
  goalWeightKg: z.number().min(30).max(250).optional(),
  heightCm: z.number().min(120).max(230).optional(),
  activity: z.enum(["light", "moderate", "active"]).optional(),
  goal: z.enum(["gain", "lose"]).optional(),
  excludes: z.array(z.string()).max(20).optional(),
  soloExtras: z.array(z.string()).max(10).optional(),
  mealTimes: z.object({ breakfast: z.string(), lunch: z.string(), dinner: z.string() }).optional(),
  shoppingDay: z.number().int().min(0).max(6).nullable().optional(),
  password: z.string().max(100).optional(),
  currentPassword: z.string().max(100).optional(),
  resetIngestToken: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  return withUser(async (me) => {
    const p = Patch.parse(await req.json());
    const w = t(apiText, await getLang());
    if (p.password !== undefined && p.password.length < 6) return json({ error: w.shortPassword }, 400);
    if (p.password && !verifyPassword(p.currentPassword ?? "", me.passwordHash)) return json({ error: w.wrongPassword }, 403);
    const db = await getDb();
    const settings = {
      ...me.settings,
      ...(p.mealTimes ? { mealTimes: p.mealTimes } : {}),
      ...(p.shoppingDay !== undefined ? { shoppingDay: p.shoppingDay } : {}),
      ...(p.resetIngestToken ? { ingestToken: newIngestToken() } : {}),
    };
    await db.update(schema.users).set({
      ...(p.name ? { name: p.name } : {}),
      ...(p.goalWeightKg ? { goalWeightKg: p.goalWeightKg } : {}),
      ...(p.heightCm ? { heightCm: p.heightCm } : {}),
      ...(p.activity ? { activity: p.activity } : {}),
      ...(p.goal ? { goal: p.goal } : {}),
      ...(p.excludes ? { excludes: p.excludes } : {}),
      ...(p.soloExtras ? { soloExtras: p.soloExtras } : {}),
      ...(p.password ? { passwordHash: hashPassword(p.password) } : {}),
      settings,
    }).where(eq(schema.users.id, me.id));
    if (p.password) await dropOtherSessions(me.id);
    // Goal or body changes take effect this week.
    if (p.goal || p.activity || p.heightCm) await db.delete(schema.targets).where(eq(schema.targets.userId, me.id));
    // Shared household settings: keep the shopping day the same for both people.
    if (p.shoppingDay !== undefined) {
      const others = await db.select().from(schema.users);
      for (const o of others) if (o.id !== me.id) await db.update(schema.users).set({ settings: { ...o.settings, shoppingDay: p.shoppingDay } }).where(eq(schema.users.id, o.id));
    }
    return json({ ok: true });
  });
}
