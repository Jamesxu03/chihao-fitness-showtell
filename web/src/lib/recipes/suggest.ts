import { FOOD_BY_ID, violates } from "../nutrition/foods";
import { RECIPES, mealsOf, type Recipe, type Equipment, type Slot, type Tag } from "./data";
import { FIT_POINTS, missOf, pairFit, type FitPerson, type PairFit, type PlateTotals } from "./fit";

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
  /**
   * Tonight's dinner only: each person's day so far, and the plates one pot would give them.
   * With it, pair fit (./fit.ts) is the first reason in the ranking.
   */
  pair?: { people: FitPerson[]; plates: (r: Recipe) => PlateTotals[] };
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
  /** How close one pot leaves each person to their day's target: 100 fit is 20 points. */
  | { code: "fit"; fit: PairFit; points: number }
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

/**
 * Score and reasons. A tenth of a random point at most, on top of the reasons, breaks ties for
 * variety: half a fit point, so chance never decides between options that differ.
 */
export const JITTER = 0.1;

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
    if (inp.pair) {
      const fit = pairFit(inp.pair.people, inp.pair.plates(r));
      add({ code: "fit", fit, points: fit.fit * FIT_POINTS });
    }
    if (inp.favourites.includes(r.id)) add({ code: "favourite", points: 2 });
    add({ code: "recent", times, points: times ? -2.5 * times : 0 });
    // The "lighter dish" tag is a stand-in for fit: with the real numbers it is not counted twice.
    if (!inp.pair && inp.anyoneLosing && r.tags.includes("fat_loss")) add({ code: "fat_loss", points: 1 });
    if (r.tags.includes("one_pot") || r.tags.includes("rice_cooker")) add({ code: "one_pot", pot: r.tags.includes("one_pot") ? "one_pot" : "rice_cooker", points: 0.5 });
    // Time of day: long cooks only make sense if there is time left.
    // Dinner is eaten by ~20:30 at the latest; never assume less than 30 minutes.
    const minutesLeft = Math.max(30, 20 * 60 + 30 - inp.nowMinutes);
    if (r.minutes > minutesLeft) add({ code: "too_long", minutes: r.minutes, minutesLeft, points: r.equipment === "slow_cooker" ? -12 : -8 });
    else add({ code: "ready_by", readyAt: inp.nowMinutes + r.minutes, points: 0 });
    if (!inp.weekend) add({ code: "hands_on", minutes: r.activeMinutes, limit: 30, points: r.activeMinutes > 30 ? -1 : 0 });
    if (inp.weekend && r.tags.includes("batch")) add({ code: "batch", points: 1 });
  }
  const s = reasons.reduce((a, x) => a + x.points, 0);
  // Pair fit first, then the strongest: what helped most, then what held it back most.
  reasons.sort((a, b) => (a.code === "fit" ? -1 : b.code === "fit" ? 1 : Math.abs(b.points) - Math.abs(a.points)));
  return { score: s + rnd() * JITTER, reasons };
}

/** In a conflict (no option fits everyone): what this option is shown for. */
export type Role = { kind: "compromise" } | { kind: "closest"; userId: number };

/** A suggested recipe with its score and the reasons behind it. */
export type Suggested = Recipe & { score: number; reasons: Reason[]; fit?: PairFit; roles?: Role[] };

const tooLong = (r: Suggested) => r.reasons.some((x) => x.code === "too_long");

/**
 * Best first. An option that fits everyone and can be ready tonight always comes before one
 * that does not, whatever the other reasons add up to; within each group, by score.
 */
const fitsTonight = (r: Suggested) => Boolean(r.fit?.fitsAll) && !tooLong(r);
const best = (a: Suggested, b: Suggested) => Number(fitsTonight(b)) - Number(fitsTonight(a)) || b.score - a.score;

/**
 * When none of the options fits everyone, show the trade-off itself: the best all-round option,
 * then the one that comes closest for each person. Filled up from the ranking; best first.
 */
function conflictSet(ranked: Suggested[], people: FitPerson[], count: number): Suggested[] {
  // A dish that cannot be ready tonight is not a real choice, unless nothing else is left.
  const ready = ranked.filter((r) => !tooLong(r));
  const pool = ready.length >= count ? ready : ranked;
  const roles = new Map<string, Role[]>();
  const give = (r: Suggested | undefined, role: Role) => { if (r) roles.set(r.id, [...(roles.get(r.id) ?? []), role]); };
  give(pool[0], { kind: "compromise" });
  for (const p of people) {
    const miss = (r: Suggested) => missOf(r.fit!.people.find((x) => x.userId === p.userId)!);
    // `pool` is best first and sort() is stable, so equal misses keep the better option.
    give([...pool].sort((a, b) => miss(a) - miss(b))[0], { kind: "closest", userId: p.userId });
  }
  const out = pool.filter((r) => roles.has(r.id));
  for (const r of pool) if (out.length < count && !out.includes(r)) out.push(r);
  return out.sort((a, b) => b.score - a.score).slice(0, Math.max(count, roles.size)).map((r) => ({ ...r, roles: roles.get(r.id) ?? [] }));
}

/** Three diverse options: different main protein or cooking method where possible. Best first. */
export function suggest(inp: SuggestInput): Suggested[] {
  const rnd = rand(inp.seed);
  const pool = RECIPES.filter((r) => mealsOf(r).includes(inp.meal ?? "dinner"))
    .filter((r) => safeFor(r, inp.excludes))
    .filter((r) => !inp.skip?.includes(r.id))
    .filter((r) => !inp.equipment || r.equipment === inp.equipment)
    .filter((r) => !inp.tag || r.tags.includes(inp.tag) || (inp.tag === "rice_cooker" && r.equipment === "rice_cooker"));
  const ranked = pool.map((x): Suggested => {
    const { score: s, reasons } = score(x, inp, rnd);
    const fit = reasons.find((y) => y.code === "fit")?.fit;
    return { ...x, score: s, reasons, ...(fit ? { fit } : {}) };
  }).sort(best);
  const out: Suggested[] = [];
  const count = inp.count ?? 3;
  const alike = (r: Suggested) => out.some((o) => mainProtein(o) === mainProtein(r) && o.equipment === r.equipment);
  for (const [i, r] of ranked.entries()) {
    if (out.length >= count) break;
    // Variety never costs fit: a look-alike is passed over only for a dish that fits at least as well.
    const next = inp.pair ? ranked.slice(i + 1).find((x) => !alike(x)) : undefined;
    const skip = alike(r) && (!inp.pair || (next !== undefined && next.fit!.fit >= r.fit!.fit));
    if (!skip || ranked.length - out.length <= count) out.push(r);
  }
  for (const r of ranked) if (out.length < count && !out.includes(r)) out.push(r);
  out.sort(best);
  if (inp.pair && out.length && out.every((r) => !r.fit?.fitsAll)) return conflictSet(ranked, inp.pair.people, count);
  return out;
}
