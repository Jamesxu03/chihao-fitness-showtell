import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { allUsers, type User } from "../auth";
import { activePlan, logsForDay } from "../service";
import { addDays, daysBetween, fmtDay, localClock, localDay, weekdayOf, WEEKDAY_ZH } from "../time";
import { household, say, type Reply } from "../agent/common";
import { plannedDinner, portionCard, recipeOptions, shoppingCard } from "../agent/dinner";
import { planProposalReplies, proposalCard, proposeTargets } from "../proposals";
import { recipeText } from "../recipes/en";
import { dict, t } from "../i18n";
import { summaryCard } from "../agent/progress";
import { sendPush } from "../push";
import { dueReminders, mealPrompt, streakRiskPrompt, type Due } from "./due";
import { activeDays, streakFor } from "../streak";

const THAW_FOODS = new Set(["beef_short_ribs", "beef_mince_5", "beef_mince_15", "beef_sirloin", "beef_rump_strips", "beef_braising", "beef_meatballs", "chicken_breast", "chicken_thigh", "turkey_mince"]);

async function facts(u: User, now: Date) {
  const db = await getDb();
  const day = localDay(now);
  const clock = localClock(now);
  const today = await logsForDay(u.id, day);
  const yesterday = await logsForDay(u.id, addDays(day, -1));
  const weighed = await db.select().from(schema.weights).where(and(eq(schema.weights.userId, u.id), eq(schema.weights.day, day))).limit(1);
  const cookedToday = await db.select().from(schema.cooked).where(eq(schema.cooked.day, day)).limit(1);
  const subs = await db.select().from(schema.pushSubs).where(eq(schema.pushSubs.userId, u.id)).limit(1);
  const tomorrow = await plannedDinner(addDays(day, 1));
  const streak = await streakFor(u, day);
  const recent = [...(await activeDays(u.id, addDays(day, -30)))].sort();
  const lastLit = recent.at(-1);
  return {
    streak: streak.count, litToday: streak.litToday,
    quietDays: lastLit ? daysBetween(lastLit, day) : Math.min(31, daysBetween(localDay(u.createdAt), day)),
    day, minutes: clock.minutes, settings: u.settings,
    mealsLogged: new Set(today.map((l) => l.meal)), logsToday: today.length, logsYesterday: yesterday.length,
    weighedToday: weighed.length > 0, dinnerSorted: cookedToday.length > 0,
    tomorrowNeedsThaw: Boolean(tomorrow && !tomorrow.leftover && tomorrow.recipe.ingredients.some((i) => THAW_FOODS.has(i.food))),
    accountAgeDays: daysBetween(localDay(u.createdAt), day), hasPush: subs.length > 0,
    tomorrow,
  };
}

const WEEKDAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Reminder texts. The cron has no cookie, so these follow the household's language (the default). */
const s = dict({
  en: {
    weekday: (day: string) => WEEKDAY_EN[weekdayOf(day)],
    leftoverTonight: (name: string) => `Tonight it's the extra ${name} from yesterday. Just heat it up.`,
    cookTonight: (name: string, minutes: number) => `Cooking ${name} tonight?${minutes > 60 ? ` It takes ${minutes} min, so now is a good time to start.` : ""}`,
    whatTonight: "Dinner's in an hour. What are we cooking tonight? Here are three ideas.",
    thaw: (name: string) => `${name} is on tomorrow: remember to move the meat from the freezer to the fridge.`,
    shopReady: (day: string) => `Waitrose on ${day}: the list is ready.`,
    shopMade: (day: string) => `Waitrose on ${day}? Here's a plan for the next 3 days; apply it and the list is made from it.`,
    shopTodayPlan: "Waitrose today. Here's a plan for the next 3 days first; apply it to get the list:",
    shopTodayPush: "Waitrose today: the list is here",
    shopToday: "Waitrose today. It's sorted by aisle; tick things off as you go.",
    shopTodayTitle: (day: string) => `List for ${day}`,
    missedNone: "Nothing logged yesterday. Add it in one sentence? For example \"last night a bowl of beef noodles\". It's fine to skip it too.",
    missedSome: (n: number) => `Only ${n} ${n === 1 ? "meal" : "meals"} logged yesterday. Add the rest in one sentence? Start with \"last night…\".`,
    weigh: "Weigh yourself this morning before breakfast? Just send the number, for example \"72.4\".",
    summary: { day: "Today's summary", "3day": "Summary of the last 3 days", week: "Last week's summary", month: "This month's summary" } as Record<"day" | "3day" | "week" | "month", string>,
    summaryReady: (x: string) => `${x} is ready`,
    targets: "Weekly check-in: your weigh-ins and your plan have drifted apart, so a rule proposes a new daily target. Nothing changes until you press Apply.",
    askPush: "Turn on notifications? One reminder at meal times, 3 days before the shop and on shopping day. Nothing after 10 pm.",
    pushTitle: "Eat well, train well",
    flame: (n: number) => `🔥 ${n} days`,
  },
  zh: {
    weekday: (day) => WEEKDAY_ZH[weekdayOf(day)],
    leftoverTonight: (name) => `今晚吃昨天多做的${name}，热一下就行。`,
    cookTonight: (name, minutes) => `今晚做${name}？${minutes > 60 ? `要 ${minutes} 分钟，现在开始正好。` : ""}`,
    whatTonight: "一个小时后吃晚饭，今晚做什么？我挑了三个。",
    thaw: (name) => `明天做${name}，记得把肉从冷冻拿到冷藏。`,
    shopReady: (day) => `${day}去 Waitrose，清单已经列好了。`,
    shopMade: (day) => `${day}去 Waitrose？这是接下来 3 天的计划，应用后就按它列清单。`,
    shopTodayPlan: "今天去 Waitrose，先看看这 3 天的计划，应用后就有清单：",
    shopTodayPush: "今天去 Waitrose，清单在这里",
    shopToday: "今天去 Waitrose，按区域排好了，买一样勾一样。",
    shopTodayTitle: (day) => `${day}的清单`,
    missedNone: "昨天没记，一句话补上？比如「昨晚 牛肉面一碗」。不补也没关系。",
    missedSome: (n) => `昨天只记了 ${n} 顿，一句话补上？说「昨晚…」就行。`,
    weigh: "早上空腹称个体重？说个数就行，比如「72.4」。",
    summary: { day: "今天的小结", "3day": "最近 3 天的小结", week: "上周的小结", month: "这个月的小结" },
    summaryReady: (x) => x + "出来了",
    targets: "每周检查：体重的变化和计划对不上，规则建议调整每天的目标。点\"应用\"之前什么都不会变。",
    askPush: "要不要打开通知？饭点、买菜前 3 天和购物当天各提醒一次，晚上 10 点以后不打扰。",
    pushTitle: "吃好练好",
    flame: (n) => `🔥 ${n} 天`,
  },
});

