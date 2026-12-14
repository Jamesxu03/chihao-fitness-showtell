import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { allUsers, type User } from "./auth";
import type { PlanDay, ShoppingItem } from "./db/schema";
import { activePlan, targetsFor, weightTrend } from "./service";
import { GOAL_RATE } from "./targets/tdee";
import { FOOD_BY_ID } from "./nutrition/foods";
import { displayAmount } from "./recipes/shopping";
import { recipeName } from "./recipes/en";
import { draftPlan, savePlan } from "./agent/dinner";
import { household, type Household, type Reply } from "./agent/common";
import type { ProposalCard, ProposalView } from "./agent/cards";
import { markUndone, personActor, record, type Actor } from "./events";
import { dict, t, type Lang } from "./i18n";
import { addDays, fmtDay, localDay } from "./time";
import { kcalText, gramsText } from "./i18n/words";

/**
 * Two levels of autonomy (DESIGN.md): logging a meal acts at once and offers undo; changing
 * the week's plan, a person's targets or the shopping list is proposed first. A proposal shows
 * before and after, and nothing changes until someone presses Apply. Applying writes an event
 * that can be undone.
 */
export type ProposalRow = typeof schema.proposals.$inferSelect;
export type ProposalKind = "plan" | "targets" | "shopping";

type Macros = { kcal: number; protein: number; carbs: number; fat: number };
type TargetsData = { weekStart: string; before: Macros; after: Macros; rate: number; goalRate: number };
type ShoppingData = { planId: number; count: number; add: ShoppingItem[]; shopDay: string | null };
type PlanData = { before: { planId: number | null; days: PlanDay[]; count: number }; after: { startDay: string; days: PlanDay[]; shopping: ShoppingItem[]; shopDay: string | null; breakfasts: number; dinners: number } };

export class ProposalError extends Error {}

const s = dict({
  en: {
    targetsTitle: (name: string) => `Change ${name}'s daily target`,
    targetsWhy: (name: string, rate: string, goal: string, more: boolean, by: string) =>
      `Over the last three weeks ${name}'s weigh-ins change by ${rate} kg a week; the plan is ${goal} kg. A weekly rule proposes eating ${by} ${more ? "more" : "less"} a day for the rest of this week.`,
    calories: "Calories a day",
    protein: "Protein a day",
    shoppingTitle: (n: number) => `Add ${n === 1 ? "a favourite" : `${n} favourites`} to the shopping list`,
    shoppingWhy: (names: string, when: string | null) => `${names} ${names.includes(",") || names.includes(" and ") ? "are favourites" : "is a favourite"} on the shelf but not on ${when ? `${when}'s` : "the"} list.`,
    itemsOnList: "Items on the list",
    items: (n: number) => `${n} ${n === 1 ? "item" : "items"}`,
    adds: "Adds",
    nothing: "Nothing",
    planTitle: (n: number, from: string) => `New plan: ${n} days from ${from}`,
    planWhy: (replaces: boolean): string => replaces
      ? "You asked for a plan. Applying it replaces the current plan's meals for these days and rebuilds the shopping list."
      : "You asked for a plan. Applying it sets these dinners and builds the shopping list.",
    noDinner: "Not planned",
    shoppingList: "Shopping list",
    byRule: "Proposed by a fixed rule",
    byModel: "Proposed by the model",
    byPerson: (name: string) => `Proposed by ${name}`,
    stale: "This proposal was already decided.",
    gone: "The plan this was for is gone.",
    and: " and ",
  },
  zh: {
    targetsTitle: (name) => `调整 ${name} 每天的目标`,
    targetsWhy: (name, rate, goal, more, by) => `最近三周 ${name} 的体重每周变化 ${rate} 公斤，计划是 ${goal} 公斤。每周检查的规则建议这周剩下的几天每天${more ? "多吃" : "少吃"} ${by}。`,
    calories: "每天热量",
    protein: "每天蛋白质",
    shoppingTitle: (n) => `把 ${n} 样常买的加进购物清单`,
    shoppingWhy: (names, when) => `${names}是常买的，货架上有，但${when ? `${when}的` : ""}清单里没有。`,
    itemsOnList: "清单上的东西",
    items: (n) => `${n} 样`,
    adds: "加上",
    nothing: "无",
    planTitle: (n, from) => `新计划：${from}起 ${n} 天`,
    planWhy: (replaces) => replaces ? "你要了一个计划。应用后会替换这几天原来的安排，并重新生成购物清单。" : "你要了一个计划。应用后会定下这几天的晚饭，并生成购物清单。",
    noDinner: "没安排",
    shoppingList: "购物清单",
    byRule: "固定规则提议",
    byModel: "模型提议",
    byPerson: (name) => `${name}提议`,
    stale: "这个提议已经处理过了。",
    gone: "这个提议对应的计划已经没有了。",
    and: "和",
  },
});

