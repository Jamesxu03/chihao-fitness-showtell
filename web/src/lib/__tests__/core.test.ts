import { describe, it, expect } from "vitest";
import { parseMealText, itemFromRaw, matchFood, totals } from "../nutrition/estimate";
import { FOODS, violates } from "../nutrition/foods";
import { computeTargets, trendSeries, observedTdee, bmr } from "../targets/tdee";
import { RECIPES, RECIPE_BY_ID } from "../recipes/data";
import { splitRecipe } from "../recipes/portion";
import { mainProtein, suggest, safeFor } from "../recipes/suggest";
import { buildShopping, displayAmount } from "../recipes/shopping";
import { prescribe, buildWorkout, GAIN_TEMPLATES, nextTemplate } from "../training/program";
import { readiness } from "../wearables/readiness";
import { addDays } from "../time";

const LOSING_EXCLUDES = ["seafood", "pork", "lamb", "venison"];

describe("food matching and text parsing", () => {
  it("matches Chinese and English names", () => {
    expect(matchFood("牛小排")?.id).toBe("beef_short_ribs");
    expect(matchFood("short ribs")?.id).toBe("beef_short_ribs");
    expect(matchFood("鸡蛋")?.id).toBe("egg");
    expect(matchFood("希腊酸奶")?.id).toMatch(/greek_yogurt/);
  });
  it("parses amounts and units", () => {
    const { items, fraction } = parseMealText("两个鸡蛋，一片吐司，200克希腊酸奶");
    expect(fraction).toBe(1);
    const byName = Object.fromEntries(items.map((i) => [matchFood(i.name)!.id, itemFromRaw(i)]));
    expect(byName.egg.grams).toBe(100);
    expect(byName.bread_white.grams).toBe(40);
    expect(byName.greek_yogurt_0.grams).toBe(200);
  });
  it("understands eating half", () => {
    const { items, fraction } = parseMealText("牛肉饭吃了一半");
    expect(fraction).toBe(0.5);
    expect(matchFood(items[0].name)?.id).toBe("dish_beef_rice");
  });
  it("totals add up", () => {
    const t = totals([itemFromRaw({ name: "鸡胸肉", grams: 200 })]);
    expect(t.kcal).toBe(212);
    expect(t.protein).toBeCloseTo(48, 0);
  });
  it("every food has sane macros (4/4/9 rule within tolerance)", () => {
    for (const f of FOODS) {
      if (f.tags.includes("alcohol")) continue;
      const est = f.protein * 4 + f.carbs * 4 + f.fat * 9;
      expect(Math.abs(est - f.kcal), f.id).toBeLessThan(Math.max(40, f.kcal * 0.2));
    }
  });
});

describe("restrictions", () => {
  it("hidden seafood is tagged", () => {
    for (const id of ["oyster_sauce", "fish_sauce", "worcestershire", "kimchi"]) {
      expect(violates(FOODS.find((f) => f.id === id)!, LOSING_EXCLUDES), id).toBe(true);
    }
  });
  it("every recipe in the library is safe for the person losing", () => {
    for (const r of RECIPES) expect(safeFor(r, LOSING_EXCLUDES), r.id).toBe(true);
  });
  it("every recipe ingredient exists in the food table", () => {
    const ids = new Set(FOODS.map((f) => f.id));
    for (const r of RECIPES) for (const i of r.ingredients) expect(ids.has(i.food), `${r.id}:${i.food}`).toBe(true);
  });
});

describe("adaptive targets", () => {
  const A = { sex: "male" as const, age: 30, heightCm: 180, weightKg: 80, goal: "gain" as const, activity: "moderate" as const };
  it("BMR matches Mifflin–St Jeor", () => {
    expect(Math.round(bmr(A))).toBe(Math.round(10 * 80 + 6.25 * 180 - 5 * 30 + 5));
  });
  it("starts from the prior and adds a surplus for gain", () => {
    const t = computeTargets({ person: A, trend: [], intake: [] });
    expect(t.kcal).toBeGreaterThan(t.tdee);
    expect(t.protein).toBe(160);
  });
  it("learns a higher TDEE when weight is flat on high intake", () => {
    const start = "2026-11-01";
    const weights = Array.from({ length: 22 }, (_, i) => ({ day: addDays(start, i), kg: 80 }));
    const trend = trendSeries(weights);
    const intake = weights.map((w) => ({ day: w.day, kcal: 3000 }));
    const obs = observedTdee(trend, intake);
    expect(obs!.tdee).toBeCloseTo(3000, -1);
    const t = computeTargets({ person: A, trend, intake, previousTdee: 2700 });
    expect(t.tdee).toBe(2850); // capped at +150 per week
  });
  it("never goes under the floor for fat loss", () => {
    const B = { sex: "female" as const, age: 30, heightCm: 160, weightKg: 50, goal: "lose" as const, activity: "light" as const };
    expect(computeTargets({ person: B, trend: [], intake: [] }).kcal).toBeGreaterThanOrEqual(1200);
  });
});

