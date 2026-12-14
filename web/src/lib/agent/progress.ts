import "server-only";
import { getDb, schema } from "../db";
import { and, eq, gte, isNull, lte, sql } from "drizzle-orm";
import { itemsEst, perDay, sumEst } from "../sources";
import type { User } from "../auth";
import { dayStatus, intakeByDay, targetsFor, weightTrend } from "../service";
import { addDays, localDay } from "../time";
import { dict, t, type Lang } from "../i18n";
import { mealLabel, type MealKey } from "../i18n/words";
import { GOAL_RATE } from "../targets/tdee";
import type { StatusCard, SummaryCard, WeightCard } from "./cards";
import { ref, remainingLine, shownTitle, type Household, type Reply } from "./common";
import { forPartner } from "./route";

const fmtKg = (n: number) => n.toFixed(1);
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n).toFixed(1);

const s = dict({
  en: {
    firstWeek: "Log for a week first, then watch the trend line, not single days.",
    fewMore: "A few more days and the weekly change can be worked out.",
    speed: (r: string) => `Lately ${r} kg a week`,
    onTarget: (sp: string) => `${sp}, right in the target range.`,
    gainSlow: (sp: string) => `${sp}, slower than the target: eat 150 kcal more a day.`,
    gainFast: (sp: string) => `${sp}, a bit fast: eat 100 kcal less a day.`,
    loseSlow: (sp: string) => `${sp}, slower than the target: a bit less rice, pasta or bread at dinner.`,
    loseFast: (sp: string) => `${sp}, dropping a bit fast: eat 100 kcal more a day.`,
    period: { day: "Today", "3day": "Last 3 days", week: "Last week", month: "Last month" } as Record<SummaryCard["period"], string>,
    noLogs: (who: string) => `${who} has nothing logged for this period. Start with breakfast tomorrow.`,
    kcalOk: "calories about right",
    kcalUnder: (n: number) => `${n} kcal a day under on average`,
    kcalOver: (n: number) => `${n} kcal a day over on average`,
    proteinOk: "enough protein",
    proteinShort: (n: number) => `${n} g protein a day short on average`,
    weightTrend: (kg: string) => `, weight trend ${kg} kg`,
    line: (who: string, kcal: string, protein: string, weight: string) => `${who}: ${kcal}, ${protein}${weight}.`,
    addRice: (who: string) => `${who} adds a portion of rice or a glass of milk each day`,
    halveCarbs: (who: string) => `${who} has half the rice, pasta or bread at dinner`,
    addEggs: (who: string) => `${who} adds two eggs or a pot of Greek yogurt at breakfast`,
    logMore: (who: string) => `${who} logs a few more days so the numbers are right`,
    next: (xs: string[]) => `Next: ${xs.join("; ")}.`,
    keepGoing: "Next: keep going like this.",
    perWeek: (n: string) => `${n} kg/week`,
  },
  zh: {
    firstWeek: "先记一周，之后看趋势线，不看单天的数。",
    fewMore: "再记几天就能算出每周的变化。",
    speed: (r) => `最近每周 ${r} kg`,
    onTarget: (sp) => `${sp}，正好在目标速度里。`,
    gainSlow: (sp) => `${sp}，比目标慢，每天多吃 150 大卡。`,
    gainFast: (sp) => `${sp}，长得有点快，每天少 100 大卡。`,
    loseSlow: (sp) => `${sp}，比目标慢，晚饭主食减一点。`,
    loseFast: (sp) => `${sp}，掉得有点快，每天加 100 大卡。`,
    period: { day: "今天", "3day": "最近 3 天", week: "最近一周", month: "最近一个月" },
    noLogs: (who) => `${who} 这段时间没有记录，先从明天早饭记起。`,
    kcalOk: "热量正好",
    kcalUnder: (n) => `平均每天少吃 ${n} 大卡`,
    kcalOver: (n) => `平均每天多吃 ${n} 大卡`,
    proteinOk: "蛋白质够了",
    proteinShort: (n) => `蛋白质平均差 ${n} 克`,
    weightTrend: (kg) => `，体重趋势 ${kg} kg`,
    line: (who, kcal, protein, weight) => `${who} ${kcal}，${protein}${weight}。`,
    addRice: (who) => `${who} 每天加一份米饭或一杯牛奶`,
    halveCarbs: (who) => `${who} 晚饭主食减半`,
    addEggs: (who) => `${who} 早饭加两个鸡蛋或一盒希腊酸奶`,
    logMore: (who) => `${who} 多记几天，数字才准`,
    next: (xs) => `接下来：${xs.join("；")}。`,
    keepGoing: "接下来照这样继续。",
    perWeek: (n) => `${n} kg/周`,
  },
});

