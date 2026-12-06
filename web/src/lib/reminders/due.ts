/**
 * Which reminders are due right now for one person. Pure: the caller supplies
 * the facts, this decides. Each reminder has a unique key so it is sent once.
 * Rules (DESIGN.md §10): meal times, 1 h before dinner, 3 days before the
 * Waitrose shop, the shop-day list, a missed-log nudge the next morning,
 * weigh-in mornings and summaries. Nothing between quietAfter and quietBefore.
 */
import { addDays, hm, MEAL_ZH, weekdayOf } from "../time";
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
  | { kind: "ask_push" };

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

  // Morning things first.
  if (f.logsYesterday < 2 && within(at("09:30"), 150)) out.push({ kind: "missed", count: f.logsYesterday, key: `missed:${addDays(f.day, -1)}` });
  if ((wd === 1 || wd === 4) && !f.weighedToday && within(Math.max(at(s.quietBefore), at("07:30")), 210)) out.push({ kind: "weigh", key: `weigh:${f.day}` });
  if (wd === 1 && within(at("09:00"), 600)) out.push({ kind: "summary", period: "week", key: `week:${f.day}` });
  if (f.day.endsWith("-01") && within(at("09:15"), 600)) out.push({ kind: "summary", period: "month", key: `month:${f.day}` });
  if (wd === 4 && within(at("09:45"), 600)) out.push({ kind: "summary", period: "3day", key: `3day:${f.day}` });

  const shopDay = nextShopDay(f.day, s.shoppingDay);
  if (shopDay === f.day && within(at("09:00"), 600)) out.push({ kind: "shop_day", key: `shop-day:${f.day}` });
  if (shopDay && shopDay === addDays(f.day, 3) && within(at("10:00"), 660)) out.push({ kind: "shop_soon", shopDay, key: `shop-3:${shopDay}` });

  for (const meal of ["breakfast", "lunch", "dinner"] as const) {
    const t = at(s.mealTimes[meal]);
    if (!f.mealsLogged.has(meal) && within(t, 90)) out.push({ kind: "meal", meal, key: `meal:${f.day}:${meal}` });
  }
  const dinner = at(s.mealTimes.dinner);
  if (!f.dinnerSorted && !f.mealsLogged.has("dinner") && within(dinner - 60, 60)) out.push({ kind: "dinner_prep", key: `prep:${f.day}` });
  if (f.tomorrowNeedsThaw && within(dinner + 60, 120)) out.push({ kind: "thaw", key: `thaw:${f.day}` });
  if (f.logsToday >= 2 && within(at("21:00"), 60)) out.push({ kind: "summary", period: "day", key: `day:${f.day}` });
  if (!f.hasPush && f.accountAgeDays >= 1 && within(at("12:00"), 480)) out.push({ kind: "ask_push", key: "ask-push" });
  return out;
}

export function mealPrompt(meal: "breakfast" | "lunch" | "dinner"): string {
  return `该吃${MEAL_ZH[meal]}啦，吃了什么？拍一张就行。`;
}
