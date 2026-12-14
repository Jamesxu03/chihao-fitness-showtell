/**
 * Adaptive energy targets (MacroFactor-style, simplified):
 * 1. Start from Mifflin–St Jeor BMR × activity factor.
 * 2. Smooth daily weights with an exponential moving average (α = 0.1) → trend weight.
 * 3. Observed TDEE = average intake − (trend change × 7700 kcal/kg) / days.
 * 4. Blend observed with the prior as more days are logged; cap weekly change.
 * 5. Target = TDEE ± goal rate; protein first, fat floor, carbs fill the rest.
 */

export type Person = {
  sex: "male" | "female";
  age: number;
  heightCm: number;
  weightKg: number;
  goal: "gain" | "lose";
  activity: "light" | "moderate" | "active";
};

const ACTIVITY = { light: 1.375, moderate: 1.5, active: 1.65 } as const;
const KCAL_PER_KG = 7700;

export function bmr(p: Pick<Person, "sex" | "age" | "heightCm" | "weightKg">): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  return p.sex === "male" ? base + 5 : base - 161;
}

export function priorTdee(p: Person): number {
  return bmr(p) * ACTIVITY[p.activity];
}

export type DayWeight = { day: string; kg: number };

/** EWMA trend over consecutive days; gaps carry the previous trend forward. */
export function trendSeries(weights: DayWeight[], alpha = 0.1): DayWeight[] {
  if (weights.length === 0) return [];
  const sorted = [...weights].sort((a, b) => a.day.localeCompare(b.day));
  const out: DayWeight[] = [];
  let t = sorted[0].kg;
  let cursor = sorted[0].day;
  const byDay = new Map(sorted.map((w) => [w.day, w.kg]));
  const last = sorted[sorted.length - 1].day;
  while (cursor <= last) {
    const w = byDay.get(cursor);
    if (w !== undefined) t = t + alpha * (w - t);
    out.push({ day: cursor, kg: +t.toFixed(2) });
    const d = new Date(cursor + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return out;
}

/** Trend change per week over the last `days` days (kg/week). */
export function weeklyRate(trend: DayWeight[], days = 21): number | null {
  if (trend.length < 8) return null;
  const end = trend[trend.length - 1];
  const start = trend[Math.max(0, trend.length - 1 - days)];
  const span = trend.length - 1 - Math.max(0, trend.length - 1 - days);
  if (span < 7) return null;
  return ((end.kg - start.kg) / span) * 7;
}

export type IntakeDay = { day: string; kcal: number };

export function observedTdee(trend: DayWeight[], intake: IntakeDay[], windowDays = 21): { tdee: number; days: number } | null {
  if (trend.length < 8) return null;
  const tail = trend.slice(-Math.min(windowDays + 1, trend.length));
  const from = tail[0].day, to = tail[tail.length - 1].day;
  // Only use days that were actually logged (≥ 800 kcal, so half-logged days don't drag it down).
  const logged = intake.filter((d) => d.day > from && d.day <= to && d.kcal >= 800);
  if (logged.length < 7) return null;
  const avgIntake = logged.reduce((s, d) => s + d.kcal, 0) / logged.length;
  const span = tail.length - 1;
  const dKg = tail[tail.length - 1].kg - tail[0].kg;
  return { tdee: avgIntake - (dKg * KCAL_PER_KG) / span, days: logged.length };
}

export type Targets = { tdee: number; kcal: number; protein: number; carbs: number; fat: number; note: string };

/** Goal rates: the person gaining adds ~0.25–0.5 kg/week, the person losing drops ~0.25–0.75 kg/week (PLAN.md §0). */
export const GOAL_RATE = { gain: 0.3, lose: -0.5 } as const;

export function computeTargets(opts: {
  person: Person;
  trend: DayWeight[];
  intake: IntakeDay[];
  previousTdee?: number | null;
}): Targets {
  const { person } = opts;
  const prior = opts.previousTdee ?? priorTdee(person);
  const obs = observedTdee(opts.trend, opts.intake);
  let tdee = prior;
  let note = "按身高体重估算，记满 3 周后会按你们的真实体重变化校准。";
  if (obs) {
    const w = Math.min(1, obs.days / 21);
    const blended = prior * (1 - w) + obs.tdee * w;
    const capped = Math.max(prior - 150, Math.min(prior + 150, blended));
    tdee = capped;
    note = `按最近 ${obs.days} 天的记录和体重趋势校准过。`;
  }
  const dailyDelta = (GOAL_RATE[person.goal] * KCAL_PER_KG) / 7;
  const floor = person.sex === "male" ? 1500 : 1200;
  const kcal = Math.max(floor, Math.round((tdee + dailyDelta) / 10) * 10);
  const refWeight = person.weightKg;
  const protein = Math.round(refWeight * (person.goal === "gain" ? 2.0 : 2.0));
  const fat = Math.round(Math.max(refWeight * 0.7, (kcal * 0.25) / 9));
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { tdee: Math.round(tdee), kcal, protein, carbs, fat, note };
}

export function age(birthYear: number, now = new Date()): number {
  return now.getUTCFullYear() - birthYear;
}
