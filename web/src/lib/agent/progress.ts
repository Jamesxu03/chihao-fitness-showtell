import "server-only";
import { getDb, schema } from "../db";
import { sql } from "drizzle-orm";
import type { User } from "../auth";
import { dayStatus, intakeByDay, targetsFor, weightTrend } from "../service";
import { addDays, localDay, MEAL_ZH, type Meal } from "../time";
import { GOAL_RATE } from "../targets/tdee";
import type { StatusCard, SummaryCard, WeightCard } from "./cards";
import { ref, remainingLine, type Household, type Reply } from "./common";
import { forPartner } from "./route";

const fmtKg = (n: number) => n.toFixed(1);
const signed = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n).toFixed(1);

export async function weightCardFor(u: User): Promise<WeightCard | null> {
  const t = await weightTrend(u.id);
  if (!t.latest) return null;
  const trendKg = t.trend.at(-1)?.kg ?? null;
  const goal = u.goal as "gain" | "lose";
  let line: string;
  if (t.rate == null) {
    line = t.raw.length < 3 ? "先记一周，之后看趋势线，不看单天的数。" : "再记几天就能算出每周的变化。";
  } else {
    const [lo, hi] = goal === "gain" ? [0.25, 0.5] : [-0.75, -0.25];
    const r = t.rate;
    const speed = `最近每周 ${signed(r)} kg`;
    if (r >= lo && r <= hi) line = `${speed}，正好在目标速度里。`;
    else if (goal === "gain") line = r < lo ? `${speed}，比目标慢，每天多吃 150 大卡。` : `${speed}，长得有点快，每天少 100 大卡。`;
    else line = r > hi ? `${speed}，比目标慢，晚饭主食减一点。` : `${speed}，掉得有点快，每天加 100 大卡。`;
  }
  return {
    type: "weight", person: ref(u), kg: t.latest.kg, day: t.latest.day, trendKg, rate: t.rate,
    startKg: u.startWeightKg, goalKg: u.goalWeightKg,
    points: t.raw.slice(-30).map((w, i, arr) => ({ day: w.day, kg: w.kg, trend: t.trend[t.trend.length - arr.length + i]?.kg ?? w.kg })),
    line,
  };
}

export async function logWeight(h: Household, kg: number, text: string): Promise<Reply[]> {
  const who = h.partner && forPartner(text, h.partner.initial, h.partner.name) ? h.partner : h.me;
  await saveWeight(who.id, kg, "chat");
  const card = await weightCardFor(who);
  return [{ card }];
}

export async function saveWeight(userId: number, kg: number, source: string, day = localDay()) {
  const db = await getDb();
  await db.insert(schema.weights).values({ userId, day, kg, source })
    .onConflictDoUpdate({ target: [schema.weights.userId, schema.weights.day], set: { kg, source } });
}

export async function statusCard(u: User): Promise<StatusCard> {
  const s = await dayStatus(u);
  return {
    type: "status", person: ref(u), eaten: Math.round(s.eaten.kcal), target: s.target.kcal, remaining: s.remaining,
    protein: Math.round(s.eaten.protein), proteinTarget: s.target.protein,
    meals: s.logs.map((l) => ({ meal: MEAL_ZH[l.meal as Meal], title: l.title, kcal: Math.round(l.kcal) })),
  };
}

export async function status(h: Household, text: string): Promise<Reply[]> {
  const who = h.partner && forPartner(text, h.partner.initial, h.partner.name) ? h.partner : h.me;
  const card = await statusCard(who);
  const s = await dayStatus(who);
  return [{ text: remainingLine(who, s.remaining, s.proteinLeft), card }];
}

const PERIOD_DAYS = { day: 1, "3day": 3, week: 7, month: 30 } as const;
const PERIOD_TITLE = { day: "今天", "3day": "最近 3 天", week: "最近一周", month: "最近一个月" } as const;