export async function weightCardFor(u: User, lang: Lang = "zh"): Promise<WeightCard | null> {
  const wt = await weightTrend(u.id);
  if (!wt.latest) return null;
  const w = t(s, lang);
  const trendKg = wt.trend.at(-1)?.kg ?? null;
  const goal = u.goal as "gain" | "lose";
  let line: string;
  if (wt.rate == null) {
    line = wt.raw.length < 3 ? w.firstWeek : w.fewMore;
  } else {
    const [lo, hi] = goal === "gain" ? [0.25, 0.5] : [-0.75, -0.25];
    const r = wt.rate;
    const speed = w.speed(signed(r));
    if (r >= lo && r <= hi) line = w.onTarget(speed);
    else if (goal === "gain") line = r < lo ? w.gainSlow(speed) : w.gainFast(speed);
    else line = r > hi ? w.loseSlow(speed) : w.loseFast(speed);
  }
  return {
    type: "weight", person: ref(u), kg: wt.latest.kg, day: wt.latest.day, trendKg, rate: wt.rate,
    startKg: u.startWeightKg, goalKg: u.goalWeightKg,
    points: wt.raw.slice(-30).map((p, i, arr) => ({ day: p.day, kg: p.kg, trend: wt.trend[wt.trend.length - arr.length + i]?.kg ?? p.kg })),
    line,
  };
}

export async function logWeight(h: Household, kg: number, text: string): Promise<Reply[]> {
  const who = h.partner && forPartner(text, h.partner.initial, h.partner.name) ? h.partner : h.me;
  await saveWeight(who.id, kg, "chat");
  const card = await weightCardFor(who, h.lang);
  return [{ card }];
}

export async function saveWeight(userId: number, kg: number, source: string, day = localDay()) {
  const db = await getDb();
  await db.insert(schema.weights).values({ userId, day, kg, source })
    .onConflictDoUpdate({ target: [schema.weights.userId, schema.weights.day], set: { kg, source } });
}

export async function statusCard(u: User, lang: Lang = "zh"): Promise<StatusCard> {
  const st = await dayStatus(u);
  return {
    type: "status", person: ref(u), eaten: Math.round(st.eaten.kcal), target: st.target.kcal, remaining: st.remaining,
    protein: Math.round(st.eaten.protein), proteinTarget: st.target.protein, est: st.est,
    meals: st.logs.map((l) => ({ meal: mealLabel(l.meal, lang), key: l.meal as MealKey, title: shownTitle(l, lang), kcal: Math.round(l.kcal), logId: l.id, est: itemsEst(l.items, l.source) })),
  };
}

export async function status(h: Household, text: string): Promise<Reply[]> {
  const who = h.partner && forPartner(text, h.partner.initial, h.partner.name) ? h.partner : h.me;
  const card = await statusCard(who, h.lang);
  const st = await dayStatus(who);
  return [{ text: remainingLine(who, st.remaining, st.proteinLeft, h.lang), card }];
}

const PERIOD_DAYS = { day: 1, "3day": 3, week: 7, month: 30 } as const;

