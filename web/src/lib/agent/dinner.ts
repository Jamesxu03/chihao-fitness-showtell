import "server-only";
import { getDb, schema } from "../db";
import { RECIPE_BY_ID, mealsOf, type Equipment, type Recipe, type Slot, type Tag } from "../recipes/data";
import { equipmentLabel, recipeText, slotLabel } from "../recipes/en";
import { suggest, type SuggestInput } from "../recipes/suggest";
import type { FitPerson } from "../recipes/fit";
import { totals } from "../nutrition/estimate";
import { shortFoodName, splitRecipe, type Eater, type Portion } from "../recipes/portion";
import { buildShopping, displayAmount, localShopping } from "../recipes/shopping";
import { FOOD_BY_ID } from "../nutrition/foods";
import { activePlan, beforeDinner, dayStatus, eatersFor, favouriteIds, recentRecipeIds } from "../service";
import { addDays, fmtDay, localClock, localDay, weekdayOf, weekdayLabel } from "../time";
import { dict, t, type Lang } from "../i18n";
import { words } from "../i18n/words";
import type { User } from "../auth";
import type { PlanCard, PortionCard, RecipeOption, RecipeOptionsCard, ShoppingCard } from "./cards";
import type { Household, Reply } from "./common";
import type { LoggedItem, PlanDay, ShoppingItem } from "../db/schema";

const SALMON_G = 120;

const s = dict({
  en: {
    salmonExtra: (who: string) => `${who} can add a salmon fillet`,
    noneFit: "Nothing fits that. Try another way of cooking?",
    tonight: "Tonight",
    tomorrow: "Tomorrow's dinner",
    three: (when: string, who: string | null) => (who ? `${when}: three choices, all fine for ${who} to eat.` : `${when}: three choices.`),
    minutes: (equipment: string, n: number) => `${equipment} ${n} min`,
    min: (n: number) => `${n} min`,
    salmon: "Salmon",
    salmonOnly: (who: string) => `Salmon (${who} only)`,
    oneFillet: "1 fillet",
    leftover: "Extra from yesterday",
    salmonNote: (who: string) => `, ${who} adds salmon`,
    today: "Today",
    lunchLeftover: "Extra from last night, to take",
    planText: (days: number, breakfasts: number, dinners: number) =>
      `Meals for the next ${days} days: ${breakfasts} breakfasts in turn, lunch from the night before where possible, and ${dinners} dinners.`,
    shopOn: (day: string) => `Waitrose on ${day}: buy these`,
    shop: "Waitrose: buy these",
    noPlan: "There's no plan yet, so there's no list. Here's a plan for the next 3 days; apply it and the list is made from it.",
  },
  zh: {
    salmonExtra: (who) => `${who} 可以加一块三文鱼`,
    noneFit: "这个条件下没有合适的菜。换个做法试试？",
    tonight: "今晚",
    tomorrow: "明天晚饭",
    three: (when, who) => (who ? `${when}三个选择，都是 ${who} 能吃的。` : `${when}三个选择：`),
    minutes: (equipment, n) => `${equipment} ${n} 分钟`,
    min: (n) => `${n} 分钟`,
    salmon: "三文鱼",
    salmonOnly: (who) => `三文鱼（只给 ${who}）`,
    oneFillet: "1 块",
    leftover: "昨天多做的那份",
    salmonNote: (who) => `，${who} 加三文鱼`,
    today: "今天",
    lunchLeftover: "昨晚多做的，带饭",
    planText: (days, breakfasts, dinners) => `接下来 ${days} 天的三餐：早饭 ${breakfasts} 种轮着吃，午饭尽量带前一晚多做的，晚饭 ${dinners} 道菜。`,
    shopOn: (day) => `${day}去 Waitrose 买这些`,
    shop: "去 Waitrose 买这些",
    noPlan: "还没有计划，所以还没有清单。这是接下来 3 天的计划，应用后就按它列清单。",
  },
});

