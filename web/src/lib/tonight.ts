import "server-only";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { User } from "./auth";
import { dayStatus, favouriteIds, leftovers } from "./service";
import { addDays, fmtDay, localClock, localDay } from "./time";
import { RECIPE_BY_ID } from "./recipes/data";
import { recipeName } from "./recipes/en";
import { safeFor, suggest } from "./recipes/suggest";
import { reasonLines } from "./recipes/reasons";
import { shortFoodName } from "./recipes/portion";
import { optionOf, portionCard, recipeMeta } from "./agent/dinner";
import { household, ref, say, shownTitle, type Household } from "./agent/common";
import { ActionError, plateLogItems, runAction } from "./agent/actions";
import { totals } from "./nutrition/estimate";
import { itemsEst, minusEst, recipeEst } from "./sources";
import { openProposals, viewProposal } from "./proposals";
import { readinessFor } from "./agent/workout";
import type { PortionCard } from "./agent/cards";
import { dict, t, type Lang } from "./i18n";
import { excludeLabel, mealLabel, sectionLabel } from "./i18n/words";

const s = dict({
  en: {
    cooking: (name: string) => `Cooking ${name} tonight. Both plates are logged as dinner.`,
    decided: "Tonight's dinner is already decided. Undo it first to pick another.",
    notSafe: "That recipe has something one of you doesn't eat.",
    noRecipe: "I couldn't find that recipe.",
  },
  zh: {
    cooking: (name) => `今晚做${name}，两个人的晚饭都按这个份量记上了。`,
    decided: "今晚已经定了。要换的话先撤销。",
    notSafe: "这道菜里有你们有人不吃的东西。",
    noRecipe: "找不到这道菜。",
  },
});

const excludesOf = (h: Household) => [...new Set(h.both.flatMap((u) => u.excludes ?? []))];

/** The same three options all day, so a reload or an undo brings back what was shown. */
const daySeed = (day: string) => Number(day.replaceAll("-", "")) % 100000;

/** Recipes cooked in the 7 days before today. Tonight's own dinner does not count against itself. */
async function cookedLastWeek(today: string): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select({ id: schema.cooked.recipeId }).from(schema.cooked)
    .where(and(gte(schema.cooked.day, addDays(today, -7)), lt(schema.cooked.day, today))).orderBy(desc(schema.cooked.day));
  return rows.map((r) => r.id);
}

async function personInputs(u: User, today: string, lang: Lang) {
  const db = await getDb();
  const st = await dayStatus(u, today);
  const r = await readinessFor(u.id, today, lang);
  const wear = (await db.select().from(schema.wearableDaily)
    .where(and(eq(schema.wearableDaily.userId, u.id), eq(schema.wearableDaily.day, today))))
    .sort((a) => (a.source === "whoop" ? -1 : 1))[0];
  return {
    person: ref(u),
    name: u.name,
    target: st.target.kcal,
    eaten: Math.round(st.eaten.kcal),
    remaining: st.remaining,
    proteinTarget: st.target.protein,
    protein: Math.round(st.eaten.protein),
    proteinLeft: st.proteinLeft,
    /** Unrounded, so a forecast lands on the same number the log will give. */
    kcalLeftExact: st.target.kcal - st.eaten.kcal,
    proteinLeftExact: st.target.protein - st.eaten.protein,
    /** Sources and rough ranges: what was eaten, and so what is left. */
    est: st.est,
    excludes: (u.excludes ?? []).map((x) => excludeLabel(x, lang)),
    readiness: {
      level: r.level, text: r.text,
      source: wear?.source ?? null,
      recovery: wear?.recovery ?? null, hrv: wear?.hrv ?? null, rhr: wear?.rhr ?? null, sleepHours: wear?.sleepHours ?? null,
    },
    meals: st.logs.map((l) => ({ id: l.id, meal: mealLabel(l.meal, lang), title: shownTitle(l, lang), kcal: Math.round(l.kcal), protein: Math.round(l.protein), est: itemsEst(l.items, l.source) })),
  };
}

/** Tonight's decision, if one was made today: the portion card it was made with, and whether this person can undo it. */
async function decidedToday(me: User, today: string) {
  const db = await getDb();
  const [cooked] = await db.select().from(schema.cooked).where(eq(schema.cooked.day, today)).orderBy(desc(schema.cooked.id)).limit(1);
  if (!cooked) return null;
  const [msg] = await db.select().from(schema.messages)
    .where(and(eq(schema.messages.userId, me.id), sql`${schema.messages.card}->>'type' = 'portion'`, sql`${schema.messages.card}->>'cookedId' = ${String(cooked.id)}`))
    .orderBy(desc(schema.messages.id)).limit(1);
  const card = (msg?.card as PortionCard | undefined) ?? null;
  return { recipeId: cooked.recipeId, messageId: msg?.id ?? null, card: card ? withLoggedTotals(card) : null };
}

