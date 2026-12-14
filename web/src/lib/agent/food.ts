import "server-only";
import { analyzeMeal } from "../ai/gemini";
import { limitNote, takeModelCall } from "../ai/budget";
import { itemFromRaw, matchFood, parseMealText, scaleItems, titleFor, type RawItem } from "../nutrition/estimate";
import { FOOD_BY_ID } from "../nutrition/foods";
import { dict, t, type Lang } from "../i18n";
import { mealLabel, type MealKey } from "../i18n/words";
import { localItems, titleOf } from "../i18n/food";
import { addFoodLog, dayStatus, setFoodLogItems, targetsFor } from "../service";
import { getDb, schema } from "../db";
import { eq } from "drizzle-orm";
import type { LoggedItem } from "../db/schema";
import { SOLO, shareFactors, shareFromText, type MealShare } from "./share";
import { addDays, localDay, type Meal } from "../time";
import type { User } from "../auth";
import type { FoodLogCard } from "./cards";
import { ref, type Household, type Reply } from "./common";
import { forPartner, mealIn, yesterdayIn } from "./route";
import { record } from "../events";

const s = dict({
  en: {
    photoLimit: "Photos need the AI to be recognised.",
    noKey: "Gemini isn't connected yet, so photos can't be recognised.",
    sayIt: "Just say what you had in a sentence, for example \"a bowl of beef rice\".",
    notFood: "That doesn't look like food. Take another photo, or just say what you had.",
    photoFailed: "Couldn't read the photo; the connection may be poor. You can also just say what you had.",
    notRecognised: "I couldn't tell what you had. Try saying it another way, for example \"two eggs and toast\" or \"a bowl of noodles\".",
    partly: (f: number) => ` (ate ${f === 0.5 ? "half" : "some"})`,
    sep: " ",
  },
  zh: {
    photoLimit: "照片要靠 AI 才认得出来。",
    noKey: "还没接上 Gemini，照片认不出来。",
    sayIt: "用一句话说吃了什么就行，比如「牛肉饭一碗」。",
    notFood: "这张好像不是吃的？再拍一张，或者直接说吃了什么。",
    photoFailed: "照片没认出来，网络可能不太好。说一句吃了什么也行。",
    notRecognised: "没认出吃了什么。换个说法试试，比如「两个鸡蛋一片吐司」或者「牛肉面一碗」。",
    partly: (f) => `（吃了${f === 0.5 ? "一半" : "一部分"}）`,
    sep: "",
  },
});

/** Items as stored: names from the food table in Chinese, whatever language the card shows. */
const storedItems = (items: LoggedItem[]): LoggedItem[] =>
  items.map((i) => (i.foodId && FOOD_BY_ID[i.foodId] ? { ...i, name: FOOD_BY_ID[i.foodId].zh } : i));

