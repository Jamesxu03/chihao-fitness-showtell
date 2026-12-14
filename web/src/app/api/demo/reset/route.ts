import { createSession } from "@/lib/auth";
import { json, withUser } from "@/lib/api";
import { DEMO_SESSION_DAYS, demoMode } from "@/lib/demo/mode";
import { DemoGuardError, resetDemo } from "@/lib/demo/seed";

/** "Reset demo": wipe and seed again. The person you are viewing as stays signed in. */
export async function POST() {
  return withUser(async (me) => {
    if (!demoMode()) return json({ error: "not found" }, 404);
    try {
      const people = await resetDemo();
      // People are updated in place, so the session normally survives; if they were recreated, sign in again.
      if (!people.some((p) => p.id === me.id)) await createSession(people[0].id, DEMO_SESSION_DAYS);
      return json({ ok: true });
    } catch (e) {
      if (e instanceof DemoGuardError) return json({ error: e.message }, 409);
      throw e;
    }
  });
}