export async function summaryCard(h: Household, period: SummaryCard["period"]): Promise<SummaryCard> {
  const n = PERIOD_DAYS[period];
  const today = localDay();
  // Multi-day summaries use finished days; "today" uses today so far.
  const end = period === "day" ? today : addDays(today, -1);
  const from = addDays(end, -(n - 1));
  const people: SummaryCard["people"] = [];
  const nexts: string[] = [];
  for (const u of h.both) {
    const t = await targetsFor(u);
    const intake = (await intakeByDay(u.id, from, end)).filter((d) => period === "day" || d.kcal >= 800);
    const avgKcal = intake.length ? Math.round(intake.reduce((s, d) => s + d.kcal, 0) / intake.length) : null;
    const avgProtein = intake.length ? Math.round(intake.reduce((s, d) => s + d.protein, 0) / intake.length) : null;
    const w = await weightTrend(u.id);
    const inWin = w.trend.filter((p) => p.day >= addDays(from, -1));
    const weightChange = inWin.length >= 2 ? +(inWin.at(-1)!.kg - inWin[0].kg).toFixed(1) : null;
    const goal = u.goal as "gain" | "lose";
    const nowKg = w.trend.at(-1)?.kg ?? u.startWeightKg;
    const rate = w.rate;
    const towards = rate != null && Math.sign(rate) === Math.sign(u.goalWeightKg - nowKg) && Math.abs(rate) >= 0.05;
    const weeksToGoal = towards ? Math.max(0, Math.round(Math.abs(u.goalWeightKg - nowKg) / Math.abs(rate!))) : null;

    let line: string;
    if (period === "day") {
      const s = await dayStatus(u);
      line = remainingLine(u, s.remaining, s.proteinLeft);
    } else if (!intake.length) {
      line = `${u.initial} 这段时间没有记录，先从明天早饭记起。`;
    } else {
      const diff = avgKcal! - t.kcal;
      const kcalPart = Math.abs(diff) <= 120 ? "热量正好" : diff < 0 ? `平均每天少吃 ${Math.abs(diff)} 大卡` : `平均每天多吃 ${diff} 大卡`;
      const pPart = avgProtein! >= t.protein * 0.9 ? "蛋白质够了" : `蛋白质平均差 ${Math.round(t.protein - avgProtein!)} 克`;
      const wPart = weightChange != null ? `，体重趋势 ${signed(weightChange)} kg` : "";
      line = `${u.initial} ${kcalPart}，${pPart}${wPart}。`;
      if (goal === "gain" && diff < -150) nexts.push(`${u.initial} 每天加一份米饭或一杯牛奶`);
      if (goal === "lose" && diff > 150) nexts.push(`${u.initial} 晚饭主食减半`);
      if (avgProtein! < t.protein * 0.9) nexts.push(`${u.initial} 早饭加两个鸡蛋或一盒希腊酸奶`);
    }
    if (period !== "day" && intake.length < Math.ceil(n * 0.7) && intake.length > 0) nexts.push(`${u.initial} 多记几天，数字才准`);
    people.push({
      person: ref(u), daysLogged: intake.length, days: n, avgKcal, targetKcal: t.kcal, avgProtein, targetProtein: t.protein,
      weightChange, rate, weeksToGoal, line,
    });
  }
  return {
    type: "summary", period, title: PERIOD_TITLE[period], people,
    next: nexts.length ? `接下来：${nexts.slice(0, 2).join("；")}。` : period === "day" ? "" : "接下来照这样继续。",
  };
}

export async function summary(h: Household, period: SummaryCard["period"]): Promise<Reply[]> {
  const card = await summaryCard(h, period);
  return [{ card }];
}

/** Goal speed in words, for the summary/help text. */
export function goalSpeed(goal: "gain" | "lose") {
  return `${GOAL_RATE[goal] > 0 ? "+" : "−"}${Math.abs(GOAL_RATE[goal])} kg/周`;
}

export async function loggedDays(userId: number, days = 28): Promise<number> {
  const db = await getDb();
  const r = await db.execute(sql`select count(distinct day)::int as n from food_logs where user_id = ${userId} and deleted_at is null and day >= ${addDays(localDay(), -days)}`);
  const rows = (r as unknown as { rows?: { n: number }[] }).rows ?? (r as unknown as { n: number }[]);
  return Number(rows[0]?.n ?? 0);
}

export { fmtKg };
