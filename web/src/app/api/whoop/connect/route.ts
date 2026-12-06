import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { json, withUser } from "@/lib/api";
import { authorizeUrl, whoopConfigured } from "@/lib/wearables/whoop";

export async function GET(req: Request) {
  return withUser(async () => {
    if (!whoopConfigured()) return json({ error: "WHOOP_CLIENT_ID / WHOOP_CLIENT_SECRET 还没填" }, 503);
    const state = crypto.randomBytes(16).toString("hex");
    (await cookies()).set("whoop_state", state, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 600, secure: process.env.NODE_ENV === "production" });
    const redirect = new URL("/api/whoop/callback", process.env.APP_URL || req.url).toString();
    return NextResponse.redirect(authorizeUrl(redirect, state));
  });
}
