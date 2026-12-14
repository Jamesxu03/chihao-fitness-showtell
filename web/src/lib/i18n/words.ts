/**
 * Words used all over the app, by both server and client: meals, units, exclusions,
 * shop sections. No imports of data, so client components can use it cheaply.
 */
import type { Section } from "../nutrition/foods";
import { dict, t, type Lang } from ".";

export type MealKey = "breakfast" | "lunch" | "dinner" | "snack";

export const words = dict({
  en: {
    meal: { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" } as Record<MealKey, string>,
    /** Lower case, for use inside a sentence. */
    mealLower: { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snack: "snack" } as Record<MealKey, string>,
    kcal: (n: string | number) => `${n} kcal`,
    grams: (n: string | number) => `${n} g`,
    protein: "Protein",
    listSep: ", ",
    thisMeal: "This meal",
    andMore: " and more",
  },
  zh: {
    meal: { breakfast: "早饭", lunch: "午饭", dinner: "晚饭", snack: "加餐" },
    mealLower: { breakfast: "早饭", lunch: "午饭", dinner: "晚饭", snack: "加餐" },
    kcal: (n) => `${n} 大卡`,
    grams: (n) => `${n} 克`,
    protein: "蛋白质",
    listSep: "、",
    thisMeal: "这一餐",
    andMore: " 等",
  },
});

export const mealLabel = (meal: string, lang: Lang) => t(words, lang).meal[meal as MealKey] ?? meal;
export const kcalText = (n: number, lang: Lang) => t(words, lang).kcal(Math.round(n).toLocaleString("en-GB"));
export const gramsText = (n: number, lang: Lang) => t(words, lang).grams(Math.round(n));

const EXCLUDE: Record<Lang, Record<string, string>> = {
  en: { seafood: "seafood", fish: "fish", pork: "pork", lamb: "lamb", venison: "venison", beef: "beef", chicken: "chicken", dairy: "dairy", gluten: "gluten" },
  zh: { seafood: "海鲜", fish: "鱼", pork: "猪肉", lamb: "羊肉", venison: "鹿肉", beef: "牛肉", chicken: "鸡肉", dairy: "奶制品", gluten: "麸质" },
};
export const excludeLabel = (x: string, lang: Lang) => EXCLUDE[lang][x] ?? x;
export const excludesText = (xs: string[], lang: Lang) => xs.map((x) => excludeLabel(x, lang)).join(t(words, lang).listSep);

const SECTION_EN: Record<Section, string> = {
  肉和鱼: "Meat and fish", 蔬菜水果: "Fruit and veg", 冷藏: "Chilled", 干货: "Cupboard", 冷冻: "Frozen", 面包: "Bakery", 调味和罐头: "Tins and sauces",
};
export const sectionLabel = (s: Section | string, lang: Lang) => (lang === "en" ? SECTION_EN[s as Section] ?? s : s);

