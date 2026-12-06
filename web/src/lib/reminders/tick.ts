import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { allUsers, type User } from "../auth";
import { activePlan, logsForDay } from "../service";
import { addDays, daysBetween, fmtDayZh, localClock, localDay, weekdayOf, WEEKDAY_ZH } from "../time";
import { household, say, type Reply } from "../agent/common";
import { makePlan, plannedDinner, portionCard, recipeOptions, shopTitle } from "../agent/dinner";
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

/** Claim the reminder key; false if it was already sent. */
async function claim(userId: number, key: string): Promise<boolean> {
  const db = await getDb();
  const r = await db.insert(schema.remindersSent).values({ userId, key }).onConflictDoNothing().returning();
  return r.length > 0;
}

async function compose(u: User, d: Due, f: Awaited<ReturnType<typeof facts>>): Promise<{ replies: Reply[]; push: string }> {
  const h = await household(u);
  switch (d.kind) {
    case "meal": {
      const t = mealPrompt(d.meal);
      return { replies: [{ text: t }], push: t };
    }
    case "dinner_prep": {
      const planned = await plannedDinner(f.day);
      if (planned) {
        const card = await portionCard(h, planned.recipe.id, { tonight: true, extraLunches: false });
        const t = planned.leftover ? `今晚吃昨天多做的${planned.recipe.name}，热一下就行。` : `今晚做${planned.recipe.name}？${planned.recipe.minutes > 60 ? `要 ${planned.recipe.minutes} 分钟，现在开始正好。` : ""}`;
        return { replies: [{ text: t, card: planned.leftover ? null : card }], push: t };
      }
      const card = await recipeOptions(h, { tonight: true });
      const t = "一个小时后吃晚饭，今晚做什么？我挑了三个。";
      return { replies: [{ text: t, card }], push: t };
    }
    case "thaw": {
      const name = f.tomorrow?.recipe.name ?? "";
      const t = `明天做${name}，记得把肉从冷冻拿到冷藏。`;
      return { replies: [{ text: t }], push: t };
    }
    case "shop_soon": {
      const label = WEEKDAY_ZH[weekdayOf(d.shopDay)];
      const plan = await activePlan(d.shopDay);
      if (plan && plan.shopDay === d.shopDay) {
        const t = `${label}去 Waitrose，清单已经列好了。`;
        return { replies: [{ text: t, card: { type: "shopping", planId: plan.id, title: shopTitle(plan.shopDay), items: plan.shopping } }], push: t };
      }
      const replies = await makePlan(h, 3, d.shopDay);
      const t = `${label}去 Waitrose？我按接下来 3 天的菜列好了清单。`;
      return { replies: [{ text: t }, ...replies], push: t };
    }
    case "shop_day": {
      const plan = await activePlan(f.day);
      if (!plan) {
        const replies = await makePlan(h, 3, f.day);
        return { replies: [{ text: "今天去 Waitrose，先排了 3 天的菜：" }, ...replies], push: "今天去 Waitrose，清单在这里" };
      }
      return { replies: [{ text: "今天去 Waitrose，按区域排好了，买一样勾一样。", card: { type: "shopping", planId: plan.id, title: `${fmtDayZh(f.day)}的清单`, items: plan.shopping } }], push: "今天去 Waitrose，清单在这里" };
    }
    case "missed": {
      const t = d.count === 0 ? "昨天没记，一句话补上？比如「昨晚 牛肉面一碗」。不补也没关系。" : `昨天只记了 ${d.count} 顿，一句话补上？说「昨晚…」就行。`;
      return { replies: [{ text: t }], push: t };
    }
    case "weigh": {
      const t = "早上空腹称个体重？说个数就行，比如「72.4」。";
      return { replies: [{ text: t }], push: t };
    }
    case "summary": {
      const card = await summaryCard(h, d.period);
      const t = { day: "今天的小结", "3day": "最近 3 天的小结", week: "上周的小结", month: "这个月的小结" }[d.period];
      return { replies: [{ text: t + "：", card }], push: t + "出来了" };
    }
    case "streak_risk": {
      const t = streakRiskPrompt(d.count, f.day);
      return { replies: [{ text: t }], push: t };
    }
    case "ask_push": {
      return { replies: [{ card: { type: "connect", what: "push", text: "要不要打开通知？饭点、买菜前 3 天和购物当天各提醒一次，晚上 10 点以后不打扰。" } }], push: "" };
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
        const { replies, push } = await compose(u, d, f);
        await say(u.id, replies);
        if (push) await sendPush(u.id, { title: d.kind === "streak_risk" ? `🔥 ${d.count} 天` : "吃好练好", body: push, url: "/", tag: d.key });
        sent.push({ user: u.initial, key: d.key });
      } catch (e) {
        console.error("reminder failed", d.key, e);
      }
    }
  }
  return sent;
}
