import { json, withUser } from "@/lib/api";
import { household } from "@/lib/agent/common";
import { coupleStreak, streakFor } from "@/lib/streak";

/** The flame for the celebration screen right after a log. */
export async function GET() {
  return withUser(async (me) => {
    const h = await household(me);
    return json({
      me: await streakFor(me),
      couple: h.partner ? await coupleStreak(me, h.partner) : null,
      partner: h.partner ? { initial: h.partner.initial, color: h.partner.color, litToday: (await streakFor(h.partner)).litToday } : null,
    });
  });
}
