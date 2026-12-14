/**
 * The public demo: seeding, reset back to the same starting numbers, the guard that
 * refuses to wipe a real household, and the per-visitor model limit.
 */
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

process.env.PGLITE_DIR = "memory://";
delete process.env.GEMINI_API_KEY;

const jar = new Map<string, string>();
const hdrs = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
  headers: async () => ({ get: (k: string) => hdrs.get(k) ?? null }),
}));

import { count, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { DEMO_PEOPLE, DemoGuardError, ensureDemo, item, londonTime, resetDemo } from "../demo/seed";
import { activePlan, dayStatus, leftovers } from "../service";
import { readinessFor } from "../agent/workout";
import { addDays, localDay } from "../time";
import { limitNote, takeModelCall, modelStatus } from "../ai/budget";
import { getLang } from "../i18n/server";
import { handleMessage } from "../agent";
import { createSession } from "../auth";
import { RECIPE_BY_ID } from "../recipes/data";
import { FOOD_BY_ID, violates } from "../nutrition/foods";

async function n(table: typeof schema.foodLogs | typeof schema.weights | typeof schema.wearableDaily | typeof schema.products | typeof schema.cooked | typeof schema.mealPlans | typeof schema.users | typeof schema.sessions) {
  const db = await getDb();
  return Number((await db.select({ n: count() }).from(table))[0].n);
}

async function snapshot() {
  const db = await getDb();
  const people = await db.select().from(schema.users).orderBy(schema.users.id);
  const status = [];
  for (const u of people) {
    const s = await dayStatus(u);
    status.push({ initial: u.initial, remaining: s.remaining, proteinLeft: s.proteinLeft, target: s.target.kcal, readiness: (await readinessFor(u.id)).level });
  }
  return {
    people: people.map((u) => ({ id: u.id, name: u.name, goal: u.goal, excludes: u.excludes })),
    status,
    logs: await n(schema.foodLogs), weights: await n(schema.weights), wear: await n(schema.wearableDaily),
    products: await n(schema.products), cooked: await n(schema.cooked), plans: await n(schema.mealPlans),
  };
}

describe("demo seed", () => {
  let first: Awaited<ReturnType<typeof snapshot>>;

  beforeAll(async () => {
    await getDb();
  }, 60_000);

  it("seeds two made-up people with opposite goals and 14 days of data", async () => {
    const people = await ensureDemo();
    expect(people.map((p) => p.name)).toEqual(DEMO_PEOPLE.map((p) => p.name));
    expect(people.map((p) => p.goal).sort()).toEqual(["gain", "lose"]);
    expect(people.some((p) => p.excludes.length > 0)).toBe(true);
    expect(people.every((p) => p.settings.demo?.seededDay === localDay())).toBe(true);

    first = await snapshot();
    expect(first.weights).toBeGreaterThan(20);
    expect(first.wear).toBe(28);
    expect(first.products).toBeGreaterThan(15);
    expect(first.cooked).toBe(13);
    expect(first.plans).toBe(1);

    const db = await getDb();
    const days = await db.selectDistinct({ day: schema.foodLogs.day }).from(schema.foodLogs);
    expect(days.length).toBe(14);
    // Tonight is still open: nobody has logged dinner today.
    const today = await db.select().from(schema.foodLogs).where(eq(schema.foodLogs.day, localDay()));
    expect(today.some((l) => l.meal === "dinner")).toBe(false);
    expect(today.length).toBeGreaterThanOrEqual(4);
    // Both still have room for dinner, and their recovery states differ.
    for (const s of first.status) expect(s.remaining).toBeGreaterThan(300);
    expect(first.status[0].readiness).not.toBe(first.status[1].readiness);
  });

  it("never gives the person with exclusions something they don't eat", async () => {
    const db = await getDb();
    for (const p of await db.select().from(schema.users)) {
      const logs = await db.select().from(schema.foodLogs).where(eq(schema.foodLogs.userId, p.id));
      for (const l of logs) for (const i of l.items) {
        const f = i.foodId ? FOOD_BY_ID[i.foodId] : null;
        expect(f && violates(f, p.excludes), `${p.initial}: ${i.foodId}`).toBeFalsy();
      }
    }
  });

  it("has last night's leftovers and next week's plan starting tomorrow", async () => {
    const lo = await leftovers();
    expect(lo.length).toBe(1);
    expect(RECIPE_BY_ID[lo[0].recipeId]).toBeTruthy();
    const plan = await activePlan();
    expect(plan?.startDay).toBe(addDays(localDay(), 1));
    expect(plan?.days.length).toBe(7);
    expect(plan?.shopping.length).toBeGreaterThan(5);
  });

  it("reset restores the starting numbers and keeps people (and their sessions)", async () => {
    const db = await getDb();
    const [a] = await db.select().from(schema.users).orderBy(schema.users.id).limit(1);
    await createSession(a.id);
    const sessions = await n(schema.sessions);
    // Change things: log a big meal, rename someone, drop the plan.
    await db.insert(schema.foodLogs).values({ userId: a.id, day: localDay(), meal: "dinner", title: "x", items: [item("rice_cooked", 300)], kcal: 390, protein: 8, carbs: 80, fat: 1, source: "text" });
    await db.update(schema.users).set({ name: "Changed" }).where(eq(schema.users.id, a.id));
    await db.delete(schema.mealPlans);
    expect((await snapshot()).status).not.toEqual(first.status);

    await resetDemo();
    const again = await snapshot();
    expect(again).toEqual(first);
    expect(await n(schema.sessions)).toBe(sessions);
  });

  it("refuses to touch a database with a real person in it", async () => {
    const db = await getDb();
    const [real] = await db.insert(schema.users).values({
      name: "Real", initial: "R", color: "him", goal: "gain", sex: "male", birthYear: 1990, heightCm: 180,
      startWeightKg: 80, goalWeightKg: 82, activity: "moderate", passwordHash: "x",
      settings: { mealTimes: { breakfast: "08:00", lunch: "12:30", dinner: "19:00" }, shoppingDay: null, quietAfter: "22:00", quietBefore: "07:30", ingestToken: "t" },
    }).returning();
    const logs = await n(schema.foodLogs);
    await expect(resetDemo()).rejects.toBeInstanceOf(DemoGuardError);
    await expect(ensureDemo()).rejects.toBeInstanceOf(DemoGuardError);
    expect(await n(schema.foodLogs)).toBe(logs);
    await db.delete(schema.users).where(eq(schema.users.id, real.id));
  });

  it("converts London wall-clock times in summer and winter", () => {
    expect(londonTime("2026-07-01", "19:00").toISOString()).toBe("2026-07-01T18:00:00.000Z");
    expect(londonTime("2026-12-14", "19:00").toISOString()).toBe("2026-12-14T19:00:00.000Z");
  });
});

describe("model limit in demo mode", () => {
  const env = { ...process.env };
  beforeAll(() => {
    process.env.DEMO_MODE = "1";
    process.env.GEMINI_API_KEY = "test-not-a-real-key";
    process.env.DEMO_AI_PER_HOUR = "2";
    process.env.DEMO_AI_PER_DAY = "5";
  });
  afterAll(() => { process.env = env; });

  it("allows a few calls per visitor, then falls back to the rules", async () => {
    jar.set("fs_session", "visitor-one");
    hdrs.set("x-forwarded-for", "203.0.113.5");
    expect(await takeModelCall()).toEqual({ ok: true });
    expect(await modelStatus()).toEqual({ mode: "model", left: 1 });
    expect(await takeModelCall()).toEqual({ ok: true });
    expect(await takeModelCall()).toEqual({ ok: false, reason: "limit" });
    expect(await modelStatus()).toEqual({ mode: "rules", reason: "limit" });
    // Another visitor from another address still has calls.
    jar.set("fs_session", "visitor-two");
    hdrs.set("x-forwarded-for", "198.51.100.7");
    expect(await takeModelCall()).toEqual({ ok: true });
  });

  it("stops everyone at the daily cap", async () => {
    for (const v of ["v3", "v4"]) {
      jar.set("fs_session", v);
      hdrs.set("x-forwarded-for", `192.0.2.${v.length}${v.at(-1)}`);
      await takeModelCall();
    }
    jar.set("fs_session", "v5");
    hdrs.set("x-forwarded-for", "192.0.2.99");
    expect(await takeModelCall()).toEqual({ ok: false, reason: "limit" });
    // The chat says the model is off instead of failing silently, and the rules still answer.
    const db = await getDb();
    const [a] = await db.select().from(schema.users).orderBy(schema.users.id).limit(1);
    const unclear = await handleMessage(a, { text: "随便聊聊", source: "text" });
    expect(unclear.replies[0].text).toContain(limitNote(await getLang()));
    const ruled = await handleMessage(a, { text: "两个鸡蛋一片吐司", source: "text" });
    expect(ruled.replies[0].card?.type).toBe("food_log");
  });

  it("says when there is no key", async () => {
    delete process.env.GEMINI_API_KEY;
    expect(await takeModelCall()).toEqual({ ok: false, reason: "no_key" });
    expect(await modelStatus()).toEqual({ mode: "rules", reason: "no_key" });
  });
});
