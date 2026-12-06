import { z } from "zod";
import { json, withUser } from "@/lib/api";
import { sessionAction, sessionView, WorkoutError, type SessionAction } from "@/lib/agent/workoutSession";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  return withUser(async (me) => {
    const id = Number((await ctx.params).id);
    try { return json(await sessionView(me, id)); } catch (e) {
      if (e instanceof WorkoutError) return json({ error: e.message }, 404);
      throw e;
    }
  });
}

const Body = z.object({
  type: z.enum(["set", "edit", "add_set", "remove_set", "rest", "finish", "skip"]),
  ex: z.number().int().min(0).optional(),
  set: z.number().int().min(0).optional(),
  kg: z.number().min(0).max(1000).optional(),
  reps: z.number().min(0).max(1000).optional(),
  delta: z.number().min(-600).max(600).optional(),
  skip: z.boolean().optional(),
});

export async function POST(req: Request, ctx: Ctx) {
  return withUser(async (me) => {
    const id = Number((await ctx.params).id);
    const a = Body.parse(await req.json());
    try { return json(await sessionAction(me, id, a as SessionAction)); } catch (e) {
      if (e instanceof WorkoutError) return json({ error: e.message }, 400);
      throw e;
    }
  });
}