describe("one pot, two portions", () => {
  const eaters = [
    { userId: 1, initial: "A", color: "him" as const, goal: "gain" as const, kcal: 1000, protein: 55 },
    { userId: 2, initial: "B", color: "her" as const, goal: "lose" as const, kcal: 520, protein: 40 },
  ];
  it("gives A more food and B more veg", () => {
    const s = splitRecipe(RECIPE_BY_ID["tomato-potato-short-ribs"], eaters);
    const [j, y] = s.plates;
    expect(j.kcal).toBeGreaterThan(y.kcal);
    const veg = (p: typeof j) => p.items.filter((i) => i.role === "veg").reduce((a, i) => a + i.grams, 0);
    expect(veg(y)).toBeGreaterThan(veg(j));
    expect(Math.abs(j.kcal - 1000)).toBeLessThan(250);
    expect(Math.abs(y.kcal - 520)).toBeLessThan(200);
    expect(s.rows[0].label).toBe("牛小排");
  });
  it("extra lunches double the cook amounts", () => {
    const a = splitRecipe(RECIPE_BY_ID["chicken-broccoli"], eaters);
    const b = splitRecipe(RECIPE_BY_ID["chicken-broccoli"], eaters, { extraLunches: true });
    const g = (s: typeof a) => s.cook.find((c) => c.food === "chicken_breast")!.grams;
    expect(g(b)).toBeGreaterThanOrEqual(g(a) * 2 - 10);
  });
});

describe("suggestions", () => {
  const base = { excludes: LOSING_EXCLUDES, recent: [], favourites: [], anyoneLosing: true, nowMinutes: 17 * 60, weekend: false, seed: 7 };
  it("returns 3 distinct safe options and avoids 6-hour cooks at 17:00", () => {
    const out = suggest(base);
    expect(out).toHaveLength(3);
    expect(new Set(out.map((r) => r.id)).size).toBe(3);
    for (const r of out) expect(r.minutes).toBeLessThan(300);
  });
  it("gives no dish a hidden head start: short ribs are no more common than their share of the library", () => {
    const hits = Array.from({ length: 10 }, (_, i) => suggest({ ...base, seed: i + 1 })).filter((o) => o.some((r) => r.tags.includes("short_ribs")));
    expect(hits.length).toBeLessThan(8);
  });
  it("filters by equipment", () => {
    for (const r of suggest({ ...base, equipment: "rice_cooker" })) expect(r.equipment).toBe("rice_cooker");
  });
});

describe("shopping list", () => {
  it("groups by Waitrose section and moves staples to the pantry line", () => {
    const list = buildShopping([{ portions: [{ food: "beef_short_ribs", grams: 600, role: "protein" }, { food: "olive_oil", grams: 15, role: "fat" }, { food: "egg", grams: 300, role: "protein" }], pantry: ["百里香"] }]);
    expect(list[0].section).toBe("肉和鱼");
    expect(list.find((i) => i.key.startsWith("egg"))!.display).toBe("6 个");
    expect(list.at(-1)!.section).toBe("家里有吗");
    expect(list.at(-1)!.name).toContain("橄榄油");
  });
  it("formats amounts", () => {
    expect(displayAmount("beef_short_ribs", 1240)).toBe("1.2 kg");
    expect(displayAmount("spinach", 120)).toBe("约 100 克");
  });
});

describe("training", () => {
  const slot = GAIN_TEMPLATES[1].slots[1]; // RDL 3×6–10
  it("adds weight when every set hit the top", () => {
    const p = prescribe(slot, "male", [1, 2, 3].map(() => ({ kg: 60, reps: 10, done: true, actualReps: 10 })));
    expect(p.kg).toBe(62.5);
    expect(p.reps).toBe(6);
  });
  it("adds a rep otherwise", () => {
    const p = prescribe(slot, "male", [{ kg: 60, reps: 8, done: true, actualReps: 8 }, { kg: 60, reps: 8, done: true, actualReps: 7 }, { kg: 60, reps: 8, done: true, actualReps: 7 }]);
    expect(p).toMatchObject({ kg: 60, reps: 9 });
  });
  it("trims volume on low readiness", () => {
    const w = buildWorkout(GAIN_TEMPLATES[0], "male", [], { level: "low", text: "" });
    expect(w.exercises[0].sets).toHaveLength(2);
    expect(w.adjusted).toBeTruthy();
  });
  it("rotates templates and honours a request", () => {
    expect(nextTemplate("gain", "upper_a").id).toBe("lower_a");
    expect(nextTemplate("gain", "lower_a", "腿").id).toBe("lower_b");
  });
});

describe("readiness", () => {
  it("uses WHOOP recovery bands", () => {
    expect(readiness({ day: "d", source: "whoop", recovery: 80, hrv: null, rhr: null, sleepHours: null }, []).level).toBe("good");
    expect(readiness({ day: "d", source: "whoop", recovery: 20, hrv: null, rhr: null, sleepHours: null }, []).level).toBe("low");
  });
  it("is unknown with no data (never invents a number)", () => {
    expect(readiness(undefined, []).level).toBe("unknown");
  });
});

describe("suggestion variety", () => {
  it("options differ in main protein or cooking method; asking for short ribs still gives short ribs", () => {
    for (let seed = 1; seed < 40; seed++) {
      const picks = suggest({ excludes: LOSING_EXCLUDES, recent: [], favourites: [], anyoneLosing: true, nowMinutes: 12 * 60, weekend: false, seed });
      expect(new Set(picks.map((r) => `${mainProtein(r)} ${r.equipment}`)).size).toBe(3);
    }
    const ribs = suggest({ excludes: LOSING_EXCLUDES, recent: [], favourites: [], anyoneLosing: true, nowMinutes: 12 * 60, weekend: false, seed: 3, tag: "short_ribs" });
    expect(ribs.every((r) => r.tags.includes("short_ribs"))).toBe(true);
  });
  it("late in the evening, quick dishes win", () => {
    const picks = suggest({ excludes: LOSING_EXCLUDES, recent: [], favourites: [], anyoneLosing: true, nowMinutes: 19 * 60 + 30, weekend: false, seed: 7 });
    expect(picks[0].minutes).toBeLessThanOrEqual(60);
  });
});
