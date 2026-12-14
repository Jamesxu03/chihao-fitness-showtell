/**
 * Trust (CHALLENGE_GOAL.md, Musts 4–8): every action is on the record, the Why panel's
 * corrections change the totals and are recorded, and a proposal changes nothing until applied.
 * Runs through the real API route handlers on the made-up household, with no model key.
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

import { and, desc, eq, gt } from "drizzle-orm";
import { getDb, schema } from "../db";
import { ensureDemo } from "../demo/seed";
import { createSession, type User } from "../auth";
import { activePlan, dayStatus, targetsFor } from "../service";
import { RANGE, combine, itemsEst } from "../sources";
import { CHINESE } from "../i18n";
import type { Tonight } from "../tonight";
import type { Activity } from "../activity";
import type { Why } from "../meals";
import type { Card, ChatMessage, ProposalCard } from "../agent/cards";
import { GET as getTonight } from "@/app/api/tonight/route";
import { POST as cook } from "@/app/api/tonight/cook/route";
import { POST as undo } from "@/app/api/tonight/undo/route";
import { POST as postChat } from "@/app/api/chat/route";
import { POST as postAction } from "@/app/api/actions/route";
import { GET as getActivity } from "@/app/api/activity/route";
import { POST as undoFromLog } from "@/app/api/activity/undo/route";
import { GET as getMeal, POST as correctMeal } from "@/app/api/meals/[id]/route";
import { POST as decide } from "@/app/api/proposals/[id]/route";

const post = (body: unknown) => new Request("http://demo.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
async function call<T>(res: Promise<Response>, status = 200): Promise<T> {
  const r = await res;
  const body = await r.json();
  expect(r.status, JSON.stringify(body)).toBe(status);
  return body as T;
}
const ctx = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });

/** Events written after `since`, oldest first. */
async function eventsSince(since: number) {
  const db = await getDb();
  return db.select().from(schema.events).where(gt(schema.events.id, since)).orderBy(schema.events.id);
}
async function lastEventId() {
  const db = await getDb();
  return (await db.select({ id: schema.events.id }).from(schema.events).orderBy(desc(schema.events.id)).limit(1))[0]?.id ?? 0;
}

