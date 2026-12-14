import "server-only";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { User } from "../auth";
import { addFoodLog, dayStatus, updateCard } from "../service";
import { FOOD_BY_ID } from "../nutrition/foods";
import { RECIPE_BY_ID, type Equipment, type Slot, type Tag } from "../recipes/data";
import { slotLabel } from "../recipes/en";
import { dict, t } from "../i18n";
import { kcalText } from "../i18n/words";
import { getLang } from "../i18n/server";
import { addDays, localDay } from "../time";
import type { LoggedItem } from "../db/schema";
import type { Card, FoodLogCard, PortionCard, ProposalCard, RecipeOptionsCard, ShoppingCard, WorkoutCard } from "./cards";
import { applyProposal, dismissProposal, proposalById, ProposalError, undoApplied, viewProposal } from "../proposals";
import { household, ref, say } from "./common";
import { portionCard, recipeOptions, shoppingCard } from "./dinner";
import { applyShare, mealSnapshot } from "./food";
import { markRedone, markUndone, personActor, record, type NewEvent } from "../events";
import { MAX_PEOPLE, type MealShare } from "./share";
import { workoutCard } from "./workout";
import { sessionAction, WorkoutError, type SessionAction } from "./workoutSession";

export type Action =
  | { type: "food.undo" } | { type: "food.restore" } | { type: "food.reassign" }
  | { type: "food.share"; mode: MealShare["mode"]; n?: number; withPartner?: boolean }
  | { type: "recipes.more" }
  | { type: "recipes.filter"; equipment?: Equipment | null; tag?: Tag | null }
  | { type: "recipes.pick"; recipeId: string }
  | { type: "portion.lunches"; on: boolean } | { type: "portion.salmon"; on: boolean }
  /** `log`: also log both plates as eaten (the Tonight screen's "Cook this"). */
  | { type: "portion.cook"; log?: boolean } | { type: "portion.log" } | { type: "portion.undo" }
  | { type: "recipes.fav"; recipeId: string }
  | { type: "plan.pick"; recipeId: string; meal?: Slot }
  | { type: "shopping.check"; key: string }
  | { type: "workout.set"; ex: number; set: number; reps?: number; kg?: number }
  | { type: "workout.edit"; ex: number; set: number; reps?: number; kg?: number }
  | { type: "workout.finish" } | { type: "workout.skip" }
  /** A proposed change to the plan, targets or shopping list: nothing changes until apply. */
  | { type: "proposal.apply" } | { type: "proposal.dismiss" } | { type: "proposal.undo" };

export class ActionError extends Error {}

const s = dict({
  en: {
    notFound: "That card isn't there any more.",
    undone: "That was already undone.",
    already: "That's already done.",
    badShare: "That way of sharing isn't one I know.",
    bothLogged: "It's logged for both of you already, so there's nothing to move.",
    noPartner: "There's no one else to move it to.",
    noRecipe: "I couldn't find that recipe.",
    portions: (name: string) => `${name}: portions for two.`,
    leftLine: (who: string, gain: boolean, n: number) => (gain ? `${who} has ${kcalText(n, "en")} left to eat` : `${who} can still eat ${kcalText(n, "en")}`),
    logged: (meal: string, lines: string[]) => `${meal} is logged for both of you. ${lines.join("; ")}.`,
    fav: "Saved. I'll suggest this one more often.",
    noPlan: "That shopping list's plan is gone.",
  },
  zh: {
    notFound: "card not found",
    undone: "已经撤销了",
    already: "已经做过了",
    badShare: "bad share",
    bothLogged: "两个人都记了，不用换",
    noPartner: "no partner",
    noRecipe: "unknown recipe",
    portions: (name) => `${name}，两个人的份量：`,
    leftLine: (who, gain, n) => `${who} ${gain ? "还要吃" : "还能吃"} ${n} 大卡`,
    logged: (meal, lines) => `两个人的${meal}都记上了。${lines.join("，")}。`,
    fav: "收藏了，以后会多推荐这道。",
    noPlan: "plan not found",
  },
});

