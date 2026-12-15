import "server-only";
import crypto from "node:crypto";
import { eq, lt } from "drizzle-orm";
import { getDb, schema } from "../db";
import { allUsers, hashPassword, newIngestToken, type User } from "../auth";
import type { LoggedItem, UserSettings } from "../db/schema";
import { FOODS, FOOD_BY_ID } from "../nutrition/foods";
import { titleFor } from "../nutrition/estimate";
import { RECIPES, mealsOf, type Recipe } from "../recipes/data";
import { safeFor } from "../recipes/suggest";
import { splitRecipe, type Eater } from "../recipes/portion";
import { addDays, localDay, TZ, type Meal } from "../time";
import { household } from "../agent/common";
import { makePlan } from "../agent/dinner";
import { mealSnapshot } from "../agent/food";
import { record } from "../events";
import { proposeShopping, proposeTargets } from "../proposals";
import { targetsFor } from "../service";

/**
 * The public demo's starting state: two made-up people with opposite goals, 14 days of
 * meals, weights and wearable readings, last night's leftovers, next week's plan and a
 * shelf of products. Every number is made up and generated from a fixed seed, so a reset
 * always gives the same starting numbers for the same day and time.
 *
 * Alex is gaining and eats everything. Sam is losing and eats no pork and no seafood; the
 * `seafood` tag also covers hidden seafood (oyster sauce, fish sauce, anchovy in Worcestershire
 * sauce, most kimchi). The people are set here only.
 */
export const DEMO_PEOPLE = [
  {
    name: "Alex", initial: "A", color: "him", goal: "gain", sex: "male",
    birthYear: 1994, heightCm: 178, startWeightKg: 70.6, goalWeightKg: 76, activity: "moderate",
    excludes: [] as string[],
  },
  {
    name: "Sam", initial: "S", color: "her", goal: "lose", sex: "female",
    birthYear: 1996, heightCm: 166, startWeightKg: 68.4, goalWeightKg: 62, activity: "light",
    excludes: ["pork", "seafood"],
  },
] as const;

const DAYS = 14;
/** The household's saved favourite dinner. */
export const FAVOURITE = "tomato-potato-short-ribs";
const PLAN_SEED = 4242;
const MEAL_TIMES = { breakfast: "08:00", lunch: "12:30", dinner: "19:00" };

export class DemoGuardError extends Error {
  constructor() { super("This database has people who are not demo people. Refusing to reset it."); }
}

/** Deterministic random numbers (mulberry32), so every reset is identical. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A local London time on a given day, as a Date. */
export function londonTime(day: string, hhmm: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const [lh, lm] = f.format(new Date(guess)).split(":").map(Number);
  const offsetMin = ((lh % 24) * 60 + lm) - (hh * 60 + mm);
  return new Date(guess - offsetMin * 60_000);
}

/** One logged item from our food table. */
export function item(foodId: string, grams: number): LoggedItem {
  const f = FOOD_BY_ID[foodId];
  if (!f) throw new Error(`demo seed: unknown food ${foodId}`);
  const k = grams / 100;
  return {
    foodId, name: f.zh, grams,
    kcal: Math.round(f.kcal * k), protein: +(f.protein * k).toFixed(1), carbs: +(f.carbs * k).toFixed(1), fat: +(f.fat * k).toFixed(1),
    basis: "db",
  };
}

type Plate = { items: [string, number][]; source: "text" | "photo" | "voice"; said?: string };

/** Packaged foods: in a typed log their numbers come off the product label. */
const LABELLED = new Set(["skyr", "greek_yogurt_0", "greek_yogurt_full"]);

/** A plate's items; typed packaged foods carry the label as their source. */
const plateItems = (p: Plate): LoggedItem[] => p.items.map(([f, g]) => ({ ...item(f, g), ...(p.source === "text" && LABELLED.has(f) ? { source: "label" as const } : {}) }));

/** What a person might have typed or said for a plate (made up, in English). */
const saidFor = (p: Plate) => (p.source === "photo" ? null : p.said ?? null);

