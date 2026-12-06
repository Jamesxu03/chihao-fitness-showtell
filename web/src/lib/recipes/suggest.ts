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

export function score(r: Recipe, inp: SuggestInput, rnd: () => number): number {
  let s = 0;
  const meal = inp.meal ?? "dinner";
  if (meal !== "dinner") {
    // Mornings and lunch boxes: quick wins.
    if (inp.favourites.includes(r.id)) s += 2;
    s -= 2.5 * inp.recent.filter((id) => id === r.id).length;
    if (inp.anyoneLosing && r.tags.includes("fat_loss")) s += 1;
    const limit = meal === "breakfast" ? (inp.weekend ? 20 : 12) : 25;
    if (r.activeMinutes > limit) s -= 2;
    return s + rnd() * 1.5;
  }
  if (r.tags.includes("short_ribs")) s += 3;
  if (inp.favourites.includes(r.id)) s += 2;
  s -= 2.5 * inp.recent.filter((id) => id === r.id).length;
  if (inp.anyoneLosing && r.tags.includes("fat_loss")) s += 1;
  if (r.tags.includes("one_pot") || r.tags.includes("rice_cooker")) s += 0.5;
  // Time of day: long cooks only make sense if there is time left.
  // Dinner is eaten by ~20:30 at the latest; never assume less than 30 minutes.
  const minutesLeft = Math.max(30, 20 * 60 + 30 - inp.nowMinutes);
  if (r.minutes > minutesLeft) s -= r.equipment === "slow_cooker" ? 6 : 4;
  if (!inp.weekend && r.activeMinutes > 30) s -= 1;
  if (inp.weekend && r.tags.includes("batch")) s += 1;
  return s + rnd() * 1.5;
}

/** Three diverse options: different main protein or cooking method where possible. */
export function suggest(inp: SuggestInput): Recipe[] {
  const rnd = rand(inp.seed);
  const pool = RECIPES.filter((r) => mealsOf(r).includes(inp.meal ?? "dinner"))
    .filter((r) => safeFor(r, inp.excludes))
    .filter((r) => !inp.skip?.includes(r.id))
    .filter((r) => !inp.equipment || r.equipment === inp.equipment)
    .filter((r) => !inp.tag || r.tags.includes(inp.tag) || (inp.tag === "rice_cooker" && r.equipment === "rice_cooker"));
  const ranked = pool.map((r) => ({ r, s: score(r, inp, rnd) })).sort((a, b) => b.s - a.s);
  const out: Recipe[] = [];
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
