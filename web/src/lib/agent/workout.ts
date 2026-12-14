import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { User } from "../auth";
import { adjustedText, buildWorkout, localExercises, nextTemplate, templatesFor, templateTitle, EXERCISES, type History, type Readiness } from "../training/program";
import { dict, t, type Lang } from "../i18n";
import { readiness as readinessOf } from "../wearables/readiness";
import { addDays, localDay } from "../time";
import type { WorkoutCard } from "./cards";
import { ref, type Household, type Reply } from "./common";

type WorkoutRow = typeof schema.workouts.$inferSelect;

const s = dict({
  en: {
    done: (sets: number, volume: string | null, mins: number | null) =>
      `Done: ${sets} ${sets === 1 ? "set" : "sets"}${volume ? `, ${volume} kg lifted in total` : ""}${mins ? `, in ${mins} min` : ""}.`,
    rest: (title: string) => `OK, rest today. Next time: ${title}.`,
    unfinished: "Today's workout isn't finished yet. Carry on:",
    intro: (title: string, minutes: number, last: string | null) => `Today: ${title}, about ${minutes} min${last ? `. Last session was ${last}` : ""}.`,
    today: "today", yesterday: "yesterday", ago: (n: number) => `${n} days ago`, longAgo: "over two weeks ago",
  },
  zh: {
    done: (sets, volume, mins) => `做完了 ${sets} 组${volume ? `，总重量 ${volume} kg` : ""}${mins ? `，用时 ${mins} 分钟` : ""}。`,
    rest: (title) => `好，今天休息。下次练「${title}」。`,
    unfinished: "今天的训练还没结束，接着练：",
    intro: (title, minutes, last) => `今天练「${title}」，大约 ${minutes} 分钟${last ? `，上次练是${last}` : ""}。`,
    today: "今天", yesterday: "昨天", ago: (n) => `${n} 天前`, longAgo: "两周多以前",
  },
});

export async function readinessFor(userId: number, day = localDay(), lang: Lang = "zh"): Promise<Readiness> {
  const db = await getDb();
  const rows = await db.select().from(schema.wearableDaily)
    .where(eq(schema.wearableDaily.userId, userId)).orderBy(desc(schema.wearableDaily.day)).limit(30);
  const hist = rows.reverse();
  // Prefer WHOOP recovery when both exist for today.
  const today = rows.filter((r) => r.day === day).sort((a) => (a.source === "whoop" ? -1 : 1))[0];
  return readinessOf(today ?? undefined, hist, lang);
}

/** The card for a stored workout. Stored text is Chinese; titles, names, hints and notes are shown in `lang`. */
export function workoutCard(w: WorkoutRow, u: User, readiness: string | null, lang: Lang = "zh"): WorkoutCard {
  const tpl = templatesFor(u.goal as "gain" | "lose").find((x) => x.id === w.templateId);
  return {
    type: "workout", workoutId: w.id, person: ref(u), title: templateTitle(w.templateId, w.title, lang), minutes: tpl?.minutes ?? 45,
    readiness, adjusted: adjustedText(w.adjusted, lang), exercises: localExercises(w.exercises, lang),
    restUntil: w.restUntil ? w.restUntil.toISOString() : null,
    status: w.status as WorkoutCard["status"], summary: w.status === "done" ? doneSummary(w, lang) : null,
  };
}

export function doneSummary(w: WorkoutRow, lang: Lang = "zh"): string {
  const sets = w.exercises.flatMap((e) => e.sets.filter((x) => x.done).map((x) => ({ ...x, ex: e })));
  const volume = sets.reduce((v, x) => v + x.kg * (x.actualReps ?? x.reps), 0);
  const mins = w.finishedAt ? Math.max(1, Math.round((w.finishedAt.getTime() - w.createdAt.getTime()) / 60000)) : null;
  return t(s, lang).done(sets.length, volume > 0 ? Math.round(volume).toLocaleString("en-GB") : null, mins && mins < 240 ? mins : null);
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
  const w = t(s, h.lang);
  const db = await getDb();
  const today = localDay();
  const active = (await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, u.id), eq(schema.workouts.day, today)))
    .orderBy(desc(schema.workouts.id)).limit(1))[0];
  const { last, hist } = await history(u.id);

  if (skip) {
    if (active && active.status === "active") await db.update(schema.workouts).set({ status: "skipped" }).where(eq(schema.workouts.id, active.id));
    const next = nextTemplate(u.goal as "gain" | "lose", last?.templateId ?? null);
    return [{ text: w.rest(templateTitle(next.id, next.title, h.lang)) }];
  }
  if (active && active.status === "active" && !requested) {
    const r = await readinessFor(u.id, today, h.lang);
    return [{ text: w.unfinished, card: workoutCard(active, u, r.text || null, h.lang) }];
  }
  const goal = u.goal as "gain" | "lose";
  const tpl = requested === "快走" && goal === "lose"
    ? templatesFor("lose").find((x) => x.id === "walk")!
    : nextTemplate(goal, last?.templateId ?? null, requested);
  const r = await readinessFor(u.id, today, h.lang);
  const built = buildWorkout(tpl, u.sex as "male" | "female", hist, r);
  const [row] = await db.insert(schema.workouts).values({
    userId: u.id, day: today, templateId: tpl.id, title: tpl.title, exercises: built.exercises, adjusted: built.adjusted,
  }).returning();
  const lastWhen = last ? daysAgo(last.day, h.lang) : null;
  return [{ text: w.intro(templateTitle(tpl.id, tpl.title, h.lang), tpl.minutes, lastWhen), card: workoutCard(row, u, r.text || null, h.lang) }];
}

function daysAgo(day: string, lang: Lang): string {
  const w = t(s, lang);
  const today = localDay();
  if (day === today) return w.today;
  if (day === addDays(today, -1)) return w.yesterday;
  for (let i = 2; i <= 14; i++) if (day === addDays(today, -i)) return w.ago(i);
  return w.longAgo;
}

export { EXERCISES };