/** The plate totals as "Cook this" will log them (item by item), so the forecast and the result agree. */
function withLoggedTotals(c: PortionCard) {
  return {
    ...c,
    plates: c.plates.map((p) => {
      const items = plateLogItems(c.plateItems.find((x) => x.userId === p.userId)?.items ?? []);
      const sum = totals(items);
      const kcalExact = items.reduce((a, i) => a + i.kcal, 0);
      return { ...p, kcal: kcalExact, protein: Math.round(sum.protein), kcalExact, proteinExact: +sum.protein.toFixed(1), est: itemsEst(items, "recipe") };
    }),
  };
}

/** Everything the Tonight screen shows, every label in the visitor's language (or `lang`). */
export async function tonightFor(me: User, lang?: Lang) {
  const h = await household(me, lang);
  const L = h.lang;
  const today = localDay();
  const clock = localClock();
  const db = await getDb();

  const people: Awaited<ReturnType<typeof personInputs>>[] = [];
  for (const u of h.both) people.push(await personInputs(u, today, L));

  const lo = (await leftovers(today)).filter((l) => l.day !== today)
    .map((l) => ({ id: l.id, recipeId: l.recipeId, name: recipeName(l.recipeId, L) ?? l.recipeId, servings: l.leftoverServings, until: l.leftoverUntil ? fmtDay(l.leftoverUntil, L) : null }));
  const shelf = (await db.select().from(schema.products).orderBy(schema.products.section, schema.products.name)).map((p) => ({
    id: p.id, name: L === "en" ? p.name : p.foodId ? shortFoodName(p.foodId, L) : p.name,
    section: sectionLabel(p.section, L), favourite: p.favourite,
  }));

  const decided = await decidedToday(me, today);
  const excludes = excludesOf(h);
  const losing = h.both.filter((u) => u.goal === "lose").map((u) => u.name);
  const picks = suggest({
    excludes, recent: await cookedLastWeek(today), favourites: await favouriteIds(),
    anyoneLosing: losing.length > 0, nowMinutes: clock.minutes,
    weekend: clock.weekday === 0 || clock.weekday === 6, seed: daySeed(today), meal: "dinner",
  });
  const options = [];
  for (const [i, r] of picks.entries()) {
    const card = withLoggedTotals((await portionCard(h, r.id, { tonight: true, meal: "dinner" }))!);
    options.push({
      rank: i + 1,
      ...optionOf(r, h),
      meta: recipeMeta(r, L),
      reasons: reasonLines(r.reasons, L, losing),
      card,
      // What this plate does to each person's day.
      effects: card.plates.map((p) => {
        const who = people.find((x) => x.person.userId === p.userId)!;
        return {
          userId: p.userId, kcal: p.kcal, protein: p.protein,
          remainingAfter: Math.round(who.kcalLeftExact - p.kcalExact),
          proteinLeftAfter: Math.max(0, Math.round(who.proteinLeftExact - p.proteinExact)),
          est: recipeEst(p.kcal, p.protein),
          /** What is left after this plate: the day's range less the plate's. */
          afterEst: { kcal: minusEst(who.est.left.kcal, p.est.kcal), protein: minusEst(who.est.left.protein, p.est.protein) },
        };
      }),
    });
  }

  // Changes to a person's targets wait for a yes; the person panel shows them.
  const proposals = [];
  for (const p of await openProposals()) if (p.kind === "targets") proposals.push({ userId: p.userId, view: await viewProposal(p, L, h.both) });

  return {
    day: today,
    proposals,
    now: `${String(clock.hh).padStart(2, "0")}:${String(clock.mm).padStart(2, "0")}`,
    names: h.both.map((u) => u.name),
    people,
    /** What every option avoids, from suggest()'s filter: who, and what they don't eat. */
    avoids: h.both.filter((u) => (u.excludes ?? []).length).map((u) => ({ name: u.name, what: (u.excludes ?? []).map((x) => excludeLabel(x, L)) })),
    leftovers: lo,
    shelf,
    options,
    decided: decided ? { ...decided, name: recipeName(decided.recipeId, L) ?? decided.recipeId } : null,
  };
}

export type Tonight = Awaited<ReturnType<typeof tonightFor>>;

/**
 * "Cook this": put the portion card in the chat (the record), then run the existing
 * portion.cook action on it with `log`, which writes both plates as tonight's dinner.
 */
export async function cookTonight(me: User, recipeId: string) {
  const h = await household(me);
  const w = t(s, h.lang);
  const r = RECIPE_BY_ID[recipeId];
  if (!r) throw new ActionError(w.noRecipe);
  if (!safeFor(r, excludesOf(h))) throw new ActionError(w.notSafe);
  if (await decidedToday(me, localDay())) throw new ActionError(w.decided);
  const card = await portionCard(h, recipeId, { tonight: true, meal: "dinner" });
  if (!card) throw new ActionError(w.noRecipe);
  const [msg] = await say(me.id, [{ text: w.cooking(card.name), card }]);
  await runAction(me, msg.id, { type: "portion.cook", log: true });
  return { messageId: msg.id, tonight: await tonightFor(me, h.lang) };
}

/** Undo: the existing portion.undo action takes back the logs and the cooked row. */
export async function undoTonight(me: User, messageId: number) {
  await runAction(me, messageId, { type: "portion.undo" });
  return { tonight: await tonightFor(me) };
}
