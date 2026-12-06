import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import { getDb, schema } from "../db";
import type { User } from "../auth";
import { addFoodLog, dayStatus, updateCard } from "../service";
import { FOOD_BY_ID } from "../nutrition/foods";
import { RECIPE_BY_ID, SLOT_ZH, type Equipment, type Slot, type Tag } from "../recipes/data";
import { addDays, localDay } from "../time";
import type { LoggedItem } from "../db/schema";
import type { Card, FoodLogCard, PortionCard, RecipeOptionsCard, ShoppingCard, WorkoutCard } from "./cards";
import { household, ref, say } from "./common";
import { portionCard, recipeOptions } from "./dinner";
import { applyShare } from "./food";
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
  | { type: "portion.cook" } | { type: "portion.log" } | { type: "recipes.fav"; recipeId: string }
  | { type: "plan.pick"; recipeId: string; meal?: Slot }
  | { type: "shopping.check"; key: string }
  | { type: "workout.set"; ex: number; set: number; reps?: number; kg?: number }
  | { type: "workout.edit"; ex: number; set: number; reps?: number; kg?: number }
  | { type: "workout.finish" } | { type: "workout.skip" };

export class ActionError extends Error {}

async function loadMessage(id: number, userId: number) {
  const db = await getDb();
  const r = await db.select().from(schema.messages).where(and(eq(schema.messages.id, id), eq(schema.messages.userId, userId))).limit(1);
  if (!r[0]?.card) throw new ActionError("card not found");
  return r[0];
}

/** Run a card action. Returns the updated card and any new assistant messages. */
export async function runAction(me: User, messageId: number, a: Action) {
  const msg = await loadMessage(messageId, me.id);
  const card = msg.card as unknown as Card;
  const h = await household(me);
  const db = await getDb();
  let next: Card = card;
  let added: Awaited<ReturnType<typeof say>> = [];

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
      break;
    }
    case "food.share": {
      const c = card as FoodLogCard;
      if (c.status === "undone") throw new ActionError("已经撤销了");
      if (!["solo", "couple", "group"].includes(a.mode)) throw new ActionError("bad share");
      const who = h.both.find((u) => u.id === c.person.userId) ?? me;
      const other = h.both.find((u) => u.id !== who.id) ?? null;
      const n = a.mode === "couple" ? 2 : a.mode === "solo" ? 1 : Math.min(MAX_PEOPLE, Math.max(2, Math.round(a.n ?? c.share?.n ?? 3)));
      const share: MealShare = { mode: a.mode, n, withPartner: a.mode === "couple" || (a.mode === "group" && Boolean(a.withPartner)) };
      next = await applyShare(c, share, who, other);
      break;
    }
    case "food.reassign": {
      const c = card as FoodLogCard;
      if (c.partnerLog) throw new ActionError("两个人都记了，不用换");
      const to = h.both.find((u) => u.id !== c.person.userId);
      if (!to) throw new ActionError("no partner");
      await db.update(schema.foodLogs).set({ userId: to.id }).where(eq(schema.foodLogs.id, c.logId));
      const s = await dayStatus(to);
      const from = h.both.find((u) => u.id === c.person.userId)!;
      next = { ...c, person: ref(to), partner: ref(from), remaining: s.remaining };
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
      if (!pc) throw new ActionError("unknown recipe");
      if (card.type === "recipe_options") next = { ...(card as RecipeOptionsCard), picked: a.recipeId };
      added = await say(me.id, [{ text: `${pc.name}，两个人的份量：`, card: pc }]);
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
      if (!upd) throw new ActionError("unknown recipe");
      next = upd;
      break;
    }
    case "portion.cook": {
      const c = card as PortionCard;
      const r = RECIPE_BY_ID[c.recipeId];
      const today = localDay();
      const [row] = await db.insert(schema.cooked).values({
        recipeId: c.recipeId, day: today, split: c.plateItems,
        leftoverServings: c.extraLunches ? 2 : 0,
        leftoverUntil: c.extraLunches ? addDays(today, Math.min(3, r?.keepsDays ?? 2)) : null,
      }).returning();
      next = { ...c, status: "cooking", cookedId: row.id };
      break;
    }
    case "portion.log": {
      const c = card as PortionCard;
      for (const p of c.plateItems) {
        const u = h.both.find((x) => x.id === p.userId);
        if (!u) continue;
        const items: LoggedItem[] = p.items.map((i) => {
          const f = FOOD_BY_ID[i.food];
          const k = i.grams / 100;
          return { foodId: i.food, name: f?.zh ?? i.food, grams: i.grams, kcal: Math.round((f?.kcal ?? 0) * k), protein: +((f?.protein ?? 0) * k).toFixed(1), carbs: +((f?.carbs ?? 0) * k).toFixed(1), fat: +((f?.fat ?? 0) * k).toFixed(1), basis: "db" };
        });
        await addFoodLog(u, { items, title: c.name, source: "recipe", meal: c.meal ?? "dinner", recipeId: c.recipeId });
      }
      if (!c.cookedId) {
        const [row] = await db.insert(schema.cooked).values({ recipeId: c.recipeId, day: localDay(), split: c.plateItems }).returning();
        next = { ...c, status: "logged", cookedId: row.id };
      } else next = { ...c, status: "logged" };
      const lines = [];
      for (const u of h.both) {
        const s = await dayStatus(u);
        lines.push(`${u.initial} ${u.goal === "gain" ? "还要吃" : "还能吃"} ${Math.max(0, s.remaining)} 大卡`);
      }
      added = await say(me.id, [{ text: `两个人的${SLOT_ZH[c.meal ?? "dinner"]}都记上了。${lines.join("，")}。` }]);
      break;
    }
    case "recipes.fav": {
      await db.insert(schema.favourites).values({ recipeId: a.recipeId }).onConflictDoNothing();
      added = await say(me.id, [{ text: "收藏了，以后会多推荐这道。" }]);
      break;
    }
    case "shopping.check": {
      const c = card as ShoppingCard;
      const items = c.items.map((i) => (i.key === a.key ? { ...i, checked: !i.checked } : i));
      await db.update(schema.mealPlans).set({ shopping: items }).where(eq(schema.mealPlans.id, c.planId));
      next = { ...c, items };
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
        await sessionAction(me, c.workoutId, { ...a, type: map[a.type] } as SessionAction);
      } catch (e) {
        if (e instanceof WorkoutError) throw new ActionError(e.message);
        throw e;
      }
      const w = (await db.select().from(schema.workouts).where(eq(schema.workouts.id, c.workoutId)).limit(1))[0];
      next = workoutCard(w, me, c.readiness);
      // The finish message was already saved by the session; hand it to the chat.
      added = (await db.select().from(schema.messages).where(and(eq(schema.messages.userId, me.id), gt(schema.messages.id, before[0]?.id ?? 0))).orderBy(schema.messages.id)) as typeof added;
      break;
    }
  }
  const updated = await updateCard(msg.id, me.id, next as never);
  return { card: updated?.card ?? next, added };
}
