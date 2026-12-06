/**
 * The flame streak. Pure, so it can be tested and shared with the client.
 *
 * Rules (DESIGN.md §11):
 * - A day counts ("lit") with any one meal log or a finished workout. Hitting the
 *   calorie target is a separate thing and never breaks the flame.
 * - Every 7 lit days earns a freeze; at most 2 are held. A missed day uses one up
 *   automatically and the streak carries on (the day shows as frozen).
 * - Today not lit yet does not break anything: the flame is just grey until the
 *   first log ("at risk" after 21:00).
 * - Logging yesterday's meal later ("昨天吃了…") lights yesterday retroactively,
 *   because the streak is recomputed from the logs every time.
 */
import { addDays, daysBetween, weekStart } from "../time";

export const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 365, 500, 1000] as const;
export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7;

export type DayState = "lit" | "frozen" | "missed" | "today" | "future" | "before";

export type Streak = {
  /** The local day this was computed for. */
  today: string;
  /** Days in the current streak, today included if lit. */
  count: number;
  /** Today already lit? */
  litToday: boolean;
  /** Streak count before today's first log (for the rolling counter). */
  before: number;
  freezes: number;
  best: number;
  /** Mon..Sun of this week. */
  week: { day: string; state: DayState }[];
  /** The next milestone above the count and how many days to it. */
  next: { at: number; inDays: number } | null;
  /** Today's count is exactly a milestone (and today is lit). */
  milestone: number | null;
};

export function computeStreak(active: Iterable<string>, startDay: string, today: string): Streak {
  const lit = new Set(active);
  const states = new Map<string, DayState>();
  let streak = 0, run = 0, freezes = 0, best = 0;
  // Start from the first day with activity or the account start, whichever is earlier.
  let first = startDay;
  for (const d of lit) if (d < first) first = d;
  for (let d = first; d < today; d = addDays(d, 1)) {
    if (lit.has(d)) {
      streak++; run++;
      states.set(d, "lit");
      if (run % FREEZE_EVERY === 0 && freezes < MAX_FREEZES) freezes++;
    } else if (streak > 0 && freezes > 0) {
      freezes--;
      states.set(d, "frozen");
    } else {
      streak = 0; run = 0;
      states.set(d, d < startDay ? "before" : "missed");
    }
    best = Math.max(best, streak);
  }
  const before = streak;
  const litToday = lit.has(today);
  if (litToday) {
    streak++; run++;
    if (run % FREEZE_EVERY === 0 && freezes < MAX_FREEZES) freezes++;
  }
  best = Math.max(best, streak);

  const mon = weekStart(today);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(mon, i);
    const state: DayState = day === today ? (litToday ? "lit" : "today") : day > today ? "future" : (states.get(day) ?? "before");
    return { day, state };
  });
  const nextAt = MILESTONES.find((m) => m > streak) ?? null;
  return {
    today, count: streak, litToday, before, freezes, best, week,
    next: nextAt ? { at: nextAt, inDays: nextAt - streak } : null,
    milestone: litToday && (MILESTONES as readonly number[]).includes(streak) ? streak : null,
  };
}

/** Weeks until the goal weight at the current weekly rate, or null if moving the wrong way. */
export function goalEta(trendKg: number | null, goalKg: number, ratePerWeek: number | null): number | null {
  if (trendKg == null || ratePerWeek == null || Math.abs(ratePerWeek) < 0.05) return null;
  const left = goalKg - trendKg;
  if (Math.abs(left) < 0.2) return 0;
  if (Math.sign(left) !== Math.sign(ratePerWeek)) return null;
  return Math.ceil(left / ratePerWeek);
}

/** Days from `day` to `to`, for "还有多少天" lines. */
export const daysUntil = (day: string, to: string) => daysBetween(day, to);
