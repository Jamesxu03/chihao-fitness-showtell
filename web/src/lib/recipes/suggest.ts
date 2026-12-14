import { FOOD_BY_ID, violates } from "../nutrition/foods";
import { RECIPES, mealsOf, type Recipe, type Equipment, type Slot, type Tag } from "./data";

export type SuggestInput = {
  /** Union of everyone's exclusions: a shared dinner must be fine for both. */
  excludes: string[];
  /** Recipe ids cooked in the last 7 days (most recent first, repeats allowed). */
  recent: string[];
  favourites: string[];
  /** Ids already shown this round ("换三个"). */
  skip?: string[];
  equipment?: Equipment;
  tag?: Tag;
  anyoneLosing: boolean;
  /** Local minutes since midnight (to avoid suggesting a 6-hour slow cook at 18:00). */
  nowMinutes: number;
  weekend: boolean;
  seed: number;
  count?: number;
  /** Which meal: breakfast and lunch draw on their own recipes. Default dinner. */
  meal?: Slot;
};

export function safeFor(recipe: Recipe, excludes: string[]): boolean {
  return recipe.ingredients.every((i) => {
    const f = FOOD_BY_ID[i.food];
    return f ? !violates(f, excludes) : true;
  });
}

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

export function mainProtein(r: Recipe): string {
  const p = r.ingredients.filter((i) => i.role === "protein").sort((a, b) => b.grams - a.grams)[0];
  return FOOD_BY_ID[p?.food]?.tags.find((t) => ["beef", "chicken", "turkey", "legume", "egg"].includes(t)) ?? "other";
}

/**
 * One reason behind a recipe's rank: exactly one rule in score(), with the points it added
 * (negative = held back, 0 = a rule that could have held it back and did not). The text is
 * written from these in ./reasons.ts; nothing there may claim more than this says.
 */
export type Reason =
  | { code: "short_ribs"; points: number }
  | { code: "favourite"; points: number }
  /** Times cooked in the last 7 days; 0 means no penalty. */
  | { code: "recent"; times: number; points: number }
  | { code: "fat_loss"; points: number }
  | { code: "one_pot"; pot: "one_pot" | "rice_cooker"; points: number }
  /** Fits before dinner time: ready at `readyAt` (local minutes since midnight). */
  | { code: "ready_by"; readyAt: number; points: number }
  /** Takes longer than the time left before dinner (`minutesLeft`). */
  | { code: "too_long"; minutes: number; minutesLeft: number; points: number }
  /** Hands-on minutes against the limit for this meal and day. */
  | { code: "hands_on"; minutes: number; limit: number; points: number }
  | { code: "batch"; points: number };

/** Score and reasons. Up to 1.5 random points on top of the reasons break near-ties for variety. */
export const JITTER = 1.5;

export function score(r: Recipe, inp: SuggestInput, rnd: () => number): { score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];
  const add = (x: Reason) => reasons.push(x);
  const meal = inp.meal ?? "dinner";
  const times = inp.recent.filter((id) => id === r.id).length;
  if (meal !== "dinner") {
    // Mornings and lunch boxes: quick wins.
    if (inp.favourites.includes(r.id)) add({ code: "favourite", points: 2 });
    add({ code: "recent", times, points: times ? -2.5 * times : 0 });
    if (inp.anyoneLosing && r.tags.includes("fat_loss")) add({ code: "fat_loss", points: 1 });
    const limit = meal === "breakfast" ? (inp.weekend ? 20 : 12) : 25;
    add({ code: "hands_on", minutes: r.activeMinutes, limit, points: r.activeMinutes > limit ? -2 : 0 });
  } else {
    if (r.tags.includes("short_ribs")) add({ code: "short_ribs", points: 3 });
    if (inp.favourites.includes(r.id)) add({ code: "favourite", points: 2 });
    add({ code: "recent", times, points: times ? -2.5 * times : 0 });
    if (inp.anyoneLosing && r.tags.includes("fat_loss")) add({ code: "fat_loss", points: 1 });
    if (r.tags.includes("one_pot") || r.tags.includes("rice_cooker")) add({ code: "one_pot", pot: r.tags.includes("one_pot") ? "one_pot" : "rice_cooker", points: 0.5 });
    // Time of day: long cooks only make sense if there is time left.
    // Dinner is eaten by ~20:30 at the latest; never assume less than 30 minutes.
    const minutesLeft = Math.max(30, 20 * 60 + 30 - inp.nowMinutes);
    if (r.minutes > minutesLeft) add({ code: "too_long", minutes: r.minutes, minutesLeft, points: r.equipment === "slow_cooker" ? -6 : -4 });
    else add({ code: "ready_by", readyAt: inp.nowMinutes + r.minutes, points: 0 });
    if (!inp.weekend) add({ code: "hands_on", minutes: r.activeMinutes, limit: 30, points: r.activeMinutes > 30 ? -1 : 0 });
    if (inp.weekend && r.tags.includes("batch")) add({ code: "batch", points: 1 });
  }
  const s = reasons.reduce((a, x) => a + x.points, 0);
  // Strongest first: what helped most, then what held it back most.
  reasons.sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
  return { score: s + rnd() * JITTER, reasons };
}

/** A suggested recipe with its score and the reasons behind it. */
export type Suggested = Recipe & { score: number; reasons: Reason[] };

/** Three diverse options: different main protein or cooking method where possible. Best first. */
export function suggest(inp: SuggestInput): Suggested[] {
  const rnd = rand(inp.seed);
  const pool = RECIPES.filter((r) => mealsOf(r).includes(inp.meal ?? "dinner"))
    .filter((r) => safeFor(r, inp.excludes))
    .filter((r) => !inp.skip?.includes(r.id))
    .filter((r) => !inp.equipment || r.equipment === inp.equipment)
    .filter((r) => !inp.tag || r.tags.includes(inp.tag) || (inp.tag === "rice_cooker" && r.equipment === "rice_cooker"));
  const ranked = pool.map((x) => {
    const { score: s, reasons } = score(x, inp, rnd);
    return { r: { ...x, score: s, reasons } as Suggested, s };
  }).sort((a, b) => b.s - a.s);
  const out: Suggested[] = [];
  const count = inp.count ?? 3;
  for (const { r } of ranked) {
    if (out.length >= count) break;
    // Short ribs lead, but one per set unless they asked for short ribs.
    const ribs = !inp.tag && r.tags.includes("short_ribs") && out.some((o) => o.tags.includes("short_ribs"));
    const clash = ribs || out.some((o) => mainProtein(o) === mainProtein(r) && o.equipment === r.equipment);
    if (!clash || ranked.length - out.length <= count) out.push(r);
  }
  for (const { r } of ranked) if (out.length < count && !out.includes(r)) out.push(r);
  return out;
}
