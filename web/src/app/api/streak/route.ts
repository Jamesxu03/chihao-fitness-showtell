import { json, withUser } from "@/lib/api";
import { household } from "@/lib/agent/common";
import { coupleStreak, streakFor } from "@/lib/streak";
import { demoMode } from "@/lib/demo/mode";

/** The flame for the header and, in the real app only, the celebration screen after a log. */
export async function GET() {
  return withUser(async (me) => {
    const h = await household(me);
    return json({
      me: await streakFor(me),
      couple: h.partner ? await coupleStreak(me, h.partner) : null,
      partner: h.partner ? { initial: h.partner.initial, color: h.partner.color, litToday: (await streakFor(h.partner)).litToday } : null,
      // The demo never shows the full-screen celebration (DESIGN.md v3).
      demo: demoMode(),
    });
  });
}