/** Claim the reminder key; false if it was already sent. */
async function claim(userId: number, key: string): Promise<boolean> {
  const db = await getDb();
  const r = await db.insert(schema.remindersSent).values({ userId, key }).onConflictDoNothing().returning();
  return r.length > 0;
}

async function compose(u: User, d: Due, f: Awaited<ReturnType<typeof facts>>): Promise<{ replies: Reply[]; push: string; title: string }> {
  const h = await household(u);
  const w = t(s, h.lang);
  const title = d.kind === "streak_risk" ? w.flame(d.count) : w.pushTitle;
  return { ...(await body()), title };

  async function body(): Promise<{ replies: Reply[]; push: string }> {
  switch (d.kind) {
    case "meal": {
      const x = mealPrompt(d.meal, h.lang);
      return { replies: [{ text: x }], push: x };
    }
    case "dinner_prep": {
      const planned = await plannedDinner(f.day);
      if (planned) {
        const card = await portionCard(h, planned.recipe.id, { tonight: true, extraLunches: false });
        const name = recipeText(planned.recipe, h.lang).name;
        const x = planned.leftover ? w.leftoverTonight(name) : w.cookTonight(name, planned.recipe.minutes);
        return { replies: [{ text: x, card: planned.leftover ? null : card }], push: x };
      }
      const card = await recipeOptions(h, { tonight: true });
      return { replies: [{ text: w.whatTonight, card }], push: w.whatTonight };
    }
    case "thaw": {
      const x = w.thaw(f.tomorrow ? recipeText(f.tomorrow.recipe, h.lang).name : "");
      return { replies: [{ text: x }], push: x };
    }
    case "shop_soon": {
      const label = w.weekday(d.shopDay);
      const plan = await activePlan(d.shopDay);
      if (plan && plan.shopDay === d.shopDay) {
        const x = w.shopReady(label);
        return { replies: [{ text: x, card: shoppingCard(plan, h.lang) }], push: x };
      }
      // A plan affects several days, so the rule proposes it and waits for a yes.
      const replies = (await planProposalReplies(h, 3, d.shopDay, "rule")).map((r) => ({ ...r, text: null }));
      const x = w.shopMade(label);
      return { replies: [{ text: x }, ...replies], push: x };
    }
    case "shop_day": {
      const plan = await activePlan(f.day);
      if (!plan) {
        const replies = (await planProposalReplies(h, 3, f.day, "rule")).map((r) => ({ ...r, text: null }));
        return { replies: [{ text: w.shopTodayPlan }, ...replies], push: w.shopTodayPush };
      }
      return { replies: [{ text: w.shopToday, card: shoppingCard(plan, h.lang, w.shopTodayTitle(fmtDay(f.day, h.lang))) }], push: w.shopTodayPush };
    }
    case "missed": {
      const x = d.count === 0 ? w.missedNone : w.missedSome(d.count);
      return { replies: [{ text: x }], push: x };
    }
    case "weigh": {
      return { replies: [{ text: w.weigh }], push: w.weigh };
    }
    case "summary": {
      const card = await summaryCard(h, d.period);
      const x = w.summary[d.period];
      return { replies: [{ text: x + (h.lang === "en" ? ":" : "："), card }], push: w.summaryReady(x) };
    }
    case "streak_risk": {
      const x = streakRiskPrompt(d.count, f.day, h.lang);
      return { replies: [{ text: x }], push: x };
    }
    case "targets": {
      // Weekly. The rule only proposes; nothing is sent when weight is on plan.
      const p = await proposeTargets(u, "rule");
      if (!p) return { replies: [], push: "" };
      return { replies: [{ text: w.targets, card: await proposalCard(p, h.lang) }], push: w.targets };
    }
    case "ask_push": {
      return { replies: [{ card: { type: "connect", what: "push", text: w.askPush } }], push: "" };
    }
  }
  }
}

/** Check every person and send what is due. Safe to call often. */
export async function tick(now = new Date(), onlyUserId?: number) {
  const users = (await allUsers()).filter((u) => !onlyUserId || u.id === onlyUserId);
  const sent: { user: string; key: string }[] = [];
  for (const u of users) {
    const f = await facts(u, now);
    for (const d of dueReminders(f)) {
      if (!(await claim(u.id, d.key))) continue;
      try {
        const { replies, push, title } = await compose(u, d, f);
        await say(u.id, replies);
        if (push) await sendPush(u.id, { title, body: push, url: "/", tag: d.key });
        sent.push({ user: u.initial, key: d.key });
      } catch (e) {
        console.error("reminder failed", d.key, e);
      }
    }
  }
  return sent;
}
