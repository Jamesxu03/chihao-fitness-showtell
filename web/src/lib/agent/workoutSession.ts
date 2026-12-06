import "server-only";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { User } from "../auth";
import type { WorkoutExercise } from "../db/schema";
import { EXERCISES, templatesFor } from "../training/program";
import { doneSummary, readinessFor, workoutCard } from "./workout";
import { say } from "./common";

type Row = typeof schema.workouts.$inferSelect;

export class WorkoutError extends Error {}

export type SessionAction =
  | { type: "set"; ex: number; set: number; kg?: number; reps?: number }
  | { type: "edit"; ex: number; set: number; kg?: number; reps?: number }
  | { type: "add_set"; ex: number }
  | { type: "remove_set"; ex: number; set: number }
  | { type: "rest"; delta?: number; skip?: boolean }
  | { type: "finish" }
  | { type: "skip" };

export type SessionView = {
  id: number;
  title: string;
  status: "active" | "done" | "skipped";
  startedAt: string;
  finishedAt: string | null;
  restUntil: string | null;
  restTotal: number | null;
  readiness: string | null;
  adjusted: string | null;
  minutes: number;
  summary: string | null;
  exercises: (WorkoutExercise & { kind: string; previous: { kg: number; reps: number }[] })[];
};

async function load(userId: number, id: number): Promise<Row> {
  const db = await getDb();
  const w = (await db.select().from(schema.workouts).where(and(eq(schema.workouts.id, id), eq(schema.workouts.userId, userId))).limit(1))[0];
  if (!w) throw new WorkoutError("没找到这次训练");
  return w;
}

/** What each exercise looked like the last time it was done (Hevy's "previous" column). */
async function previous(userId: number, before: Row) {
  const db = await getDb();
  const done = await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, userId), eq(schema.workouts.status, "done"), lt(schema.workouts.id, before.id)))
    .orderBy(desc(schema.workouts.id)).limit(20);
  const out: Record<string, { kg: number; reps: number }[]> = {};
  for (const w of done) for (const e of w.exercises) {
    if (out[e.exerciseId]) continue;
    const sets = e.sets.filter((s) => s.done).map((s) => ({ kg: s.kg, reps: s.actualReps ?? s.reps }));
    if (sets.length) out[e.exerciseId] = sets;
  }
  return out;
}

export async function sessionView(u: User, id: number): Promise<SessionView> {
  const w = await load(u.id, id);
  const prev = await previous(u.id, w);
  const r = await readinessFor(u.id, w.day);
  const t = templatesFor(u.goal as "gain" | "lose").find((x) => x.id === w.templateId);
  return {
    id: w.id, title: w.title, status: w.status as SessionView["status"],
    startedAt: w.createdAt.toISOString(), finishedAt: w.finishedAt?.toISOString() ?? null,
    restUntil: w.restUntil?.toISOString() ?? null,
    restTotal: w.restUntil ? lastRest(w) : null,
    readiness: r.text || null, adjusted: w.adjusted, minutes: t?.minutes ?? 45,
    summary: w.status === "done" ? doneSummary(w) : null,
    exercises: w.exercises.map((e) => ({ ...e, kind: EXERCISES[e.exerciseId]?.kind ?? "machine", previous: prev[e.exerciseId] ?? [] })),
  };
}

/** Rest length of the exercise whose set was ticked last (for the progress bar). */
function lastRest(w: Row): number | null {
  const withDone = [...w.exercises].reverse().find((e) => e.sets.some((s) => s.done));
  return withDone?.restSec ?? null;
}

export async function sessionAction(u: User, id: number, a: SessionAction): Promise<SessionView> {
  const db = await getDb();
  const w = await load(u.id, id);
  if (w.status !== "active" && a.type !== "finish") throw new WorkoutError("这次训练已经结束了");
  const exercises = structuredClone(w.exercises);
  let { restUntil, status, finishedAt } = w;
  const ex = "ex" in a ? exercises[a.ex] : undefined;
  if ("ex" in a && !ex) throw new WorkoutError("没有这个动作");

  switch (a.type) {
    case "set":
    case "edit": {
      const set = ex!.sets[a.set];
      if (!set) throw new WorkoutError("没有这一组");
      if (a.kg != null && Number.isFinite(a.kg)) set.kg = Math.max(0, Math.round(a.kg * 4) / 4);
      if (a.reps != null && Number.isFinite(a.reps)) set.actualReps = Math.max(0, Math.round(a.reps));
      if (a.type === "set") {
        set.done = !set.done;
        restUntil = set.done && ex!.restSec > 0 ? new Date(Date.now() + ex!.restSec * 1000) : null;
      }
      // A changed weight carries to the sets not done yet (like typing it once in Hevy).
      if (a.kg != null) ex!.sets.slice(a.set + 1).forEach((s) => { if (!s.done) s.kg = set.kg; });
      break;
    }
    case "add_set": {
      const last = ex!.sets.at(-1);
      ex!.sets.push({ kg: last?.kg ?? 0, reps: last?.actualReps ?? last?.reps ?? ex!.repRange[0], done: false });
      break;
    }
    case "remove_set": {
      if (ex!.sets.length <= 1) throw new WorkoutError("至少留一组");
      ex!.sets.splice(a.set, 1);
      break;
    }
    case "rest": {
      if (a.skip || !restUntil) restUntil = null;
      else {
        const next = new Date(Math.max(Date.now(), restUntil.getTime() + (a.delta ?? 0) * 1000));
        restUntil = next.getTime() <= Date.now() ? null : next;
      }
      break;
    }
    case "finish":
      if (w.status === "active") { status = "done"; finishedAt = new Date(); restUntil = null; }
      break;
    case "skip":
      status = "skipped"; restUntil = null;
      break;
  }
  const [row] = await db.update(schema.workouts).set({ exercises, restUntil, status, finishedAt }).where(eq(schema.workouts.id, w.id)).returning();
  await syncCard(u, row);
  if (a.type === "finish" && w.status === "active") {
    await say(u.id, [{ text: doneSummary(row) + " 下次会按今天的次数自动加重量。" }]);
  }
  return sessionView(u, id);
}

/** Keep the chat card in step with the full-screen session. */
async function syncCard(u: User, row: Row) {
  const db = await getDb();
  const msgs = await db.select().from(schema.messages)
    .where(and(eq(schema.messages.userId, u.id), sql`${schema.messages.card}->>'type' = 'workout'`, sql`(${schema.messages.card}->>'workoutId')::int = ${row.id}`));
  if (!msgs.length) return;
  const r = await readinessFor(u.id, row.day);
  const card = workoutCard(row, u, r.text || null);
  for (const m of msgs) await db.update(schema.messages).set({ card: card as never }).where(eq(schema.messages.id, m.id));
}
