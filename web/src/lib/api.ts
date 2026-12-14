import "server-only";
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { AuthError, requireUser, type User } from "./auth";
import { ActionError } from "./agent/actions";
import { ProposalError } from "./proposals";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Wrap a handler that needs a signed-in person. */
export async function withUser(fn: (u: User) => Promise<Response>): Promise<Response> {
  await connection();
  try {
    return await fn(await requireUser());
  } catch (e) {
    return errorResponse(e);
  }
}

export function errorResponse(e: unknown): Response {
  if (e instanceof AuthError) return json({ error: "not signed in" }, 401);
  if (e instanceof ActionError || e instanceof ProposalError) return json({ error: e.message }, 400);
  if (e instanceof SyntaxError || (e as { name?: string })?.name === "ZodError") return json({ error: "bad request" }, 400);
  console.error(e);
  return json({ error: "server error" }, 500);
}

export function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let t = String(v).trim();
  // "8,400" is thousands; "72,3" is a decimal comma.
  t = /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t) ? t.replace(/,/g, "") : t.replace(",", ".");
  const n = Number(t.replace(/[^\d.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function toChat(m: { id: number; role: string; text: string | null; photoPath: string | null; card: unknown; createdAt: Date }) {
  return { id: m.id, role: m.role, text: m.text, photo: m.photoPath, card: m.card ?? null, createdAt: m.createdAt.toISOString() };
}
