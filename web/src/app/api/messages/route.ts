import { json, toChat, withUser } from "@/lib/api";
import { messagesFor } from "@/lib/service";
import { tick } from "@/lib/reminders/tick";

/** Chat history. Also delivers any reminder that is due, so they show up even without push. */
export async function GET() {
  return withUser(async (me) => {
    try { await tick(new Date(), me.id); } catch (e) { console.error("tick", e); }
    const rows = await messagesFor(me.id, 80);
    return json({ messages: rows.map(toChat) });
  });
}