const round10 = (n: number) => Math.round(n / 10) * 10;
const KCAL_PER_KG_DAY = 7700 / 7;

async function create(actor: Actor, kind: ProposalKind, before: object, after: object, userId: number | null = null): Promise<ProposalRow> {
  const db = await getDb();
  const [row] = await db.insert(schema.proposals).values({ actor, kind, userId, before: before as Record<string, unknown>, after: after as Record<string, unknown> }).returning();
  // A proposal changes nothing, but it is on the record: who proposed what.
  await record({ actor, action: "proposal.create", objectType: "proposal", objectId: row.id, after: { kind, userId } });
  return row;
}

async function openOf(kind: ProposalKind, userId: number | null = null) {
  const db = await getDb();
  return (await db.select().from(schema.proposals)
    .where(and(eq(schema.proposals.kind, kind), eq(schema.proposals.status, "open"), userId == null ? sql`true` : eq(schema.proposals.userId, userId)))
    .orderBy(desc(schema.proposals.id)).limit(1))[0] ?? null;
}

/**
 * kg a week from a straight line through the raw weigh-ins of the last 21 days. Not the smoothed
 * trend: that lags by a week or more, and a rule acting on it would chase old news.
 * Needs at least 6 weigh-ins over at least 10 days.
 */
export function lineRate(ws: { day: string; kg: number }[]): number | null {
  if (ws.length < 6) return null;
  const t0 = Date.parse(ws[0].day);
  const xs = ws.map((w) => (Date.parse(w.day) - t0) / 86400_000);
  if (xs.at(-1)! - xs[0] < 10) return null;
  const mx = xs.reduce((a, x) => a + x, 0) / xs.length;
  const my = ws.reduce((a, w) => a + w.kg, 0) / ws.length;
  const sxy = xs.reduce((a, x, i) => a + (x - mx) * (ws[i].kg - my), 0);
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  return (sxy / sxx) * 7;
}

/**
 * The weekly check-in rule: compare the weight's rate of change with the goal rate and, if they
 * differ by about 50 kcal a day or more, propose a new calorie target (capped at ±150 a day, and
 * never below the floor the target rule uses). Protein stays.
 */
export async function targetCheck(u: User): Promise<TargetsData | null> {
  const ws = (await weightTrend(u.id)).raw.filter((w) => w.day >= addDays(localDay(), -21));
  const rate = lineRate(ws);
  if (rate == null) return null;
  const goalRate = GOAL_RATE[u.goal as "gain" | "lose"];
  const tg = await targetsFor(u);
  const floor = u.sex === "male" ? 1500 : 1200;
  const want = round10(Math.max(-150, Math.min(150, (goalRate - rate) * KCAL_PER_KG_DAY)));
  const kcal = Math.max(floor, tg.kcal + want);
  const delta = kcal - tg.kcal;
  if (Math.abs(delta) < 50) return null;
  const before = { kcal: tg.kcal, protein: tg.protein, carbs: tg.carbs, fat: tg.fat };
  return {
    weekStart: tg.weekStart, before,
    after: { ...before, kcal, carbs: Math.max(0, Math.round(tg.carbs + delta / 4)) },
    rate: +rate.toFixed(2), goalRate,
  };
}

export async function proposeTargets(u: User, actor: Actor = "rule"): Promise<ProposalRow | null> {
  const open = await openOf("targets", u.id);
  if (open) return open;
  const d = await targetCheck(u);
  return d ? create(actor, "targets", { weekStart: d.weekStart, ...d.before }, { ...d.after, rate: d.rate, goalRate: d.goalRate }, u.id) : null;
}

