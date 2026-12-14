import { json, withUser } from "@/lib/api";
import { tonightFor } from "@/lib/tonight";

export async function GET() {
  return withUser(async (me) => json(await tonightFor(me)));
}
