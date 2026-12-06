import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { User } from "../auth";
import { buildWorkout, nextTemplate, templatesFor, EXERCISES, type History, type Readiness } from "../training/program";
import { readiness as readinessOf } from "../wearables/readiness";
import { addDays, localDay } from "../time";
import type { WorkoutCard } from "./cards";
import { ref, type Household, type Reply } from "./common";

type WorkoutRow = typeof schema.workouts.$inferSelect;

export async function readinessFor(userId: number, day = localDay()): Promise<Readiness> {
  const db = await getDb();
  const rows = await db.select().from(schema.wearableDaily)
    .where(eq(schema.wearableDaily.userId, userId)).orderBy(desc(schema.wearableDaily.day)).limit(30);
  const hist = rows.reverse();
  // Prefer WHOOP recovery when both exist for today.
  const today = rows.filter((r) => r.day === day).sort((a) => (a.source === "whoop" ? -1 : 1))[0];
  return readinessOf(today ?? undefined, hist);
}

export function workoutCard(w: WorkoutRow, u: User, readiness: string | null): WorkoutCard {
  const t = templatesFor(u.goal as "gain" | "lose").find((x) => x.id === w.templateId);
  return {
    type: "workout", workoutId: w.id, person: ref(u), title: w.title, minutes: t?.minutes ?? 45,
    readiness, adjusted: w.adjusted, exercises: w.exercises,
    restUntil: w.restUntil ? w.restUntil.toISOString() : null,
    status: w.status as WorkoutCard["status"], summary: w.status === "done" ? doneSummary(w) : null,
  };
}

export function doneSummary(w: WorkoutRow): string {
  const sets = w.exercises.flatMap((e) => e.sets.filter((s) => s.done).map((s) => ({ ...s, ex: e })));
  const volume = sets.reduce((v, s) => v + s.kg * (s.actualReps ?? s.reps), 0);
  const mins = w.finishedAt ? Math.max(1, Math.round((w.finishedAt.getTime() - w.createdAt.getTime()) / 60000)) : null;
  return `做完了 ${sets.length} 组${volume > 0 ? `，总重量 ${Math.round(volume).toLocaleString("en-GB")} kg` : ""}${mins && mins < 240 ? `，用时 ${mins} 分钟` : ""}。`;
}

async function history(userId: number): Promise<{ last: WorkoutRow | null; hist: History }> {
  const db = await getDb();
  const done = await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, userId), eq(schema.workouts.status, "done")))
    .orderBy(desc(schema.workouts.createdAt)).limit(20);
  const hist: History = [];
  for (const w of done) for (const e of w.exercises) {
    if (!hist.some((h) => h.exerciseId === e.exerciseId)) hist.push({ exerciseId: e.exerciseId, sets: e.sets });
  }
  return { last: done[0] ?? null, hist };
}

export async function startWorkout(h: Household, requested?: string, skip?: boolean): Promise<Reply[]> {
  const u = h.me;
  const db = await getDb();
  const today = localDay();
  const active = (await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, u.id), eq(schema.workouts.day, today)))
    .orderBy(desc(schema.workouts.id)).limit(1))[0];
  const { last, hist } = await history(u.id);

  if (skip) {
    if (active && active.status === "active") await db.update(schema.workouts).set({ status: "skipped" }).where(eq(schema.workouts.id, active.id));
    const next = nextTemplate(u.goal as "gain" | "lose", last?.templateId ?? null);
    return [{ text: `好，今天休息。下次练「${next.title}」。` }];
  }
  if (active && active.status === "active" && !requested) {
    const r = await readinessFor(u.id);
    return [{ text: "今天的训练还没结束，接着练：", card: workoutCard(active, u, r.text || null) }];
  }
  const goal = u.goal as "gain" | "lose";
  const t = requested === "快走" && goal === "lose"
    ? templatesFor("lose").find((x) => x.id === "walk")!
    : nextTemplate(goal, last?.templateId ?? null, requested);
  const r = await readinessFor(u.id);
  const built = buildWorkout(t, u.sex as "male" | "female", hist, r);
  const [w] = await db.insert(schema.workouts).values({
    userId: u.id, day: today, templateId: t.id, title: t.title, exercises: built.exercises, adjusted: built.adjusted,
  }).returning();
  const lastWhen = last ? daysAgo(last.day) : null;
  const intro = `今天练「${t.title}」，大约 ${t.minutes} 分钟${lastWhen ? `，上次练是${lastWhen}` : ""}。`;
  return [{ text: intro, card: workoutCard(w, u, r.text || null) }];
}

function daysAgo(day: string): string {
  const today = localDay();
  if (day === today) return "今天";
  if (day === addDays(today, -1)) return "昨天";
  for (let i = 2; i <= 14; i++) if (day === addDays(today, -i)) return `${i} 天前`;
  return "两周多以前";
}

export { EXERCISES };
