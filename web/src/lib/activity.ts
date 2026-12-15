import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { User } from "./auth";
import type { LoggedItem } from "./db/schema";
import { household, type Household } from "./agent/common";
import { ActionError, runAction } from "./agent/actions";
import { actorPerson, eventById, latestEvents, markEventUndone, markUndone, personActor, record, type EventRow } from "./events";
import { openProposals, proposalById, undoApplied, viewProposal } from "./proposals";
import { setMealItems, syncMealCards } from "./meals";
import { itemName, logTitle } from "./i18n/food";
import { recipeName } from "./recipes/en";
import { FOOD_BY_ID } from "./nutrition/foods";
import { itemsEst, type Est2 } from "./sources";
import { dict, t, type Lang } from "./i18n";
import { gramsText, kcalText, mealLabel } from "./i18n/words";
import { addDays, fmtDay, localClock, localDay } from "./time";

/**
 * The activity log page: every action, newest first, as a sentence in plain words, with who or
 * what did it, the object, the change, and Undo where the change can be taken back.
 */
const s = dict({
  en: {
    rule: "A fixed rule",
    ruleShort: "Rule",
    model: "Gemini",
    modelShort: "Model",
    someone: "Someone",
    today: "Today", yesterday: "Yesterday",
    objects: { meal: "Meal", dinner: "Dinner", plan: "Plan", targets: "Targets", shopping: "Shopping list", recipe: "Recipe", workout: "Workout", proposal: "Proposal" } as Record<string, string>,
    both: (a: string, b: string) => `${a} and ${b}`,
    readPhoto: (title: string, kcal: string, who: string) => `Gemini read a photo as ${title}, about ${kcal}, for ${who}`,
    readText: (actor: string, said: string, title: string, kcal: string, who: string) => `${actor} read "${said}" as ${title}, about ${kcal}, for ${who}`,
    logged: (actor: string, title: string, kcal: string, who: string | null) => `${actor} logged ${title}, about ${kcal}${who ? `, for ${who}` : ""}`,
    tookBack: (actor: string, what: string) => `${actor} took back ${what}`,
    putBack: (actor: string, what: string) => `${actor} put back ${what}`,
    splitBoth: (actor: string, what: string) => `${actor} split ${what} between both`,
    splitN: (actor: string, what: string, n: number) => `${actor} shared ${what} among ${n} people`,
    solo: (actor: string, what: string, who: string) => `${actor} kept ${what} for ${who} only`,
    moved: (actor: string, what: string, from: string, to: string) => `${actor} moved ${what} from ${from} to ${to}`,
    corrected: (actor: string, meal: string, from: string, to: string) => `${actor} corrected ${meal}: ${from} → ${to}`,
    cooked: (actor: string, recipe: string) => `${actor} cooked ${recipe} for both`,
    started: (actor: string, recipe: string) => `${actor} started cooking ${recipe}`,
    loggedBoth: (actor: string, recipe: string) => `${actor} logged ${recipe} for both`,
    uncooked: (actor: string, recipe: string, logged: boolean) => logged ? `${actor} took back ${recipe}: both plates removed` : `${actor} stopped cooking ${recipe}`,
    fav: (actor: string, recipe: string) => `${actor} saved ${recipe} as a favourite`,
    ticked: (actor: string, item: string, on: boolean) => on ? `${actor} ticked off ${item}` : `${actor} put ${item} back on the list`,
    finished: (actor: string, title: string) => `${actor} finished ${title}`,
    skipped: (actor: string, title: string) => `${actor} skipped ${title}`,
    proposed: (actor: string, title: string) => `${actor} proposed: ${title}`,
    applied: (actor: string, title: string) => `${actor} applied: ${title}`,
    notNow: (actor: string, title: string) => `${actor} said not now to: ${title}`,
    unapplied: (actor: string, title: string) => `${actor} took back: ${title}`,
    undid: (actor: string, what: string) => `${actor} took back: ${what}`,
    setTargets: (actor: string, who: string, kcal: string, protein: string) => `${actor} set ${who}'s targets for this week: ${kcal} and ${protein} protein a day`,
    plates: (parts: string[]) => `${parts.join(", ")} logged as dinner`,
    plate: (who: string, kcal: string) => `${who} ${kcal}`,
    platesGone: (parts: string[]) => `${parts.join(", ")} removed`,
    mealChange: (a: string, b: string, pa: number, pb: number) => `Meal ${a} → ${b}, protein ${pa} → ${pb} g`,
    shareChange: (who: string, a: string, b: string) => `${who}: ${a} → ${b}`,
    kcalGone: (who: string, kcal: string) => `${who}: −${kcal}`,
    kcalBack: (who: string, kcal: string) => `${who}: +${kcal}`,
    perDay: (who: string, a: string, b: string) => `${who}: ${a} → ${b} a day`,
    items: (a: number, b: number) => `${a} → ${b} items on the list`,
    newPlan: (from: string, n: number) => `New plan from ${from}, ${n} days`,
    planBack: "The plan before it is back",
    targetsKind: "targets", shoppingKind: "the shopping list", planKind: "the plan",
    earlier: "an earlier change",
    item: (name: string, grams: string) => `${name} ${grams}`,
  },
  zh: {
    rule: "固定规则",
    ruleShort: "规则",
    model: "Gemini",
    modelShort: "模型",
    someone: "有人",
    today: "今天", yesterday: "昨天",
    objects: { meal: "饮食", dinner: "晚饭", plan: "计划", targets: "目标", shopping: "购物清单", recipe: "菜谱", workout: "训练", proposal: "提议" },
    both: (a, b) => `${a}和${b}`,
    readPhoto: (title, kcal, who) => `Gemini 把照片认成了${title}，约 ${kcal}，记给 ${who}`,
    readText: (actor, said, title, kcal, who) => `${actor}把「${said}」认成了${title}，约 ${kcal}，记给 ${who}`,
    logged: (actor, title, kcal, who) => `${actor}记了${title}，约 ${kcal}${who ? `，记给 ${who}` : ""}`,
    tookBack: (actor, what) => `${actor}撤销了${what}`,
    putBack: (actor, what) => `${actor}恢复了${what}`,
    splitBoth: (actor, what) => `${actor}把${what}改成两个人分`,
    splitN: (actor, what, n) => `${actor}把${what}改成 ${n} 个人分`,
    solo: (actor, what, who) => `${actor}把${what}改成只记给 ${who}`,
    moved: (actor, what, from, to) => `${actor}把${what}从 ${from} 改记给 ${to}`,
    corrected: (actor, meal, from, to) => `${actor}更正了${meal}：${from} → ${to}`,
    cooked: (actor, recipe) => `${actor}给两个人做了${recipe}`,
    started: (actor, recipe) => `${actor}开始做${recipe}`,
    loggedBoth: (actor, recipe) => `${actor}给两个人记了${recipe}`,
    uncooked: (actor, recipe, logged) => logged ? `${actor}撤销了${recipe}：两份都删掉了` : `${actor}不做${recipe}了`,
    fav: (actor, recipe) => `${actor}收藏了${recipe}`,
    ticked: (actor, item, on) => on ? `${actor}买到了${item}` : `${actor}把${item}放回清单`,
    finished: (actor, title) => `${actor}练完了${title}`,
    skipped: (actor, title) => `${actor}跳过了${title}`,
    proposed: (actor, title) => `${actor}提议：${title}`,
    applied: (actor, title) => `${actor}应用了：${title}`,
    notNow: (actor, title) => `${actor}暂不采纳：${title}`,
    unapplied: (actor, title) => `${actor}撤回了：${title}`,
    undid: (actor, what) => `${actor}撤回了：${what}`,
    setTargets: (actor, who, kcal, protein) => `${actor}定了 ${who} 这周的目标：每天 ${kcal}，蛋白质 ${protein}`,
    plates: (parts) => `${parts.join("，")}，记为晚饭`,
    plate: (who, kcal) => `${who} ${kcal}`,
    platesGone: (parts) => `${parts.join("，")}，已删掉`,
    mealChange: (a, b, pa, pb) => `这一餐 ${a} → ${b}，蛋白质 ${pa} → ${pb} 克`,
    shareChange: (who, a, b) => `${who}：${a} → ${b}`,
    kcalGone: (who, kcal) => `${who}：−${kcal}`,
    kcalBack: (who, kcal) => `${who}：+${kcal}`,
    perDay: (who, a, b) => `${who}：每天 ${a} → ${b}`,
    items: (a, b) => `清单 ${a} → ${b} 样`,
    newPlan: (from, n) => `从${from}起的新计划，${n} 天`,
    planBack: "之前的计划恢复了",
    targetsKind: "目标", shoppingKind: "购物清单", planKind: "计划",
    earlier: "之前的一个改动",
    item: (name, grams) => `${name} ${grams}`,
  },
});

