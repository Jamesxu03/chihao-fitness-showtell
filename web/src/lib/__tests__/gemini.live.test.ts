/**
 * Live check against the real Gemini API (uses GEMINI_API_KEY / GEMINI_MODEL from
 * .env.local). Skipped unless LIVE_GEMINI=1, so normal test runs never call the API:
 *
 *   LIVE_GEMINI=1 PHOTO=/path/to/meal.jpg NOT_FOOD=/path/to/other.png npx vitest run gemini.live
 */
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeAll, vi } from "vitest";

const LIVE = process.env.LIVE_GEMINI === "1";
if (LIVE) {
  const file = path.resolve(__dirname, "../../../.env.local");
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^(GEMINI_API_KEY|GEMINI_MODEL)=(.+)$/);
    if (m) process.env[m[1]] = m[2].trim();
  }
}
process.env.PGLITE_DIR = "memory://";
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));

import { getDb, schema } from "../db";
import { handleMessage } from "../agent";
import type * as C from "../agent/cards";

type U = typeof schema.users.$inferSelect;
let A: U;
const photo = (p: string, id: string) => ({ id, data: fs.readFileSync(p).toString("base64"), mimeType: p.endsWith(".png") ? "image/png" : "image/jpeg" });
const show = (label: string, r: Awaited<ReturnType<typeof handleMessage>>) => {
  for (const m of r.replies) {
    const c = m.card as unknown as C.Card | null;
    const extra = c?.type === "food_log" ? ` → ${c.title}: ${c.items.map((i) => `${i.name} ${i.grams}g`).join("，")} = ${c.kcal} kcal` : c ? ` [${c.type}]` : "";
    console.log(`${label}: ${m.text ?? ""}${extra}`);
  }
};

describe.skipIf(!LIVE)("real Gemini", () => {
  beforeAll(async () => {
    const db = await getDb();
    const settings = { mealTimes: { breakfast: "08:30", lunch: "12:30", dinner: "18:30" }, shoppingDay: 6, quietAfter: "22:00", quietBefore: "07:30", ingestToken: "t" };
    [A] = await db.insert(schema.users).values({ name: "A", initial: "A", color: "him", goal: "gain", sex: "male", birthYear: 1990, heightCm: 180, startWeightKg: 70, goalWeightKg: 80, activity: "moderate", excludes: [], soloExtras: ["salmon"], passwordHash: "x", settings }).returning();
    await db.insert(schema.users).values({ name: "B", initial: "B", color: "her", goal: "lose", sex: "female", birthYear: 1990, heightCm: 170, startWeightKg: 70, goalWeightKg: 60, activity: "moderate", excludes: ["seafood", "pork", "lamb", "venison"], soloExtras: [], passwordHash: "x", settings });
  }, 60_000);

  it("uses the configured model", () => {
    console.log("model:", process.env.GEMINI_MODEL || "(default)");
    expect(process.env.GEMINI_API_KEY).toBeTruthy();
  });

  it.skipIf(!process.env.PHOTO)("logs a meal from a photo", async () => {
    const r = await handleMessage(A, { text: "早饭", photo: photo(process.env.PHOTO!, "live1"), source: "photo" });
    show("photo", r);
    const c = r.replies.map((m) => m.card as unknown as C.Card | null).find((x) => x?.type === "food_log") as C.FoodLogCard | undefined;
    expect(c).toBeTruthy();
    expect(c!.kcal).toBeGreaterThan(50);
  }, 90_000);

  it.skipIf(!process.env.NOT_FOOD)("turns down a photo that is not food", async () => {
    const r = await handleMessage(A, { text: "", photo: photo(process.env.NOT_FOOD!, "live2"), source: "photo" });
    show("not food", r);
    expect(r.replies.some((m) => m.card)).toBe(false);
  }, 90_000);

  it("asks Gemini about a dish the table doesn't know", async () => {
    const r = await handleMessage(A, { text: "午饭吃了一碗兰州拉面", source: "text" });
    show("dish", r);
    const c = r.replies.map((m) => m.card as unknown as C.Card | null).find((x) => x?.type === "food_log") as C.FoodLogCard | undefined;
    expect(c).toBeTruthy();
    expect(c!.kcal).toBeGreaterThan(300);
  }, 90_000);

  it("understands a sentence the rules miss", async () => {
    const r = await handleMessage(A, { text: "今早称出来七十一点二公斤", source: "text" });
    show("weight", r);
    expect(r.replies.some((m) => (m.card as unknown as C.Card | null)?.type === "weight")).toBe(true);
  }, 90_000);

  it("answers small talk briefly", async () => {
    const r = await handleMessage(A, { text: "我今天有点累，晚上还要不要练？", source: "text" });
    show("chat", r);
    expect(r.replies[0].text?.length ?? 0).toBeGreaterThan(2);
    expect(r.replies[0].text).not.toContain("出了点问题");
    expect(r.replies[0].text).not.toBe("嗯，我在。"); // the empty-answer fallback
  }, 90_000);
});
