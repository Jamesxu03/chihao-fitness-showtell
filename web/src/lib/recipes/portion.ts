import { FOOD_BY_ID } from "../nutrition/foods";
import type { Recipe, Role } from "./data";
import type { Lang } from "../i18n";

/** A food's short name for tables: "牛小排" without the （…） note; "Beef short ribs" without ", dry". */
export function shortFoodName(id: string, lang: Lang = "zh"): string {
  const f = FOOD_BY_ID[id];
  if (!f) return id;
  if (lang === "zh") return f.zh.replace(/（.*?）/, "");
  const en = f.en.replace(/,.*$/, "");
  return en.charAt(0).toUpperCase() + en.slice(1);
}

/**
 * "一锅两吃": one pot, two portions.
 * The shared pot (protein + veg + sauce) is split by each person's protein need;
 * veg leans towards the person losing fat; carbs are portioned separately to land
 * each plate near that person's dinner calories. All clamped to sane ranges.
 */
export type Eater = {
  userId: number;
  initial: string;
  color: "him" | "her";
  goal: "gain" | "lose";
  /** Calories and protein this person should get from this meal. */
  kcal: number;
  protein: number;
};

export type Portion = { food: string; grams: number; role: Role };
export type Plate = {
  userId: number;
  initial: string;
  color: "him" | "her";
  goal: "gain" | "lose";
  items: Portion[];
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type Split = {
  recipeId: string;
  plates: Plate[];
  /** Table rows for the card: label + grams per plate (same order as plates). */
  rows: { label: string; grams: number[] }[];
  /** What to cook in total (all plates, plus extra lunches if asked). */
  cook: Portion[];
};

const round = (g: number) => (g < 50 ? Math.round(g / 5) * 5 : Math.round(g / 10) * 10);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

function macro(food: string, grams: number) {
  const f = FOOD_BY_ID[food];
  if (!f) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const k = grams / 100;
  return { kcal: f.kcal * k, protein: f.protein * k, carbs: f.carbs * k, fat: f.fat * k };
}

function density(items: { food: string; grams: number }[], key: "kcal" | "protein") {
  const g = items.reduce((s, i) => s + i.grams, 0);
  if (g === 0) return 0;
  return items.reduce((s, i) => s + macro(i.food, i.grams)[key], 0) / g;
}

export function plateFor(recipe: Recipe, e: Eater): Plate {
  const byRole = (r: Role) => recipe.ingredients.filter((i) => i.role === r);
  const items: Portion[] = [];

  // Protein: aim ~80% of the meal's protein from the pot's protein foods.
  const prot = byRole("protein");
  const protBase = prot.reduce((s, i) => s + i.grams, 0) / 2;
  if (prot.length) {
    const d = density(prot, "protein");
    const k = density(prot, "kcal");
    // Enough for the protein goal, but fatty cuts (short ribs) may not eat more than
    // ~55% of the plate's calories, or the lose-fat plate overshoots.
    const want = Math.min(d > 0 ? (e.protein * 0.8) / d : protBase, k > 0 ? (e.kcal * 0.55) / k : Infinity);
    const pool = clamp(want, protBase * 0.4, protBase * 1.8);
    for (const i of prot) items.push({ food: i.food, grams: round((i.grams / (protBase * 2)) * pool), role: "protein" });
  }
  // Veg: the person losing fat gets more.
  for (const i of byRole("veg")) items.push({ food: i.food, grams: round((i.grams / 2) * (e.goal === "lose" ? 1.3 : 0.8)), role: "veg" });
  // Sauce: equal halves. Added fat: less for the person losing fat.
  for (const i of byRole("sauce")) items.push({ food: i.food, grams: round(i.grams / 2), role: "sauce" });
  for (const i of byRole("fat")) items.push({ food: i.food, grams: round((i.grams / 2) * (e.goal === "lose" ? 0.75 : 1.25)), role: "fat" });

  // Carbs fill the remaining calories.
  const carbs = byRole("carb");
  if (carbs.length) {
    const sofar = items.reduce((s, i) => s + macro(i.food, i.grams).kcal, 0);
    const base = carbs.reduce((s, i) => s + i.grams, 0) / 2;
    const k = density(carbs, "kcal");
    const want = k > 0 ? (e.kcal - sofar) / k : base;
    const total = clamp(want, base * (e.goal === "lose" ? 0.3 : 0.6), base * (e.goal === "lose" ? 1.0 : 2.2));
    for (const i of carbs) items.push({ food: i.food, grams: round((i.grams / (base * 2)) * total), role: "carb" });
  }

  const t = items.reduce(
    (s, i) => {
      const m = macro(i.food, i.grams);
      return { kcal: s.kcal + m.kcal, protein: s.protein + m.protein, carbs: s.carbs + m.carbs, fat: s.fat + m.fat };
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
  return {
    userId: e.userId, initial: e.initial, color: e.color, goal: e.goal, items,
    kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat),
  };
}

export function splitRecipe(recipe: Recipe, eaters: Eater[], opts: { extraLunches?: boolean; lang?: Lang } = {}): Split {
  const lang = opts.lang ?? "zh";
  const plates = eaters.map((e) => plateFor(recipe, e));
  const rows: Split["rows"] = [];
  const gramsOf = (p: Plate, food: string) => p.items.find((i) => i.food === food)?.grams ?? 0;

  for (const i of recipe.ingredients.filter((x) => x.role === "protein" || x.role === "carb")) {
    rows.push({ label: shortFoodName(i.food, lang), grams: plates.map((p) => gramsOf(p, i.food)) });
  }
  const veg = recipe.ingredients.filter((x) => x.role === "veg");
  if (veg.length) {
    const names = veg
      .sort((a, b) => b.grams - a.grams)
      .slice(0, 2)
      .map((v) => shortFoodName(v.food, lang));
    const label = lang === "en"
      ? (names.length > 1 && names.join(" and ").length <= 24 ? `${names[0]} and ${names[1].toLowerCase()}` : names.length > 1 ? `${names[0]} and other veg` : names[0])
      : names.join("").length <= 6 ? names.join("") : names[0] + "等蔬菜";
    rows.push({ label, grams: plates.map((p) => veg.reduce((s, v) => s + gramsOf(p, v.food), 0)) });
  }

  const mult = opts.extraLunches ? 2 : 1;
  const cookMap = new Map<string, Portion>();
  for (const p of plates) for (const i of p.items) {
    const cur = cookMap.get(i.food);
    if (cur) cur.grams += i.grams * mult;
    else cookMap.set(i.food, { ...i, grams: i.grams * mult });
  }
  return { recipeId: recipe.id, plates, rows, cook: [...cookMap.values()].map((c) => ({ ...c, grams: round(c.grams) })) };
}

/** Share of the day's calories and protein that dinner should carry. */
export const DINNER_SHARE = 0.35;
/** The same for each meal (the rest is snacks). */
export const MEAL_SHARE = { breakfast: 0.25, lunch: 0.3, dinner: DINNER_SHARE } as const;
