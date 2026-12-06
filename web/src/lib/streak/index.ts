import "server-only";
import { and, eq, gte, isNull } from "drizzle-orm";
import { getDb, schema } from "../db";
import { addDays, localDay } from "../time";
import { computeStreak, type Streak } from "./compute";

export * from "./compute";

/** Days with at least one meal log or a finished workout, from `from` on. */
export async function activeDays(userId: number, from: string): Promise<Set<string>> {
  const db = await getDb();
  const logs = await db.selectDistinct({ day: schema.foodLogs.day }).from(schema.foodLogs)
    .where(and(eq(schema.foodLogs.userId, userId), gte(schema.foodLogs.day, from), isNull(schema.foodLogs.deletedAt)));
  const wk = await db.selectDistinct({ day: schema.workouts.day }).from(schema.workouts)
    .where(and(eq(schema.workouts.userId, userId), gte(schema.workouts.day, from), eq(schema.workouts.status, "done")));
  return new Set([...logs, ...wk].map((r) => r.day));
}

export async function streakFor(u: { id: number; createdAt: Date }, today = localDay()): Promise<Streak> {
  const start = localDay(u.createdAt);
  // A year back is plenty for the count and keeps the query small.
  const from = start > addDays(today, -400) ? start : addDays(today, -400);
  return computeStreak(await activeDays(u.id, from), start, today);
}

/** The couple's shared flame: a day counts when both of them lit it. */
export async function coupleStreak(a: { id: number; createdAt: Date }, b: { id: number; createdAt: Date }, today = localDay()): Promise<Streak> {
  const start = localDay(a.createdAt > b.createdAt ? a.createdAt : b.createdAt);
  const from = start > addDays(today, -400) ? start : addDays(today, -400);
  const [da, db] = await Promise.all([activeDays(a.id, from), activeDays(b.id, from)]);
  return computeStreak([...da].filter((d) => db.has(d)), start, today);
}
