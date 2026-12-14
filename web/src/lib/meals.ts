import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { User } from "./auth";
import type { LoggedItem } from "./db/schema";
import { FOODS, FOOD_BY_ID, GENERIC } from "./nutrition/foods";
import { matchFood, totals } from "./nutrition/estimate";
import { itemName, localItems, logTitle } from "./i18n/food";
import { recipeName } from "./recipes/en";
import { household, ref } from "./agent/common";
import { mealSnapshot } from "./agent/food";
import { ActionError } from "./agent/actions";
import { personActor, record } from "./events";
import { itemSource, itemsEst, type Est2, type SourceKey } from "./sources";
import { dict, t, CHINESE, type Lang } from "./i18n";
import { mealLabel } from "./i18n/words";
import { fmtDay } from "./time";

/**
 * The Why panel: for one logged meal, what was recognised (items and grams), which table row
 * each item matched, and which path handled it (a fixed rule or the model). A person can correct
 * any item; the correction updates the totals and writes an event with before and after.
 */
const s = dict({
  en: {
    notFound: "That meal isn't there any more.",
    deleted: "This meal was undone, so it can't be corrected. Put it back first.",
    notInTable: (x: string) => `"${x}" isn't in the food table. Try another name, for example "chicken breast" or "rice".`,
    badGrams: "Grams should be a number between 1 and 3,000.",
    noItem: "That item isn't on this meal.",
  },
  zh: {
    notFound: "这一餐已经不在了。",
    deleted: "这一餐已经撤销了，不能更正。先恢复它。",
    notInTable: (x) => `食物表里没有「${x}」。换个名字试试，比如「鸡胸肉」或「米饭」。`,
    badGrams: "克数要在 1 到 3000 之间。",
    noItem: "这一餐里没有这一项。",
  },
});

async function mealById(id: number) {
  const db = await getDb();
  return (await db.select().from(schema.foodLogs).where(eq(schema.foodLogs.id, id)).limit(1))[0] ?? null;
}

/** Per 100 g for the table row an item matched: a food, or a generic category average. */
function matchOf(i: LoggedItem, lang: Lang) {
  const f = i.foodId ? FOOD_BY_ID[i.foodId] : null;
  if (f) return { table: "food" as const, name: lang === "en" ? f.en : f.zh, kcal: f.kcal, protein: f.protein };
  // Unmatched: the generic category whose numbers it carries (worked back from the item).
  const per = i.grams > 0 ? (i.kcal / i.grams) * 100 : 0;
  const g = Object.values(GENERIC).find((x) => Math.abs(x.kcal - per) < 1) ?? GENERIC.dish;
  return { table: "generic" as const, name: lang === "en" ? g.en : g.zh, kcal: g.kcal, protein: g.protein };
}

export async function whyFor(me: User, id: number, lang?: Lang) {
  const h = await household(me, lang);
  const L = h.lang;
  const l = await mealById(id);
  if (!l || !h.both.some((u) => u.id === l.userId)) throw new ActionError(t(s, L).notFound);
  const u = h.both.find((x) => x.id === l.userId)!;
  const db = await getDb();
  const corrections = await db.select().from(schema.events)
    .where(and(eq(schema.events.objectType, "meal"), eq(schema.events.objectId, String(l.id))))
    .orderBy(schema.events.id);
  // Older logs have no handledBy: a recipe split and the seed are rules; a photo needed the model.
  const handledBy: "rule" | "model" = (l.handledBy as "rule" | "model" | null) ?? (l.source === "photo" ? "model" : "rule");
  return {
    id: l.id,
    person: ref(u),
    name: u.name,
    meal: mealLabel(l.meal, L),
    day: fmtDay(l.day, L),
    at: l.createdAt.toISOString(),
    title: logTitle(l, L),
    source: l.source,
    handledBy,
    said: l.said,
    photo: l.photoPath,
    recipe: l.recipeId ? recipeName(l.recipeId, L) : null,
    deleted: Boolean(l.deletedAt),
    items: l.items.map((i, index) => ({
      index, foodId: i.foodId, name: itemName(i, L), grams: i.grams, kcal: i.kcal, protein: i.protein,
      source: itemSource(i, l.source) as SourceKey, est: itemsEst([i], l.source), match: matchOf(i, L),
    })),
    total: itemsEst(l.items, l.source),
    /** Ids of this meal's events, for "on the record" in the panel. */
    events: corrections.map((e) => ({ id: e.id, action: e.action, at: e.at.toISOString(), actor: e.actor })),
    /** Food names for the correction field's suggestions. */
    foods: FOODS.map((f) => (L === "en" ? f.en : f.zh)),
  };
}

