import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { User } from "./auth";
import { activePlan, dayStatus, leftovers, weightTrend } from "./service";
import { localDay, MEAL_ZH, type Meal, weekdayOf } from "./time";
import { RECIPE_BY_ID, EQUIPMENT_ZH } from "./recipes/data";
import { plannedDinner, plannedMeals } from "./agent/dinner";
import { ref, household } from "./agent/common";
import { readinessFor } from "./agent/workout";
import { nextTemplate, SCHEDULE } from "./training/program";
import { coupleStreak, goalEta, streakFor } from "./streak";

async function personToday(u: User) {
  const db = await getDb();
  const today = localDay();
  const s = await dayStatus(u, today);
  const w = await weightTrend(u.id);
  const r = await readinessFor(u.id);
  const wk = (await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, u.id), eq(schema.workouts.day, today))).orderBy(desc(schema.workouts.id)).limit(1))[0];
  const lastDone = (await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, u.id), eq(schema.workouts.status, "done"))).orderBy(desc(schema.workouts.id)).limit(1))[0];
  const goal = u.goal as "gain" | "lose";
  const trainingDay = (SCHEDULE[goal] as readonly number[]).includes(weekdayOf(today));
  const streak = await streakFor(u, today);
  const trendKg = w.trend.at(-1)?.kg ?? null;
  return {
    streak,
    etaWeeks: goalEta(trendKg, u.goalWeightKg, w.rate),
    person: ref(u),
    name: u.name,
    target: s.target.kcal,
    eaten: Math.round(s.eaten.kcal),
    remaining: s.remaining,
    protein: Math.round(s.eaten.protein),
    proteinTarget: s.target.protein,
    meals: s.logs.map((l) => ({
      id: l.id, meal: MEAL_ZH[l.meal as Meal], title: l.title, kcal: Math.round(l.kcal), protein: Math.round(l.protein),
      time: l.createdAt.toISOString(), photo: l.photoPath,
    })),
    weight: w.latest ? {
      kg: w.latest.kg, day: w.latest.day, trendKg: w.trend.at(-1)?.kg ?? null, rate: w.rate,
      startKg: u.startWeightKg, goalKg: u.goalWeightKg,
      points: w.raw.slice(-30).map((p, i, arr) => ({ day: p.day, kg: p.kg, trend: w.trend[w.trend.length - arr.length + i]?.kg ?? p.kg })),
    } : { kg: null, day: null, trendKg: null, rate: null, startKg: u.startWeightKg, goalKg: u.goalWeightKg, points: [] },
    readiness: r,
    workout: wk ? { title: wk.title, status: wk.status }
      : trainingDay ? { title: nextTemplate(goal, lastDone?.templateId ?? null).title, status: "planned" } : null,
  };
}

export async function todayFor(me: User) {
  const h = await household(me);
  const today = localDay();
  const planned = await plannedDinner(today);
  const db = await getDb();
  const cooked = (await db.select().from(schema.cooked).where(eq(schema.cooked.day, today)).orderBy(desc(schema.cooked.id)).limit(1))[0];
  const plan = await activePlan(today);
  const lo = await leftovers(today);
  const day3 = await plannedMeals(today);
  const dinnerRecipe = cooked ? RECIPE_BY_ID[cooked.recipeId] : planned?.recipe;
  return {
    day: today,
    me: await personToday(me),
    partner: h.partner ? await personToday(h.partner) : null,
    couple: h.partner ? await coupleStreak(me, h.partner, today) : null,
    dinner: dinnerRecipe ? {
      recipeId: dinnerRecipe.id, name: dinnerRecipe.name, time: me.settings.mealTimes.dinner,
      meta: `${EQUIPMENT_ZH[dinnerRecipe.equipment]} ${dinnerRecipe.minutes} 分钟`,
      leftover: Boolean(planned?.leftover && !cooked), cooked: Boolean(cooked),
    } : null,
    breakfast: day3.breakfast ? {
      recipeId: day3.breakfast.id, name: day3.breakfast.name, time: me.settings.mealTimes.breakfast,
      meta: `${EQUIPMENT_ZH[day3.breakfast.equipment]} ${day3.breakfast.minutes} 分钟`,
    } : null,
    lunch: day3.lunch ? {
      recipeId: day3.lunch.recipe.id, name: day3.lunch.recipe.name, time: me.settings.mealTimes.lunch,
      meta: day3.lunch.leftover ? "昨晚多做的，热一下" : `${EQUIPMENT_ZH[day3.lunch.recipe.equipment]} ${day3.lunch.recipe.minutes} 分钟`,
    } : null,
    times: me.settings.mealTimes,
    leftovers: lo.filter((l) => l.day !== today).map((l) => ({ name: RECIPE_BY_ID[l.recipeId]?.name ?? l.recipeId, until: l.leftoverUntil })),
    shopping: plan ? { planId: plan.id, shopDay: plan.shopDay, left: plan.shopping.filter((i) => !i.checked && i.key !== "pantry").length } : null,
  };
}

export type Today = Awaited<ReturnType<typeof todayFor>>;