async function loadMessage(id: number, userId: number) {
  const db = await getDb();
  const r = await db.select().from(schema.messages).where(and(eq(schema.messages.id, id), eq(schema.messages.userId, userId))).limit(1);
  if (!r[0]?.card) throw new ActionError(t(s, await getLang()).notFound);
  return r[0];
}

/** A plate's foods as logged items, exactly as they will be written (and so counted). */
export function plateLogItems(items: { food: string; grams: number }[]): LoggedItem[] {
  return items.map((i) => {
    const f = FOOD_BY_ID[i.food];
    const k = i.grams / 100;
    // The name is stored in Chinese and shown in the reader's language.
    return { foodId: i.food, name: f?.zh ?? i.food, grams: i.grams, kcal: Math.round((f?.kcal ?? 0) * k), protein: +((f?.protein ?? 0) * k).toFixed(1), carbs: +((f?.carbs ?? 0) * k).toFixed(1), fat: +((f?.fat ?? 0) * k).toFixed(1), basis: "db" };
  });
}

/** Log each plate on a portion card for its person, as this meal. Returns the new log ids. */
async function logPlates(c: PortionCard, people: User[]): Promise<number[]> {
  const r = RECIPE_BY_ID[c.recipeId];
  const ids: number[] = [];
  for (const p of c.plateItems) {
    const u = people.find((x) => x.id === p.userId);
    if (!u) continue;
    const items = plateLogItems(p.items);
    // The title is stored in Chinese like every other log; logTitle() shows it from the recipe id.
    const row = await addFoodLog(u, { items, title: r?.name ?? c.name, source: "recipe", meal: c.meal ?? "dinner", recipeId: c.recipeId });
    ids.push(row.id);
  }
  return ids;
}

/** A dinner's plates as logged (or as they would be), for the activity log. */
const platesOf = (c: PortionCard) => c.plateItems.map((p) => {
  const items = plateLogItems(p.items);
  return { userId: p.userId, kcal: Math.round(items.reduce((a, i) => a + i.kcal, 0)), protein: Math.round(items.reduce((a, i) => a + i.protein, 0)) };
});

async function mealRow(logId: number) {
  const db = await getDb();
  return (await db.select().from(schema.foodLogs).where(eq(schema.foodLogs.id, logId)).limit(1))[0] ?? null;
}

/**
 * Run a card action. Returns the updated card and any new assistant messages.
 * `me` owns the card's message; `by` is who pressed the button, when that is someone else
 * (Undo from the activity log on the other person's card). Each action that changes data writes an event.
 */
