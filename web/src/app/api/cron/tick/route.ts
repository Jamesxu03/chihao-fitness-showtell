import { connection } from "next/server";
import { json, errorResponse } from "@/lib/api";
import { tick } from "@/lib/reminders/tick";
import { allUsers } from "@/lib/auth";
import { syncWhoop, whoopConnected, whoopConfigured } from "@/lib/wearables/whoop";
import { localClock } from "@/lib/time";
import { demoMode } from "@/lib/demo/mode";
import { ensureDemo } from "@/lib/demo/seed";

/**
 * Called every ~15 minutes by a scheduler (Vercel Cron, cron-job.org, or
 * Supabase pg_cron). Protected by CRON_SECRET: Vercel Cron sends it as
 * "Authorization: Bearer <CRON_SECRET>" automatically.
 */
async function run(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const isLocal = process.env.NODE_ENV !== "production" && !secret;
  if (!isLocal && auth !== `Bearer ${secret}`) return json({ error: "unauthorized" }, 401);
  try {
    // The public demo sends no reminders and syncs nothing; it only restores itself once a day.
    if (demoMode()) {
      await ensureDemo();
      return json({ ok: true, demo: true });
    }
    // WHOOP: refresh in the morning, when the night's recovery appears.
    const synced: string[] = [];
    const m = localClock().minutes;
    if (whoopConfigured() && m >= 6 * 60 && m < 12 * 60) {
      for (const u of await allUsers()) {
        if (await whoopConnected(u.id)) {
          try { await syncWhoop(u.id); synced.push(u.initial); } catch (e) { console.error("whoop sync", e); }
        }
      }
    }
    const sent = await tick();
    return json({ ok: true, sent, synced });
  } catch (e) {
    return errorResponse(e);
  }
}

export const GET = run;
export const POST = run;