/** "Oven 45 min" / "烤箱 45 分钟". */
export const recipeMeta = (r: Recipe, lang: Lang) => t(s, lang).minutes(equipmentLabel(r.equipment, lang), r.minutes);

function salmonEater(h: Household): User | null {
  return h.both.find((u) => (u.soloExtras ?? []).includes("salmon")) ?? null;
}

function excludesOf(h: Household): string[] {
  return [...new Set(h.both.flatMap((u) => u.excludes ?? []))];
}

/** A plate's foods as logged items, exactly as they will be written (and so counted). */
export function plateLogItems(items: { food: string; grams: number }[]): LoggedItem[] {
  return items.map((i) => {
    const f = FOOD_BY_ID[i.food];
    const k = i.grams / 100;
    // The name is stored in Chinese and shown in the reader's language.
    return { foodId: i.food, name: f?.zh ?? i.food, grams: i.grams, kcal: Math.round((f?.kcal ?? 0) * k), protein: +((f?.protein ?? 0) * k).toFixed(1), carbs: +((f?.carbs ?? 0) * k).toFixed(1), fat: +((f?.fat ?? 0) * k).toFixed(1), basis: "db" };
  });
}

/** A plate's totals as "Cook this" will log them, item by item, so a forecast and the log agree. */
export function loggedTotals(plate: { food: string; grams: number }[]) {
  const items = plateLogItems(plate);
  return { items, kcal: items.reduce((a, i) => a + i.kcal, 0), protein: +totals(items).protein.toFixed(1) };
}

/**
 * What pair fit needs for tonight's dinner: each person's day so far, and the plates any recipe
 * would give them (the same split and the same totals the portion table shows).
 * `cooked`: tonight's dinner, once decided; the day is then taken as it stood before it.
 */
export async function pairInput(h: Household, cooked: string | null = null): Promise<NonNullable<SuggestInput["pair"]>> {
  const eaters = await eatersFor(h.both, true, "dinner", { plan: { cooked } });
  const people: FitPerson[] = [];
  for (const u of h.both) {
    const st = await dayStatus(u);
    people.push({ userId: u.id, goal: u.goal as FitPerson["goal"], kcalTarget: st.target.kcal, proteinTarget: st.target.protein, ...beforeDinner(st, cooked) });
  }
  return {
    people,
    plates: (r) => splitRecipe(r, eaters).plates.map((p) => {
      const sum = loggedTotals(p.items);
      return { userId: p.userId, kcal: sum.kcal, protein: sum.protein };
    }),
  };
}

export function optionOf(r: Recipe, h: Household): RecipeOption {
  const fish = salmonEater(h);
  const rt = recipeText(r, h.lang);
  return {
    id: r.id, name: rt.name, meta: rt.meta, minutes: r.minutes, equipment: r.equipment, tags: r.tags,
    extra: r.salmonAddon && fish ? t(s, h.lang).salmonExtra(fish.name) : undefined,
  };
}

export async function recipeOptions(
  h: Household,
  opts: { equipment?: Equipment | null; tag?: Tag | null; skip?: string[]; tonight?: boolean; seed?: number; meal?: Slot },
): Promise<RecipeOptionsCard> {
  const clock = localClock();
  const meal = opts.meal ?? "dinner";
  // After 20:30 "tonight" is over: suggest for tomorrow instead.
  const tonight = meal === "dinner" && (opts.tonight ?? true) && clock.minutes < 20 * 60 + 30;
  const picks = suggest({
    excludes: excludesOf(h),
    recent: await recentRecipeIds(7),
    favourites: await favouriteIds(),
    skip: opts.skip,
    equipment: opts.equipment ?? undefined,
    tag: opts.tag ?? undefined,
    anyoneLosing: h.both.some((u) => u.goal === "lose"),
    nowMinutes: tonight ? clock.minutes : 12 * 60,
    weekend: clock.weekday === 0 || clock.weekday === 6,
    seed: opts.seed ?? Date.now() % 100000,
    meal,
    // Tonight's dinner ranks on pair fit first, the same as the Tonight screen.
    pair: tonight ? await pairInput(h) : undefined,
  });
  return {
    type: "recipe_options", options: picks.map((r) => optionOf(r, h)),
    equipment: opts.equipment ?? null, tag: opts.tag ?? null,
    shown: [...(opts.skip ?? []), ...picks.map((p) => p.id)], tonight, picked: null, meal,
  };
}

