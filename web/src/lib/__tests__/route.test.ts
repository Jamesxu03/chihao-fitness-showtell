import { describe, it, expect } from "vitest";
import { route, forPartner, mealIn } from "../agent/route";
import { dueReminders, isQuiet, nextShopDay, type Facts } from "../reminders/due";

describe("intent routing", () => {
  const cases: [string, string][] = [
    ["体重 72.4", "log_weight"], ["72.4", "log_weight"], ["今天 58.2 公斤", "log_weight"],
    ["今晚吃什么", "suggest_dinner"], ["牛小排", "suggest_dinner"], ["有什么电饭锅的菜", "suggest_dinner"],
    ["出个 3 天的计划", "plan"], ["这周吃什么安排一下备菜", "plan"],
    ["购物清单", "shopping"], ["要买什么", "shopping"],
    ["开始练", "workout"], ["今天练腿", "workout"],
    ["这周怎么样", "summary"], ["这个月怎么样", "summary"],
    ["今天还能吃多少", "status"],
    ["两个鸡蛋一片吐司", "log_food"], ["早饭 燕麦和香蕉", "log_food"], ["吃了牛肉面", "log_food"],
    ["打开通知", "connect"], ["连 whoop", "connect"],
  ];
  for (const [t, intent] of cases) it(`${t} → ${intent}`, () => expect(route(t).intent).toBe(intent));

  it("reads equipment, tags and days", () => {
    expect(route("电饭锅一锅出的")).toMatchObject({ intent: "suggest_dinner", equipment: "rice_cooker" });
    expect(route("意大利菜吃什么")).toMatchObject({ intent: "suggest_dinner", tag: "italian" });
    expect(route("出个一周的计划")).toMatchObject({ intent: "plan", days: 7 });
    expect(route("200克牛肉")).toMatchObject({ intent: "log_food" });
    expect(route("体重 72.4").intent === "log_weight" && (route("体重 72.4") as { kg: number }).kg).toBe(72.4);
  });
  it("named recipe goes straight to portions", () => {
    expect(route("做番茄土豆炖牛小排")).toEqual({ intent: "cook", recipeId: "tomato-potato-short-ribs" });
    expect(route("番茄土豆炖牛小排")).toEqual({ intent: "cook", recipeId: "tomato-potato-short-ribs" });
  });
  it("photos are always food logs", () => expect(route("", true).intent).toBe("log_food"));
  it("logs for the partner when asked", () => {
    expect(forPartner("给B记 一个苹果", "B", "Sam")).toBe(true);
    expect(forPartner("帮她记一下", "B", null)).toBe(true);
    expect(forPartner("B 吃了牛肉面", "B", null)).toBe(true);
    expect(forPartner("一个苹果", "B", null)).toBe(false);
  });
  it("finds the meal", () => {
    expect(mealIn("昨晚 晚饭 牛肉面")).toBe("dinner");
    expect(mealIn("一个苹果")).toBeUndefined();
  });
});

describe("reminders", () => {
  const base: Facts = {
    day: "2026-12-09", // Wednesday
    minutes: 12 * 60 + 40,
    settings: { mealTimes: { breakfast: "08:30", lunch: "12:30", dinner: "18:30" }, shoppingDay: 6, quietAfter: "22:00", quietBefore: "07:30", ingestToken: "x" },
    mealsLogged: new Set(["breakfast"]), logsToday: 1, logsYesterday: 3, weighedToday: true,
    dinnerSorted: false, tomorrowNeedsThaw: false, accountAgeDays: 0, hasPush: false,
  };
  const keys = (f: Partial<Facts>) => dueReminders({ ...base, ...f }).map((d) => d.key);

  it("meal time, only if not logged", () => {
    expect(keys({})).toContain("meal:2026-12-09:lunch");
    expect(keys({ mealsLogged: new Set(["breakfast", "lunch"]) })).not.toContain("meal:2026-12-09:lunch");
  });
  it("one hour before dinner", () => {
    expect(keys({ minutes: 17 * 60 + 45 })).toContain("prep:2026-12-09");
    expect(keys({ minutes: 17 * 60 + 45, dinnerSorted: true })).not.toContain("prep:2026-12-09");
  });
  it("three days before the Waitrose shop, and on the day", () => {
    expect(nextShopDay("2026-12-09", 6)).toBe("2026-12-12");
    expect(keys({ minutes: 11 * 60 })).toContain("shop-3:2026-12-12");
    expect(keys({ day: "2026-12-12", minutes: 9 * 60 + 5 })).toContain("shop-day:2026-12-12");
  });
  it("missed-log nudge the next morning", () => {
    expect(keys({ minutes: 9 * 60 + 40, logsYesterday: 0 })).toContain("missed:2026-12-08");
    expect(keys({ minutes: 9 * 60 + 40, logsYesterday: 3 }).some((k) => k.startsWith("missed"))).toBe(false);
  });
  it("quiet after 22:00 and before 07:30", () => {
    expect(isQuiet(22 * 60 + 5, base.settings)).toBe(true);
    expect(keys({ minutes: 22 * 60 + 5, mealsLogged: new Set() })).toEqual([]);
    expect(keys({ minutes: 7 * 60 })).toEqual([]);
  });
  it("asks about push on day two, not day one", () => {
    expect(keys({ accountAgeDays: 0 })).not.toContain("ask-push");
    expect(keys({ accountAgeDays: 1 })).toContain("ask-push");
  });
  it("weekly summary on Monday", () => {
    expect(keys({ day: "2026-12-07", minutes: 9 * 60 + 10 })).toContain("week:2026-12-07");
  });
  it("runs the target rule weekly, on Monday only", () => {
    expect(keys({ day: "2026-12-07", minutes: 9 * 60 + 10 })).toContain("targets:2026-12-07");
    expect(keys({ minutes: 9 * 60 + 10 }).some((k) => k.startsWith("targets"))).toBe(false);
  });
  it("nudges once at 21:00 when the flame is not lit yet", () => {
    const at9 = { minutes: 21 * 60 + 10, mealsLogged: new Set<string>(), logsToday: 0 };
    expect(keys({ ...at9, streak: 5, litToday: false })).toContain("streak:2026-12-09");
    expect(keys({ ...at9, streak: 5, litToday: true })).not.toContain("streak:2026-12-09");
    expect(keys({ ...at9, streak: 0, litToday: false })).not.toContain("streak:2026-12-09");
    expect(keys({ ...at9, minutes: 22 * 60 + 1, streak: 5, litToday: false })).toEqual([]);
  });
  it("backs off when reminders are ignored", () => {
    const old = { accountAgeDays: 30, mealsLogged: new Set<string>() };
    expect(keys({ ...old, quietDays: 3 })).toContain("meal:2026-12-09:lunch");
    expect(keys({ ...old, quietDays: 3, minutes: 8 * 60 + 40 })).not.toContain("meal:2026-12-09:breakfast");
    expect(keys({ ...old, quietDays: 7 }).some((k) => k.startsWith("meal"))).toBe(false);
    expect(keys({ ...old, quietDays: 7, minutes: 21 * 60 + 10, streak: 3, litToday: false })).not.toContain("streak:2026-12-09");
  });
});

import { num } from "../api";
describe("number parsing from Shortcuts", () => {
  it("handles thousands, decimal commas and units", () => {
    expect(num("8,400")).toBe(8400);
    expect(num("72,3")).toBe(72.3);
    expect(num("52 ms")).toBe(52);
    expect(num("")).toBeNull();
    expect(num(7.5)).toBe(7.5);
  });
});
