import { json, withUser } from "@/lib/api";
import { syncWhoop } from "@/lib/wearables/whoop";

export async function POST() {
  return withUser(async (me) => json({ days: await syncWhoop(me.id) }));
}