/** Breakfasts and lunches, per person. Alex (A) eats more; Sam's (B) have no pork or seafood. */
const BREAKFAST: Record<"A" | "B", Plate[]> = {
  A: [
    { items: [["oats", 80], ["milk_semi", 250], ["banana", 120], ["greek_yogurt_0", 150]], source: "text", said: "porridge with milk, a banana and a pot of 0% greek yogurt" },
    { items: [["egg", 150], ["sourdough", 120], ["avocado", 70], ["orange", 130]], source: "photo" },
    { items: [["greek_yogurt_full", 250], ["blueberries", 100], ["oats", 50], ["banana", 120]], source: "voice", said: "big bowl of greek yogurt with blueberries, oats and a banana" },
  ],
  B: [
    { items: [["skyr", 150], ["raspberries", 80], ["oats", 30]], source: "text", said: "a pot of skyr with raspberries and a few oats" },
    { items: [["egg", 100], ["bread_wholemeal", 40], ["spinach", 60], ["skyr", 150]], source: "photo" },
    { items: [["greek_yogurt_0", 170], ["strawberries", 100], ["kiwi", 70]], source: "text", said: "0% greek yogurt, strawberries and a kiwi" },
  ],
};
const LUNCH: Record<"A" | "B", Plate[]> = {
  A: [
    { items: [["chicken_breast_cooked", 180], ["rice_cooked", 280], ["broccoli", 100], ["olive_oil", 8]], source: "photo" },
    { items: [["beef_mince_cooked", 150], ["pasta_cooked", 300], ["passata", 150], ["parmesan", 15]], source: "text", said: "beef mince pasta with passata and parmesan" },
    { items: [["wrap", 130], ["chicken_thigh_cooked", 150], ["mixed_salad", 60], ["cheddar", 30]], source: "photo" },
  ],
  B: [
    { items: [["chicken_breast_cooked", 120], ["mixed_salad", 120], ["chickpeas", 80], ["olive_oil", 6]], source: "photo" },
    { items: [["turkey_mince", 100], ["brown_rice_cooked", 120], ["tenderstem", 100]], source: "text", said: "turkey mince, brown rice and tenderstem" },
    { items: [["chicken_breast_cooked", 100], ["red_lentils", 40], ["carrot", 80]], source: "text", said: "chicken breast with lentils and carrots" },
  ],
};
const SNACK: Record<"A" | "B", Plate> = {
  A: { items: [["banana", 120], ["greek_yogurt_full", 170]], source: "text", said: "a banana and a greek yogurt" },
  B: { items: [["apple", 150]], source: "text", said: "an apple" },
};

/** Typical dinner sizes used to split the past dinners (today's real targets come from the app). */
const DINNER_EATER = { A: { kcal: 950, protein: 55 }, B: { kcal: 520, protein: 40 } };

/** Shared dinners for the last 13 days, oldest first; the newest is last night's (cooked double). */
function pastDinners(excludes: string[]): Recipe[] {
  const ok = RECIPES.filter((r) => mealsOf(r).includes("dinner") && safeFor(r, excludes));
  const r = rng(17);
  const shuffled = [...ok].map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).map((o) => o.x);
  return Array.from({ length: DAYS - 1 }, (_, i) => shuffled[i % shuffled.length]);
}

const SETTINGS = (seededDay: string): UserSettings => ({
  mealTimes: MEAL_TIMES, shoppingDay: 6, quietAfter: "22:00", quietBefore: "07:30",
  ingestToken: newIngestToken(), demo: { seededDay },
});

const isDemo = (u: User) => Boolean(u.settings?.demo);

/** The made-up people, first person first. Empty if the demo has never been seeded. */
export async function demoPeople(): Promise<User[]> {
  return (await allUsers()).filter(isDemo);
}

let running: Promise<User[]> | null = null;

/**
 * Wipe everything except sessions and the model-call log, then seed. Refuses to run if
 * the database has anyone who is not a demo person, so DEMO_MODE pointed at a real
 * database cannot erase it. The two people are updated in place, so visitors stay signed in.
 */
export function resetDemo(now = new Date()): Promise<User[]> {
  running ??= doReset(now).finally(() => { running = null; });
  return running;
}

/** Seed on first use and again on the first visit of a new day (the dates are relative to today). */
export async function ensureDemo(now = new Date()): Promise<User[]> {
  const users = await allUsers();
  if (users.some((u) => !isDemo(u))) throw new DemoGuardError();
  const today = localDay(now);
  if (users.length === DEMO_PEOPLE.length && users.every((u) => u.settings.demo?.seededDay === today)) return users;
  return resetDemo(now);
}

