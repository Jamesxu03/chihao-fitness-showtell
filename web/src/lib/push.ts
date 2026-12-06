import "server-only";
import * as webpush from "web-push";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";

/**
 * Web Push with VAPID. Keys live in .env.local (generate once with
 * `npx web-push generate-vapid-keys`). On iPhone, push works for a PWA that
 * was added to the Home Screen (iOS 16.4+).
 */
export function pushConfigured(): boolean {
  return Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let configured = false;
function setup() {
  if (configured || !pushConfigured()) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@localhost", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

export async function sendPush(userId: number, msg: { title: string; body: string; url?: string; tag?: string }): Promise<number> {
  if (!pushConfigured()) return 0;
  setup();
  const db = await getDb();
  const subs = await db.select().from(schema.pushSubs).where(eq(schema.pushSubs.userId, userId));
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify({ ...msg, url: msg.url ?? "/" }), { TTL: 3600 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.delete(schema.pushSubs).where(eq(schema.pushSubs.id, s.id));
      else console.error("push failed", code);
    }
  }
  return sent;
}