/** The meal a time of day is about: before 10:30 breakfast, before 14:30 lunch, then dinner. */
export function slotAt(minutes: number): Slot {
  return minutes < 10 * 60 + 30 ? "breakfast" : minutes < 14 * 60 + 30 ? "lunch" : "dinner";
}

/** For a named recipe: the meal it is for now, if it suits that meal, else its first meal. */
export function slotFor(r: Recipe, minutes = localClock().minutes): Slot {
  const now = slotAt(minutes);
  const m = mealsOf(r);
  return m.includes(now) ? now : m.includes("dinner") ? "dinner" : m[0];
}

export async function suggestDinner(h: Household, opts: { equipment?: Equipment; tag?: Tag; tonight: boolean; meal?: Slot }): Promise<Reply[]> {
  const meal = opts.meal ?? slotAt(localClock().minutes);
  // Equipment and tags like 牛小排 / 慢炖锅 only mean dinner.
  const card = await recipeOptions(h, { ...opts, meal, ...(meal === "dinner" ? {} : { equipment: undefined, tag: opts.tag === "quick" || opts.tag === "fat_loss" ? opts.tag : undefined }) });
  const w = t(s, h.lang);
  if (card.options.length === 0) {
    return [{ text: w.noneFit }];
  }
  const restricted = h.both.filter((u) => (u.excludes ?? []).length);
  const when = meal !== "dinner" ? slotLabel(meal, h.lang) : card.tonight ? w.tonight : w.tomorrow;
  const text = w.three(when, restricted.length && h.both.length > 1 ? restricted.map((u) => u.name).join(t(words, h.lang).listSep) : null);
  return [{ text, card }];
}

/** Each person's eater with the salmon add-on taken out of the pot share. */
function withSalmon(eaters: Eater[], salmonFor: number | null): Eater[] {
  if (salmonFor == null) return eaters;
  const s = FOOD_BY_ID.salmon;
  return eaters.map((e) => e.userId === salmonFor
    ? { ...e, kcal: e.kcal - (s.kcal * SALMON_G) / 100, protein: e.protein - (s.protein * SALMON_G) / 100 }
    : e);
}

