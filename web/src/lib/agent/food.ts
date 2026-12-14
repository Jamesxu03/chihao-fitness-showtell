import "server-only";
import { analyzeMeal } from "../ai/gemini";
import { LIMIT_NOTE, takeModelCall } from "../ai/budget";
import { itemFromRaw, matchFood, parseMealText, scaleItems, titleFor, type RawItem } from "../nutrition/estimate";
import { addFoodLog, dayStatus, setFoodLogItems, targetsFor } from "../service";
import { getDb, schema } from "../db";
import { eq } from "drizzle-orm";
import type { LoggedItem } from "../db/schema";
import { SOLO, shareFactors, shareFromText, type MealShare } from "./share";
import { addDays, localDay, MEAL_ZH, type Meal } from "../time";
import type { User } from "../auth";
import type { FoodLogCard } from "./cards";
import { ref, type Household, type Reply } from "./common";
import { forPartner, mealIn, yesterdayIn } from "./route";

export async function logFood(
  h: Household,
  input: { text: string; photo?: { id: string; data: string; mimeType: string } | null; source: "photo" | "text" | "voice" },
): Promise<Reply[]> {
  const text = input.text.trim();
  const who: User = h.partner && forPartner(text, h.partner.initial, h.partner.name) ? h.partner : h.me;

  let raw: RawItem[] = [];
  let fraction = 1;
  let aiTitle = "";
  let limited = false;

  if (input.photo) {
    const gate = await takeModelCall();
    if (!gate.ok) {
      return [{ text: (gate.reason === "limit" ? LIMIT_NOTE + "照片要靠 AI 才认得出来。" : "还没接上 Gemini，照片认不出来。") + "用一句话说吃了什么就行，比如「牛肉饭一碗」。" }];
    }
    try {
      const g = await analyzeMeal({ text, image: { data: input.photo.data, mimeType: input.photo.mimeType } });
      if (!g.isFood) return [{ text: "这张好像不是吃的？再拍一张，或者直接说吃了什么。" }];
      raw = g.items; fraction = g.fraction; aiTitle = g.title;
    } catch {
      return [{ text: "照片没认出来，网络可能不太好。说一句吃了什么也行。" }];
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
          const g = await analyzeMeal({ text });
          if (g.isFood && g.items.length) { raw = g.items; fraction = g.fraction; aiTitle = g.title; }
        } catch { /* keep the rule-based result */ }
      }
    }
  }
  if (raw.length === 0) {
    return [{ text: (limited ? LIMIT_NOTE : "") + "没认出吃了什么。换个说法试试，比如「两个鸡蛋一片吐司」或者「牛肉面一碗」。" }];
  }

  const whole = scaleItems(raw.map(itemFromRaw), fraction);
  const meal = mealIn(text);
  const day = yesterdayIn(text) ? addDays(localDay(), -1) : localDay();
  const other = who.id === h.me.id ? h.partner : h.me;
  const share = shareFromText(text) ?? SOLO;
  const title = aiTitle || titleFor(whole) + (fraction < 1 ? `（吃了${fraction === 0.5 ? "一半" : "一部分"}）` : "");
  const row = await addFoodLog(who, { items: whole, title, source: input.source, photoPath: input.photo?.id ?? null, meal, day });
  const base: FoodLogCard = {
    type: "food_log", logId: row.id, person: ref(who), partner: other ? ref(other) : null,
    title: row.title, meal: MEAL_ZH[row.meal as Meal], items: whole, kcal: row.kcal, protein: Math.round(row.protein),
    remaining: 0, rough: whole.some((i) => i.basis === "generic"), photo: input.photo?.id ?? null, status: "saved",
    whole, wholeKcal: row.kcal, share: SOLO, partnerLog: null,
  };
  return [{ card: await applyShare(base, share, who, other) }];
}

/**
 * Splits the card's whole meal between the people who ate it and writes their logs:
 * updates the main log, adds, updates or removes the partner's log. Returns the new card.
 */
export async function applyShare(card: FoodLogCard, share: MealShare, who: User, other: User | null): Promise<FoodLogCard> {
  const whole: LoggedItem[] = card.whole ?? card.items;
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
      : await addFoodLog(other, { items: theirs, title: mainRow.title, source: mainRow.source, photoPath: mainRow.photoPath, meal: mainRow.meal as Meal, day });
    const ps = await dayStatus(other, day);
    partnerLog = { logId: pr.id, kcal: pr.kcal, protein: Math.round(pr.protein), remaining: ps.remaining };
  } else if (card.partnerLog?.logId) {
    await db.update(schema.foodLogs).set({ deletedAt: new Date() }).where(eq(schema.foodLogs.id, card.partnerLog.logId));
  }
  const s = await dayStatus(who, day);
  const wholeKcal = Math.round(whole.reduce((a, i) => a + i.kcal, 0));
  return {
    ...card, items, kcal: row.kcal, protein: Math.round(row.protein), remaining: s.remaining,
    whole, wholeKcal, share, partnerLog, status: "saved",
  };
}

const SEGMENT = /[，,、;；+\n]|和|跟|加上|还有|配|\band\b|\bwith\b/;
const FILLER = new RegExp([
  "早饭|早餐|午饭|午餐|中饭|晚饭|晚餐|加餐|宵夜|零食|下午茶|今天|昨天|昨晚|今晚|早上|中午|晚上|刚才|刚刚",
  "吃了|喝了|吃的|喝的|吃|喝|我|她|他|一半|一部分|剩了?|大概|左右|约|记给|帮|给|记|还|又|再|热的?|冷的?",
  "\\d+(?:\\.\\d+)?\\s*(?:g|克|kg|公斤|ml|毫升)?",
  "[半一两二三四五六七八九十几]?(?:个|只|片|根|碗|块|杯|勺|瓣|张|颗|包|罐|瓶|球|份|盘|口)",
  "[的了啊呀吧呢，。！!?？~\\s]",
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
    for (const n of names) rest = rest.split(n.toLowerCase()).join("");
    const food = matchFood(seg);
    if (food) {
      const words = [food.zh, ...food.aliases].map((w) => w.toLowerCase()).filter((w) => w && rest.includes(w)).sort((a, b) => b.length - a.length);
      if (words[0]) rest = rest.split(words[0]).join("");
    }
    rest = rest.replace(FILLER, "");
    return rest.length >= 2;
  });
}
