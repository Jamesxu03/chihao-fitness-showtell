/**
 * Which reminders are due right now for one person. Pure: the caller supplies
 * the facts, this decides. Each reminder has a unique key so it is sent once.
 * Rules (DESIGN.md §10): meal times, 1 h before dinner, 3 days before the
 * Waitrose shop, the shop-day list, a missed-log nudge the next morning,
 * weigh-in mornings and summaries. Nothing between quietAfter and quietBefore.
 */
import { addDays, hm, weekdayOf } from "../time";
import { pick, type Lang } from "../i18n";
import { mealLabel, words } from "../i18n/words";
import type { UserSettings } from "../db/schema";

export type Kind =
  | { kind: "meal"; meal: "breakfast" | "lunch" | "dinner" }
  | { kind: "dinner_prep" }
  | { kind: "thaw" }
  | { kind: "shop_soon"; shopDay: string }
  | { kind: "shop_day" }
  | { kind: "missed"; count: number }
  | { kind: "weigh" }
  | { kind: "summary"; period: "day" | "3day" | "week" | "month" }
  | { kind: "targets" }
  | { kind: "ask_push" }
  | { kind: "streak_risk"; count: number };

export type Due = Kind & { key: string };

export type Facts = {
  day: string;
  minutes: number;
  settings: UserSettings;
  mealsLogged: Set<string>;
  logsToday: number;
  logsYesterday: number;
  weighedToday: boolean;
  dinnerSorted: boolean; // cooked/logged/planned-and-started today
  tomorrowNeedsThaw: boolean;
  accountAgeDays: number;
  hasPush: boolean;
  /** The flame: current count and whether today is lit yet. */
  streak?: number;
  litToday?: boolean;
  /** Days since the last lit day (0 = today). Used to back off when ignored. */
  quietDays?: number;
};

export function nextShopDay(day: string, shoppingDay: number | null): string | null {
  if (shoppingDay == null) return null;
  for (let i = 0; i < 7; i++) if (weekdayOf(addDays(day, i)) === shoppingDay) return addDays(day, i);
  return null;
}

export function isQuiet(minutes: number, s: Pick<UserSettings, "quietAfter" | "quietBefore">): boolean {
  return minutes >= hm(s.quietAfter) || minutes < hm(s.quietBefore);
}

export function dueReminders(f: Facts): Due[] {
  const s = f.settings;
  if (isQuiet(f.minutes, s)) return [];
  const out: Due[] = [];
  const at = (t: string | number) => (typeof t === "number" ? t : hm(t));
  const within = (start: number, len: number) => f.minutes >= start && f.minutes < start + len;
  const wd = weekdayOf(f.day);
  // Back off when reminders are being ignored (DESIGN.md §10): after 3 quiet days
  // only the lunch nudge; after 7, nothing about logging until they log again.
  const quiet = f.quietDays ?? 0;
  const gone = quiet >= 7 && f.accountAgeDays >= 7;
  const fading = quiet >= 3 && !gone;

  // Morning things first.
  if (!gone && !fading && f.logsYesterday < 2 && within(at("09:30"), 150)) out.push({ kind: "missed", count: f.logsYesterday, key: `missed:${addDays(f.day, -1)}` });
  if ((wd === 1 || wd === 4) && !f.weighedToday && within(Math.max(at(s.quietBefore), at("07:30")), 210)) out.push({ kind: "weigh", key: `weigh:${f.day}` });
  if (wd === 1 && within(at("09:00"), 600)) out.push({ kind: "summary", period: "week", key: `week:${f.day}` });
  // The weekly target rule (DESIGN.md §15). It only ever proposes: a target changes when a person presses Apply.
  if (wd === 1 && within(at("09:05"), 600)) out.push({ kind: "targets", key: `targets:${f.day}` });
  if (f.day.endsWith("-01") && within(at("09:15"), 600)) out.push({ kind: "summary", period: "month", key: `month:${f.day}` });
  if (wd === 4 && within(at("09:45"), 600)) out.push({ kind: "summary", period: "3day", key: `3day:${f.day}` });

  const shopDay = nextShopDay(f.day, s.shoppingDay);
  if (shopDay === f.day && within(at("09:00"), 600)) out.push({ kind: "shop_day", key: `shop-day:${f.day}` });
  if (shopDay && shopDay === addDays(f.day, 3) && within(at("10:00"), 660)) out.push({ kind: "shop_soon", shopDay, key: `shop-3:${shopDay}` });

  for (const meal of ["breakfast", "lunch", "dinner"] as const) {
    if (gone || (fading && meal !== "lunch")) continue;
    const t = at(s.mealTimes[meal]);
    if (!f.mealsLogged.has(meal) && within(t, 90)) out.push({ kind: "meal", meal, key: `meal:${f.day}:${meal}` });
  }
  const dinner = at(s.mealTimes.dinner);
  if (!f.dinnerSorted && !f.mealsLogged.has("dinner") && within(dinner - 60, 60)) out.push({ kind: "dinner_prep", key: `prep:${f.day}` });
  if (f.tomorrowNeedsThaw && within(dinner + 60, 120)) out.push({ kind: "thaw", key: `thaw:${f.day}` });
  // The flame is about to go out: one gentle nudge before quiet hours.
  if (!gone && (f.streak ?? 0) > 0 && f.litToday === false && within(at("21:00"), 55)) out.push({ kind: "streak_risk", count: f.streak!, key: `streak:${f.day}` });
  if (f.logsToday >= 2 && within(at("21:00"), 60)) out.push({ kind: "summary", period: "day", key: `day:${f.day}` });
  if (!f.hasPush && f.accountAgeDays >= 1 && within(at("12:00"), 480)) out.push({ kind: "ask_push", key: "ask-push" });
  return out;
}

export function mealPrompt(meal: "breakfast" | "lunch" | "dinner", lang: Lang = "zh"): string {
  return pick(lang, `Time for ${words.en.mealLower[meal]}. What are you having? A photo is enough.`, `该吃${mealLabel(meal, "zh")}啦，吃了什么？拍一张就行。`);
}

const RISK: Record<Lang, ((n: number) => string)[]> = {
  en: [
    (n) => `The ${n}-day flame is still lit. Say what you ate today to keep it going.`,
    (n) => `Nothing logged yet today, and the ${n}-day flame is waiting. One sentence will do.`,
    (n) => `Add what you ate today before bed? You won't want to break ${n} days.`,
    (n) => `A photo or one sentence keeps the ${n}-day run going.`,
  ],
  zh: [
    (n) => `连续 ${n} 天的火苗还亮着，说一句今天吃了什么就能保住。`,
    (n) => `今天还没记，${n} 天的火苗在等你。一句话就够。`,
    (n) => `睡前补一句今天吃了啥？${n} 天不想断吧。`,
    (n) => `拍一张、说一句都行，保住连续 ${n} 天。`,
  ],
};
export function streakRiskPrompt(n: number, day: string, lang: Lang = "zh"): string {
  const i = Number(day.slice(-2)) % RISK[lang].length;
  return RISK[lang][i](n);
}