export async function portionCard(
  h: Household, recipeId: string,
  opts: { tonight?: boolean; extraLunches?: boolean; salmonOn?: boolean; status?: PortionCard["status"]; cookedId?: number | null; meal?: Slot; plan?: { cooked: string | null } } = {},
): Promise<PortionCard | null> {
  const r = RECIPE_BY_ID[recipeId];
  if (!r) return null;
  const w = t(s, h.lang);
  const rt = recipeText(r, h.lang);
  const fishFor = r.salmonAddon ? salmonEater(h) : null;
  const salmonOn = Boolean(fishFor && opts.salmonOn);
  const meal = opts.meal ?? slotFor(r);
  const base = await eatersFor(h.both, opts.tonight ?? true, meal, { plan: opts.plan });
  const split = splitRecipe(r, withSalmon(base, salmonOn && fishFor ? fishFor.id : null), { extraLunches: opts.extraLunches, lang: h.lang });
  const fish = FOOD_BY_ID.salmon;
  const plates = split.plates.map((p) => {
    const add = salmonOn && fishFor && p.userId === fishFor.id;
    return {
      userId: p.userId, initial: p.initial, color: p.color, goal: p.goal,
      kcal: p.kcal + (add ? Math.round((fish.kcal * SALMON_G) / 100) : 0),
      protein: p.protein + (add ? Math.round((fish.protein * SALMON_G) / 100) : 0),
    };
  });
  const rows = [...split.rows];
  if (salmonOn && fishFor) rows.push({ label: w.salmon, grams: split.plates.map((p) => (p.userId === fishFor.id ? SALMON_G : 0)) });
  const cook = split.cook.map((c) => ({ name: shortFoodName(c.food, h.lang), amount: displayAmount(c.food, c.grams, h.lang) }));
  if (salmonOn && fishFor) cook.push({ name: w.salmonOnly(fishFor.name), amount: w.oneFillet });
  return {
    type: "portion", recipeId: r.id, name: rt.name, meta: recipeMeta(r, h.lang),
    plates, rows, cook, steps: rt.steps, tip: rt.tip,
    source: { label: rt.sourceLabel, url: r.source.url },
    extraLunches: Boolean(opts.extraLunches),
    salmon: fishFor ? { userId: fishFor.id, initial: fishFor.initial, on: salmonOn } : null,
    status: opts.status ?? "planned", cookedId: opts.cookedId ?? null,
    plateItems: split.plates.map((p) => ({
      userId: p.userId,
      items: [...p.items.map((i) => ({ food: i.food, grams: i.grams })), ...(salmonOn && fishFor && p.userId === fishFor.id ? [{ food: "salmon_cooked", grams: Math.round(SALMON_G * 0.8) }] : [])],
    })),
    tonight: opts.tonight ?? true,
    meal,
  };
}

/** A plan worked out but not saved: the days and the merged list, language-neutral. */
export type PlanDraft = { startDay: string; days: PlanDay[]; shopping: ShoppingItem[]; shopDay: string | null; breakfasts: number; dinners: number };

/** The dinners for the next 3 or 7 days plus one merged Waitrose list, written at once (the demo seed, reminders). */
export async function makePlan(h: Household, days: number, startDay?: string, seed = Date.now() % 100000): Promise<Reply[]> {
  return (await savePlan(h, await draftPlan(h, days, startDay, seed))).replies;
}

/** Save a drafted plan; returns the row and the plan and shopping cards for the chat. */
export async function savePlan(h: Household, d: PlanDraft) {
  const db = await getDb();
  const [plan] = await db.insert(schema.mealPlans).values({ startDay: d.startDay, days: d.days, shopping: d.shopping, shopDay: d.shopDay }).returning();
  const replies: Reply[] = [
    { text: t(s, h.lang).planText(d.days.length, d.breakfasts, d.dinners), card: planCard(plan, h) },
    { text: null, card: shoppingCard(plan, h.lang) },
  ];
  return { plan, replies };
}

/** The plan card for a stored plan, in this household's language. */
export function planCard(plan: { id: number; days: PlanDay[]; shopDay: string | null }, h: Household): PlanCard {
  const w = t(s, h.lang);
  const today = localDay();
  const salmon = salmonEater(h);
  const name = (r: Recipe) => recipeText(r, h.lang).name;
  return {
    type: "plan", planId: plan.id, shopDay: plan.shopDay,
    days: plan.days.map((d, i) => {
      const r = RECIPE_BY_ID[d.recipeId];
      const leftover = i > 0 && plan.days[i - 1].recipeId === d.recipeId;
      const b = d.breakfast ? RECIPE_BY_ID[d.breakfast] : null;
      const l = d.lunch ? RECIPE_BY_ID[d.lunch] : null;
      return {
        day: d.day, label: i === 0 && d.day === today ? w.today : weekdayLabel(d.day, h.lang), recipeId: d.recipeId, name: r ? name(r) : d.recipeId,
        note: leftover ? w.leftover : r ? recipeMeta(r, h.lang) + (salmon && r.salmonAddon ? w.salmonNote(salmon.name) : "") : "",
        breakfast: b ? { recipeId: b.id, name: name(b) } : null,
        lunch: l ? { recipeId: l.id, name: name(l), note: d.lunchLeftover ? w.lunchLeftover : w.min(l.minutes) } : null,
      };
    }),
  };
}

