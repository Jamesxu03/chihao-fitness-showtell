import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { exchangeCode, syncWhoop } from "@/lib/wearables/whoop";

export async function GET(req: Request) {
  return withUser(async (me) => {
    const url = new URL(req.url);
    const jar = await cookies();
    const state = jar.get("whoop_state")?.value;
    jar.delete("whoop_state");
    const back = new URL("/settings", process.env.APP_URL || req.url);
    const code = url.searchParams.get("code");
    if (!code || !state || url.searchParams.get("state") !== state) {
      back.searchParams.set("whoop", "failed");
      return NextResponse.redirect(back);
    }
    const redirect = new URL("/api/whoop/callback", process.env.APP_URL || req.url).toString();
    try {
      await exchangeCode(me.id, code, redirect);
      await syncWhoop(me.id).catch(() => 0);
      back.searchParams.set("whoop", "ok");
    } catch (e) {
      console.error("whoop callback", e);
      back.searchParams.set("whoop", "failed");
    }
    return NextResponse.redirect(back);
  });
}
