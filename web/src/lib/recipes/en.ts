/**
 * English text for every recipe in data.ts and daytime.ts, keyed by recipe id.
 * Quantities, foods and sources stay in data.ts; only the words are here.
 * The steps must have the same number of entries as the Chinese ones, in the same order.
 * Steps and tips are neutral: they say "the larger portion" / "the lighter portion", never a person.
 */
import { EQUIPMENT_ZH, RECIPE_BY_ID, SLOT_ZH, type Equipment, type Recipe, type Slot } from "./data";
import type { Lang } from "../i18n";

export type RecipeEn = {
  name: string;
  meta: string;
  steps: string[];
  tip?: string;
  /** Same order as `pantry` in data.ts. */
  pantry: string[];
  /** Only when the Chinese source label has words to translate (e.g. "我们自己的做法"). */
  sourceLabel?: string;
};

export const RECIPE_EN: Record<string, RecipeEn> = {
};

export const EQUIPMENT_EN: Record<Equipment, string> = {
  pot: "One pot", rice_cooker: "Rice cooker", oven: "Oven", pan: "Frying pan", slow_cooker: "Slow cooker", pressure_cooker: "Pressure cooker", none: "No cooking",
};

export const SLOT_EN: Record<Slot, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };

export type RecipeText = { name: string; meta: string; steps: string[]; tip: string | null; pantry: string[]; sourceLabel: string };

/** A recipe's words in one language. Falls back to Chinese only if the English entry is missing (a test forbids that). */
export function recipeText(r: Recipe, lang: Lang): RecipeText {
  const en = lang === "en" ? RECIPE_EN[r.id] : undefined;
  if (!en) return { name: r.name, meta: r.meta, steps: r.steps, tip: r.tip ?? null, pantry: r.pantry, sourceLabel: r.source.label };
  return { name: en.name, meta: en.meta, steps: en.steps, tip: en.tip ?? null, pantry: en.pantry, sourceLabel: en.sourceLabel ?? r.source.label };
}

export function recipeName(id: string, lang: Lang): string | null {
  const r = RECIPE_BY_ID[id];
  return r ? recipeText(r, lang).name : null;
}

export const equipmentLabel = (e: Equipment, lang: Lang) => (lang === "en" ? EQUIPMENT_EN[e] : EQUIPMENT_ZH[e]);
export const slotLabel = (s: Slot, lang: Lang) => (lang === "en" ? SLOT_EN[s] : SLOT_ZH[s]);
