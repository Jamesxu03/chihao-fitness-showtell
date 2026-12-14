import { json, withUser } from "@/lib/api";
import { activityFor } from "@/lib/activity";

/** The activity log: changes waiting for a yes, then every action, newest first. */
export async function GET() {
  return withUser(async (me) => json(await activityFor(me)));
}
