import { FOODS, FOOD_BY_ID, GENERIC, type Food } from "./foods";
import type { LoggedItem } from "../db/schema";

/** An item as described by the user or the AI: a name and (optionally) an amount. */
export type RawItem = { name: string; grams?: number; count?: number; unit?: string; category?: string };

const norm = (s: string) => s.toLowerCase().replace(/[\s（）()·,，。.!！?？]/g, "");

type AliasEntry = { key: string; food: Food };
const ALIASES: AliasEntry[] = FOODS.flatMap((f) =>
  [f.zh, f.en, ...f.aliases].map((a) => ({ key: norm(a), food: f })),
)
  .filter((a) => a.key.length > 0)
  .sort((a, b) => b.key.length - a.key.length);

/** Find the best food for a free-text name: exact alias, then longest alias contained. */
export function matchFood(name: string): Food | null {
  const n = norm(name);
  if (!n) return null;
  const exact = ALIASES.find((a) => a.key === n);
  if (exact) return exact.food;
  const contained = ALIASES.find((a) => a.key.length >= 2 && n.includes(a.key));
  if (contained) return contained.food;
  const containing = ALIASES.find((a) => n.length >= 2 && a.key.includes(n));
  return containing?.food ?? null;
}

export function gramsFor(food: Food | null, raw: RawItem): number {
  if (raw.grams && raw.grams > 0) return raw.grams;
  const count = raw.count ?? 1;
  if (food?.unit && raw.unit && food.unit.name === raw.unit) return food.unit.grams * count;
  if (food?.unit && !raw.unit && raw.count) return food.unit.grams * count;
  const portion = food?.portion ?? GENERIC[raw.category ?? "dish"]?.portion ?? 250;
  return portion * count;
}

export function itemFromRaw(raw: RawItem): LoggedItem {
  const food = matchFood(raw.name);
  const grams = Math.round(gramsFor(food, raw));
  const base = food ?? GENERIC[raw.category ?? "dish"] ?? GENERIC.dish;
  const k = grams / 100;
  return {
    foodId: food?.id ?? null,
    name: food ? food.zh : raw.name,
    grams,
    kcal: Math.round(base.kcal * k),
    protein: +(base.protein * k).toFixed(1),
    carbs: +(base.carbs * k).toFixed(1),
    fat: +(base.fat * k).toFixed(1),
    basis: food ? "db" : "generic",
  };
}

export function totals(items: LoggedItem[]) {
  return items.reduce(
    (t, i) => ({ kcal: t.kcal + i.kcal, protein: t.protein + i.protein, carbs: t.carbs + i.carbs, fat: t.fat + i.fat }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function scaleItems(items: LoggedItem[], factor: number): LoggedItem[] {
  return items.map((i) => ({
    ...i,
    grams: Math.round(i.grams * factor),
    kcal: Math.round(i.kcal * factor),
    protein: +(i.protein * factor).toFixed(1),
    carbs: +(i.carbs * factor).toFixed(1),
    fat: +(i.fat * factor).toFixed(1),
  }));
}

// ── Rule-based parser (works with no AI key) ──────────────────────────────

const CN_NUM: Record<string, number> = { 半: 0.5, 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const UNIT_WORDS = "个|只|片|根|碗|块|杯|勺|瓣|张|颗|包|罐|瓶|球|份|盘";

/** How much of the meal was eaten, from phrases like "吃了一半". */
export function eatenFraction(text: string): number {
  if (/吃了?一半|半份|剩了一半|吃一半|half/i.test(text)) return 0.5;
  if (/吃了?三分之一|1\/3/.test(text)) return 0.33;
  if (/吃了?大半|三分之二|2\/3/.test(text)) return 0.7;
  if (/一点点|几口|a bit/i.test(text)) return 0.25;
  return 1;
}

/**
 * Pull foods and amounts out of a short sentence such as
 * "两个鸡蛋，一片吐司，200克希腊酸奶" or "牛肉饭吃了一半".
 */
export function parseMealText(text: string): { items: RawItem[]; fraction: number } {
  const fraction = eatenFraction(text);
  const segments = text.split(/[，,、;；+\n]|和|跟|加上|还有|配|\band\b|\bwith\b/).map((s) => s.trim()).filter(Boolean);
  const items: RawItem[] = [];
  for (const seg of segments) {
    const food = matchFood(seg);
    if (!food) continue;
    const g = seg.match(/(\d+(?:\.\d+)?)\s*(g|克|grams?)(?![a-z])/i);
    const kg = seg.match(/(\d+(?:\.\d+)?)\s*(kg|公斤)/i);
    const cnt = seg.match(new RegExp(`(\\d+(?:\\.\\d+)?|[半一两二三四五六七八九十])\\s*(${UNIT_WORDS})`));
    const raw: RawItem = { name: food.zh };
    if (g) raw.grams = Number(g[1]);
    else if (kg) raw.grams = Number(kg[1]) * 1000;
    else if (cnt) {
      const n = CN_NUM[cnt[1]] ?? Number(cnt[1]);
      const unit = cnt[2];
      if (unit === "份" || unit === "盘") raw.grams = food.portion * n;
      else { raw.count = n; raw.unit = food.unit?.name === unit ? unit : undefined; if (!raw.unit) raw.grams = (food.unit?.grams ?? food.portion) * n; }
    }
    if (!items.some((i) => matchFood(i.name)?.id === food.id)) items.push(raw);
  }
  return { items, fraction };
}

export function titleFor(items: LoggedItem[]): string {
  if (items.length === 0) return "这一餐";
  if (items.length === 1) return items[0].name;
  return items.slice(0, 3).map((i) => i.name).join("、") + (items.length > 3 ? " 等" : "");
}

export { FOOD_BY_ID };
