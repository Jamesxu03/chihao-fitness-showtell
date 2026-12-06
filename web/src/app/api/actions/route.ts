import { z } from "zod";
import { json, toChat, withUser } from "@/lib/api";
import { runAction, type Action } from "@/lib/agent/actions";

export async function POST(req: Request) {
  return withUser(async (me) => {
    const b = z.object({ messageId: z.number().int(), action: z.object({ type: z.string() }).passthrough() }).parse(await req.json());
    const r = await runAction(me, b.messageId, b.action as Action);
    return json({ card: r.card, added: r.added.map(toChat) });
  });
}