/** Work out a plan without saving it, so it can be proposed first. */
export async function draftPlan(h: Household, days: number, startDay?: string, seed = Date.now() % 100000): Promise<PlanDraft> {
  const clock = localClock();
  const today = localDay();
  // If it's late, start tomorrow.
  const start = startDay ?? (clock.minutes > 19 * 60 ? addDays(today, 1) : today);
  const recipeCount = days >= 7 ? 5 : days;
  const picks = suggest({
    excludes: excludesOf(h), recent: await recentRecipeIds(7), favourites: await favouriteIds(),
    anyoneLosing: h.both.some((u) => u.goal === "lose"), nowMinutes: 12 * 60, weekend: false,
    seed, count: recipeCount,
  });
  // 7 days: 5 recipes, two of them cooked double and eaten again the next day.
  let schedule: { recipe: Recipe; leftover: boolean }[];
  if (days >= 7 && picks.length >= 5) {
    const byKeep = [...picks].sort((a, b) => b.keepsDays - a.keepsDays);
    const [k1, k2, ...rest] = byKeep;
    schedule = [
      { recipe: rest[0], leftover: false }, { recipe: k1, leftover: false }, { recipe: k1, leftover: true },
      { recipe: rest[1], leftover: false }, { recipe: k2, leftover: false }, { recipe: k2, leftover: true },
      { recipe: rest[2], leftover: false },
    ];
  } else {
    schedule = picks.slice(0, days).map((recipe) => ({ recipe, leftover: false }));
  }

  const eaters = await eatersFor(h.both, false);
  const breakfastEaters = await eatersFor(h.both, false, "breakfast");
  const lunchEaters = await eatersFor(h.both, false, "lunch");
  const excludes = excludesOf(h);
  const anyoneLosing = h.both.some((u) => u.goal === "lose");
  // Two breakfasts that alternate: fewer decisions in the morning.
  const breakfasts = suggest({ excludes, recent: [], favourites: await favouriteIds(), anyoneLosing, nowMinutes: 8 * 60, weekend: false, seed: (seed + 7) % 100000, count: 2, meal: "breakfast" });
  const lunchPicks = suggest({ excludes, recent: [], favourites: await favouriteIds(), anyoneLosing, nowMinutes: 12 * 60, weekend: false, seed: (seed + 13) % 100000, count: 4, meal: "lunch" });
  let lunchTurn = 0;
  const salmon = salmonEater(h);
  let salmonCount = 0;
  const lists: { portions: Portion[]; pantry: string[]; forUserId?: number | null }[] = [];
  const planDays: PlanDay[] = [];
  schedule.forEach((s, i) => {
    const day = addDays(start, i);
    // Today's breakfast or lunch may already be past.
    const isToday = day === today;
    const b = isToday && clock.minutes > 10 * 60 + 30 ? null : breakfasts[i % Math.max(1, breakfasts.length)] ?? null;
    // Lunch: last night's dinner if it keeps and isn't already tonight's leftover; else a lunch recipe.
    const prev = schedule[i - 1];
    const leftoverLunch = Boolean(prev && !prev.leftover && s.recipe.id !== prev.recipe.id && prev.recipe.keepsDays >= 2);
    const lunchRecipe = isToday && clock.minutes > 14 * 60 + 30 ? null
      : leftoverLunch ? prev.recipe : lunchPicks[lunchTurn++ % Math.max(1, lunchPicks.length)] ?? null;
    planDays.push({ day, recipeId: s.recipe.id, breakfast: b?.id ?? null, lunch: lunchRecipe?.id ?? null, lunchLeftover: leftoverLunch && Boolean(lunchRecipe) });
    if (b) lists.push({ portions: splitRecipe(b, breakfastEaters).cook, pantry: b.pantry });
    if (lunchRecipe) lists.push({ portions: splitRecipe(lunchRecipe, lunchEaters).cook, pantry: leftoverLunch ? [] : lunchRecipe.pantry });
    if (!s.leftover) {
      const split = splitRecipe(s.recipe, eaters);
      lists.push({ portions: split.cook, pantry: s.recipe.pantry });
      if (schedule[i + 1]?.leftover) lists.push({ portions: split.cook, pantry: [] });
      if (salmon && s.recipe.salmonAddon && salmonCount < 3) {
        salmonCount++;
        lists.push({ portions: [{ food: "salmon", grams: SALMON_G, role: "protein" }], pantry: [], forUserId: salmon.id });
      }
    }
  });
  const shopping = buildShopping(lists);
  // Only name a shop day if it comes before the first dinner; otherwise "go now".
  const sd = nextShopDay(h.me, today);
  const shopDay = sd && sd <= start ? sd : null;

  return { startDay: start, days: planDays, shopping, shopDay, breakfasts: breakfasts.length, dinners: new Set(schedule.map((x) => x.recipe.id)).size };
}

