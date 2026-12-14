import { FOOD_BY_ID, type Section } from "../nutrition/foods";
import type { ShoppingItem } from "../db/schema";
import type { Portion } from "./portion";
import type { Lang } from "../i18n";
import { sectionLabel } from "../i18n/words";
import { RECIPES } from "./data";
import { RECIPE_EN } from "./en";

/** Things most kitchens already have; merged into one "家里有吗？" line. */
const STAPLES = new Set(["olive_oil", "veg_oil", "soy_sauce", "dark_soy", "sugar", "honey", "balsamic"]);

export const SECTION_ORDER: (Section | "家里有吗")[] = ["肉和鱼", "蔬菜水果", "冷藏", "面包", "干货", "冷冻", "调味和罐头", "家里有吗"];

/** English for the food table's units: [one, many]. Empty = just the number ("6" eggs). */
const UNIT_EN: Record<string, [string, string]> = {
  个: ["", ""], 根: ["", ""], 只: ["", ""], 片: ["slice", "slices"], 块: ["piece", "pieces"], 碗: ["bowl", "bowls"],
  杯: ["glass", "glasses"], 张: ["", ""], 颗: ["head", "heads"], 包: ["pack", "packs"], 罐: ["tin", "tins"],
  瓶: ["bottle", "bottles"], 球: ["ball", "balls"], 勺: ["spoon", "spoons"], 瓣: ["clove", "cloves"],
};

export function displayAmount(foodId: string, grams: number, lang: Lang = "zh"): string {
  const f = FOOD_BY_ID[foodId];
  if (f?.unit && !["勺", "瓣"].includes(f.unit.name)) {
    const n = grams / f.unit.grams;
    if (n >= 0.8) {
      const k = Math.ceil(n - 0.15);
      if (lang === "zh") return `${k} ${f.unit.name}`;
      const u = UNIT_EN[f.unit.name]?.[k === 1 ? 0 : 1] ?? "";
      return u ? `${k} ${u}` : String(k);
    }
  }
  if (grams >= 1000) return `${(Math.round(grams / 100) / 10).toFixed(1).replace(/\.0$/, "")} kg`;
  const g = grams >= 100 ? Math.round(grams / 50) * 50 : Math.max(5, Math.round(grams / 5) * 5);
  return lang === "en" ? `about ${g} g` : `约 ${g} 克`;
}

export const PANTRY_SECTION = "家里有吗";

let pantryEn: Map<string, string> | null = null;
/** Chinese pantry words (recipe pantry lines and staple foods) → English. Built on first use. */
function pantryWord(zh: string): string {
  if (!pantryEn) {
    pantryEn = new Map();
    for (const f of Object.values(FOOD_BY_ID)) pantryEn.set(f.zh, f.en);
    for (const r of RECIPES) r.pantry.forEach((p, i) => { const en = RECIPE_EN[r.id]?.pantry[i]; if (en) pantryEn!.set(p, en); });
  }
  return pantryEn.get(zh) ?? zh;
}

/**
 * A stored list (Chinese, see buildShopping) in the visitor's language. Names come from the
 * food in the key; amounts are worked out again; the "have it at home?" line word by word.
 */
export function localShopping(items: ShoppingItem[], lang: Lang): ShoppingItem[] {
  if (lang === "zh") return items;
  return items.map((i) => {
    if (i.key === "pantry") {
      const name = i.name.split("、").map(pantryWord).join(", ");
      return { ...i, name: name.charAt(0).toUpperCase() + name.slice(1), waitrose: "No need to buy if you have it", section: "Have these at home?" };
    }
    const f = FOOD_BY_ID[i.key.split(":")[0]];
    return {
      ...i, name: f ? f.en.charAt(0).toUpperCase() + f.en.slice(1) : i.name,
      section: sectionLabel(i.section, lang), display: f ? displayAmount(f.id, i.grams, lang) : i.display,
    };
  });
}

export type CookList = { portions: Portion[]; pantry: string[]; forUserId?: number | null };

/** Merge what every planned meal needs into one list, grouped by Waitrose section. */
export function buildShopping(lists: CookList[]): ShoppingItem[] {
  const map = new Map<string, ShoppingItem>();
  const pantry = new Set<string>();
  for (const l of lists) {
    l.pantry.forEach((p) => pantry.add(p));
    for (const p of l.portions) {
      const f = FOOD_BY_ID[p.food];
      if (!f) continue;
      if (STAPLES.has(p.food)) { pantry.add(f.zh); continue; }
      // Cooked rice / pasta in recipes are bought dry.
      const buyId = p.food === "rice_cooked" ? "rice_raw" : p.food === "pasta_cooked" ? "pasta_dry" : p.food;
      const grams = p.food === "rice_cooked" ? p.grams / 2.6 : p.food === "pasta_cooked" ? p.grams / 2.3 : p.grams;
      const key = `${buyId}:${l.forUserId ?? "both"}`;
      const cur = map.get(key);
      const bf = FOOD_BY_ID[buyId];
      if (cur) cur.grams += grams;
      else map.set(key, {
        key, name: bf.zh, waitrose: bf.waitrose ?? bf.en, section: bf.section, grams,
        display: "", forUserId: l.forUserId ?? null, checked: false,
      });
    }
  }
  const items = [...map.values()].map((i) => ({ ...i, grams: Math.round(i.grams), display: displayAmount(i.key.split(":")[0], i.grams) }));
  if (pantry.size) {
    items.push({
      key: "pantry", name: [...pantry].slice(0, 8).join("、"), waitrose: "家里有就不用买",
      section: PANTRY_SECTION, grams: 0, display: "", forUserId: null, checked: false,
    });
  }
  return items.sort((a, b) => SECTION_ORDER.indexOf(a.section as Section) - SECTION_ORDER.indexOf(b.section as Section) || b.grams - a.grams);
}
