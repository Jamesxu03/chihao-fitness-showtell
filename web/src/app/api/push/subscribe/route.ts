import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { json, withUser } from "@/lib/api";
import { sendPush } from "@/lib/push";
import { t } from "@/lib/i18n";
import { apiText } from "@/lib/i18n/api";
import { getLang } from "@/lib/i18n/server";

const Sub = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string(), auth: z.string() }) });

export async function POST(req: Request) {
  return withUser(async (me) => {
    const s = Sub.parse((await req.json()).subscription);
    const db = await getDb();
    await db.insert(schema.pushSubs).values({ userId: me.id, endpoint: s.endpoint, keys: s.keys })
      .onConflictDoUpdate({ target: schema.pushSubs.endpoint, set: { userId: me.id, keys: s.keys } });
    const w = t(apiText, await getLang());
    await sendPush(me.id, { title: w.pushTitle, body: w.pushWelcome, tag: "welcome" });
    return json({ ok: true });
  });
}

export async function DELETE(req: Request) {
  return withUser(async (me) => {
    const { endpoint } = await req.json();
    const db = await getDb();
    if (endpoint) await db.delete(schema.pushSubs).where(eq(schema.pushSubs.endpoint, String(endpoint)));
    else await db.delete(schema.pushSubs).where(eq(schema.pushSubs.userId, me.id));
    return json({ ok: true });
  });
}
