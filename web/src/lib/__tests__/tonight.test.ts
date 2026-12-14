/**
 * The Tonight screen's decision (CHALLENGE_GOAL.md, Musts 3 and 4): three ranked options with
 * reasons and their effect on each person's day; "Cook this" writes both plates back; Undo
 * reverses all of it. Runs through the real API route handlers on the made-up household.
 */
import { describe, it, expect, beforeAll, vi } from "vitest";

process.env.PGLITE_DIR = "memory://";
process.env.DEMO_MODE = "1";
delete process.env.GEMINI_API_KEY;

const jar = new Map<string, string>([["lang", "en"]]);
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
  headers: async () => ({ get: () => null }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

import { and, count, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "../db";
import { DEMO_PEOPLE, ensureDemo } from "../demo/seed";
import { RECIPE_BY_ID } from "../recipes/data";
import { safeFor } from "../recipes/suggest";
import { createSession, type User } from "../auth";
import { dayStatus } from "../service";
import { localDay } from "../time";
import { CHINESE } from "../i18n";
import type { Tonight } from "../tonight";
import { GET as getTonight } from "@/app/api/tonight/route";
import { POST as cook } from "@/app/api/tonight/cook/route";
import { POST as undo } from "@/app/api/tonight/undo/route";

const post = (body: unknown) => new Request("http://demo.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
async function call<T>(res: Promise<Response>, status = 200): Promise<T> {
  const r = await res;
  const body = await r.json();
  expect(r.status, JSON.stringify(body)).toBe(status);
  return body as T;
}

async function numbers(people: User[]) {
  const db = await getDb();
  const out = [];
  for (const u of people) {
    const s = await dayStatus(u);
    out.push({ remaining: s.remaining, proteinLeft: s.proteinLeft, dinner: s.meals.has("dinner") });
  }
  const cooked = Number((await db.select({ n: count() }).from(schema.cooked).where(eq(schema.cooked.day, localDay())))[0].n);
  const live = Number((await db.select({ n: count() }).from(schema.foodLogs).where(and(eq(schema.foodLogs.day, localDay()), isNull(schema.foodLogs.deletedAt))))[0].n);
  return { people: out, cooked, live };
}

describe("Tonight", () => {
  let people: User[];
  let first: Tonight;

  beforeAll(async () => {
    people = await ensureDemo();
    // Sign in as the first made-up person, as /demo does.
    await createSession(people[0].id, 1);
  }, 60_000);

  it("asks the question with both names, shows each person's inputs and three ranked options with reasons", async () => {
    first = await call<Tonight>(getTonight());
    expect(first.names).toEqual(["Alex", "Sam"]);
    expect(first.people).toHaveLength(2);
    for (const p of first.people) {
      expect(p.target).toBeGreaterThan(0);
      expect(p.proteinTarget).toBeGreaterThan(0);
      expect(p.readiness.level).not.toBe("unknown");
      expect(p.readiness.source).toBeTruthy();
    }
    expect(first.people[0].excludes).toEqual([]);
    expect(first.people[1].excludes).toEqual(["pork", "seafood"]);
    expect(first.avoids).toEqual([{ name: "Sam", what: ["pork", "seafood"] }]);
    expect(first.leftovers.length).toBeGreaterThan(0);
    expect(first.shelf.length).toBeGreaterThan(10);
    // Sam's exclusions (pork, seafood, hidden seafood) still leave three dinners tonight.
    expect(first.options).toHaveLength(3);
    expect(first.options.map((o) => o.rank)).toEqual([1, 2, 3]);
    for (const o of first.options) expect(safeFor(RECIPE_BY_ID[o.id], [...DEMO_PEOPLE[1].excludes]), o.id).toBe(true);
    for (const o of first.options) {
      expect(o.reasons.length).toBeGreaterThan(0);
      expect(o.effects).toHaveLength(2);
      expect(o.card.rows.length).toBeGreaterThan(0);
      for (const e of o.effects) {
        const p = first.people.find((x) => x.person.userId === e.userId)!;
        expect(e.remainingAfter).toBe(p.remaining - e.kcal);
      }
    }
    expect(first.decided).toBeNull();
    expect(JSON.stringify(first)).not.toMatch(CHINESE);
  });

  it("Cook this writes both plates back; Undo reverses all of it", async () => {
    const before = await numbers(people);
    expect(before.cooked).toBe(0);
    expect(before.people.every((p) => !p.dinner)).toBe(true);
    const pick = first.options[1];

    const cooked = await call<{ messageId: number; tonight: Tonight }>(cook(post({ recipeId: pick.id })));
    const after = await numbers(people);
    expect(after.cooked).toBe(1);
    expect(after.live).toBe(before.live + 2);
    for (const [i, p] of after.people.entries()) {
      const plate = pick.effects.find((e) => e.userId === people[i].id)!;
      expect(p.dinner).toBe(true);
      expect(p.remaining).toBe(before.people[i].remaining - plate.kcal);
      expect(p.remaining).toBeLessThan(before.people[i].remaining);
    }
    // The screen shows the decision and the new numbers.
    expect(cooked.tonight.decided).toMatchObject({ recipeId: pick.id, messageId: cooked.messageId });
    expect(cooked.tonight.decided!.card!.status).toBe("logged");
    // The decided card shows the plates as logged, the same numbers the option forecast.
    expect(cooked.tonight.decided!.card!.plates.map((p) => p.kcal)).toEqual(pick.effects.map((e) => e.kcal));
    expect(cooked.tonight.people.map((p) => p.remaining)).toEqual(after.people.map((p) => p.remaining));
    // A second cook the same night is refused, not logged twice.
    await call(cook(post({ recipeId: first.options[0].id })), 400);

    const undone = await call<{ tonight: Tonight }>(undo(post({ messageId: cooked.messageId })));
    expect(await numbers(people)).toEqual(before);
    expect(undone.tonight.decided).toBeNull();
    expect(undone.tonight.people.map((p) => p.remaining)).toEqual(first.people.map((p) => p.remaining));
    // The same three options come back, in the same order.
    expect(undone.tonight.options.map((o) => o.id)).toEqual(first.options.map((o) => o.id));
    // Undo twice is an error, not a second reversal.
    await call(undo(post({ messageId: cooked.messageId })), 400);
  });

  it("refuses a recipe with something one of them doesn't eat", async () => {
    // Every library recipe is already free of pork and seafood, so give Sam one more exclusion here.
    const db = await getDb();
    const sam = people[1];
    await db.update(schema.users).set({ excludes: [...sam.excludes, "beef"] }).where(eq(schema.users.id, sam.id));
    try {
      await call(cook(post({ recipeId: "tomato-potato-short-ribs" })), 400);
    } finally {
      await db.update(schema.users).set({ excludes: sam.excludes }).where(eq(schema.users.id, sam.id));
    }
    await call(cook(post({ recipeId: "no-such-recipe" })), 400);
  });
});
