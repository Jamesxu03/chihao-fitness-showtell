import type { Lang } from "./i18n";

/** All "days" in the app are local to London, where they live. */
export const TZ = "Europe/London";

function parts(d: Date) {
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false,
  });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { y: +p.year, m: +p.month, d: +p.day, hh: +p.hour % 24, mm: +p.minute, wd };
}

export function localDay(d: Date = new Date()): string {
  const p = parts(d);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function localClock(d: Date = new Date()) {
  const p = parts(d);
  return { hh: p.hh, mm: p.mm, minutes: p.hh * 60 + p.mm, weekday: p.wd };
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function daysBetween(a: string, b: string): number {
  const ta = Date.parse(a + "T00:00:00Z"), tb = Date.parse(b + "T00:00:00Z");
  return Math.round((tb - ta) / 86400000);
}

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const wd = weekdayOf(day);
  return addDays(day, -((wd + 6) % 7));
}

export function hm(s: string): number {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + (m || 0);
}

export type Meal = "breakfast" | "lunch" | "dinner" | "snack";
export const MEAL_ZH: Record<Meal, string> = { breakfast: "早饭", lunch: "午饭", dinner: "晚饭", snack: "加餐" };

/** Which meal a log most likely belongs to, by local time. */
export function mealAt(minutes: number): Meal {
  if (minutes < 10 * 60 + 30) return "breakfast";
  if (minutes < 15 * 60) return "lunch";
  if (minutes < 17 * 60) return "snack";
  if (minutes < 21 * 60 + 30) return "dinner";
  return "snack";
}

export const WEEKDAY_ZH = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

export function fmtDayZh(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${m}月${d}日 ${WEEKDAY_ZH[weekdayOf(day)]}`;
}

const WEEKDAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mon 15 Dec" / "12月15日 周一". */
export function fmtDay(day: string, lang: Lang): string {
  if (lang === "zh") return fmtDayZh(day);
  const [, m, d] = day.split("-").map(Number);
  return `${WEEKDAY_EN[weekdayOf(day)]} ${d} ${MONTH_EN[m - 1]}`;
}

/** A plan day's label: "Mon 15 Dec" in English, just "周一" in Chinese. */
export const weekdayLabel = (day: string, lang: Lang) => (lang === "en" ? fmtDay(day, "en") : WEEKDAY_ZH[weekdayOf(day)]);

export function fmtNum(n: number): string {
  return Math.round(n).toLocaleString("en-GB");
}
