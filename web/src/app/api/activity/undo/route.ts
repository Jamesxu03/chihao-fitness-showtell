import { z } from "zod";
import { json, withUser } from "@/lib/api";
import { undoEvent } from "@/lib/activity";

/** Undo one reversible row of the activity log. The undo is logged too. */
export async function POST(req: Request) {
  return withUser(async (me) => {
    const b = z.object({ eventId: z.number().int() }).parse(await req.json());
    return json(await undoEvent(me, b.eventId));
  });
}
