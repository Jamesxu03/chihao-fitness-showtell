/**
 * Where a calorie or protein number came from, and its rough range.
 *
 * The range rule is written in DESIGN.md ("Sources and rough ranges"). It is a rule of thumb
 * by source, not a measured accuracy, and the interface always calls it a "rough range".
 * Safe to import from both server and client code.
 */
import type { LoggedItem } from "./db/schema";

export type SourceKey = "label" | "recipe" | "typed" | "photo" | "table";

/** Half-width of the rough range, as a share of the number. Keep in step with DESIGN.md. */
export const RANGE: Record<SourceKey, number> = {
  label: 0.05, // product label: the pack says it, the weight is the pack's
  recipe: 0.10, // recipe: weighed portions, values from the food table
  typed: 0.20, // typed or said: a person's own amount, values from the food table
  photo: 0.30, // photo estimate: the model guessed the grams from a picture
  table: 0.40, // generic table: no match, a category average ("a mixed dish")
};

/** A number with its source and rough range. `src` is "mixed" for a total of different sources. */
export type Est = { v: number; lo: number; hi: number; src: SourceKey | "mixed" | "none" };
/** A calorie number and a protein number from the same thing. */
export type Est2 = { kcal: Est; protein: Est };

/** A log's own source, as stored on food_logs.source. */
export function logSource(source: string): SourceKey {
  if (source === "photo") return "photo";
  if (source === "recipe") return "recipe";
  if (source === "label") return "label";
  return "typed"; // text, voice, chat
}

/** One logged item's source: an unmatched item is a generic-table guess, whatever the log's source. */
export function itemSource(i: Pick<LoggedItem, "basis" | "source">, source: string): SourceKey {
  if (i.basis === "generic") return "table";
  return i.source ?? logSource(source);
}

type Part = { v: number; src: SourceKey };

/**
 * Combine parts into one number. A total's range is the sum of its parts' ranges: the plain,
 * cautious reading (it assumes the errors don't cancel out). Its source is the parts' source when
 * they all share one, else "mixed".
 */
export function combine(parts: Part[]): Est {
  const v = parts.reduce((a, p) => a + p.v, 0);
  const half = parts.reduce((a, p) => a + Math.abs(p.v) * RANGE[p.src], 0);
  const kinds = new Set(parts.filter((p) => p.v !== 0).map((p) => p.src));
  const src: Est["src"] = kinds.size === 0 ? "none" : kinds.size === 1 ? [...kinds][0] : "mixed";
  return { v, lo: Math.max(0, v - half), hi: v + half, src };
}

/** The calories and protein of some logged items, with their sources. */
export function itemsEst(items: Pick<LoggedItem, "kcal" | "protein" | "basis" | "source">[], source: string): Est2 {
  return {
    kcal: combine(items.map((i) => ({ v: i.kcal, src: itemSource(i, source) }))),
    protein: combine(items.map((i) => ({ v: i.protein, src: itemSource(i, source) }))),
  };
}

/** Several logs (or any Est2s) added up. */
export function sumEst(xs: Est2[]): Est2 {
  const add = (k: "kcal" | "protein"): Est => {
    const v = xs.reduce((a, x) => a + x[k].v, 0);
    const lo = xs.reduce((a, x) => a + x[k].lo, 0);
    const hi = xs.reduce((a, x) => a + x[k].hi, 0);
    const kinds = new Set(xs.filter((x) => x[k].v !== 0).map((x) => x[k].src));
    kinds.delete("none");
    return { v, lo, hi, src: kinds.size === 0 ? "none" : kinds.size === 1 ? [...kinds][0] : "mixed" };
  };
  return { kcal: add("kcal"), protein: add("protein") };
}

/** What is left of a target after eating `eaten`: the target is set, so the range comes from what was eaten. */
export function leftEst(target: number, eaten: Est): Est {
  return { v: target - eaten.v, lo: target - eaten.hi, hi: target - eaten.lo, src: eaten.src };
}

/** What is left after taking `b` away from `a` (a plate from what is left of the day). */
export function minusEst(a: Est, b: Est): Est {
  return { v: a.v - b.v, lo: a.lo - b.hi, hi: a.hi - b.lo, src: a.src === b.src || a.src === "none" ? b.src : "mixed" };
}

/** An average over `n` days of a total. */
export function perDay(e: Est2, n: number): Est2 {
  const d = (x: Est): Est => ({ ...x, v: x.v / n, lo: x.lo / n, hi: x.hi / n });
  return { kcal: d(e.kcal), protein: d(e.protein) };
}

/** A plate from a recipe split: the numbers come from weighed portions and the food table. */
export function recipeEst(kcal: number, protein: number): Est2 {
  return {
    kcal: combine([{ v: kcal, src: "recipe" }]),
    protein: combine([{ v: protein, src: "recipe" }]),
  };
}

/** Rounded for showing: calories to 10, protein to 1 g. A range never claims more precision than that. */
export function shownRange(e: Est, unit: "kcal" | "g"): [number, number] {
  const step = unit === "kcal" ? 10 : 1;
  return [Math.floor(e.lo / step) * step, Math.ceil(e.hi / step) * step];
}