type Snap = { logId?: number; userId?: number; title?: string; recipeId?: string | null; items?: LoggedItem[]; kcal?: number; protein?: number; source?: string; said?: string | null; index?: number };

export type ActivityRow = {
  id: number; at: string; when: string;
  /** The same moment in two parts, for a log grouped by day: "Today" and "12:41". */
  day: string; time: string;
  actor: { kind: "person" | "rule" | "model"; name: string; userId?: number; initial?: string; color?: "him" | "her" };
  object: string; objectType: string;
  text: string; change: string | null;
  /** For meals: calories and protein with source and rough range. */
  est: Est2 | null;
  /** A meal the Why panel can open. */
  mealId: number | null;
  reversible: boolean; undone: boolean; isUndo: boolean;
};

function whenParts(at: Date, lang: Lang): { day: string; time: string } {
  const w = t(s, lang);
  const day = localDay(at);
  const c = localClock(at);
  const today = localDay();
  return {
    day: day === today ? w.today : day === addDays(today, -1) ? w.yesterday : fmtDay(day, lang),
    time: `${String(c.hh).padStart(2, "0")}:${String(c.mm).padStart(2, "0")}`,
  };
}

/** Lower-case a food title inside an English sentence ("as chicken rice"); recipe names keep their capital. */
const inSentence = (x: string, lang: Lang, recipe: boolean) => (lang === "en" && !recipe ? x.charAt(0).toLowerCase() + x.slice(1) : x);