export async function runAction(me: User, messageId: number, a: Action, by: User = me) {
  const msg = await loadMessage(messageId, me.id);
  const card = msg.card as unknown as Card;
  const h = await household(me);
  const w = t(s, h.lang);
  const db = await getDb();
  let next: Card = card;
  let added: Awaited<ReturnType<typeof say>> = [];
  const actor = personActor(by);
  const events: Omit<NewEvent, "actor">[] = [];

  switch (a.type) {
    case "food.undo":
    case "food.restore": {
      const c = card as FoodLogCard;
      const deletedAt = a.type === "food.undo" ? new Date() : null;
      await db.update(schema.foodLogs).set({ deletedAt })
        .where(and(eq(schema.foodLogs.id, c.logId), eq(schema.foodLogs.userId, c.person.userId)));
      let partnerLog = c.partnerLog ?? null;
      if (partnerLog && c.partner) {
        await db.update(schema.foodLogs).set({ deletedAt })
          .where(and(eq(schema.foodLogs.id, partnerLog.logId), eq(schema.foodLogs.userId, c.partner.userId)));
        const p = h.both.find((u) => u.id === c.partner!.userId);
        if (p) partnerLog = { ...partnerLog, remaining: (await dayStatus(p)).remaining };
      }
      const s = await dayStatus(h.both.find((u) => u.id === c.person.userId) ?? me);
      next = { ...c, status: a.type === "food.undo" ? "undone" : "saved", remaining: s.remaining, partnerLog };
      const row = await mealRow(c.logId);
      const snap = row ? mealSnapshot(row) : { logId: c.logId, userId: c.person.userId, kcal: c.kcal };
      if (a.type === "food.undo") {
        const [undoOf] = await markUndone("meal", c.logId, ["food.log"]);
        events.push({ action: "food.undo", objectType: "meal", objectId: c.logId, before: snap, undoOf });
      } else {
        await markRedone("meal", c.logId, ["food.log"]);
        events.push({ action: "food.restore", objectType: "meal", objectId: c.logId, after: snap });
      }
      break;
    }
    case "food.share": {
      const c = card as FoodLogCard;
      if (c.status === "undone") throw new ActionError(w.undone);
      if (!["solo", "couple", "group"].includes(a.mode)) throw new ActionError(w.badShare);
      const who = h.both.find((u) => u.id === c.person.userId) ?? me;
      const other = h.both.find((u) => u.id !== who.id) ?? null;
      const n = a.mode === "couple" ? 2 : a.mode === "solo" ? 1 : Math.min(MAX_PEOPLE, Math.max(2, Math.round(a.n ?? c.share?.n ?? 3)));
      const share: MealShare = { mode: a.mode, n, withPartner: a.mode === "couple" || (a.mode === "group" && Boolean(a.withPartner)) };
      next = await applyShare(c, share, who, other, h.lang);
      const row = await mealRow(c.logId);
      events.push({
        action: "food.share", objectType: "meal", objectId: c.logId,
        before: { share: c.share?.mode ?? "solo", n: c.share?.n ?? 1, kcal: c.kcal, title: row?.title ?? c.title, items: row ? mealSnapshot(row).items : [], recipeId: row?.recipeId ?? null },
        after: { share: share.mode, n: share.n, kcal: (next as FoodLogCard).kcal, userId: who.id, partner: (next as FoodLogCard).partnerLog && other ? { userId: other.id, kcal: (next as FoodLogCard).partnerLog!.kcal } : null },
      });
      break;
    }
    case "food.reassign": {
      const c = card as FoodLogCard;
      if (c.partnerLog) throw new ActionError(w.bothLogged);
      const to = h.both.find((u) => u.id !== c.person.userId);
      if (!to) throw new ActionError(w.noPartner);
      await db.update(schema.foodLogs).set({ userId: to.id }).where(eq(schema.foodLogs.id, c.logId));
      const s = await dayStatus(to);
      const from = h.both.find((u) => u.id === c.person.userId)!;
      next = { ...c, person: ref(to), partner: ref(from), remaining: s.remaining };
      const row = await mealRow(c.logId);
      events.push({ action: "food.reassign", objectType: "meal", objectId: c.logId, before: { userId: from.id }, after: row ? mealSnapshot(row) : { userId: to.id, kcal: c.kcal } });
      break;
    }
    case "recipes.more":
    case "recipes.filter": {
      const c = card as RecipeOptionsCard;
      const equipment = a.type === "recipes.filter" && "equipment" in a ? a.equipment ?? null : c.equipment;
      const tag = a.type === "recipes.filter" && "tag" in a ? a.tag ?? null : c.tag;
      const fresh = a.type === "recipes.filter";
      let upd = await recipeOptions(h, { equipment, tag, skip: fresh ? [] : c.shown, tonight: c.tonight, meal: c.meal });
      // Ran out: start over rather than show nothing.
      if (upd.options.length === 0 && !fresh) upd = await recipeOptions(h, { equipment, tag, skip: [], tonight: c.tonight, meal: c.meal });
      next = upd;
      break;
    }
    case "recipes.pick":
    case "plan.pick": {
      const opt = card.type === "recipe_options" ? (card as RecipeOptionsCard) : null;
      const meal = opt?.meal ?? (a.type === "plan.pick" && a.meal && ["breakfast", "lunch", "dinner"].includes(a.meal) ? a.meal : undefined);
      const pc = await portionCard(h, a.recipeId, { tonight: opt ? opt.tonight : true, meal });
      if (!pc) throw new ActionError(w.noRecipe);
      if (card.type === "recipe_options") next = { ...(card as RecipeOptionsCard), picked: a.recipeId };
      added = await say(me.id, [{ text: w.portions(pc.name), card: pc }]);
      break;
    }
    case "portion.lunches":
    case "portion.salmon": {
      const c = card as PortionCard;
      const upd = await portionCard(h, c.recipeId, {
        tonight: c.tonight,
        extraLunches: a.type === "portion.lunches" ? a.on : c.extraLunches,
        salmonOn: a.type === "portion.salmon" ? a.on : Boolean(c.salmon?.on),
        status: c.status, cookedId: c.cookedId, meal: c.meal ?? "dinner",
      });
      if (!upd) throw new ActionError(w.noRecipe);
      next = upd;
      break;
    }
    case "portion.cook": {
      const c = card as PortionCard;
      if (c.status !== "planned") throw new ActionError(w.already);
      const r = RECIPE_BY_ID[c.recipeId];
      const today = localDay();
      const [row] = await db.insert(schema.cooked).values({
        recipeId: c.recipeId, day: today, split: c.plateItems,
        leftoverServings: c.extraLunches ? 2 : 0,
        leftoverUntil: c.extraLunches ? addDays(today, Math.min(3, r?.keepsDays ?? 2)) : null,
      }).returning();
      next = a.log
        ? { ...c, status: "logged", cookedId: row.id, logIds: await logPlates(c, h.both) }
        : { ...c, status: "cooking", cookedId: row.id };
      events.push({
        action: "portion.cook", objectType: "dinner", objectId: row.id, reversible: true,
        after: { recipeId: c.recipeId, meal: c.meal ?? "dinner", messageId: msg.id, ownerId: me.id, logged: Boolean(a.log), plates: platesOf(c) },
      });
      break;
    }
    case "portion.undo": {
      // Reverse cook and log: the food logs go (soft delete, like food.undo), and so does the cooked row,
      // which also takes back any leftovers and the "cooked in the last 7 days" mark.
      const c = card as PortionCard;
      if (c.status === "planned") throw new ActionError(w.undone);
      if (c.logIds?.length) await db.update(schema.foodLogs).set({ deletedAt: new Date() }).where(inArray(schema.foodLogs.id, c.logIds));
      if (c.cookedId) await db.delete(schema.cooked).where(eq(schema.cooked.id, c.cookedId));
      next = { ...c, status: "planned", cookedId: null, logIds: [] };
      const [undoOf] = c.cookedId ? await markUndone("dinner", c.cookedId) : [];
      events.push({
        action: "portion.undo", objectType: "dinner", objectId: c.cookedId ?? 0, undoOf,
        before: { recipeId: c.recipeId, meal: c.meal ?? "dinner", logged: c.status === "logged", plates: platesOf(c) },
      });
      break;
    }
    case "portion.log": {
      const c = card as PortionCard;
      if (c.status === "logged") throw new ActionError(w.already);
      const logIds = await logPlates(c, h.both);
      if (!c.cookedId) {
        const [row] = await db.insert(schema.cooked).values({ recipeId: c.recipeId, day: localDay(), split: c.plateItems }).returning();
        next = { ...c, status: "logged", cookedId: row.id, logIds };
      } else next = { ...c, status: "logged", logIds };
      const lines = [];
      for (const u of h.both) {
        const st = await dayStatus(u);
        lines.push(w.leftLine(u.initial, u.goal === "gain", Math.max(0, st.remaining)));
      }
      added = await say(me.id, [{ text: w.logged(slotLabel(c.meal ?? "dinner", h.lang), lines) }]);
      events.push({
        action: "portion.log", objectType: "dinner", objectId: (next as PortionCard).cookedId!, reversible: true,
        after: { recipeId: c.recipeId, meal: c.meal ?? "dinner", messageId: msg.id, ownerId: me.id, logged: true, plates: platesOf(c) },
      });
      break;
    }
    case "recipes.fav": {
      const [fav] = await db.insert(schema.favourites).values({ recipeId: a.recipeId }).onConflictDoNothing().returning();
      added = await say(me.id, [{ text: w.fav }]);
      if (fav) events.push({ action: "recipes.fav", objectType: "recipe", objectId: a.recipeId, reversible: true, after: { recipeId: a.recipeId } });
      break;
    }
    case "shopping.check": {
      // Toggle on the stored (Chinese) list, then show it in this language.
      const c = card as ShoppingCard;
      const [plan] = await db.select().from(schema.mealPlans).where(eq(schema.mealPlans.id, c.planId)).limit(1);
      if (!plan) throw new ActionError(w.noPlan);
      const items = plan.shopping.map((i) => (i.key === a.key ? { ...i, checked: !i.checked } : i));
      await db.update(schema.mealPlans).set({ shopping: items }).where(eq(schema.mealPlans.id, c.planId));
      next = { ...shoppingCard({ ...plan, shopping: items }, h.lang, c.title) };
      const it = plan.shopping.find((i) => i.key === a.key);
      // Ticking an item off while shopping is cheap and reversible: act, then offer undo.
      if (it) events.push({ action: "shopping.check", objectType: "shopping", objectId: `${plan.id}:${a.key}`, reversible: true, before: { checked: it.checked }, after: { checked: !it.checked, planId: plan.id, key: a.key, name: it.name } });
      break;
    }
    case "proposal.apply":
    case "proposal.dismiss":
    case "proposal.undo": {
      // These write their own events (see src/lib/proposals.ts).
      const c = card as ProposalCard;
      try {
        if (a.type === "proposal.apply") {
          const r = await applyProposal(c.proposalId, by);
          if (r.replies.length) added = await say(me.id, r.replies);
        } else if (a.type === "proposal.dismiss") await dismissProposal(c.proposalId, by);
        else {
          const p = await proposalById(c.proposalId);
          if (!p?.eventId) throw new ActionError(w.undone);
          await undoApplied(p.eventId, by);
        }
      } catch (e) {
        if (e instanceof ProposalError) throw new ActionError(e.message);
        throw e;
      }
      const p = await proposalById(c.proposalId);
      next = { ...c, view: p ? await viewProposal(p, c.lang) : c.view };
      break;
    }
    case "workout.set":
    case "workout.edit":
    case "workout.finish":
    case "workout.skip": {
      const c = card as WorkoutCard;
      const map = { "workout.set": "set", "workout.edit": "edit", "workout.finish": "finish", "workout.skip": "skip" } as const;
      const before = await db.select({ id: schema.messages.id }).from(schema.messages).where(eq(schema.messages.userId, me.id)).orderBy(desc(schema.messages.id)).limit(1);
      try {
        await sessionAction(me, c.workoutId, { ...a, type: map[a.type] } as SessionAction, h.lang);
      } catch (e) {
        if (e instanceof WorkoutError) throw new ActionError(e.message);
        throw e;
      }
      const row = (await db.select().from(schema.workouts).where(eq(schema.workouts.id, c.workoutId)).limit(1))[0];
      next = workoutCard(row, me, c.readiness, h.lang);
      if (a.type === "workout.finish" || a.type === "workout.skip") {
        events.push({ action: a.type, objectType: "workout", objectId: row.id, after: { userId: me.id, templateId: row.templateId, title: row.title, status: row.status } });
      }
      // The finish message was already saved by the session; hand it to the chat.
      added = (await db.select().from(schema.messages).where(and(eq(schema.messages.userId, me.id), gt(schema.messages.id, before[0]?.id ?? 0))).orderBy(schema.messages.id)) as typeof added;
      break;
    }
  }
  const updated = await updateCard(msg.id, me.id, next as never);
  for (const e of events) await record({ ...e, actor });
  return { card: updated?.card ?? next, added };
}
