import { json, withUser } from "@/lib/api";
import { todayFor } from "@/lib/today";

export async function GET() {
  return withUser(async (me) => json(await todayFor(me)));
}
