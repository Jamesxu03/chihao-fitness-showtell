/**
 * The Gemini paths (photo → food log, free text → intent / short reply), with
 * Gemini replaced by a fake so they can be checked without a key. Everything
 * after Gemini (food table, database, cards) is real.
 */
import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";

process.env.PGLITE_DIR = "memory://";
// These tests cover the Chinese interface; English is the default.
process.env.DEFAULT_LANG = "zh";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));

const ai = vi.hoisted(() => ({
  analyzeMeal: vi.fn(),
  classify: vi.fn(),
  shortReply: vi.fn(),
}));
vi.mock("../ai/gemini", () => ({
  aiAvailable: () => true,
  analyzeMeal: ai.analyzeMeal,
  classify: ai.classify,
  shortReply: ai.shortReply,
  transcribe: vi.fn(),
  INTENTS: ["log_food", "log_weight", "suggest_dinner", "plan", "shopping", "workout", "summary", "status", "chat"],
}));

import { getDb, schema } from "../db";
import { handleMessage } from "../agent";
import type * as C from "../agent/cards";

type U = typeof schema.users.$inferSelect;
let A: U, B: U;
const PHOTO = { id: "p1", data: "aGVsbG8=", mimeType: "image/jpeg" };

const cards = (r: Awaited<ReturnType<typeof handleMessage>>) => r.replies.map((m) => m.card as unknown as C.Card | null);
const texts = (r: Awaited<ReturnType<typeof handleMessage>>) => r.replies.map((m) => m.text ?? "").join("\n");

beforeAll(async () => {
  const db = await getDb();
  const settings = { mealTimes: { breakfast: "08:30", lunch: "12:30", dinner: "18:30" }, shoppingDay: 6, quietAfter: "22:00", quietBefore: "07:30" };
  [A] = await db.insert(schema.users).values({ name: "A", initial: "A", color: "him", goal: "gain", sex: "male", birthYear: 1990, heightCm: 180, startWeightKg: 70, goalWeightKg: 80, activity: "moderate", excludes: [], soloExtras: ["salmon"], passwordHash: "x", settings: { ...settings, ingestToken: "ta" } }).returning();
  [B] = await db.insert(schema.users).values({ name: "B", initial: "B", color: "her", goal: "lose", sex: "female", birthYear: 1990, heightCm: 170, startWeightKg: 70, goalWeightKg: 60, activity: "moderate", excludes: ["seafood", "pork", "lamb", "venison"], soloExtras: [], passwordHash: "x", settings: { ...settings, ingestToken: "tb" } }).returning();
}, 60_000);

beforeEach(() => { ai.analyzeMeal.mockReset(); ai.classify.mockReset(); ai.shortReply.mockReset(); });

describe("photo logging", () => {
  it("turns Gemini's foods into a saved food log with our nutrition numbers", async () => {
    ai.analyzeMeal.mockResolvedValue({
      isFood: true, title: "鸡胸肉饭", fraction: 1,
      items: [{ name: "鸡胸肉", grams: 150 }, { name: "米饭", grams: 200 }, { name: "神秘酱汁", grams: 30, category: "dish" }],
    });
    const r = await handleMessage(A, { text: "", photo: PHOTO, source: "photo" });
    expect(ai.analyzeMeal).toHaveBeenCalledWith(expect.objectContaining({ image: { data: PHOTO.data, mimeType: PHOTO.mimeType } }));
    const c = cards(r).find((x) => x?.type === "food_log") as C.FoodLogCard;
    expect(c).toBeTruthy();
    expect(c.title).toBe("鸡胸肉饭");
    expect(c.items).toHaveLength(3);
    expect(c.kcal).toBeGreaterThan(300);
    expect(c.photo).toBe("p1");
    expect(c.rough).toBe(true); // the unknown sauce is a generic estimate
    expect(c.person.userId).toBe(A.id);
  });

  it("scales by the eaten fraction and can log for the partner", async () => {
    ai.analyzeMeal.mockResolvedValue({ isFood: true, title: "米饭", fraction: 0.5, items: [{ name: "米饭", grams: 200 }] });
    const r = await handleMessage(A, { text: "给B记", photo: PHOTO, source: "photo" });
    const c = cards(r).find((x) => x?.type === "food_log") as C.FoodLogCard;
    expect(c.person.userId).toBe(B.id);
    expect(c.items[0].grams).toBe(100);
  });

  it("says so when the photo is not food", async () => {
    ai.analyzeMeal.mockResolvedValue({ isFood: false, title: "", fraction: 1, items: [] });
    const r = await handleMessage(A, { text: "", photo: PHOTO, source: "photo" });
    expect(cards(r).every((c) => !c)).toBe(true);
    expect(texts(r)).toContain("不是吃的");
  });

  it("falls back to asking for text when Gemini fails", async () => {
    ai.analyzeMeal.mockRejectedValue(new Error("network"));
    const r = await handleMessage(A, { text: "", photo: PHOTO, source: "photo" });
    expect(texts(r)).toContain("说一句吃了什么");
  });
});

