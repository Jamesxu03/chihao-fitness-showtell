import { z } from "zod";
import { json, withUser } from "@/lib/api";
import { undoTonight } from "@/lib/tonight";

/** Undo "Cook this": both people's logs and the cooked dinner go. */
export async function POST(req: Request) {
  return withUser(async (me) => {
    const b = z.object({ messageId: z.number().int() }).parse(await req.json());
    return json(await undoTonight(me, b.messageId));
  });
}
