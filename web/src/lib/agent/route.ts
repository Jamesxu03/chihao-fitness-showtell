/**
 * Deterministic intent detection. Covers the common phrases so the app works
 * without an AI key and answers instantly; anything unclear goes to Gemini.
 */
import type { Equipment, Tag } from "../recipes/data";
import { parseMealText } from "../nutrition/estimate";
import { RECIPES, type Slot } from "../recipes/data";
import { recipeText } from "../recipes/en";
import { shareFromText } from "./share";

const BY_NAME = [...RECIPES].sort((a, b) => b.name.length - a.name.length);
const lowerName = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
let byNameEn: { id: string; name: string }[] | null = null;
/** English recipe names, lower case, longest first. Built on first use. */
function namesEn() {
  byNameEn ??= RECIPES.map((r) => ({ id: r.id, name: lowerName(recipeText(r, "en").name) }))
    .filter((r) => r.name).sort((a, b) => b.name.length - a.name.length);
  return byNameEn;
}

/** "Cook Beef and potato stew" or just the English name: the recipe it names. */
function namedEn(t: string): string | null {
  const s = lowerName(t).replace(/[.!?]+$/, "");
  const m = s.match(/^(?:(?:let's|let us|we'll|i'll|we will|i will)\s+)?(?:cook|make)\s+(.+)$/);
  const r = namesEn().find((r) => (m ? m[1].includes(r.name) : s === r.name));
  return r?.id ?? null;
}

export type Routed =
  | { intent: "cook"; recipeId: string }
  | { intent: "log_weight"; kg: number }
  | { intent: "suggest_dinner"; equipment?: Equipment; tag?: Tag; tonight: boolean; meal?: Slot }
  | { intent: "plan"; days: number }
  | { intent: "shopping" }
  | { intent: "workout"; requested?: string; skip?: boolean }
  | { intent: "summary"; period: "day" | "3day" | "week" | "month" }
  | { intent: "status" }
  | { intent: "log_food" }
  | { intent: "connect"; what: "push" | "whoop" | "health" }
  | { intent: "help" }
  | { intent: "unknown" };

const has = (t: string, re: RegExp) => re.test(t);

export function equipmentIn(t: string): Equipment | undefined {
  if (/电饭锅|电饭煲|rice ?cooker/i.test(t)) return "rice_cooker";
  if (/慢炖|slow ?cooker|crock/i.test(t)) return "slow_cooker";
  if (/高压锅|压力锅|instant ?pot|pressure/i.test(t)) return "pressure_cooker";
  if (/烤箱|烤盘|tray ?bake|sheet ?pan|oven/i.test(t)) return "oven";
  return undefined;
}

export function tagIn(t: string): Tag | undefined {
  if (/牛小排|牛肋|short ?ribs?/i.test(t)) return "short_ribs";
  if (/意大利|意面|意式|italian|pasta|risotto|烩饭/i.test(t)) return "italian";
  if (/减脂|低卡|清淡|轻食|fat ?loss|light/i.test(t)) return "fat_loss";
  if (/一锅|one ?pot/i.test(t)) return "one_pot";
  if (/快手|快一点|quick|15 ?分钟|20 ?分钟/i.test(t)) return "quick";
  if (/备餐|囤|多做|batch/i.test(t)) return "batch";
  return undefined;
}

const CN_DIGIT: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7 };
const EN_DIGIT: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

export function route(raw: string, hasPhoto = false): Routed {
  const t = raw.trim();
  if (hasPhoto) return { intent: "log_food" };
  if (!t) return { intent: "unknown" };

  // Weight: "体重 72.4", "72.4kg", "今天 58.2 公斤", "称了 71.8", "weighed 72.3", "72.3 today"
  const w = t.match(/(?:体重|称了?|weight(?:\s+is)?|weigh(?:ed|s)?(?:\s+in)?(?:\s+at)?|重)\s*[:：]?\s*(\d{2,3}(?:\.\d{1,2})?)/i)
    ?? t.match(/^(\d{2,3}(?:\.\d{1,2})?)\s*(?:kg|公斤|千克)?(?:\s+(?:today|this morning|now))?[.!]?$/i)
    ?? t.match(/(\d{2,3}(?:\.\d{1,2})?)\s*(?:kg|公斤|千克)/i);
  if (w) {
    const kg = Number(w[1]);
    if (kg >= 30 && kg <= 250 && !/吃|喝|g\b|克/.test(t.replace(w[0], ""))) return { intent: "log_weight", kg };
  }

  // "做番茄土豆炖牛小排" (from the 今日 page or typed): go straight to the portions.
  const named = BY_NAME.find((r) => t.includes(r.name));
  if (named && (t === named.name || /^(今晚|今天|明天|就)?做|就(吃|这个)|^吃/.test(t)) && !/吃了/.test(t)) return { intent: "cook", recipeId: named.id };
  const namedId = namedEn(t);
  if (namedId) return { intent: "cook", recipeId: namedId };

  if (has(t, /通知|推送|提醒我|notification/i)) return { intent: "connect", what: "push" };
  if (has(t, /whoop/i)) return { intent: "connect", what: "whoop" };
  if (has(t, /garmin|佳明|apple ?health|健康app|捷径|shortcut|小米秤|体脂秤/i)) return { intent: "connect", what: "health" };

  if (has(t, /购物|清单|买什么|要买|shopping|采购|grocer|what (?:do|should) (?:we|i) (?:need to )?buy/i)) return { intent: "shopping" };

  const plan = t.match(/(\d|[一两二三四五六七])\s*天/);
  const planEn = t.match(/\b(\d|one|two|three|four|five|six|seven)\s*days?\b/i);
  if (has(t, /计划|备菜|备餐|meal ?prep|安排.*(菜|饭)|一周.*(菜|饭)|这周吃|\bplan\b/i) || (plan && has(t, /菜|饭|吃/))
    || (planEn && has(t, /\b(meals?|dinners?|menu|food|cook)\b/i))) {
    const n = plan ? CN_DIGIT[plan[1]] ?? Number(plan[1]) : planEn ? EN_DIGIT[planEn[1].toLowerCase()] ?? Number(planEn[1]) : has(t, /一周|7|七|week/i) ? 7 : 3;
    return { intent: "plan", days: n >= 5 ? 7 : 3 };
  }

  // "牛小排" / "电饭锅的" on their own are asking for ideas; "吃了 200 克牛小排" is a log.
  const ateSomething = /吃了|喝了|吃的|\d|克|个|碗|份|片|ate|had/i.test(t);
  if (has(t, /吃什么|推荐|做什么|做啥|吃啥|想吃|来点|有什么.*菜|菜谱|recipe|dinner idea|换三个|what(?:'|’)?s for|what (?:shall|should|can) (?:we|i) (?:eat|have|cook|make)|(?:any|some) ideas|suggest/i)
    || ((tagIn(t) || equipmentIn(t)) && !ateSomething)) {
    return { intent: "suggest_dinner", equipment: equipmentIn(t), tag: tagIn(t), tonight: !has(t, /明天|周末|下周|tomorrow|weekend|next week/i), meal: slotIn(t) };
  }

  if (has(t, /不练|跳过|休息一天|skip|rest day|day off/i) && has(t, /练|训练|健身|gym|workout|training|train/i)) return { intent: "workout", skip: true };
  if (has(t, /开始练|去练|训练|健身|练腿|练上肢|练背|练胸|全身|workout|gym|快走|散步|\btrain(?:ing)?\b|leg day|upper body|full body|brisk walk/i)) {
    const req = t.match(/(上肢|腿|全身|快走)/)?.[1] ?? requestedEn(t);
    return { intent: "workout", requested: req };
  }

  if (has(t, /月报|这个月|本月|一个月|month/i)) return { intent: "summary", period: "month" };
  if (has(t, /周报|这周|本周|一周|这星期|week/i)) return { intent: "summary", period: "week" };
  if (has(t, /三天|3天|最近几天|(?:last|past) (?:3|three|few) days/i)) return { intent: "summary", period: "3day" };
  if (has(t, /总结|怎么样|进展|进度|离目标|summary|how am i|progress|how (?:is|are) (?:it|things|we) going/i)) return { intent: "summary", period: "week" };

  if (has(t, /还能吃|还要吃|还剩|剩多少|今天吃了多少|吃了多少|目标是多少|status|how much (?:more )?(?:can|could|do|should|have) (?:i|we)|calories left|kcal left|left to eat|what'?s left|still eat/i)) return { intent: "status" };
  if (has(t, /^(帮助|help|你能做什么|怎么用|what can you do|how does this work)/i)) return { intent: "help" };

  if (parseMealText(t).items.length) return { intent: "log_food" };
  if (has(t, /^(早饭|早餐|午饭|午餐|晚饭|晚餐|加餐|宵夜)|吃了|喝了|ate|had /i) || has(t, /^(?:breakfast|lunch|dinner|snack)\b|\b(?:ate|eaten|drank)\b/i)) return { intent: "log_food" };
  // 「和朋友5个人吃烤鸭」: a shared meal named without 了 is still a log.
  if (shareFromText(t) && has(t, /吃|喝|聚餐/) && !has(t, /吃什么|吃啥|去哪/)) return { intent: "log_food" };
  return { intent: "unknown" };
}

/** Template word for a workout asked for in English ("upper body", "legs"); the titles are matched in Chinese. */
function requestedEn(t: string): string | undefined {
  if (/upper/i.test(t)) return "上肢";
  if (/\blegs?\b|lower body/i.test(t)) return "腿";
  if (/full body/i.test(t)) return "全身";
  if (/\bwalk/i.test(t)) return "快走";
  return undefined;
}

/** "记给 B", "给她记", "B 吃了…", "for B", "B had…" → log for the other person. */
export function forPartner(t: string, partnerInitial: string | null, partnerName: string | null): boolean {
  if (/给(她|他)记|帮(她|他)记|记给(她|他)/.test(t)) return true;
  if (/\b(?:log (?:it |this |that )?for|for) (?:her|him)\b/i.test(t)) return true;
  const names = [partnerInitial, partnerName].filter(Boolean) as string[];
  return names.some((n) => {
    const e = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // English: the name is matched case-sensitively, so the initial "A" isn't "a banana".
    return new RegExp(`(记给|给|帮)\\s*${e}|^${e}\\s*(吃了|喝了|[:：])`, "i").test(t)
      || new RegExp(`\\b(?:[Ff]or|[Ll]og (?:it |this |that )?for) ${e}\\b|^${e}\\s+(?:had|ate|drank)\\b`).test(t);
  });
}

/** Breakfast / lunch / dinner named in a "what shall we eat" question. */
export function slotIn(t: string): Slot | undefined {
  if (/早饭|早餐|早上吃|breakfast/i.test(t)) return "breakfast";
  if (/午饭|午餐|中饭|中午吃|带饭|便当|lunch/i.test(t)) return "lunch";
  if (/晚饭|晚餐|今晚|晚上吃|dinner/i.test(t)) return "dinner";
  return undefined;
}

/** Meal named in the text, if any. */
export function mealIn(t: string): "breakfast" | "lunch" | "dinner" | "snack" | undefined {
  if (/早饭|早餐|breakfast/i.test(t)) return "breakfast";
  if (/午饭|午餐|中饭|lunch/i.test(t)) return "lunch";
  if (/晚饭|晚餐|dinner/i.test(t)) return "dinner";
  if (/加餐|零食|宵夜|下午茶|snack/i.test(t)) return "snack";
  return undefined;
}

export function yesterdayIn(t: string): boolean {
  return /昨天|昨晚|yesterday|last night/i.test(t);
}