/** Favourites on the shelf that the active plan's list doesn't have: propose adding one usual pack of each. */
export async function proposeShopping(actor: Actor = "rule"): Promise<ProposalRow | null> {
  const open = await openOf("shopping");
  if (open) return open;
  const db = await getDb();
  const plan = await activePlan();
  if (!plan) return null;
  const favs = await db.select().from(schema.products).where(eq(schema.products.favourite, true)).orderBy(schema.products.name);
  const on = new Set(plan.shopping.map((i) => i.key.split(":")[0]));
  const add: ShoppingItem[] = favs.filter((p) => p.foodId && FOOD_BY_ID[p.foodId] && !on.has(p.foodId)).map((p) => {
    const f = FOOD_BY_ID[p.foodId!];
    const grams = f.portion * 2;
    return { key: `${f.id}:both`, name: f.zh, waitrose: p.name, section: f.section, grams, display: displayAmount(f.id, grams), forUserId: null, checked: false };
  });
  if (!add.length) return null;
  return create(actor, "shopping", { planId: plan.id, count: plan.shopping.length }, { planId: plan.id, count: plan.shopping.length + add.length, add, shopDay: plan.shopDay });
}

/** Work out a plan, but only propose it: a person asked for one, or the shopping reminder needs one. */
export async function proposePlan(h: Household, days: number, startDay?: string, seed?: number, actor: Actor = personActor(h.me)): Promise<ProposalRow> {
  const draft = await draftPlan(h, days, startDay, seed);
  const cur = await activePlan();
  const overlap = cur ? cur.days.filter((d) => draft.days.some((x) => x.day === d.day)) : [];
  return create(actor, "plan",
    { planId: cur?.id ?? null, days: overlap, count: cur?.shopping.length ?? 0 },
    { ...draft });
}

export async function proposalById(id: number): Promise<ProposalRow | null> {
  const db = await getDb();
  return (await db.select().from(schema.proposals).where(eq(schema.proposals.id, id)).limit(1))[0] ?? null;
}

export async function openProposals(): Promise<ProposalRow[]> {
  const db = await getDb();
  return db.select().from(schema.proposals).where(eq(schema.proposals.status, "open")).orderBy(desc(schema.proposals.id));
}

/** Apply: make the change, write a reversible event, mark the proposal applied. Returns chat replies for a plan. */
export async function applyProposal(id: number, by: User) {
  const p = await proposalById(id);
  if (!p || p.status !== "open") throw new ProposalError(t(s, (await household(by)).lang).stale);
  const db = await getDb();
  const h = await household(by);
  const objectType: string = p.kind;
  let objectId = "";
  let before: Record<string, unknown> = {};
  let after: Record<string, unknown> = {};
  let replies: Awaited<ReturnType<typeof savePlan>>["replies"] = [];
  if (p.kind === "targets") {
    const a = p.after as unknown as Macros;
    const b = p.before as unknown as Macros & { weekStart: string };
    const u = h.both.find((x) => x.id === p.userId);
    if (!u) throw new ProposalError(t(s, h.lang).stale);
    await targetsFor(u);
    await db.update(schema.targets).set({ kcal: a.kcal, protein: a.protein, carbs: a.carbs, fat: a.fat })
      .where(and(eq(schema.targets.userId, u.id), eq(schema.targets.weekStart, b.weekStart)));
    objectId = `${u.id}:${b.weekStart}`;
    before = { userId: u.id, weekStart: b.weekStart, kcal: b.kcal, protein: b.protein, carbs: b.carbs, fat: b.fat };
    after = { userId: u.id, weekStart: b.weekStart, kcal: a.kcal, protein: a.protein, carbs: a.carbs, fat: a.fat };
  } else if (p.kind === "shopping") {
    const a = p.after as unknown as ShoppingData;
    const [plan] = await db.select().from(schema.mealPlans).where(eq(schema.mealPlans.id, a.planId)).limit(1);
    if (!plan) throw new ProposalError(t(s, h.lang).gone);
    const keys = new Set(plan.shopping.map((i) => i.key));
    const add = a.add.filter((i) => !keys.has(i.key));
    await db.update(schema.mealPlans).set({ shopping: [...plan.shopping, ...add] }).where(eq(schema.mealPlans.id, plan.id));
    objectId = String(plan.id);
    before = { planId: plan.id, count: plan.shopping.length };
    after = { planId: plan.id, count: plan.shopping.length + add.length, added: add.map((i) => i.key) };
  } else {
    const a = p.after as unknown as PlanData["after"];
    const saved = await savePlan(h, a);
    replies = saved.replies;
    objectId = String(saved.plan.id);
    before = { planId: (p.before as { planId: number | null }).planId };
    after = { planId: saved.plan.id, startDay: a.startDay, days: a.days.length };
  }
  const ev = await record({ actor: personActor(by), action: "proposal.apply", objectType, objectId, before: { ...before, proposalId: p.id, kind: p.kind }, after, reversible: true });
  await db.update(schema.proposals).set({ status: "applied", decidedAt: new Date(), decidedBy: personActor(by), eventId: ev.id }).where(eq(schema.proposals.id, p.id));
  await refreshCards(p.id);
  return { event: ev, replies };
}