function nextShopDay(u: User, from: string): string | null {
  const d = u.settings?.shoppingDay;
  if (d == null) return null;
  for (let i = 0; i < 7; i++) {
    const day = addDays(from, i);
    if (weekdayOf(day) === d) return day;
  }
  return null;
}

export function shopTitle(shopDay: string | null, lang: Lang = "zh"): string {
  return shopDay ? t(s, lang).shopOn(fmtDay(shopDay, lang)) : t(s, lang).shop;
}

/** The shopping card for a stored plan, in this language. */
export function shoppingCard(plan: { id: number; shopDay: string | null; shopping: ShoppingItem[] }, lang: Lang, title?: string): ShoppingCard {
  return { type: "shopping", planId: plan.id, title: title ?? shopTitle(plan.shopDay, lang), items: localShopping(plan.shopping, lang) };
}

export async function shoppingList(h: Household): Promise<Reply[]> {
  const plan = await activePlan();
  if (!plan) {
    // No plan, so no list: propose a plan first (it affects several days, so it waits for a yes).
    const { planProposalReplies } = await import("../proposals");
    const replies = await planProposalReplies(h, 3);
    return [{ text: t(s, h.lang).noPlan }, ...replies.map((r) => ({ ...r, text: null }))];
  }
  return [{ card: shoppingCard(plan, h.lang) }];
}

/** Today's three planned meals from the active plan. Older plans only have dinner. */
export async function plannedMeals(day = localDay()): Promise<{ breakfast: Recipe | null; lunch: { recipe: Recipe; leftover: boolean } | null }> {
  const plan = await activePlan(day);
  const d = plan?.days.find((x) => x.day === day);
  const b = d?.breakfast ? RECIPE_BY_ID[d.breakfast] ?? null : null;
  const l = d?.lunch ? RECIPE_BY_ID[d.lunch] : null;
  return { breakfast: b, lunch: l ? { recipe: l, leftover: Boolean(d?.lunchLeftover) } : null };
}

/** Tonight's dinner from the active plan, if any. */
export async function plannedDinner(day = localDay()): Promise<{ recipe: Recipe; leftover: boolean } | null> {
  const plan = await activePlan(day);
  if (!plan) return null;
  const idx = plan.days.findIndex((d) => d.day === day);
  if (idx < 0) return null;
  const r = RECIPE_BY_ID[plan.days[idx].recipeId];
  if (!r) return null;
  return { recipe: r, leftover: idx > 0 && plan.days[idx - 1].recipeId === r.id };
}
