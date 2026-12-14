import { z } from "zod";
import { createSession, destroySession } from "@/lib/auth";
import { json, withUser } from "@/lib/api";
import { DEMO_SESSION_DAYS, demoMode } from "@/lib/demo/mode";
import { demoPeople } from "@/lib/demo/seed";

/** "View as": switch between the two made-up people. Demo only, and only to a demo person. */
export async function POST(req: Request) {
  return withUser(async () => {
    if (!demoMode()) return json({ error: "not found" }, 404);
    const { userId } = z.object({ userId: z.number().int() }).parse(await req.json());
    const target = (await demoPeople()).find((p) => p.id === userId);
    if (!target) return json({ error: "not a demo person" }, 400);
    await destroySession();
    await createSession(target.id, DEMO_SESSION_DAYS);
    return json({ ok: true });
  });
}
