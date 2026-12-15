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

import { and, count, desc, eq, isNull } from "drizzle-orm";
import { getDb, schema } from "../db";
import { DEMO_PEOPLE, FAVOURITE, ensureDemo } from "../demo/seed";
import { handleMessage } from "../agent";
import { RECIPE_BY_ID } from "../recipes/data";
import { safeFor } from "../recipes/suggest";
import { createSession, destroySession, type User } from "../auth";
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
    // It says who is looking, so the screen can lead with that person's side.
    expect(first.viewerId).toBe(people[0].id);
    expect(first.demo).toBe(true);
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

  it("is one shared decision: the other person sees the same options, order and fit; only the viewer differs", async () => {
    await destroySession();
    await createSession(people[1].id, 1);
    const other = await call<Tonight>(getTonight());
    expect(other.viewerId).toBe(people[1].id);
    expect(other.options.map((o) => [o.rank, o.id, o.fit.score])).toEqual(first.options.map((o) => [o.rank, o.id, o.fit.score]));
    expect(other.options.map((o) => o.effects)).toEqual(first.options.map((o) => o.effects));
    expect(other.people.map((p) => [p.person.userId, p.remaining, p.proteinLeft])).toEqual(first.people.map((p) => [p.person.userId, p.remaining, p.proteinLeft]));
    await destroySession();
    await createSession(people[0].id, 1);
  });

  it("ranks on pair fit first: the made-up day opens on an option that fits both, with the same numbers as its plates", async () => {
    expect(first.conflict).toBe(false);
    expect(first.options[0].fit).toMatchObject({ score: 100, fitsAll: true, line: "both end the day on target" });
    for (const o of first.options) {
      expect(o.roles).toEqual([]);
      expect(o.fit.score).toBeGreaterThan(0);
      // Pair fit is shown on its own, not repeated in the list of other reasons.
      expect(o.reasons.every((r) => !r.text.startsWith("Pair fit"))).toBe(true);
      for (const e of o.effects) {
        const f = o.fit.people.find((x) => x.userId === e.userId)!;
        expect(f.kcalAfter).toBe(e.remainingAfter);
        expect(f.proteinShort).toBe(e.proteinLeftAfter);
      }
      // The sentence names whoever is left off target, and nobody when it fits.
      if (!o.fit.fitsAll) expect(o.fit.line).toMatch(/Alex|Sam/);
    }
    // An option that fits both never ranks below one that does not.
    const fits = first.options.map((o) => o.fit.fitsAll);
    expect(fits).toEqual([...fits].sort((a, b) => Number(b) - Number(a)));
  });

  it("shows the inputs the ranking uses: the saved favourite and what was cooked this week", async () => {
    expect(first.favourites.map((f) => f.id)).toEqual([FAVOURITE]);
    expect(first.recent.length).toBeGreaterThan(0);
    // The favourite is a short-rib dish. It has no hidden head start: if it is not among the
    // three, the screen says what its fit is instead of dropping it silently.
    if (!first.options.some((o) => o.id === FAVOURITE)) {
      expect(first.passedOver).toHaveLength(1);
      expect(first.passedOver[0]).toMatchObject({ id: FAVOURITE });
      expect(first.passedOver[0].fit.fitsAll).toBe(false);
      expect(first.passedOver[0].fit.line).toMatch(/Sam ends .* short of protein/);
    }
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
    // The options still show what each would have done from before dinner, not a second dinner on top.
    expect(cooked.tonight.options.map((o) => [o.id, o.fit.score])).toEqual(first.options.map((o) => [o.id, o.fit.score]));
    expect(cooked.tonight.options.map((o) => o.effects)).toEqual(first.options.map((o) => o.effects));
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

  it("when nothing fits both, it says so and shows the trade-off: best all-round, closest for each person", async () => {
    // Sam logs a snack in Chat: the fixed rules read it, and it takes most of what Sam had left.
    const sam = people[1];
    await handleMessage(sam, { text: "a croissant and a latte", source: "text" });
    const db = await getDb();
    try {
      const d = await call<Tonight>(getTonight());
      expect(d.people[1].remaining).toBeLessThan(first.people[1].remaining - 300);
      expect(d.conflict).toBe(true);
      expect(d.options).toHaveLength(3);
      expect(d.options.every((o) => !o.fit.fitsAll)).toBe(true);
      const roles = d.options.flatMap((o) => o.roles);
      expect(roles).toContainEqual({ kind: "compromise" });
      for (const p of people) expect(roles).toContainEqual({ kind: "closest", userId: p.id });
      expect(d.options[0].roles).toContainEqual({ kind: "compromise" });
      // Each option says who it leaves off target, in words.
      for (const o of d.options) expect(o.fit.line).toMatch(/(Alex|Sam) ends .*(short|over)/);
      // The option closest for a person leaves that person no further off than the other two do.
      const miss = (o: Tonight["options"][number], userId: number) => { const f = o.fit.people.find((x) => x.userId === userId)!; return Number(!f.kcalFits) + Number(!f.proteinFits); };
      for (const p of people) {
        const closest = d.options.find((o) => o.roles.some((r) => r.kind === "closest" && r.userId === p.id))!;
        expect(miss(closest, p.id)).toBeLessThanOrEqual(Math.min(...d.options.map((o) => miss(o, p.id))));
      }
      expect(JSON.stringify(d)).not.toMatch(CHINESE);
    } finally {
      // Take the snack back, so the day is as it was seeded.
      const [last] = await db.select().from(schema.foodLogs).where(and(eq(schema.foodLogs.userId, sam.id), eq(schema.foodLogs.day, localDay()))).orderBy(desc(schema.foodLogs.id)).limit(1);
      await db.delete(schema.foodLogs).where(eq(schema.foodLogs.id, last.id));
    }
    const back = await call<Tonight>(getTonight());
    expect(back.conflict).toBe(false);
    expect(back.options.map((o) => o.id)).toEqual(first.options.map((o) => o.id));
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
