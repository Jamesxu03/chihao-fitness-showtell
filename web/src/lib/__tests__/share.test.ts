import { describe, it, expect } from "vitest";
import { shareFactors, shareFromText } from "../agent/share";

describe("who ate it", () => {
  it("reads the two of us", () => {
    expect(shareFromText("我们一起吃了火锅")).toMatchObject({ mode: "couple", withPartner: true });
    expect(shareFromText("我们俩吃了牛小排")).toMatchObject({ mode: "couple" });
    expect(shareFromText("我们两个人吃了一锅")).toMatchObject({ mode: "couple", n: 2 });
  });
  it("reads friends and head counts", () => {
    expect(shareFromText("和朋友5个人吃烤鸭")).toEqual({ mode: "group", n: 5, withPartner: false });
    expect(shareFromText("和朋友五个人吃烤鸭")).toEqual({ mode: "group", n: 5, withPartner: false });
    expect(shareFromText("我们和朋友6个人吃火锅")).toEqual({ mode: "group", n: 6, withPartner: true });
    expect(shareFromText("和同事聚餐")).toEqual({ mode: "group", n: 3, withPartner: false });
    expect(shareFromText("和朋友一起吃火锅")).toMatchObject({ mode: "group", withPartner: false });
    expect(shareFromText("两个人吃了一个披萨")).toEqual({ mode: "group", n: 2, withPartner: false });
  });
  it("leaves ordinary meals alone", () => {
    expect(shareFromText("两个鸡蛋一片吐司")).toBeNull();
    expect(shareFromText("牛肉面一碗")).toBeNull();
    expect(shareFromText("三个人份的意面我吃了一份")).toEqual({ mode: "group", n: 3, withPartner: false });
  });
  it("splits by target for the two of us, evenly with friends", () => {
    const c = shareFactors({ mode: "couple", n: 2, withPartner: true }, 3000, 1500);
    expect(c.me).toBeCloseTo(2 / 3);
    expect(c.partner).toBeCloseTo(1 / 3);
    expect(shareFactors({ mode: "group", n: 5, withPartner: false }, 3000, 1500)).toEqual({ me: 0.2, partner: null });
    expect(shareFactors({ mode: "group", n: 4, withPartner: true }, 3000, 1500)).toEqual({ me: 0.25, partner: 0.25 });
    expect(shareFactors({ mode: "solo", n: 1, withPartner: false }, 3000, 1500)).toEqual({ me: 1, partner: null });
  });
});

import { route } from "../agent/route";
describe("shared meals route to logging", () => {
  for (const t of ["我们一起吃了火锅", "和朋友5个人吃烤鸭", "我们和朋友6个人吃火锅", "和同事聚餐吃了披萨", "我们俩吃了牛小排", "晚饭和朋友四个人吃了烤肉"]) {
    it(t, () => expect(route(t).intent).toBe("log_food"));
  }
});

import { suggest } from "../recipes/suggest";
import { mealsOf, RECIPES } from "../recipes/data";
import { slotIn } from "../agent/route";
describe("three meals", () => {
  const base = { excludes: ["seafood", "pork", "lamb", "venison"], recent: [], favourites: [], anyoneLosing: true, nowMinutes: 8 * 60, weekend: false, seed: 42 };
  it("has breakfasts and lunches", () => {
    expect(RECIPES.filter((r) => mealsOf(r).includes("breakfast")).length).toBeGreaterThanOrEqual(8);
    expect(RECIPES.filter((r) => mealsOf(r).includes("lunch")).length).toBeGreaterThanOrEqual(8);
  });
  it("suggests from the right meal", () => {
    for (const meal of ["breakfast", "lunch", "dinner"] as const) {
      const picks = suggest({ ...base, meal });
      expect(picks).toHaveLength(3);
      for (const r of picks) expect(mealsOf(r), r.id).toContain(meal);
    }
  });
  it("reads which meal is asked about", () => {
    expect(slotIn("早饭吃什么")).toBe("breakfast");
    expect(slotIn("明天午饭带什么")).toBe("lunch");
    expect(slotIn("今晚吃什么")).toBe("dinner");
    expect(slotIn("吃什么")).toBeUndefined();
    expect(route("早饭吃什么")).toMatchObject({ intent: "suggest_dinner", meal: "breakfast" });
    expect(route("番茄炒蛋盖饭")).toMatchObject({ intent: "cook", recipeId: "tomato-egg-rice" });
  });
});