export type Why = Awaited<ReturnType<typeof whyFor>>;

/**
 * Correct one item: another food from the table, other grams, or both. The item's source becomes
 * "typed" (a person said so), which also narrows or widens its rough range.
 */
export async function correctItem(me: User, id: number, index: number, fix: { food?: string | null; grams?: number | null }, lang?: Lang) {
  const h = await household(me, lang);
  const w = t(s, h.lang);
  const l = await mealById(id);
  if (!l || !h.both.some((u) => u.id === l.userId)) throw new ActionError(w.notFound);
  if (l.deletedAt) throw new ActionError(w.deleted);
  const item = l.items[index];
  if (!item) throw new ActionError(w.noItem);
  const grams = fix.grams == null ? item.grams : Math.round(fix.grams);
  if (!Number.isFinite(grams) || grams < 1 || grams > 3000) throw new ActionError(w.badGrams);
  const name = fix.food?.trim();
  const food = name ? matchFood(name) : item.foodId ? FOOD_BY_ID[item.foodId] ?? null : null;
  if (name && !food) throw new ActionError(w.notInTable(name));
  const k = grams / 100;
  const fixed: LoggedItem = food
    ? { foodId: food.id, name: food.zh, grams, kcal: Math.round(food.kcal * k), protein: +(food.protein * k).toFixed(1), carbs: +(food.carbs * k).toFixed(1), fat: +(food.fat * k).toFixed(1), basis: "db", source: "typed" }
    // Still unmatched: same category numbers, new grams. It stays a generic-table guess.
    : { ...item, grams, kcal: Math.round((item.kcal / Math.max(1, item.grams)) * grams), protein: +((item.protein / Math.max(1, item.grams)) * grams).toFixed(1), carbs: +((item.carbs / Math.max(1, item.grams)) * grams).toFixed(1), fat: +((item.fat / Math.max(1, item.grams)) * grams).toFixed(1) };
  const items = l.items.map((x, i) => (i === index ? fixed : x));
  const tt = totals(items);
  const db = await getDb();
  // Not setFoodLogItems: that also un-deletes.
  const [row] = await db.update(schema.foodLogs).set({
    items, kcal: Math.round(tt.kcal), protein: +tt.protein.toFixed(1), carbs: +tt.carbs.toFixed(1), fat: +tt.fat.toFixed(1),
  }).where(eq(schema.foodLogs.id, l.id)).returning();
  await record({
    actor: personActor(me), action: "food.correct", objectType: "meal", objectId: l.id, reversible: true,
    before: { ...mealSnapshot(l), index }, after: { ...mealSnapshot(row), index },
  });
  await syncMealCards(l.id);
  return whyFor(me, id, h.lang);
}

/** Put a meal's items back as they were (undoing a correction). Leaves a deleted meal deleted. */
export async function setMealItems(id: number, items: LoggedItem[]) {
  const db = await getDb();
  const tt = totals(items);
  await db.update(schema.foodLogs).set({
    items, kcal: Math.round(tt.kcal), protein: +tt.protein.toFixed(1), carbs: +tt.carbs.toFixed(1), fat: +tt.fat.toFixed(1),
  }).where(eq(schema.foodLogs.id, id));
  await syncMealCards(id);
}

/** Chat cards for this meal follow the log: new items and totals, or "undone". */
export async function syncMealCards(logId: number) {
  const db = await getDb();
  const l = await mealById(logId);
  if (!l) return;
  const rows = await db.select().from(schema.messages)
    .where(and(sql`${schema.messages.card}->>'type' = 'food_log'`, sql`${schema.messages.card}->>'logId' = ${String(logId)}`));
  for (const m of rows) {
    const c = m.card as unknown as { meal: string; items: LoggedItem[]; status: string };
    const lang: Lang = CHINESE.test(c.meal) ? "zh" : "en";
    await db.update(schema.messages).set({
      card: { ...m.card!, items: localItems(l.items, lang), kcal: Math.round(l.kcal), protein: Math.round(l.protein), status: l.deletedAt ? "undone" : "saved" },
    }).where(eq(schema.messages.id, m.id));
  }
}

/** A meal's calories and protein with their sources, for the screens that list meals. */
export const mealEst = (l: { items: LoggedItem[]; source: string }): Est2 => itemsEst(l.items, l.source);
