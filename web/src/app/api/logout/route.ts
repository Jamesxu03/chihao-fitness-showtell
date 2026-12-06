import { connection } from "next/server";
import { destroySession } from "@/lib/auth";
import { json } from "@/lib/api";

export async function POST() {
  await connection();
  await destroySession();
  return json({ ok: true });
}