function mealTitle(m: Snap, lang: Lang) {
  const title = logTitle({ title: m.title ?? "", items: m.items ?? [], recipeId: m.recipeId ?? null }, lang);
  return inSentence(title, lang, Boolean(m.recipeId && recipeName(m.recipeId, lang)));
}

/** One event as a row of the log, in this language. */
async function rowOf(e: EventRow, h: Household, lang: Lang, byId: Map<number, EventRow>): Promise<ActivityRow> {
  const w = t(s, lang);
  const name = (id?: number | null) => h.both.find((u) => u.id === id)?.name ?? w.someone;
  const pid = actorPerson(e.actor);
  const pu = pid ? h.both.find((u) => u.id === pid) : null;
  const actor: ActivityRow["actor"] = pu
    ? { kind: "person", name: pu.name, userId: pu.id, initial: pu.initial, color: pu.color as "him" | "her" }
    : e.actor === "model" ? { kind: "model", name: w.model } : { kind: "rule", name: w.rule };
  const A = actor.name;
  const k = (n: number) => kcalText(n, lang);
  const b = (e.before ?? {}) as Snap & Record<string, unknown>;
  const a = (e.after ?? {}) as Snap & Record<string, unknown>;
  const recipe = (id: unknown) => recipeName(String(id), lang) ?? String(id);
  let text = "";
  let change: string | null = null;
  let est: Est2 | null = null;
  let mealId: number | null = null;
  const plates = (ps: unknown) => ((ps ?? []) as { userId: number; kcal: number }[]).map((p) => w.plate(name(p.userId), k(p.kcal)));

  switch (e.action) {
    case "food.log": {
      const partner = a.partner as { userId: number; kcal: number } | null;
      const who = partner ? w.both(name(a.userId), name(partner.userId)) : name(a.userId);
      const title = mealTitle(a, lang);
      if (e.actor === "model" && a.photo) text = w.readPhoto(title, k(a.kcal ?? 0), who);
      else if ((e.actor === "model" || e.actor === "rule") && a.said) text = w.readText(A, a.said, title, k(a.kcal ?? 0), who);
      else text = w.logged(A, title, k(a.kcal ?? 0), pu && pu.id === a.userId && !partner ? null : who);
      est = a.items ? itemsEst(a.items, a.source ?? "text") : null;
      mealId = a.logId ?? null;
      break;
    }
    case "food.undo":
    case "food.restore": {
      const m = e.action === "food.undo" ? b : a;
      text = (e.action === "food.undo" ? w.tookBack : w.putBack)(A, mealTitle(m, lang));
      change = (e.action === "food.undo" ? w.kcalGone : w.kcalBack)(name(m.userId), k(m.kcal ?? 0));
      mealId = m.logId ?? null;
      break;
    }
    case "food.share": {
      const title = mealTitle(b, lang);
      text = a.share === "couple" ? w.splitBoth(A, title) : a.share === "group" ? w.splitN(A, title, Number(a.n)) : w.solo(A, title, name(a.userId));
      change = w.shareChange(name(a.userId), k(Number(b.kcal)), k(Number(a.kcal)));
      mealId = Number(e.objectId);
      break;
    }
    case "food.reassign":
      text = w.moved(A, mealTitle(a, lang), name(b.userId), name(a.userId));
      mealId = Number(e.objectId);
      break;
    case "food.correct": {
      const i = Number(a.index ?? 0);
      const bi = b.items?.[i], ai = a.items?.[i];
      const desc = (x?: LoggedItem) => (x ? w.item(itemName(x, lang), gramsText(x.grams, lang)) : "");
      // Same food, other grams: "cooked rice 360 g → 280 g". Another food: both in full.
      const same = bi && ai && bi.foodId === ai.foodId;
      const meal = a.meal ? mealLabel(String(a.meal), lang) : mealTitle(a, lang);
      text = w.corrected(A, lang === "en" ? meal.toLowerCase() : meal, desc(bi), same ? gramsText(ai.grams, lang) : desc(ai));
      change = w.mealChange(k(b.kcal ?? 0), k(a.kcal ?? 0), b.protein ?? 0, a.protein ?? 0);
      est = a.items ? itemsEst(a.items, a.source ?? "text") : null;
      mealId = Number(e.objectId);
      break;
    }
    case "portion.cook":
      text = a.logged ? w.cooked(A, recipe(a.recipeId)) : w.started(A, recipe(a.recipeId));
      if (a.logged) change = w.plates(plates(a.plates));
      break;
    case "portion.log":
      text = w.loggedBoth(A, recipe(a.recipeId));
      change = w.plates(plates(a.plates));
      break;
    case "portion.undo":
      text = w.uncooked(A, recipe(b.recipeId), Boolean(b.logged));
      if (b.logged) change = w.platesGone(plates(b.plates));
      break;
    case "recipes.fav":
      text = w.fav(A, recipe(a.recipeId));
      break;
    case "shopping.check": {
      const f = FOOD_BY_ID[String(a.key ?? "").split(":")[0]];
      text = w.ticked(A, f ? (lang === "en" ? f.en : f.zh) : String(a.name ?? ""), Boolean(a.checked));
      break;
    }
    case "workout.finish":
    case "workout.skip":
      text = (e.action === "workout.finish" ? w.finished : w.skipped)(A, String(a.title ?? ""));
      break;
    case "targets.set":
      text = w.setTargets(A, name(a.userId), k(Number(a.kcal)), gramsText(Number(a.protein), lang));
      break;
    case "proposal.create":
    case "proposal.dismiss":
    case "proposal.apply":
    case "proposal.undo": {
      const pidNum = e.action === "proposal.create" || e.action === "proposal.dismiss" ? Number(e.objectId) : Number((e.action === "proposal.apply" ? b : a).proposalId);
      const p = await proposalById(pidNum);
      const title = p ? (await viewProposal(p, lang, h.both)).title : "";
      const sub = e.action === "proposal.create" ? w.proposed : e.action === "proposal.dismiss" ? w.notNow : e.action === "proposal.apply" ? w.applied : w.unapplied;
      text = sub(A, inSentence(title, lang, false));
      if (e.action === "proposal.apply" || e.action === "proposal.undo") {
        const [x, y] = e.action === "proposal.apply" ? [b, a] : [a, b];
        if (e.objectType === "targets") change = w.perDay(name(Number(y.userId)), k(Number(x.kcal)), k(Number(y.kcal)));
        else if (e.objectType === "shopping") change = w.items(Number(x.count), Number(y.count));
        else if (e.objectType === "plan") change = e.action === "proposal.apply" ? w.newPlan(fmtDay(String(a.startDay), lang), Number(a.days)) : w.planBack;
      }
      break;
    }
    case "undo": {
      const orig = e.undoOf ? byId.get(e.undoOf) ?? await eventById(e.undoOf) : null;
      const inner = orig ? await rowOf(orig, h, lang, byId) : null;
      text = w.undid(A, inner ? inSentence(inner.text, lang, false) : w.earlier);
      change = inner?.change ?? null;
      mealId = inner?.mealId ?? null;
      break;
    }
    default:
      text = `${A}: ${e.action}`;
  }
  const when = whenParts(e.at, lang);
  return {
    id: e.id, at: e.at.toISOString(), when: `${when.day} ${when.time}`, day: when.day, time: when.time, actor,
    object: w.objects[e.objectType] ?? e.objectType, objectType: e.objectType,
    text, change, est, mealId,
    reversible: e.reversible, undone: Boolean(e.undoneAt), isUndo: e.undoOf != null,
  };
}