/** "Not now": nothing changes. The decision is still on the record. */
export async function dismissProposal(id: number, by: User) {
  const p = await proposalById(id);
  if (!p || p.status !== "open") throw new ProposalError(t(s, (await household(by)).lang).stale);
  const db = await getDb();
  await db.update(schema.proposals).set({ status: "dismissed", decidedAt: new Date(), decidedBy: personActor(by) }).where(eq(schema.proposals.id, p.id));
  await record({ actor: personActor(by), action: "proposal.dismiss", objectType: "proposal", objectId: p.id, after: { kind: p.kind, userId: p.userId } });
  await refreshCards(p.id);
}

/** Take back an applied proposal (from the activity log or its card). Writes its own event. */
export async function undoApplied(eventId: number, by: User) {
  const db = await getDb();
  const [ev] = await db.select().from(schema.events).where(eq(schema.events.id, eventId)).limit(1);
  if (!ev || ev.action !== "proposal.apply" || ev.undoneAt) throw new ProposalError(t(s, (await household(by)).lang).stale);
  const b = ev.before as Record<string, unknown>;
  const a = ev.after as Record<string, unknown>;
  if (ev.objectType === "targets") {
    await db.update(schema.targets).set({ kcal: b.kcal as number, protein: b.protein as number, carbs: b.carbs as number, fat: b.fat as number })
      .where(and(eq(schema.targets.userId, b.userId as number), eq(schema.targets.weekStart, b.weekStart as string)));
  } else if (ev.objectType === "shopping") {
    const [plan] = await db.select().from(schema.mealPlans).where(eq(schema.mealPlans.id, a.planId as number)).limit(1);
    const added = new Set(a.added as string[]);
    if (plan) await db.update(schema.mealPlans).set({ shopping: plan.shopping.filter((i) => !added.has(i.key)) }).where(eq(schema.mealPlans.id, plan.id));
  } else if (ev.objectType === "plan") {
    // The new plan goes; the one before it is the active plan again.
    await db.delete(schema.mealPlans).where(eq(schema.mealPlans.id, a.planId as number));
  }
  const [undoOf] = await markUndone(ev.objectType, ev.objectId, ["proposal.apply"]);
  await db.update(schema.proposals).set({ status: "undone" }).where(eq(schema.proposals.id, b.proposalId as number));
  const row = await record({ actor: personActor(by), action: "proposal.undo", objectType: ev.objectType, objectId: ev.objectId, before: a, after: { ...b }, undoOf: undoOf ?? ev.id });
  await refreshCards(b.proposalId as number);
  return row;
}

export type { ProposalView };