export async function summaryCard(h: Household, period: SummaryCard["period"]): Promise<SummaryCard> {
  const n = PERIOD_DAYS[period];
  const w = t(s, h.lang);
  const today = localDay();
  // Multi-day summaries use finished days; "today" uses today so far.
  const end = period === "day" ? today : addDays(today, -1);
  const from = addDays(end, -(n - 1));
  const people: SummaryCard["people"] = [];
  const nexts: string[] = [];
  for (const u of h.both) {
    const tg = await targetsFor(u);
    const intake = (await intakeByDay(u.id, from, end)).filter((d) => period === "day" || d.kcal >= 800);
    // The averages' sources and rough ranges, over the same days.
    const counted = new Set(intake.map((d) => d.day));
    const db = await getDb();
    const logs = (await db.select().from(schema.foodLogs).where(and(eq(schema.foodLogs.userId, u.id), gte(schema.foodLogs.day, from), lte(schema.foodLogs.day, end), isNull(schema.foodLogs.deletedAt))))
      .filter((l) => counted.has(l.day));
    const avgEst = intake.length ? perDay(sumEst(logs.map((l) => itemsEst(l.items, l.source))), intake.length) : null;
    const avgKcal = intake.length ? Math.round(intake.reduce((s, d) => s + d.kcal, 0) / intake.length) : null;
    const avgProtein = intake.length ? Math.round(intake.reduce((s, d) => s + d.protein, 0) / intake.length) : null;
    const wt = await weightTrend(u.id);
    const inWin = wt.trend.filter((p) => p.day >= addDays(from, -1));
    const weightChange = inWin.length >= 2 ? +(inWin.at(-1)!.kg - inWin[0].kg).toFixed(1) : null;
    const goal = u.goal as "gain" | "lose";
    const nowKg = wt.trend.at(-1)?.kg ?? u.startWeightKg;
    const rate = wt.rate;
    const towards = rate != null && Math.sign(rate) === Math.sign(u.goalWeightKg - nowKg) && Math.abs(rate) >= 0.05;
    const weeksToGoal = towards ? Math.max(0, Math.round(Math.abs(u.goalWeightKg - nowKg) / Math.abs(rate!))) : null;

    let line: string;
    if (period === "day") {
      const st = await dayStatus(u);
      line = remainingLine(u, st.remaining, st.proteinLeft, h.lang);
    } else if (!intake.length) {
      line = w.noLogs(u.initial);
    } else {
      const diff = avgKcal! - tg.kcal;
      const kcalPart = Math.abs(diff) <= 120 ? w.kcalOk : diff < 0 ? w.kcalUnder(Math.abs(diff)) : w.kcalOver(diff);
      const pPart = avgProtein! >= tg.protein * 0.9 ? w.proteinOk : w.proteinShort(Math.round(tg.protein - avgProtein!));
      const wPart = weightChange != null ? w.weightTrend(signed(weightChange)) : "";
      line = w.line(u.initial, kcalPart, pPart, wPart);
      if (goal === "gain" && diff < -150) nexts.push(w.addRice(u.initial));
      if (goal === "lose" && diff > 150) nexts.push(w.halveCarbs(u.initial));
      if (avgProtein! < tg.protein * 0.9) nexts.push(w.addEggs(u.initial));
    }
    if (period !== "day" && intake.length < Math.ceil(n * 0.7) && intake.length > 0) nexts.push(w.logMore(u.initial));
    people.push({
      person: ref(u), daysLogged: intake.length, days: n, avgKcal, targetKcal: tg.kcal, avgProtein, targetProtein: tg.protein,
      weightChange, rate, weeksToGoal, line, avgEst,
    });
  }
  return {
    type: "summary", period, title: w.period[period], people,
    next: nexts.length ? w.next(nexts.slice(0, 2)) : period === "day" ? "" : w.keepGoing,
  };
}

export async function summary(h: Household, period: SummaryCard["period"]): Promise<Reply[]> {
  const card = await summaryCard(h, period);
  return [{ card }];
}

/** Goal speed in words, for the summary/help text. */
export function goalSpeed(goal: "gain" | "lose", lang: Lang = "zh") {
  return t(s, lang).perWeek(`${GOAL_RATE[goal] > 0 ? "+" : "−"}${Math.abs(GOAL_RATE[goal])}`);
}

export async function loggedDays(userId: number, days = 28): Promise<number> {
  const db = await getDb();
  const r = await db.execute(sql`select count(distinct day)::int as n from food_logs where user_id = ${userId} and deleted_at is null and day >= ${addDays(localDay(), -days)}`);
  const rows = (r as unknown as { rows?: { n: number }[] }).rows ?? (r as unknown as { n: number }[]);
  return Number(rows[0]?.n ?? 0);
}

export { fmtKg };
