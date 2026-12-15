import "server-only";
import { and, eq, gte, lte, isNull, desc, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { User } from "./auth";
import type { LoggedItem } from "./db/schema";
import { computeTargets, trendSeries, age, type Person } from "./targets/tdee";
import { FIT_DAYS, lineFit } from "./targets/line";
import { addDays, localDay, weekStart, mealAt, localClock, type Meal } from "./time";
import { totals } from "./nutrition/estimate";
import { record } from "./events";
import { itemsEst, leftEst, sumEst } from "./sources";
import type { Eater } from "./recipes/portion";
import { MEAL_SHARE } from "./recipes/portion";
import type { Slot } from "./recipes/data";

export async function latestWeight(userId: number): Promise<{ day: string; kg: number } | null> {
  const db = await getDb();
  const r = await db.select().from(schema.weights).where(eq(schema.weights.userId, userId)).orderBy(desc(schema.weights.day)).limit(1);
  return r[0] ? { day: r[0].day, kg: r[0].kg } : null;
}

export async function weightsSince(userId: number, from: string) {
  const db = await getDb();
  return db.select({ day: schema.weights.day, kg: schema.weights.kg }).from(schema.weights)
    .where(and(eq(schema.weights.userId, userId), gte(schema.weights.day, from))).orderBy(schema.weights.day);
}

export async function intakeByDay(userId: number, from: string, to: string) {
  const db = await getDb();
  const rows = await db.select({ day: schema.foodLogs.day, kcal: sql<number>`sum(${schema.foodLogs.kcal})`, protein: sql<number>`sum(${schema.foodLogs.protein})` })
    .from(schema.foodLogs)
    .where(and(eq(schema.foodLogs.userId, userId), gte(schema.foodLogs.day, from), lte(schema.foodLogs.day, to), isNull(schema.foodLogs.deletedAt)))
    .groupBy(schema.foodLogs.day);
  return rows.map((r) => ({ day: r.day, kcal: Number(r.kcal), protein: Number(r.protein) }));
}

export function personOf(u: User, weightKg: number): Person {
  return {
    sex: u.sex as Person["sex"], age: age(u.birthYear), heightCm: u.heightCm, weightKg,
    goal: u.goal as Person["goal"], activity: u.activity as Person["activity"],
  };
}

/** This week's targets; recomputed once per week from the weight trend. */
export async function targetsFor(u: User, today = localDay()) {
  const db = await getDb();
  const ws = weekStart(today);
  const existing = await db.select().from(schema.targets).where(and(eq(schema.targets.userId, u.id), eq(schema.targets.weekStart, ws))).limit(1);
  if (existing[0]) return existing[0];
  const prev = await db.select().from(schema.targets).where(eq(schema.targets.userId, u.id)).orderBy(desc(schema.targets.weekStart)).limit(1);
  const from = addDays(today, -28);
  const w = await weightsSince(u.id, from);
  const trend = trendSeries(w);
  const intake = await intakeByDay(u.id, from, addDays(today, -1));
  const kg = trend.at(-1)?.kg ?? (await latestWeight(u.id))?.kg ?? u.startWeightKg;
  const t = computeTargets({ person: personOf(u, kg), trend, intake, previousTdee: prev[0]?.tdee ?? null });
  const row = { userId: u.id, weekStart: ws, ...t };
  const [made] = await db.insert(schema.targets).values(row).onConflictDoNothing().returning();
  // A new week's targets come from a fixed rule (src/lib/targets/tdee.ts): on the record.
  if (made) await record({ actor: "rule", action: "targets.set", objectType: "targets", objectId: `${u.id}:${ws}`, after: { userId: u.id, weekStart: ws, kcal: made.kcal, protein: made.protein } });
  return (await db.select().from(schema.targets).where(and(eq(schema.targets.userId, u.id), eq(schema.targets.weekStart, ws))).limit(1))[0];
}

export async function logsForDay(userId: number, day: string) {
  const db = await getDb();
  return db.select().from(schema.foodLogs)
    .where(and(eq(schema.foodLogs.userId, userId), eq(schema.foodLogs.day, day), isNull(schema.foodLogs.deletedAt)))
    .orderBy(schema.foodLogs.createdAt);
}

export async function dayStatus(u: User, day = localDay()) {
  const t = await targetsFor(u, day);
  const logs = await logsForDay(u.id, day);
  const eaten = totals(logs.map((l) => ({ kcal: l.kcal, protein: l.protein, carbs: l.carbs, fat: l.fat } as LoggedItem)));
  // Where each number came from, and its rough range (src/lib/sources.ts, DESIGN.md).
  const eatenEst = sumEst(logs.map((l) => itemsEst(l.items, l.source)));
  return {
    target: t,
    eaten,
    est: { eaten: eatenEst, left: { kcal: leftEst(t.kcal, eatenEst.kcal), protein: leftEst(t.protein, eatenEst.protein) } },
    remaining: Math.round(t.kcal - eaten.kcal),
    proteinLeft: Math.max(0, Math.round(t.protein - eaten.protein)),
    meals: new Set(logs.map((l) => l.meal as Meal)),
    logs,
  };
}

export async function addFoodLog(u: User, v: {
  items: LoggedItem[]; title: string; source: string; photoPath?: string | null; meal?: Meal; day?: string; recipeId?: string;
  /** "rule" or "model": which path recognised the items (see the Why panel). */
  handledBy?: "rule" | "model"; said?: string | null;
}) {
  const db = await getDb();
  const t = totals(v.items);
  const now = localClock();
  const [row] = await db.insert(schema.foodLogs).values({
    userId: u.id, day: v.day ?? localDay(), meal: v.meal ?? mealAt(now.minutes), title: v.title,
    items: v.items, kcal: Math.round(t.kcal), protein: +t.protein.toFixed(1), carbs: +t.carbs.toFixed(1), fat: +t.fat.toFixed(1),
    source: v.source, photoPath: v.photoPath ?? null, recipeId: v.recipeId ?? null,
    handledBy: v.handledBy ?? null, said: v.said ?? null,
  }).returning();
  return row;
}

/** Replace a log's items (e.g. after changing who shared the meal). Undeletes it. */
export async function setFoodLogItems(id: number, items: LoggedItem[]) {
  const db = await getDb();
  const t = totals(items);
  const [row] = await db.update(schema.foodLogs).set({
    items, kcal: Math.round(t.kcal), protein: +t.protein.toFixed(1), carbs: +t.carbs.toFixed(1), fat: +t.fat.toFixed(1), deletedAt: null,
  }).where(eq(schema.foodLogs.id, id)).returning();
  return row;
}

export async function weightTrend(userId: number, today = localDay()) {
  const w = await weightsSince(userId, addDays(today, -60));
  const trend = trendSeries(w);
  // The weekly rate is a straight line through the last three weeks of weigh-ins: the number
  // the weekly rule acts on, Today shows and the chart draws. The smoothed trend lags behind it.
  const fitSince = addDays(today, -FIT_DAYS);
  const fit = lineFit(w.filter((p) => p.day >= fitSince));
  return { raw: w, trend, rate: fit?.rate ?? null, fit, fitSince, latest: w.at(-1) ?? null };
}

/** Each person's share of a meal: for tonight's dinner, what is left today; else the usual share. */
/** What is left in a day, exactly. With `cooked`: as it stood before that cooked dinner's plates were logged. */
export function beforeDinner(s: Awaited<ReturnType<typeof dayStatus>>, cooked?: string | null) {
  const d = s.logs.filter((l) => cooked != null && l.meal === "dinner" && l.recipeId === cooked).reduce((a, l) => ({ kcal: a.kcal + l.kcal, protein: a.protein + l.protein }), { kcal: 0, protein: 0 });
  return { kcalLeft: s.target.kcal - s.eaten.kcal + d.kcal, proteinLeft: s.target.protein - s.eaten.protein + d.protein };
}

/**
 * What each person should get from this meal. `plan` is the Tonight screen's way: always plan
 * from what is left in the day, whatever has been logged in the evening so far; and once tonight's
 * dinner (`cooked`) is logged, from the day as it stood before it, so the options stay as they were.
 */
export async function eatersFor(users: User[], tonight: boolean, slot: Slot = "dinner", opts: { plan?: { cooked: string | null } } = {}): Promise<Eater[]> {
  const out: Eater[] = [];
  for (const u of users) {
    const s = await dayStatus(u);
    let kcal = s.target.kcal * MEAL_SHARE[slot];
    let protein = s.target.protein * MEAL_SHARE[slot];
    if (slot === "dinner" && tonight && (opts.plan || !s.meals.has("dinner"))) {
      const left = opts.plan ? beforeDinner(s, opts.plan.cooked) : { kcalLeft: s.remaining, proteinLeft: s.proteinLeft };
      // Leave a little room for a snack; never plan a plate below 60% or above 160% of the usual share.
      kcal = Math.min(kcal * 1.6, Math.max(kcal * 0.6, Math.round(left.kcalLeft) - 150));
      protein = Math.min(protein * 1.6, Math.max(protein * 0.6, Math.max(0, Math.round(left.proteinLeft))));
    }
    out.push({ userId: u.id, initial: u.initial, color: u.color as Eater["color"], goal: u.goal as Eater["goal"], kcal: Math.round(kcal), protein: Math.round(protein) });
  }
  return out;
}

export async function recentRecipeIds(days = 7): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select({ id: schema.cooked.recipeId }).from(schema.cooked)
    .where(gte(schema.cooked.day, addDays(localDay(), -days))).orderBy(desc(schema.cooked.day));
  return rows.map((r) => r.id);
}