/** One meal's rows, oldest first, for the Why panel's "On the record". */
export async function mealRows(me: User, logId: number, lang: Lang): Promise<ActivityRow[]> {
  const h = await household(me, lang);
  const db = await getDb();
  const rows = await db.select().from(schema.events)
    .where(and(eq(schema.events.objectType, "meal"), eq(schema.events.objectId, String(logId)))).orderBy(schema.events.id);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: ActivityRow[] = [];
  for (const e of rows) out.push(await rowOf(e, h, lang, byId));
  return out;
}

/** The activity page: changes waiting for a yes, then every action, newest first. */
export async function activityFor(me: User, lang?: Lang) {
  const h = await household(me, lang);
  const rows = await latestEvents(150);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: ActivityRow[] = [];
  for (const e of rows) out.push(await rowOf(e, h, h.lang, byId));
  const proposals = [];
  for (const p of await openProposals()) proposals.push(await viewProposal(p, h.lang, h.both));
  return { proposals, rows: out };
}

export type Activity = Awaited<ReturnType<typeof activityFor>>;

/** Undo from the log. The undo writes its own event, which points back at the row it undid. */
export async function undoEvent(me: User, id: number) {
  const h = await household(me);
  const e = await eventById(id);
  const stale = h.lang === "en" ? "That can't be undone any more." : "这条已经不能撤销了。";
  if (!e || !e.reversible || e.undoneAt) throw new ActionError(stale);
  const db = await getDb();
  const a = (e.after ?? {}) as Snap & Record<string, unknown>;
  const b = (e.before ?? {}) as Snap & Record<string, unknown>;
  switch (e.action) {
    case "food.log": {
      const partner = a.partner as { logId: number } | null;
      const ids = [Number(a.logId), ...(partner ? [partner.logId] : [])];
      await db.update(schema.foodLogs).set({ deletedAt: new Date() }).where(inArray(schema.foodLogs.id, ids));
      for (const x of ids) await syncMealCards(x);
      const [undoOf] = await markUndone("meal", e.objectId, ["food.log"]);
      await record({ actor: personActor(me), action: "food.undo", objectType: "meal", objectId: e.objectId, before: a, undoOf: undoOf ?? e.id });
      break;
    }
    case "portion.cook":
    case "portion.log": {
      // The card's own Undo: takes back the plates and the cooked dinner, and writes "portion.undo".
      const owner = h.both.find((u) => u.id === Number(a.ownerId));
      if (!owner || !a.messageId) throw new ActionError(stale);
      await runAction(owner, Number(a.messageId), { type: "portion.undo" }, me);
      break;
    }
    case "food.correct":
      await setMealItems(Number(e.objectId), b.items ?? []);
      await markEventUndone(e.id);
      await record({ actor: personActor(me), action: "undo", objectType: e.objectType, objectId: e.objectId, before: a, after: b, undoOf: e.id });
      break;
    case "recipes.fav":
      await db.delete(schema.favourites).where(eq(schema.favourites.recipeId, String(a.recipeId)));
      await markEventUndone(e.id);
      await record({ actor: personActor(me), action: "undo", objectType: e.objectType, objectId: e.objectId, before: a, undoOf: e.id });
      break;
    case "shopping.check": {
      const [plan] = await db.select().from(schema.mealPlans).where(eq(schema.mealPlans.id, Number(a.planId))).limit(1);
      if (plan) await db.update(schema.mealPlans).set({ shopping: plan.shopping.map((i) => (i.key === a.key ? { ...i, checked: Boolean(b.checked) } : i)) }).where(eq(schema.mealPlans.id, plan.id));
      await markEventUndone(e.id);
      await record({ actor: personActor(me), action: "undo", objectType: e.objectType, objectId: e.objectId, before: a, after: b, undoOf: e.id });
      break;
    }
    case "proposal.apply":
      await undoApplied(e.id, me);
      break;
    default:
      throw new ActionError(stale);
  }
  return activityFor(me, h.lang);
}