describe("free-form text", () => {
  it("asks Gemini about a dish the food table doesn't know", async () => {
    ai.analyzeMeal.mockResolvedValue({ isFood: true, title: "兰州拉面", fraction: 1, items: [{ name: "兰州拉面", grams: 550, category: "dish" }] });
    const r = await handleMessage(A, { text: "午饭吃了兰州拉面", source: "text" });
    expect(ai.analyzeMeal).toHaveBeenCalled();
    const c = cards(r).find((x) => x?.type === "food_log") as C.FoodLogCard;
    expect(c.title).toBe("兰州拉面");
    expect(c.meal).toBe("午饭");
  });

  it("does not ask Gemini when the food table already covers the meal", async () => {
    for (const t of ["两个鸡蛋，一片吐司，200克希腊酸奶", "午饭吃了一碗米饭和200克鸡胸肉", "给B记 一个苹果", "晚饭吃了一半的面条"]) {
      const r = await handleMessage(A, { text: t, source: "text" });
      expect(cards(r).some((c) => c?.type === "food_log"), t).toBe(true);
    }
    expect(ai.analyzeMeal).not.toHaveBeenCalled();
  });

  it("asks Gemini when only part of a dish matched", async () => {
    ai.analyzeMeal.mockResolvedValue({ isFood: true, title: "牛肉汉堡", fraction: 1, items: [{ name: "牛肉汉堡", grams: 250, category: "dish" }] });
    await handleMessage(A, { text: "吃了一个牛肉汉堡", source: "text" });
    expect(ai.analyzeMeal).toHaveBeenCalledTimes(1);
  });

  it("uses Gemini's intent when the rules don't match", async () => {
    ai.classify.mockResolvedValue({ intent: "log_weight", weightKg: 71.2 });
    const r = await handleMessage(A, { text: "今早称出来七十一点二公斤", source: "text" });
    expect(ai.classify).toHaveBeenCalled();
    expect(cards(r).some((c) => c?.type === "weight")).toBe(true);
  });

  it("answers small talk briefly, telling Gemini who eats what", async () => {
    ai.classify.mockResolvedValue({ intent: "chat" });
    ai.shortReply.mockResolvedValue("累了就早点睡，明天再练。");
    const r = await handleMessage(A, { text: "我今天有点累", source: "text" });
    expect(texts(r)).toBe("累了就早点睡，明天再练。");
    const context = ai.shortReply.mock.calls[0][1] as string;
    expect(context).toContain("Waitrose");
    expect(context).toMatch(/B 不吃：.*猪/);
  });

  it("replies politely when Gemini is down", async () => {
    ai.classify.mockRejectedValue(new Error("503"));
    const r = await handleMessage(A, { text: "我今天有点累", source: "text" });
    expect(texts(r)).toContain("再发一次");
  });
});
