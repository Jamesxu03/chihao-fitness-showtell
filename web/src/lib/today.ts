import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { User } from "./auth";
import { activePlan, dayStatus, leftovers, weightTrend } from "./service";
import { localDay, weekdayOf } from "./time";
import { RECIPE_BY_ID } from "./recipes/data";
import { recipeName, recipeText } from "./recipes/en";
import { plannedDinner, plannedMeals, recipeMeta } from "./agent/dinner";
import { ref, household, shownTitle } from "./agent/common";
import { readinessFor } from "./agent/workout";
import { nextTemplate, SCHEDULE, templateTitle } from "./training/program";
import { pick, type Lang } from "./i18n";
import { mealLabel, type MealKey } from "./i18n/words";
import { coupleStreak, goalEta, streakFor } from "./streak";
import { demoMode } from "./demo/mode";
import { itemsEst } from "./sources";

async function personToday(u: User, lang: Lang) {
  const db = await getDb();
  const today = localDay();
  const s = await dayStatus(u, today);
  const w = await weightTrend(u.id);
  const r = await readinessFor(u.id, today, lang);
  const wk = (await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, u.id), eq(schema.workouts.day, today))).orderBy(desc(schema.workouts.id)).limit(1))[0];
  const lastDone = (await db.select().from(schema.workouts)
    .where(and(eq(schema.workouts.userId, u.id), eq(schema.workouts.status, "done"))).orderBy(desc(schema.workouts.id)).limit(1))[0];
  const goal = u.goal as "gain" | "lose";
  const trainingDay = (SCHEDULE[goal] as readonly number[]).includes(weekdayOf(today));
  const streak = await streakFor(u, today);
  const trendKg = w.trend.at(-1)?.kg ?? null;
  const next = nextTemplate(goal, lastDone?.templateId ?? null);
  return {
    streak,
    // Weeks to the goal from where the fitted line is today, at the line's rate.
    etaWeeks: goalEta(w.fit?.to.kg ?? trendKg, u.goalWeightKg, w.rate),
    person: ref(u),
    name: u.name,
    target: s.target.kcal,
    eaten: Math.round(s.eaten.kcal),
    remaining: s.remaining,
    protein: Math.round(s.eaten.protein),
    proteinTarget: s.target.protein,
    est: s.est,
    meals: s.logs.map((l) => ({
      est: itemsEst(l.items, l.source),
      id: l.id, meal: mealLabel(l.meal, lang), key: l.meal as MealKey, title: shownTitle(l, lang), kcal: Math.round(l.kcal), protein: Math.round(l.protein),
      time: l.createdAt.toISOString(), photo: l.photoPath,
    })),
    weight: w.latest ? {
      kg: w.latest.kg, day: w.latest.day, trendKg: w.trend.at(-1)?.kg ?? null, rate: w.rate,
      startKg: u.startWeightKg, goalKg: u.goalWeightKg, fitSince: w.fitSince,
      points: w.raw.slice(-30).map((p, i, arr) => ({ day: p.day, kg: p.kg, trend: w.trend[w.trend.length - arr.length + i]?.kg ?? p.kg })),
    } : { kg: null, day: null, trendKg: null, rate: null, startKg: u.startWeightKg, goalKg: u.goalWeightKg, fitSince: w.fitSince, points: [] },
    readiness: r,
    workout: wk ? { title: templateTitle(wk.templateId, wk.title, lang), status: wk.status }
      : trainingDay ? { title: templateTitle(next.id, next.title, lang), status: "planned" } : null,
  };
}

/** The Today screen's data, every label in the visitor's language (or `lang`). */
export async function todayFor(me: User, lang?: Lang) {
  const h = await household(me, lang);
  const L = h.lang;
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
    /** The public demo keeps only the small flame in the header, not the large streak card. */
    demo: demoMode(),
    me: await personToday(me, L),
    partner: h.partner ? await personToday(h.partner, L) : null,
    couple: h.partner ? await coupleStreak(me, h.partner, today) : null,
    dinner: dinnerRecipe ? {
      recipeId: dinnerRecipe.id, name: recipeText(dinnerRecipe, L).name, time: me.settings.mealTimes.dinner,
      meta: recipeMeta(dinnerRecipe, L),
      leftover: Boolean(planned?.leftover && !cooked), cooked: Boolean(cooked),
    } : null,
    breakfast: day3.breakfast ? {
      recipeId: day3.breakfast.id, name: recipeText(day3.breakfast, L).name, time: me.settings.mealTimes.breakfast,
      meta: recipeMeta(day3.breakfast, L),
    } : null,
    lunch: day3.lunch ? {
      recipeId: day3.lunch.recipe.id, name: recipeText(day3.lunch.recipe, L).name, time: me.settings.mealTimes.lunch,
      meta: day3.lunch.leftover ? pick(L, "Extra from last night: just heat it up", "昨晚多做的，热一下") : recipeMeta(day3.lunch.recipe, L),
    } : null,
    times: me.settings.mealTimes,
    leftovers: lo.filter((l) => l.day !== today).map((l) => ({ name: recipeName(l.recipeId, L) ?? l.recipeId, until: l.leftoverUntil })),
    shopping: plan ? { planId: plan.id, shopDay: plan.shopDay, left: plan.shopping.filter((i) => !i.checked && i.key !== "pantry").length } : null,
  };
}

export type Today = Awaited<ReturnType<typeof todayFor>>;
