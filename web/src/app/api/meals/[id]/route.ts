import { z } from "zod";
import { json, withUser } from "@/lib/api";
import { correctItem, whyFor } from "@/lib/meals";

type Ctx = { params: Promise<{ id: string }> };

/** The Why panel for one logged meal. */
export async function GET(_req: Request, ctx: Ctx) {
  return withUser(async (me) => json(await whyFor(me, Number((await ctx.params).id))));
}

/** Correct one item: another food from the table, other grams, or both. Writes an event. */
export async function POST(req: Request, ctx: Ctx) {
  return withUser(async (me) => {
    const b = z.object({
      index: z.number().int().min(0).max(50),
      food: z.string().max(80).nullish(),
      grams: z.number().nullish(),
    }).parse(await req.json());
    return json(await correctItem(me, Number((await ctx.params).id), b.index, { food: b.food, grams: b.grams }));
  });
}