async function doReset(now: Date): Promise<User[]> {
  const db = await getDb();
  const existing = await allUsers();
  if (existing.some((u) => !isDemo(u))) throw new DemoGuardError();
  const today = localDay(now);

  for (const t of [
    schema.events, schema.proposals, schema.messages, schema.foodLogs, schema.weights, schema.targets, schema.mealPlans, schema.workouts,
    schema.wearableDaily, schema.oauthTokens, schema.pushSubs, schema.remindersSent, schema.products,
    schema.cooked, schema.favourites, schema.photos,
  ]) await db.delete(t);
  await db.delete(schema.aiCalls).where(lt(schema.aiCalls.createdAt, new Date(now.getTime() - 2 * 86400_000)));

  // People: update in place when both exist, so sessions (and "view as") survive a reset.
  if (existing.length !== DEMO_PEOPLE.length) await db.delete(schema.users);
  const people: User[] = [];
  for (const [i, p] of DEMO_PEOPLE.entries()) {
    const values = {
      name: p.name, initial: p.initial, color: p.color, goal: p.goal, sex: p.sex, birthYear: p.birthYear,
      heightCm: p.heightCm, startWeightKg: p.startWeightKg, goalWeightKg: p.goalWeightKg, activity: p.activity,
      excludes: [...p.excludes], soloExtras: [] as string[], settings: SETTINGS(today),
      // The made-up history starts 14 days ago, so the account does too (streaks count from here).
      createdAt: londonTime(addDays(today, -(DAYS - 1)), "07:00"),
    };
    const prev = existing.length === DEMO_PEOPLE.length ? existing[i] : null;
    const [row] = prev
      ? await db.update(schema.users).set(values).where(eq(schema.users.id, prev.id)).returning()
      // Nobody signs in with a password in the demo: a random one nobody knows.
      : await db.insert(schema.users).values({ ...values, passwordHash: hashPassword(crypto.randomBytes(24).toString("base64url")) }).returning();
    people.push(row);
  }
  const [a, b] = people;
  const who = { A: a, B: b } as const;

  // Weights: A gains only about 0.1 kg a week (the plan is 0.3, so the weekly rule proposes more food),
  // B loses about 0.5 kg a week, on plan. Daily noise and a few missed days.
  const r = rng(7);
  const weights: (typeof schema.weights.$inferInsert)[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const n = DAYS - 1 - i;
    if (i !== 0 && n % 5 === 3) continue;
    weights.push({ userId: a.id, day, kg: +(DEMO_PEOPLE[0].startWeightKg + n * 0.015 + (r() - 0.5) * 0.5).toFixed(1), source: "scale" });
    if (n % 4 !== 2) weights.push({ userId: b.id, day, kg: +(DEMO_PEOPLE[1].startWeightKg - n * 0.07 + (r() - 0.5) * 0.5).toFixed(1), source: "scale" });
  }
  await db.insert(schema.weights).values(weights);

  // Wearables: A syncs a watch through Apple Health (HRV, resting HR, sleep); B has recovery scores.
  // Today A slept well and B is middling, so the two recovery states differ.
  const wear: (typeof schema.wearableDaily.$inferInsert)[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    wear.push({
      userId: a.id, day, source: "apple_health",
      hrv: i === 0 ? 71 : Math.round(60 + r() * 10), rhr: i === 0 ? 52 : Math.round(53 + r() * 4),
      sleepHours: i === 0 ? 7.9 : +(6.6 + r() * 1.4).toFixed(1), steps: Math.round(6000 + r() * 6000),
    });
    wear.push({
      userId: b.id, day, source: "whoop",
      recovery: i === 0 ? 41 : Math.round(52 + r() * 34), hrv: i === 0 ? 38 : Math.round(44 + r() * 14),
      rhr: i === 0 ? 63 : Math.round(57 + r() * 4), sleepHours: i === 0 ? 6.1 : +(6.8 + r() * 1.2).toFixed(1),
      steps: Math.round(7000 + r() * 5000),
    });
  }
  await db.insert(schema.wearableDaily).values(wear);

  // Meals. Past days: breakfast, lunch, dinner together, sometimes a snack. Today: breakfast and
  // lunch only, so tonight's dinner is still open. Yesterday's dinner was cooked double, and A
  // took one of the extra portions for lunch today: one portion is left.
  const dinners = pastDinners(DEMO_PEOPLE[1].excludes as unknown as string[]);
  const logs: (typeof schema.foodLogs.$inferInsert)[] = [];
  const cooked: (typeof schema.cooked.$inferInsert)[] = [];
  const log = (u: User, day: string, meal: Meal, time: string, items: LoggedItem[], source: string, recipeId: string | null = null, title?: string, said: string | null = null) => {
    const t = items.reduce((s, x) => ({ kcal: s.kcal + x.kcal, p: s.p + x.protein, c: s.c + x.carbs, f: s.f + x.fat }), { kcal: 0, p: 0, c: 0, f: 0 });
    const at = londonTime(day, time);
    logs.push({
      userId: u.id, day, meal, title: title ?? titleFor(items), items, kcal: Math.round(t.kcal), protein: +t.p.toFixed(1),
      carbs: +t.c.toFixed(1), fat: +t.f.toFixed(1), source, recipeId, createdAt: at > now ? new Date(now.getTime() - 60_000) : at,
      // A photo needed the model; typed and said meals, and recipe plates, the fixed rules.
      handledBy: source === "photo" ? "model" : "rule", said,
    });
  };
  const eaters: Eater[] = (["A", "B"] as const).map((k) => ({
    userId: who[k].id, initial: who[k].initial, color: who[k].color as Eater["color"], goal: who[k].goal as Eater["goal"], ...DINNER_EATER[k],
  }));
  let leftover: { recipe: Recipe; itemsA: LoggedItem[] } | null = null;

  for (let i = DAYS - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const n = DAYS - 1 - i;
    for (const k of ["A", "B"] as const) {
      const bf = BREAKFAST[k][n % 3];
      log(who[k], day, "breakfast", n % 2 ? "07:52" : "08:14", plateItems(bf), bf.source, null, undefined, saidFor(bf));
      if (i === 0 && k === "A" && leftover) {
        log(a, day, "lunch", "12:41", leftover.itemsA, "recipe", leftover.recipe.id, leftover.recipe.name);
      } else {
        const ln = LUNCH[k][(n + (k === "B" ? 1 : 0)) % 3];
        log(who[k], day, "lunch", "12:36", plateItems(ln), ln.source, null, undefined, saidFor(ln));
      }
      if (i > 0 && n % 3 === (k === "A" ? 1 : 2)) {
        log(who[k], day, "snack", "16:05", plateItems(SNACK[k]), SNACK[k].source, null, undefined, saidFor(SNACK[k]));
      }
    }
    if (i === 0) break;
    const recipe = dinners[n];
    const split = splitRecipe(recipe, eaters);
    for (const p of split.plates) {
      const u = people.find((x) => x.id === p.userId)!;
      const items = p.items.map((x) => item(x.food, x.grams));
      log(u, day, "dinner", "19:24", items, "recipe", recipe.id, recipe.name);
      if (i === 1 && u.id === a.id) leftover = { recipe, itemsA: items };
    }
    const lastNight = i === 1;
    cooked.push({
      recipeId: recipe.id, day, split: split.plates.map((p) => ({ userId: p.userId, items: p.items.map((x) => ({ food: x.food, grams: x.grams })) })),
      leftoverServings: lastNight ? 1 : 0, leftoverUntil: lastNight ? addDays(today, 1) : null,
      createdAt: londonTime(day, "18:20"),
    });
  }
  // Yesterday Alex corrected the model's guess at lunch: the rice was less than the photo suggested.
  const yesterday = addDays(today, -1);
  const fixed = logs.find((l) => l.userId === a.id && l.day === yesterday && l.meal === "lunch" && l.source === "photo");
  let fixedBefore: LoggedItem[] | null = null;
  if (fixed) {
    const i = fixed.items.findIndex((x) => x.foodId === "rice_cooked");
    if (i >= 0) {
      fixedBefore = fixed.items.map((x) => ({ ...x }));
      fixedBefore[i] = item("rice_cooked", fixed.items[i].grams + 80);
      fixed.items = fixed.items.map((x, j) => (j === i ? { ...x, source: "typed" as const } : x));
    }
  }
  const savedLogs = await db.insert(schema.foodLogs).values(logs).returning();
  const savedCooked = await db.insert(schema.cooked).values(cooked).returning();

  // The shelf: products for the shopping list, with nutrition from our food table. Two favourites.
  await db.insert(schema.products).values(FOODS.filter((f) => f.waitrose && !f.dish).map((f) => ({
    id: f.id, name: f.waitrose!, section: f.section, foodId: f.id,
    kcal: f.kcal, protein: f.protein, carbs: f.carbs, fat: f.fat,
    // Favourites on the shelf. Oats and bananas are not on next week's list, so a rule proposes adding them.
    favourite: f.id === "chicken_thigh" || f.id === "oats" || f.id === "banana", source: "seed",
  })));

  // One saved favourite: a visible preference. It counts in the ranking, after pair fit.
  await db.insert(schema.favourites).values({ recipeId: FAVOURITE });

  // Next week's plan starts tomorrow, so tonight is still a decision.
  await makePlan(await household(a), 7, addDays(today, 1), PLAN_SEED);
  await seedEvents({ now, today, people, logs: savedLogs, cooked: savedCooked, fixedBefore });
  return people;
}

