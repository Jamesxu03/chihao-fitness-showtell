/**
 * End-to-end: the chat agent and card actions against a real (in-memory)
 * Postgres, with no AI key — the rule-based paths must work on their own.
 */
import { describe, it, expect, beforeAll, vi } from "vitest";

process.env.PGLITE_DIR = "memory://";
// These tests cover the Chinese interface; English is the default.
process.env.DEFAULT_LANG = "zh";
delete process.env.GEMINI_API_KEY;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));

import { getDb, schema } from "../db";
import { handleMessage } from "../agent";
import { runAction } from "../agent/actions";
import type * as C from "../agent/cards";
import { tick } from "../reminders/tick";
import { upsertWearable } from "../wearables/whoop";
import { RECIPE_BY_ID } from "../recipes/data";
import { FOOD_BY_ID, violates } from "../nutrition/foods";
import { localDay } from "../time";
import { todayFor } from "../today";
import { sessionAction, sessionView } from "../agent/workoutSession";

type U = typeof schema.users.$inferSelect;
let A: U, B: U;
const B_EXCLUDES = ["seafood", "pork", "lamb", "venison"];

async function send(u: U, text: string) {
  const r = await handleMessage(u, { text, source: "text" });
  return r.replies.map((m) => ({ id: m.id, text: m.text, card: m.card as unknown as C.Card | null }));
}
const cardOf = <T extends C.Card>(rs: { card: C.Card | null }[], type: T["type"]) => rs.find((r) => r.card?.type === type) as { id: number; card: T } | undefined;

beforeAll(async () => {
  const db = await getDb();
  const settings = { mealTimes: { breakfast: "08:30", lunch: "12:30", dinner: "18:30" }, shoppingDay: 6, quietAfter: "22:00", quietBefore: "07:30" };
  [A] = await db.insert(schema.users).values({ name: "A", initial: "A", color: "him", goal: "gain", sex: "male", birthYear: 1990, heightCm: 180, startWeightKg: 70, goalWeightKg: 80, activity: "moderate", excludes: [], soloExtras: ["salmon"], passwordHash: "x", settings: { ...settings, ingestToken: "ta" } }).returning();
  [B] = await db.insert(schema.users).values({ name: "B", initial: "B", color: "her", goal: "lose", sex: "female", birthYear: 1990, heightCm: 170, startWeightKg: 70, goalWeightKg: 60, activity: "moderate", excludes: B_EXCLUDES, soloExtras: [], passwordHash: "x", settings: { ...settings, ingestToken: "tb" } }).returning();
}, 60_000);

