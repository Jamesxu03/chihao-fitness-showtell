import "server-only";
import { GoogleGenAI, Type } from "@google/genai";
import { FOODS } from "../nutrition/foods";
import type { RawItem } from "../nutrition/estimate";
import type { Lang } from "../i18n";

/**
 * Gemini does the understanding (photo → foods + grams, voice → text, free text →
 * intent). It never invents nutrition numbers: those come from our food table.
 * The key lives only in the server environment (GEMINI_API_KEY in .env.local).
 */
/** Read on each call so a changed GEMINI_MODEL needs no code change. Confirmed against models.list. */
const model = () => process.env.GEMINI_MODEL || "gemini-4-hydrogen";

let client: GoogleGenAI | null = null;
export function aiAvailable(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}
function ai(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

const FOOD_NAMES = FOODS.map((f) => f.zh).join("、");
const FOOD_NAMES_EN = FOODS.map((f) => f.en).join("; ");

export type MealGuess = { isFood: boolean; title: string; items: RawItem[]; fraction: number };

export async function analyzeMeal(input: { text?: string; image?: { data: string; mimeType: string }; lang?: Lang }): Promise<MealGuess> {
  const parts: { text?: string; inlineData?: { data: string; mimeType: string } }[] = [];
  if (input.image) parts.push({ inlineData: input.image });
  // In English the names come back in English: matched ones are shown from our table, the rest as returned.
  parts.push({
    text: (input.lang === "en" ? [
      "You log meals. Name every food in this meal and estimate the weight eaten (grams, cooked weight as eaten).",
      "Pick names from this list where you can: " + FOOD_NAMES_EN + ". For anything not on the list, write a short plain English name and give a category (meat/veg/starch/dish/sweet/snack/drink/fruit/dairy).",
      "If the person says they ate half or left some, give the share eaten as fraction (0–1) and write the whole portion in items.",
      "If several people shared it (a whole table in the photo, or the person says how many), write the whole table's amounts in items; don't divide by the number of people, the app does that.",
      "If the photo isn't food, isFood=false. title: 2–5 English words summing up the meal.",
      input.text ? `They said: "${input.text}"` : "",
    ] : [
      "你是饮食记录助手。识别这顿饭里的每样食物，估计吃下去的重量（克，按入口时的熟重）。",
      "名字尽量从这个列表里选：" + FOOD_NAMES + "。列表里没有的写简短的通用中文名，并给 category（meat/veg/starch/dish/sweet/snack/drink/fruit/dairy）。",
      "如果用户说了吃了一半、剩了一些，用 fraction 表示吃掉的比例（0–1），items 写整份的量。",
      "如果是几个人一起吃（照片是一整桌，或者用户说了几个人），items 写整桌的总量，不要自己除以人数，app 会分。",
      "如果照片里不是食物，isFood=false。title 用 2–8 个字概括这顿饭。",
      input.text ? `用户说：「${input.text}」` : "",
    ]).join("\n"),
  });
  const res = await ai().models.generateContent({
    model: model(),
    contents: [{ role: "user", parts }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isFood: { type: Type.BOOLEAN },
          title: { type: Type.STRING },
          fraction: { type: Type.NUMBER },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: { name: { type: Type.STRING }, grams: { type: Type.NUMBER }, category: { type: Type.STRING } },
              required: ["name", "grams"],
            },
          },
        },
        required: ["isFood", "title", "items", "fraction"],
      },
      temperature: 0.2,
    },
  });
  const j = JSON.parse(res.text ?? "{}");
  return {
    isFood: Boolean(j.isFood),
    title: String(j.title ?? ""),
    fraction: Math.min(1, Math.max(0.1, Number(j.fraction) || 1)),
    items: (j.items ?? []).map((i: RawItem) => ({ name: String(i.name), grams: Number(i.grams) || undefined, category: i.category })),
  };
}

export async function transcribe(audio: { data: string; mimeType: string }, lang: Lang = "zh"): Promise<string> {
  const ask = lang === "en"
    ? "Transcribe this voice note word for word in English (keep any other language as spoken). Output only the transcript."
    : "把这段语音逐字转写成简体中文（夹杂的英文保持原样）。只输出转写的文字。";
  const res = await ai().models.generateContent({
    model: model(),
    contents: [{ role: "user", parts: [{ inlineData: audio }, { text: ask }] }],
    config: { temperature: 0 },
  });
  return (res.text ?? "").trim();
}

export const INTENTS = ["log_food", "log_weight", "suggest_dinner", "plan", "shopping", "workout", "summary", "status", "chat"] as const;
export type Intent = (typeof INTENTS)[number];

export async function classify(text: string): Promise<{ intent: Intent; weightKg?: number; days?: number; focus?: string }> {
  const res = await ai().models.generateContent({
    model: model(),
    contents: [{ role: "user", parts: [{ text: `判断这句话想做什么：「${text}」\nlog_food=记录吃了什么；log_weight=报体重；suggest_dinner=问吃什么/推荐菜；plan=出几天的备菜计划；shopping=购物清单；workout=开始训练；summary=问最近怎么样/总结；status=问今天还能吃多少；chat=其他。` }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          intent: { type: Type.STRING, enum: [...INTENTS] },
          weightKg: { type: Type.NUMBER },
          days: { type: Type.NUMBER },
          focus: { type: Type.STRING },
        },
        required: ["intent"],
      },
      temperature: 0,
    },
  });
  const j = JSON.parse(res.text ?? "{}");
  return { intent: INTENTS.includes(j.intent) ? j.intent : "chat", weightKg: j.weightKg, days: j.days, focus: j.focus };
}

export async function shortReply(text: string, context: string, lang: Lang = "zh"): Promise<string> {
  const ask = lang === "en"
    ? `${context}\n\nThey said: "${text}"\nReply in plain British English, one or two sentences: short, friendly, specific. Don't make up numbers; if you don't have the data, say you don't know.`
    : `${context}\n\n用户说：「${text}」\n用简体中文回一到两句，短、友好、具体。不要编造数字，没有的数据就说不知道。`;
  const res = await ai().models.generateContent({
    model: model(),
    contents: [{ role: "user", parts: [{ text: ask }] }],
    // No maxOutputTokens: thinking models spend the cap on thinking and return an empty answer.
    config: { temperature: 0.6 },
  });
  return (res.text ?? "").trim();
}
