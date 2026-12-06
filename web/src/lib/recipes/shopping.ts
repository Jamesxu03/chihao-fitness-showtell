import { FOOD_BY_ID, type Section } from "../nutrition/foods";
import type { ShoppingItem } from "../db/schema";
import type { Portion } from "./portion";

/** Things most kitchens already have; merged into one "家里有吗？" line. */
const STAPLES = new Set(["olive_oil", "veg_oil", "soy_sauce", "dark_soy", "sugar", "honey", "balsamic"]);

export const SECTION_ORDER: (Section | "家里有吗")[] = ["肉和鱼", "蔬菜水果", "冷藏", "面包", "干货", "冷冻", "调味和罐头", "家里有吗"];

export function displayAmount(foodId: string, grams: number): string {
  const f = FOOD_BY_ID[foodId];
  if (f?.unit && !["勺", "瓣"].includes(f.unit.name)) {
    const n = grams / f.unit.grams;
    if (n >= 0.8) return `${Math.ceil(n - 0.15)} ${f.unit.name}`;
  }
  if (grams >= 1000) return `${(Math.round(grams / 100) / 10).toFixed(1).replace(/\.0$/, "")} kg`;
  if (grams >= 100) return `约 ${Math.round(grams / 50) * 50} 克`;
  return `约 ${Math.max(5, Math.round(grams / 5) * 5)} 克`;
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
      section: "家里有吗", grams: 0, display: "", forUserId: null, checked: false,
    });
  }
  return items.sort((a, b) => SECTION_ORDER.indexOf(a.section as Section) - SECTION_ORDER.indexOf(b.section as Section) || b.grams - a.grams);
}