export async function viewProposal(p: ProposalRow, lang: Lang, people?: User[]): Promise<ProposalView> {
  const w = t(s, lang);
  const users = people ?? await allUsers();
  const nameOf = (id: number | null) => users.find((u) => u.id === id)?.name ?? "";
  const pid = p.actor.startsWith("person:") ? Number(p.actor.slice(7)) : null;
  const by = pid ? w.byPerson(nameOf(pid)) : p.actor === "model" ? w.byModel : w.byRule;
  const base = { id: p.id, kind: p.kind as ProposalKind, actor: p.actor, by, status: p.status, eventId: p.eventId };
  if (p.kind === "targets") {
    const b = p.before as unknown as Macros;
    const a = p.after as unknown as Macros & { rate: number; goalRate: number };
    const d = a.kcal - b.kcal;
    const sign = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}`;
    return {
      ...base, title: w.targetsTitle(nameOf(p.userId)),
      why: w.targetsWhy(nameOf(p.userId), sign(a.rate), sign(a.goalRate), d > 0, kcalText(Math.abs(d), lang)),
      rows: [
        { label: w.calories, before: kcalText(b.kcal, lang), after: kcalText(a.kcal, lang) },
        { label: w.protein, before: gramsText(b.protein, lang), after: gramsText(a.protein, lang) },
      ],
    };
  }
  if (p.kind === "shopping") {
    const b = p.before as { count: number };
    const a = p.after as unknown as ShoppingData;
    const names = a.add.map((i) => {
      const f = FOOD_BY_ID[i.key.split(":")[0]];
      return f ? (lang === "en" ? f.en : f.zh) : i.name;
    });
    const list = names.length > 1 ? names.slice(0, -1).join(lang === "en" ? ", " : "、") + w.and + names.at(-1) : names[0] ?? "";
    const cap = (x: string) => (lang === "en" ? x.charAt(0).toUpperCase() + x.slice(1) : x);
    return {
      ...base, title: w.shoppingTitle(a.add.length), why: cap(w.shoppingWhy(list, a.shopDay ? fmtDay(a.shopDay, lang) : null)),
      rows: [
        { label: w.itemsOnList, before: w.items(b.count), after: w.items(a.count) },
        { label: w.adds, before: w.nothing, after: cap(names.join(lang === "en" ? ", " : "、")) },
      ],
    };
  }
  const pd = p as unknown as { before: PlanData["before"]; after: PlanData["after"] };
  const dinner = (days: PlanDay[], day: string) => {
    const d = days.find((x) => x.day === day);
    return d ? recipeName(d.recipeId, lang) ?? d.recipeId : w.noDinner;
  };
  return {
    ...base, title: w.planTitle(pd.after.days.length, fmtDay(pd.after.startDay, lang)), why: w.planWhy(pd.before.days.length > 0),
    rows: [
      ...pd.after.days.map((d) => ({ label: fmtDay(d.day, lang), before: dinner(pd.before.days, d.day), after: dinner(pd.after.days, d.day) })),
      { label: w.shoppingList, before: w.items(pd.before.count), after: w.items(pd.after.shopping.length) },
    ],
  };
}

/** The chat card for a proposal, in this language. */
export async function proposalCard(p: ProposalRow, lang: Lang): Promise<ProposalCard> {
  return { type: "proposal", proposalId: p.id, lang, view: await viewProposal(p, lang) };
}

const say2 = dict({
  en: { plan: (n: number) => `Here's a plan for the next ${n} days. Nothing changes until you apply it.` },
  zh: { plan: (n) => `这是接下来 ${n} 天的计划。点"应用"之前什么都不会变。` },
});

/** The chat's answer to "plan the week": a proposal card, not a saved plan. */
export async function planProposalReplies(h: Household, days: number, startDay?: string, actor?: Actor): Promise<Reply[]> {
  const p = await proposePlan(h, days, startDay, undefined, actor);
  return [{ text: t(say2, h.lang).plan((p.after as { days: unknown[] }).days.length), card: await proposalCard(p, h.lang) }];
}

/** Chat cards that show this proposal follow its state, wherever it was decided. */
async function refreshCards(proposalId: number) {
  const db = await getDb();
  const p = await proposalById(proposalId);
  if (!p) return;
  const rows = await db.select().from(schema.messages)
    .where(and(sql`${schema.messages.card}->>'type' = 'proposal'`, sql`${schema.messages.card}->>'proposalId' = ${String(proposalId)}`));
  for (const m of rows) {
    const c = m.card as unknown as { lang: Lang };
    const view = await viewProposal(p, c.lang);
    await db.update(schema.messages).set({ card: { ...m.card!, view } }).where(eq(schema.messages.id, m.id));
  }
}

