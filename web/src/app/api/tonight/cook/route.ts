import { z } from "zod";
import { json, withUser } from "@/lib/api";
import { cookTonight } from "@/lib/tonight";

/** "Cook this" on the Tonight screen. */
export async function POST(req: Request) {
  return withUser(async (me) => {
    const b = z.object({ recipeId: z.string().min(1).max(80) }).parse(await req.json());
    return json(await cookTonight(me, b.recipeId));
  });
}