describe("trust", () => {
  let people: User[];

  beforeAll(async () => {
    people = await ensureDemo();
    await createSession(people[0].id, 1);
  }, 60_000);

  it("the demo opens with a log that is not empty, and changes waiting for a yes", async () => {
    const a = await call<Activity>(getActivity());
    expect(a.rows.length).toBeGreaterThan(5);
    // Newest first.
    const times = a.rows.map((r) => Date.parse(r.at));
    expect([...times].sort((x, y) => y - x)).toEqual(times);
    // A person, a rule and the model all appear as actors.
    expect(new Set(a.rows.map((r) => r.actor.kind))).toEqual(new Set(["person", "rule", "model"]));
    expect(a.rows.some((r) => /^Gemini read a photo as .+, about [\d,]+ kcal, for (Alex|Sam)$/.test(r.text))).toBe(true);
    expect(a.rows.some((r) => /^Sam cooked .+ for both$/.test(r.text))).toBe(true);
    expect(a.proposals.length).toBeGreaterThan(0);
    expect(JSON.stringify(a)).not.toMatch(CHINESE);
  });

  it("logging a meal writes an event; undo from the log takes it back and writes its own", async () => {
    const since = await lastEventId();
    const before = await dayStatus(people[0]);
    const r = await call<{ replies: ChatMessage[] }>(postChat(post({ text: "two eggs and toast", source: "text" })));
    const card = r.replies.find((m) => m.card?.type === "food_log")!.card as Extract<Card, { type: "food_log" }>;
    const [ev] = await eventsSince(since);
    expect(ev).toMatchObject({ actor: "rule", action: "food.log", objectType: "meal", objectId: String(card.logId), reversible: true });
    expect((ev.after as { said: string }).said).toBe("two eggs and toast");
    expect((await dayStatus(people[0])).remaining).toBe(before.remaining - card.kcal);

    const log = await call<Activity>(getActivity());
    const row = log.rows.find((x) => x.id === ev.id)!;
    expect(row.text).toMatch(/^A fixed rule read "two eggs and toast" as .+, about [\d,]+ kcal, for Alex$/);
    expect(row.reversible && !row.undone).toBe(true);
    expect(row.est?.kcal.src).toBe("typed");

    const after = await call<Activity>(undoFromLog(post({ eventId: ev.id })));
    expect((await dayStatus(people[0])).remaining).toBe(before.remaining);
    expect(after.rows.find((x) => x.id === ev.id)!.undone).toBe(true);
    const [, undoRow] = await eventsSince(since);
    expect(undoRow).toMatchObject({ actor: `person:${people[0].id}`, action: "food.undo", undoOf: ev.id });
    // The chat card follows.
    const db = await getDb();
    const msg = (await db.select().from(schema.messages).where(eq(schema.messages.id, r.replies[0].id)))[0];
    expect((msg.card as unknown as { status: string }).status).toBe("undone");
    // Undo twice is refused.
    await call(undoFromLog(post({ eventId: ev.id })), 400);
  });

  it("Cook this writes an event for both plates, and its Undo writes one that points back", async () => {
    const since = await lastEventId();
    const t = await call<Tonight>(getTonight());
    const pick = t.options[0];
    const cooked = await call<{ messageId: number; tonight: Tonight }>(cook(post({ recipeId: pick.id })));
    const [ev] = (await eventsSince(since)).filter((e) => e.action === "portion.cook");
    expect(ev).toMatchObject({ actor: `person:${people[0].id}`, objectType: "dinner", reversible: true });
    const after = ev.after as { recipeId: string; logged: boolean; plates: { userId: number; kcal: number }[] };
    expect(after).toMatchObject({ recipeId: pick.id, logged: true });
    expect(after.plates.map((p) => p.kcal)).toEqual(pick.effects.map((e) => e.kcal));
    const row = (await call<Activity>(getActivity())).rows.find((x) => x.id === ev.id)!;
    expect(row.text).toBe(`Alex cooked ${pick.name} for both`);

    await call(undo(post({ messageId: cooked.messageId })));
    const undone = (await eventsSince(ev.id)).find((e) => e.action === "portion.undo")!;
    expect(undone).toMatchObject({ actor: `person:${people[0].id}`, undoOf: ev.id });
    expect((await call<Activity>(getActivity())).rows.find((x) => x.id === ev.id)!.undone).toBe(true);
  });

  it("Cook this can also be undone from the activity log, by the other person", async () => {
    const t = await call<Tonight>(getTonight());
    const cooked = await call<{ messageId: number; tonight: Tonight }>(cook(post({ recipeId: t.options[1].id })));
    const ev = (await eventsSince(0)).filter((e) => e.action === "portion.cook").at(-1)!;
    await createSession(people[1].id, 1);
    try {
      await call(undoFromLog(post({ eventId: ev.id })));
      const u = (await eventsSince(ev.id)).find((e) => e.action === "portion.undo")!;
      expect(u).toMatchObject({ actor: `person:${people[1].id}`, undoOf: ev.id });
      expect((await call<Tonight>(getTonight())).decided).toBeNull();
    } finally {
      await createSession(people[0].id, 1);
    }
    expect(cooked.messageId).toBeGreaterThan(0);
  });

  it("the Why panel shows the items, their table match and the path; a correction changes the totals and is recorded", async () => {
    const r = await call<{ replies: ChatMessage[] }>(postChat(post({ text: "two eggs and toast", source: "text" })));
    const logId = (r.replies.find((m) => m.card?.type === "food_log")!.card as Extract<Card, { type: "food_log" }>).logId;
    const why = await call<Why>(getMeal(new Request("http://demo.test/x"), ctx(logId)));
    expect(why.handledBy).toBe("rule");
    expect(why.said).toBe("two eggs and toast");
    expect(why.items.length).toBeGreaterThan(1);
    for (const i of why.items) {
      expect(i.match.table).toBe("food");
      expect(i.match.kcal).toBeGreaterThan(0);
      expect(i.source).toBe("typed");
    }
    const status = await dayStatus(people[0]);
    const since = await lastEventId();
    const egg = why.items[0];
    const fixed = await call<Why>(correctMeal(post({ index: 0, grams: egg.grams * 2 }), ctx(logId)));
    expect(fixed.items[0].grams).toBe(egg.grams * 2);
    expect(fixed.total.kcal.v).toBe(why.total.kcal.v + fixed.items[0].kcal - egg.kcal);
    expect((await dayStatus(people[0])).remaining).toBe(status.remaining - (fixed.items[0].kcal - egg.kcal));
    const [ev] = await eventsSince(since);
    expect(ev).toMatchObject({ action: "food.correct", objectType: "meal", objectId: String(logId), reversible: true, actor: `person:${people[0].id}` });
    expect(((ev.before as { items: { grams: number }[] }).items[0].grams)).toBe(egg.grams);
    expect(((ev.after as { items: { grams: number }[] }).items[0].grams)).toBe(egg.grams * 2);
    expect(((ev.after as { kcal: number }).kcal)).toBe(Math.round(fixed.total.kcal.v));
    // Another food from the table.
    const swapped = await call<Why>(correctMeal(post({ index: 1, food: "sourdough" }), ctx(logId)));
    expect(swapped.items[1].foodId).toBe("sourdough");
    expect(swapped.items[1].source).toBe("typed");
    // Not in the table: refused, nothing changes.
    await call(correctMeal(post({ index: 1, food: "zzzz qqqq" }), ctx(logId)), 400);
    // Undo the first correction from the log: the grams go back.
    await call(undoFromLog(post({ eventId: ev.id })));
    const back = await call<Why>(getMeal(new Request("http://demo.test/x"), ctx(logId)));
    expect(back.items[0].grams).toBe(egg.grams);
    const row = (await call<Activity>(getActivity())).rows.find((x) => x.id === ev.id)!;
    expect(row.text).toMatch(/^Alex corrected \w+: .+ \d+ g → \d+ g$/);
    expect(row.undone).toBe(true);
  });

  it("a proposal changes nothing until it is applied; applying writes an event that can be undone", async () => {
    const db = await getDb();
    // The plan: asked for in chat, it comes back as a proposal, not a saved plan.
    const plansBefore = await db.select().from(schema.mealPlans);
    const r = await call<{ replies: ChatMessage[] }>(postChat(post({ text: "Plan 3 days", source: "text" })));
    const m = r.replies.find((x) => x.card?.type === "proposal")!;
    const card = m.card as ProposalCard;
    expect(card.view.status).toBe("open");
    expect(card.view.rows.length).toBeGreaterThan(1);
    expect(r.replies.some((x) => x.card?.type === "plan")).toBe(false);
    expect(await db.select().from(schema.mealPlans)).toEqual(plansBefore);

    const since = await lastEventId();
    const applied = await call<{ card: ProposalCard; added: ChatMessage[] }>(postAction(post({ messageId: m.id, action: { type: "proposal.apply" } })));
    expect(applied.card.view.status).toBe("applied");
    expect(applied.added.some((x) => x.card?.type === "plan")).toBe(true);
    const plansAfter = await db.select().from(schema.mealPlans);
    expect(plansAfter.length).toBe(plansBefore.length + 1);
    const [ev] = (await eventsSince(since)).filter((e) => e.action === "proposal.apply");
    expect(ev).toMatchObject({ objectType: "plan", reversible: true, actor: `person:${people[0].id}` });
    const undone = await call<{ card: ProposalCard }>(postAction(post({ messageId: m.id, action: { type: "proposal.undo" } })));
    expect(undone.card.view.status).toBe("undone");
    expect(await db.select().from(schema.mealPlans)).toEqual(plansBefore);

    // Targets and the shopping list: the rules' proposals from the seed.
    const a = await call<Activity>(getActivity());
    for (const p of a.proposals) {
      const tg = await Promise.all(people.map((u) => targetsFor(u)));
      const list = (await activePlan())!.shopping;
      // "Not now" or just looking changes nothing.
      expect(await Promise.all(people.map((u) => targetsFor(u)))).toEqual(tg);
      expect((await activePlan())!.shopping).toEqual(list);
      const out = await call<{ proposal: { status: string } }>(decide(post({ do: "apply" }), ctx(p.id)));
      expect(out.proposal.status).toBe("applied");
      if (p.kind === "targets") {
        const after = await Promise.all(people.map((u) => targetsFor(u)));
        expect(after).not.toEqual(tg);
        expect(after.map((x) => x.kcal)).toContain(Number(p.rows[0].after.replace(/\D/g, "")));
      } else {
        expect((await activePlan())!.shopping.length).toBeGreaterThan(list.length);
      }
      const ev2 = (await db.select().from(schema.events).where(and(eq(schema.events.action, "proposal.apply"))).orderBy(desc(schema.events.id)).limit(1))[0];
      expect(ev2.reversible).toBe(true);
      await call(undoFromLog(post({ eventId: ev2.id })));
      expect(await Promise.all(people.map((u) => targetsFor(u)))).toEqual(tg);
      expect((await activePlan())!.shopping).toEqual(list);
    }
    // Deciding twice is refused.
    if (a.proposals[0]) await call(decide(post({ do: "apply" }), ctx(a.proposals[0].id)), 400);
  });

  it("Not now leaves everything as it was", async () => {
    const db = await getDb();
    const r = await call<{ replies: ChatMessage[] }>(postChat(post({ text: "Plan the week", source: "text" })));
    const m = r.replies.find((x) => x.card?.type === "proposal")!;
    const plans = await db.select().from(schema.mealPlans);
    const out = await call<{ card: ProposalCard }>(postAction(post({ messageId: m.id, action: { type: "proposal.dismiss" } })));
    expect(out.card.view.status).toBe("dismissed");
    expect(await db.select().from(schema.mealPlans)).toEqual(plans);
    await call(postAction(post({ messageId: m.id, action: { type: "proposal.apply" } })), 400);
  });
});

describe("rough ranges", () => {
  it("follow the rule by source, and a total adds up its parts' ranges", () => {
    expect(RANGE).toEqual({ label: 0.05, recipe: 0.1, typed: 0.2, photo: 0.3, table: 0.4 });
    const one = combine([{ v: 600, src: "photo" }]);
    expect([one.lo, one.hi, one.src]).toEqual([420, 780, "photo"]);
    const total = combine([{ v: 600, src: "photo" }, { v: 200, src: "label" }]);
    expect([total.v, total.lo, total.hi, total.src]).toEqual([800, 800 - 180 - 10, 800 + 180 + 10, "mixed"]);
    const e = itemsEst([
      { kcal: 300, protein: 20, basis: "db" },
      { kcal: 100, protein: 0, basis: "generic" },
      { kcal: 100, protein: 10, basis: "db", source: "label" },
    ], "photo");
    expect(e.kcal.hi - e.kcal.v).toBeCloseTo(300 * 0.3 + 100 * 0.4 + 100 * 0.05);
    expect(e.kcal.src).toBe("mixed");
  });
});
