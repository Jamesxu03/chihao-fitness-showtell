/** Client words used by several components, plus meal helpers that cope with old cards. */
import { dict, LANGS, t, type Lang } from "..";
import { mealLabel, words, type MealKey } from "../words";

export const common = dict({
  en: {
    loading: "Loading",
    error: "Something went wrong",
    failed: "That didn't work. Try again.",
    undo: "Undo",
    logged: "✓ Logged",
    noServer: "Can't reach the server.",
    tryAgain: "Try again",
    backToChat: "Back to chat",
    stop: ".",
    /** "Breakfast: eggs and toast" */
    mealLine: (meal: string, what: string) => `${meal}: ${what}`,
    /** The single letter on a meal's icon tile. */
    mealOne: { breakfast: "B", lunch: "L", dinner: "D", snack: "S" } as Record<MealKey, string>,
  },
  zh: {
    loading: "加载中",
    error: "出错了",
    failed: "没成功，再试一次",
    undo: "撤销",
    logged: "✓ 已记下",
    noServer: "连不上服务器。",
    tryAgain: "再试一次",
    backToChat: "回到聊天",
    stop: "。",
    mealLine: (meal, what) => `${meal}：${what}`,
    mealOne: { breakfast: "早", lunch: "午", dinner: "晚", snack: "加" },
  },
});

/** "kcal" / "大卡" on its own, for a big number with the unit in a separate span. */
export const kcalUnit = (lang: Lang) => t(words, lang).kcal("").trim();

export const plural = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);

/** The meal key, from the card's key or, on older cards, from the label in either language. */
export function mealKeyOf(label: string, key?: MealKey | null): MealKey | undefined {
  if (key) return key;
  for (const l of LANGS) {
    const hit = Object.entries(words[l].meal).find(([, v]) => v === label);
    if (hit) return hit[0] as MealKey;
  }
  return undefined;
}

/** The meal's name in the current language; unknown labels pass through. */
export function mealName(label: string, key: MealKey | null | undefined, lang: Lang) {
  const k = mealKeyOf(label, key);
  return k ? mealLabel(k, lang) : label;
}
