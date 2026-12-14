/**
 * Names of foods, logged items and logged meals in the current language. Server side
 * mostly: it pulls in the food table and the recipes.
 */
import { FOOD_BY_ID, type Food } from "../nutrition/foods";
import type { LoggedItem } from "../db/schema";
import { recipeName } from "../recipes/en";
import { pick, t, type Lang } from ".";
import { words } from "./words";

export const foodName = (f: Pick<Food, "en" | "zh">, lang: Lang) => pick(lang, f.en, f.zh);

/** A logged item's name: from the food table when matched, else as recognised. */
export function itemName(i: Pick<LoggedItem, "foodId" | "name">, lang: Lang): string {
  const f = i.foodId ? FOOD_BY_ID[i.foodId] : null;
  return f ? foodName(f, lang) : i.name;
}

export function localItems<T extends Pick<LoggedItem, "foodId" | "name">>(items: T[], lang: Lang): T[] {
  return items.map((i) => ({ ...i, name: itemName(i, lang) }));
}

/** "Egg, sourdough, avocado and more" from a list of items. */
export function titleOf(items: Pick<LoggedItem, "foodId" | "name">[], lang: Lang): string {
  const w = t(words, lang);
  if (items.length === 0) return w.thisMeal;
  const names = items.slice(0, 3).map((i) => itemName(i, lang));
  const s = names.join(w.listSep) + (items.length > 3 ? w.andMore : "");
  return lang === "en" ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/**
 * A logged meal's title in this language. Titles are stored as written at the time
 * (Chinese for older logs), so rebuild them: from the recipe, else from matched items.
 * A title someone typed or the model gave, with unmatched items, is kept as is.
 */
export function logTitle(log: { title: string; items: Pick<LoggedItem, "foodId" | "name">[]; recipeId?: string | null }, lang: Lang): string {
  if (log.recipeId) {
    const name = recipeName(log.recipeId, lang);
    if (name) return name;
  }
  if (log.items.length > 0 && log.items.every((i) => i.foodId && FOOD_BY_ID[i.foodId])) return titleOf(log.items, lang);
  return log.title;
}
