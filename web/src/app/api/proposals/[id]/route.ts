import { z } from "zod";
import { json, withUser } from "@/lib/api";
import { applyProposal, dismissProposal, proposalById, undoApplied, viewProposal } from "@/lib/proposals";
import { ActionError } from "@/lib/agent/actions";
import { getLang } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";

type Ctx = { params: Promise<{ id: string }> };

/** Decide a proposed change: "apply" makes it (and can be undone), "dismiss" is "Not now". */
export async function POST(req: Request, ctx: Ctx) {
  return withUser(async (me) => {
    const id = Number((await ctx.params).id);
    const b = z.object({ do: z.enum(["apply", "dismiss", "undo"]) }).parse(await req.json());
    if (b.do === "apply") await applyProposal(id, me);
    else if (b.do === "dismiss") await dismissProposal(id, me);
    else {
      const p = await proposalById(id);
      if (!p?.eventId) throw new ActionError(pick(await getLang(), "Nothing to undo.", "没有可以撤销的。"));
      await undoApplied(p.eventId, me);
    }
    const p = await proposalById(id);
    return json({ proposal: p ? await viewProposal(p, await getLang()) : null });
  });
}