export async function logFood(
  h: Household,
  input: { text: string; photo?: { id: string; data: string; mimeType: string } | null; source: "photo" | "text" | "voice" },
): Promise<Reply[]> {
  const text = input.text.trim();
  const w = t(s, h.lang);
  const who: User = h.partner && forPartner(text, h.partner.initial, h.partner.name) ? h.partner : h.me;

  let raw: RawItem[] = [];
  let fraction = 1;
  let aiTitle = "";
  let limited = false;
  /** Which path recognised the foods: the fixed rules, or the model. */
  let handledBy: "rule" | "model" = "rule";

  if (input.photo) {
    const gate = await takeModelCall();
    if (!gate.ok) {
      return [{ text: (gate.reason === "limit" ? limitNote(h.lang) + w.sep + w.photoLimit : w.noKey) + w.sep + w.sayIt }];
    }
    try {
      const g = await analyzeMeal({ text, image: { data: input.photo.data, mimeType: input.photo.mimeType }, lang: h.lang });
      if (!g.isFood) return [{ text: w.notFood }];
      raw = g.items; fraction = g.fraction; aiTitle = g.title; handledBy = "model";
    } catch {
      return [{ text: w.photoFailed }];
    }
  } else {
    const parsed = parseMealText(text);
    raw = parsed.items; fraction = parsed.fraction;
    // The rule parser knows our food table; for dishes it doesn't know, ask Gemini.
    if (raw.length === 0 || unmatchedWords(text, raw, [h.me, h.partner])) {
      const gate = await takeModelCall();
      limited = !gate.ok && gate.reason === "limit";
      if (gate.ok) {
        try {
          const g = await analyzeMeal({ text, lang: h.lang });
          if (g.isFood && g.items.length) { raw = g.items; fraction = g.fraction; aiTitle = g.title; handledBy = "model"; }
        } catch { /* keep the rule-based result */ }
      }
    }
  }
  if (raw.length === 0) {
    return [{ text: (limited ? limitNote(h.lang) + w.sep : "") + w.notRecognised }];
  }

  const whole = scaleItems(raw.map(itemFromRaw), fraction);
  const meal = mealIn(text);
  const day = yesterdayIn(text) ? addDays(localDay(), -1) : localDay();
  const other = who.id === h.me.id ? h.partner : h.me;
  const share = shareFromText(text) ?? SOLO;
  // Stored in Chinese as before; the card shows the visitor's language.
  const part = (lang: Lang) => (fraction < 1 ? t(s, lang).partly(fraction) : "");
  const title = aiTitle || titleFor(whole) + part("zh");
  const row = await addFoodLog(who, { items: whole, title, source: input.source, photoPath: input.photo?.id ?? null, meal, day, handledBy, said: text || null });
  const shown = localItems(whole, h.lang);
  const base: FoodLogCard = {
    type: "food_log", logId: row.id, person: ref(who), partner: other ? ref(other) : null,
    title: h.lang === "zh" || aiTitle ? row.title : titleOf(whole, h.lang) + part(h.lang),
    meal: mealLabel(row.meal, h.lang), mealKey: row.meal as MealKey, items: shown, kcal: row.kcal, protein: Math.round(row.protein),
    remaining: 0, rough: whole.some((i) => i.basis === "generic"), photo: input.photo?.id ?? null, status: "saved",
    whole: shown, wholeKcal: row.kcal, share: SOLO, partnerLog: null,
  };
  const card = await applyShare(base, share, who, other, h.lang);
  // On the record: the rule or the model read it, for this person (and the partner, when shared).
  await record({
    actor: handledBy, action: "food.log", objectType: "meal", objectId: row.id, reversible: true,
    after: {
      ...mealSnapshot({ ...row, items: storedItems(card.items), kcal: card.kcal, protein: card.protein }),
      by: h.me.id, photo: Boolean(input.photo), share: share.mode,
      partner: card.partnerLog && other ? { userId: other.id, logId: card.partnerLog.logId, kcal: card.partnerLog.kcal } : null,
    },
  });
  return [{ card }];
}

/** What the activity log keeps about a meal: language-neutral, so it can be written in either language later. */
export function mealSnapshot(l: { id: number; userId: number; title: string; items: LoggedItem[]; kcal: number; protein: number; source: string; recipeId?: string | null; meal: string; said?: string | null }) {
  return {
    logId: l.id, userId: l.userId, title: l.title, recipeId: l.recipeId ?? null, meal: l.meal, source: l.source, said: l.said ?? null,
    items: l.items.map((i) => ({ foodId: i.foodId, name: i.name, grams: i.grams, kcal: i.kcal, protein: i.protein, basis: i.basis, ...(i.source ? { source: i.source } : {}) })),
    kcal: Math.round(l.kcal), protein: Math.round(l.protein),
  };
}

/**
 * Splits the card's whole meal between the people who ate it and writes their logs:
 * updates the main log, adds, updates or removes the partner's log. Returns the new card.
 */