describe("chat agent", () => {
  it("logs food from text, undo and reassign", async () => {
    const rs = await send(A, "两个鸡蛋，一片吐司，200克希腊酸奶");
    const c = cardOf<C.FoodLogCard>(rs, "food_log")!;
    expect(c.card.kcal).toBeGreaterThan(300);
    expect(c.card.person.userId).toBe(A.id);
    const undone = await runAction(A, c.id, { type: "food.undo" });
    expect((undone.card as C.FoodLogCard).status).toBe("undone");
    await runAction(A, c.id, { type: "food.restore" });
    const moved = await runAction(A, c.id, { type: "food.reassign" });
    expect((moved.card as C.FoodLogCard).person.userId).toBe(B.id);
  });

  it("logs for the partner from the sentence", async () => {
    const rs = await send(A, "给B记 一个苹果");
    expect(cardOf<C.FoodLogCard>(rs, "food_log")!.card.person.userId).toBe(B.id);
  });

  it("logs weight", async () => {
    const rs = await send(A, "体重 72.4");
    const w = cardOf<C.WeightCard>(rs, "weight")!.card;
    expect(w.kg).toBe(72.4);
  });

  it("suggests dinners safe for both, then portions for two", async () => {
    const rs = await send(A, "今晚吃什么");
    const opts = cardOf<C.RecipeOptionsCard>(rs, "recipe_options")!;
    expect(opts.card.options).toHaveLength(3);
    for (const o of opts.card.options) {
      for (const i of RECIPE_BY_ID[o.id].ingredients) expect(violates(FOOD_BY_ID[i.food], B_EXCLUDES)).toBe(false);
    }
    const more = await runAction(A, opts.id, { type: "recipes.more" });
    expect((more.card as C.RecipeOptionsCard).options.map((o) => o.id)).not.toEqual(opts.card.options.map((o) => o.id));
    const ribs = await runAction(A, opts.id, { type: "recipes.filter", tag: "short_ribs" });
    expect((ribs.card as C.RecipeOptionsCard).options.every((o) => o.tags.includes("short_ribs"))).toBe(true);

    const pick = await runAction(A, opts.id, { type: "recipes.pick", recipeId: "tomato-potato-short-ribs" });
    const pmsg = pick.added[0];
    const p = pmsg.card as unknown as C.PortionCard;
    expect(p.plates).toHaveLength(2);
    const [pj, py] = p.plates;
    expect(pj.initial).toBe("A");
    expect(pj.kcal).toBeGreaterThan(py.kcal);
    const lunches = await runAction(A, pmsg.id, { type: "portion.lunches", on: true });
    expect((lunches.card as C.PortionCard).extraLunches).toBe(true);
    const cook = await runAction(A, pmsg.id, { type: "portion.cook" });
    expect((cook.card as C.PortionCard).status).toBe("cooking");
    const logged = await runAction(A, pmsg.id, { type: "portion.log" });
    expect((logged.card as C.PortionCard).status).toBe("logged");
    const db = await getDb();
    const yLogs = await db.select().from(schema.foodLogs).where((await import("drizzle-orm")).eq(schema.foodLogs.recipeId, "tomato-potato-short-ribs"));
    expect(yLogs.map((l) => l.userId).sort()).toEqual([A.id, B.id].sort());
  });

  it("salmon add-on is A's only", async () => {
    const rs = await send(A, "烤盘的菜");
    const opts = cardOf<C.RecipeOptionsCard>(rs, "recipe_options")!;
    const withSalmon = Object.values(RECIPE_BY_ID).find((r) => r.salmonAddon)!;
    const pick = await runAction(A, opts.id, { type: "recipes.pick", recipeId: withSalmon.id });
    const s = await runAction(A, pick.added[0].id, { type: "portion.salmon", on: true });
    const pc = s.card as C.PortionCard;
    expect(pc.salmon?.on).toBe(true);
    const yPlate = pc.plateItems.find((x) => x.userId === B.id)!;
    expect(yPlate.items.some((i) => i.food.startsWith("salmon"))).toBe(false);
    expect(pc.plateItems.find((x) => x.userId === A.id)!.items.some((i) => i.food.startsWith("salmon"))).toBe(true);
  });

  it("makes a 7-day plan and a Waitrose list", async () => {
    // A plan affects several days: it comes back as a proposal, and is made only on "apply".
    const asked = await send(A, "出个一周的计划");
    expect(cardOf<C.PlanCard>(asked, "plan")).toBeFalsy();
    const prop = cardOf<C.ProposalCard>(asked, "proposal")!;
    const rs = (await runAction(A, prop.id, { type: "proposal.apply" })).added.map((m) => ({ ...m, card: m.card as never }));
    const plan = cardOf<C.PlanCard>(rs, "plan")!;
    expect(plan.card.days).toHaveLength(7);
    const shop = cardOf<C.ShoppingCard>(rs, "shopping")!;
    expect(shop.card.items.length).toBeGreaterThan(5);
    expect(shop.card.items.some((i) => i.section === "肉和鱼")).toBe(true);
    const key = shop.card.items[0].key;
    const checked = await runAction(A, shop.id, { type: "shopping.check", key });
    expect((checked.card as C.ShoppingCard).items[0].checked).toBe(true);
    const again = await send(B, "购物清单");
    expect(cardOf<C.ShoppingCard>(again, "shopping")!.card.items.find((i) => i.key === key)!.checked).toBe(true);
  });

  it("runs a workout with readiness", async () => {
    await upsertWearable(A.id, "whoop", [{ day: localDay(), recovery: 25 }]);
    const rs = await send(A, "开始练");
    const w = cardOf<C.WorkoutCard>(rs, "workout")!;
    expect(w.card.adjusted).toBeTruthy();
    expect(w.card.readiness).toContain("25%");
    const set = await runAction(A, w.id, { type: "workout.set", ex: 0, set: 0 });
    const wc = set.card as C.WorkoutCard;
    expect(wc.exercises[0].sets[0].done).toBe(true);
    expect(wc.restUntil).toBeTruthy();
    const fin = await runAction(A, w.id, { type: "workout.finish" });
    expect((fin.card as C.WorkoutCard).status).toBe("done");
    expect(fin.added[0].text).toContain("1 组");
  });

  it("full-screen session: add set, rest, previous column, card stays in sync", async () => {
    const rs = await send(A, "今天练上肢");
    const w = cardOf<C.WorkoutCard>(rs, "workout")!;
    let v = await sessionView(A, w.card.workoutId);
    const n = v.exercises[0].sets.length;
    v = await sessionAction(A, v.id, { type: "add_set", ex: 0 });
    expect(v.exercises[0].sets).toHaveLength(n + 1);
    v = await sessionAction(A, v.id, { type: "set", ex: 0, set: 0, kg: 62.5, reps: 8 });
    expect(v.exercises[0].sets[0]).toMatchObject({ done: true, kg: 62.5, actualReps: 8 });
    expect(v.exercises[0].sets[1].kg).toBe(62.5);
    const r1 = Date.parse(v.restUntil!);
    v = await sessionAction(A, v.id, { type: "rest", delta: 15 });
    expect(Date.parse(v.restUntil!) - r1).toBeGreaterThanOrEqual(14_000);
    v = await sessionAction(A, v.id, { type: "rest", skip: true });
    expect(v.restUntil).toBeNull();
    v = await sessionAction(A, v.id, { type: "remove_set", ex: 0, set: n });
    expect(v.exercises[0].sets).toHaveLength(n);
    v = await sessionAction(A, v.id, { type: "finish" });
    expect(v.status).toBe("done");
    const db = await getDb();
    const { eq } = await import("drizzle-orm");
    const msg = (await db.select().from(schema.messages).where(eq(schema.messages.id, w.id)))[0];
    expect((msg.card as unknown as C.WorkoutCard).status).toBe("done");
    // Next upper day is "A" again: last time's bench shows in the 上次 column.
    const again = cardOf<C.WorkoutCard>(await send(A, "今天练上肢"), "workout")!;
    const v2 = await sessionView(A, again.card.workoutId);
    expect(v2.title).toBe("练上肢 A");
    expect(v2.exercises.find((e) => e.exerciseId === "bench")!.previous.length).toBeGreaterThan(0);
  });

  it("summarises and reports status", async () => {
    const s = cardOf<C.SummaryCard>(await send(A, "这周怎么样"), "summary")!.card;
    expect(s.people).toHaveLength(2);
    const st = await send(B, "今天还能吃多少");
    expect(st[0].text).toMatch(/B 今天/);
  });

  it("answers unknown text without an AI key", async () => {
    const rs = await send(A, "随便聊聊");
    expect(rs[0].text).toContain("今晚吃什么");
  });

  it("today page data", async () => {
    const t = await todayFor(A);
    expect(t.me.meals.length).toBeGreaterThan(0);
    expect(t.partner?.person.initial).toBe("B");
    expect(t.dinner?.cooked).toBe(true);
  });

  it("reminders are sent once", async () => {
    // A Wednesday in winter (UTC = London): 12:40 → lunch reminder for B (no lunch logged).
    const at = new Date("2026-12-09T12:40:00Z");
    const first = await tick(at);
    expect(first.some((s) => s.key === "meal:2026-12-09:lunch")).toBe(true);
    const second = await tick(at);
    expect(second).toEqual([]);
  });
});
