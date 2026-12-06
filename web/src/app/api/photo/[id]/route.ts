import { withUser, json } from "@/lib/api";
import { loadPhoto } from "@/lib/agent/common";

/** Meal photos are private to the two of them. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return withUser(async () => {
    const { id } = await ctx.params;
    const p = await loadPhoto(id);
    if (!p) return json({ error: "not found" }, 404);
    return new Response(Buffer.from(p.data, "base64"), {
      headers: { "Content-Type": p.mime, "Cache-Control": "private, max-age=31536000, immutable" },
    });
  });
}