export async function applyShare(card: FoodLogCard, share: MealShare, who: User, other: User | null, lang: Lang = "zh"): Promise<FoodLogCard> {
  const whole: LoggedItem[] = storedItems(card.whole ?? card.items);
  const db = await getDb();
  const [mainRow] = await db.select().from(schema.foodLogs).where(eq(schema.foodLogs.id, card.logId)).limit(1);
  if (!mainRow) return card;
  const day = mainRow.day;
  const myT = await targetsFor(who, day);
  const theirT = other ? await targetsFor(other, day) : null;
  const f = shareFactors(share, myT.kcal, theirT?.kcal ?? null);

  const items = f.me === 1 ? whole : scaleItems(whole, f.me);
  const row = await setFoodLogItems(card.logId, items);
  let partnerLog: FoodLogCard["partnerLog"] = null;
  if (other && f.partner != null) {
    const theirs = scaleItems(whole, f.partner);
    const pr = card.partnerLog?.logId
      ? await setFoodLogItems(card.partnerLog.logId, theirs)
      : await addFoodLog(other, {
        items: theirs, title: mainRow.title, source: mainRow.source, photoPath: mainRow.photoPath, meal: mainRow.meal as Meal, day,
        handledBy: (mainRow.handledBy as "rule" | "model" | null) ?? undefined, said: mainRow.said,
      });
    const ps = await dayStatus(other, day);
    partnerLog = { logId: pr.id, kcal: pr.kcal, protein: Math.round(pr.protein), remaining: ps.remaining };
  } else if (card.partnerLog?.logId) {
    await db.update(schema.foodLogs).set({ deletedAt: new Date() }).where(eq(schema.foodLogs.id, card.partnerLog.logId));
  }
  const st = await dayStatus(who, day);
  const wholeKcal = Math.round(whole.reduce((a, i) => a + i.kcal, 0));
  return {
    ...card, items: localItems(items, lang), kcal: row.kcal, protein: Math.round(row.protein), remaining: st.remaining,
    whole: localItems(whole, lang), wholeKcal, share, partnerLog, status: "saved",
  };
}

const SEGMENT = /[，,、;；+\n]|和|跟|加上|还有|配|\band\b|\bwith\b/;
const FILLER = new RegExp([
  "早饭|早餐|午饭|午餐|中饭|晚饭|晚餐|加餐|宵夜|零食|下午茶|今天|昨天|昨晚|今晚|早上|中午|晚上|刚才|刚刚",
  "吃了|喝了|吃的|喝的|吃|喝|我|她|他|一半|一部分|剩了?|大概|左右|约|记给|帮|给|记|还|又|再|热的?|冷的?",
  "\\d+(?:\\.\\d+)?\\s*(?:g|克|kg|公斤|ml|毫升)?",
  "[半一两二三四五六七八九十几]?(?:个|只|片|根|碗|块|杯|勺|瓣|张|颗|包|罐|瓶|球|份|盘|口)",
  "[的了啊呀吧呢，。！!?？~\\s]",
  // English: "I had two slices of toast for breakfast".
  "\\b(?:i|we|she|he|just|had|have|ate|eaten|drank|for|of|a|an|the|some|my|our|today|yesterday|last|night|this|morning|breakfast|lunch|dinner|snack"
    + "|one|two|three|four|five|six|seven|eight|nine|ten|half|slices?|pieces?|cups?|glass(?:es)?|mugs?|bowls?|tins?|cans?|bottles?|jars?|spoons?|scoops?|portions?|servings?|plates?|small|big|large|little|bit|ml)\\b",
].join("|"), "gi");

/**
 * True when the sentence names food our table only partly matched, e.g.
 * 「兰州拉面」 matching just 「拉面」, or 「牛肉汉堡」 just 「牛肉」: worth asking Gemini.
 */
function unmatchedWords(text: string, raw: RawItem[], people: (User | null)[]): boolean {
  const pieces = text.split(SEGMENT).map((x) => x.trim()).filter((x) => x.length >= 2);
  if (pieces.length > raw.length) return true;
  const names = people.flatMap((u) => (u ? [u.name, u.initial] : [])).filter(Boolean).sort((a, b) => b.length - a.length);
  return pieces.some((seg) => {
    let rest = seg.toLowerCase();
    // Latin names as whole words only, so the initial "A" doesn't eat the a's in "banana".
    for (const n of names) {
      const e = n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      rest = rest.replace(new RegExp(/^[a-z]/i.test(n) ? `\\b${e}\\b` : e, "g"), "");
    }
    const food = matchFood(seg);
    if (food) {
      const words = [food.zh, food.en, ...food.aliases].map((w) => w.toLowerCase()).filter((w) => w && rest.includes(w)).sort((a, b) => b.length - a.length);
      if (words[0]) rest = rest.split(words[0]).join("");
    }
    rest = rest.replace(FILLER, "");
    return rest.length >= 2;
  });
}