export async function favouriteIds(): Promise<string[]> {
  const db = await getDb();
  return (await db.select().from(schema.favourites)).map((f) => f.recipeId);
}

export async function leftovers(today = localDay()) {
  const db = await getDb();
  return db.select().from(schema.cooked)
    .where(and(gte(schema.cooked.leftoverUntil, today), sql`${schema.cooked.leftoverServings} > 0`))
    .orderBy(desc(schema.cooked.day));
}

export async function activePlan(today = localDay()) {
  const db = await getDb();
  const plans = await db.select().from(schema.mealPlans).orderBy(desc(schema.mealPlans.id)).limit(3);
  return plans.find((p) => p.days.some((d) => d.day >= today)) ?? null;
}

export async function messagesFor(userId: number, limit = 60) {
  const db = await getDb();
  const rows = await db.select().from(schema.messages).where(eq(schema.messages.userId, userId)).orderBy(desc(schema.messages.id)).limit(limit);
  return rows.reverse();
}

export async function addMessage(userId: number, v: { role: "user" | "assistant"; text?: string | null; photoPath?: string | null; card?: schema.CardPayload | null }) {
  const db = await getDb();
  const [row] = await db.insert(schema.messages).values({ userId, role: v.role, text: v.text ?? null, photoPath: v.photoPath ?? null, card: v.card ?? null }).returning();
  return row;
}

export async function updateCard(messageId: number, userId: number, card: schema.CardPayload) {
  const db = await getDb();
  const [row] = await db.update(schema.messages).set({ card }).where(and(eq(schema.messages.id, messageId), eq(schema.messages.userId, userId))).returning();
  return row;
}

export async function usersByIds(ids: number[]) {
  const db = await getDb();
  return ids.length ? db.select().from(schema.users).where(inArray(schema.users.id, ids)) : [];
}