/**
 * A few past rows for the activity log, so it isn't empty on the first visit. All made up, and
 * all about the seeded data above: the week's targets set by the rule, yesterday's and today's
 * meals as the rules or the model read them, yesterday's dinner, one correction, and two
 * changes the rules propose and that wait for a yes.
 */
async function seedEvents(x: {
  now: Date; today: string; people: User[];
  logs: (typeof schema.foodLogs.$inferSelect)[]; cooked: (typeof schema.cooked.$inferSelect)[]; fixedBefore: LoggedItem[] | null;
}) {
  const db = await getDb();
  const { now, today, people } = x;
  const [a, b] = people;
  const at = (day: string, hhmm: string) => { const d = londonTime(day, hhmm); return d > now ? new Date(now.getTime() - 60_000) : d; };
  const yesterday = addDays(today, -1);

  // The rule sets this week's targets (it runs on the first read of a new week); dated Monday morning.
  for (const u of people) await targetsFor(u, today);
  const monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
  await db.update(schema.events).set({ at: at(monday, "06:00") }).where(eq(schema.events.action, "targets.set"));

  for (const l of x.logs.filter((l) => l.day === yesterday || l.day === today).sort((p, q) => +p.createdAt - +q.createdAt)) {
    if (l.recipeId && l.meal === "dinner") continue; // the cooked dinner is one row below
    const leftover = Boolean(l.recipeId);
    const wasFixed = Boolean(x.fixedBefore && l.userId === a.id && l.day === yesterday && l.meal === "lunch" && l.source === "photo");
    // The model's reading as it was, before the correction below.
    const read = wasFixed ? { ...l, items: x.fixedBefore!, kcal: x.fixedBefore!.reduce((s, i) => s + i.kcal, 0), protein: x.fixedBefore!.reduce((s, i) => s + i.protein, 0) } : l;
    await record({
      actor: leftover ? `person:${l.userId}` : (l.handledBy as "rule" | "model"), action: "food.log", objectType: "meal", objectId: l.id,
      reversible: true, at: l.createdAt,
      after: { ...mealSnapshot(read), by: l.userId, photo: l.source === "photo", share: "solo", partner: null },
    });
    if (wasFixed) {
      await record({
        actor: `person:${a.id}`, action: "food.correct", objectType: "meal", objectId: l.id, reversible: true,
        at: new Date(l.createdAt.getTime() + 4 * 60_000),
        before: { ...mealSnapshot({ ...l, items: x.fixedBefore!, kcal: x.fixedBefore!.reduce((s, i) => s + i.kcal, 0), protein: x.fixedBefore!.reduce((s, i) => s + i.protein, 0) }), index: l.items.findIndex((i) => i.source === "typed") },
        after: { ...mealSnapshot(l), index: l.items.findIndex((i) => i.source === "typed") },
      });
    }
  }

  // Yesterday's dinner: Sam cooked it for both. No card to undo it from any more.
  const last = x.cooked.find((c) => c.day === yesterday);
  if (last) {
    const plates = x.logs.filter((l) => l.day === yesterday && l.meal === "dinner").map((l) => ({ userId: l.userId, kcal: Math.round(l.kcal), protein: Math.round(l.protein) }));
    await record({ actor: `person:${b.id}`, action: "portion.cook", objectType: "dinner", objectId: last.id, at: at(yesterday, "19:20"), after: { recipeId: last.recipeId, meal: "dinner", logged: true, plates } });
  }

  // Two rules propose changes this morning; they wait for a yes.
  const before = (await db.select({ id: schema.proposals.id }).from(schema.proposals)).length;
  for (const u of people) await proposeTargets(u, "rule");
  await proposeShopping("rule");
  if ((await db.select({ id: schema.proposals.id }).from(schema.proposals)).length > before) {
    const when = at(today, "07:00");
    await db.update(schema.proposals).set({ createdAt: when });
    await db.update(schema.events).set({ at: when }).where(eq(schema.events.action, "proposal.create"));
  }
}
