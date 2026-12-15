/** suggest() returns the reasons score() used, and only those (CHALLENGE_PLAN.md, Phase 3). */
import { describe, it, expect } from "vitest";
import { JITTER, score, suggest, type Reason, type SuggestInput } from "../recipes/suggest";
import { reasonLines } from "../recipes/reasons";
import { RECIPES, RECIPE_BY_ID, mealsOf, type Recipe } from "../recipes/data";
import { FIT_POINTS, type FitPerson } from "../recipes/fit";
import { splitRecipe, type Eater } from "../recipes/portion";
import { CHINESE } from "../i18n";

const base: SuggestInput = { excludes: ["beef"], recent: [], favourites: [], anyoneLosing: true, nowMinutes: 18 * 60, weekend: false, seed: 7 };
const dinners = RECIPES.filter((r) => mealsOf(r).includes("dinner"));
const find = (reasons: Reason[], code: Reason["code"]) => reasons.find((r) => r.code === code);
const fixed = () => 0;

/** Two made-up people at 18:00: one gaining with a lot left to eat, one losing with little. */
const fitPeople: FitPerson[] = [
  { userId: 1, goal: "gain", kcalTarget: 2700, proteinTarget: 140, kcalLeft: 1200, proteinLeft: 55 },
  { userId: 2, goal: "lose", kcalTarget: 1300, proteinTarget: 130, kcalLeft: 600, proteinLeft: 60 },
];
const fitEaters: Eater[] = [
  { userId: 1, initial: "A", color: "him", goal: "gain", kcal: 1050, protein: 55 },
  { userId: 2, initial: "B", color: "her", goal: "lose", kcal: 450, protein: 60 },
];
const pair: NonNullable<SuggestInput["pair"]> = {
  people: fitPeople,
  plates: (r: Recipe) => splitRecipe(r, fitEaters).plates.map((p) => ({ userId: p.userId, kcal: p.kcal, protein: p.protein })),
};
const named = [{ userId: 1, name: "A" }, { userId: 2, name: "B" }];

describe("suggest() reasons", () => {
  it("every option comes back with its reasons", () => {
    const out = suggest(base);
    expect(out).toHaveLength(3);
    for (const r of out) expect(r.reasons.length).toBeGreaterThan(0);
  });

  it("the reasons add up to the score; only the tie-break jitter is left over", () => {
    for (const meal of ["breakfast", "lunch", "dinner"] as const) {
      for (const weekend of [false, true]) {
        const inp = { ...base, meal, weekend, recent: [dinners[0].id, dinners[0].id, dinners[1].id], favourites: [dinners[2].id], anyoneLosing: true };
        for (const r of RECIPES.filter((x) => mealsOf(x).includes(meal))) {
          const s = score(r, inp, () => 0.5);
          const sum = s.reasons.reduce((a, x) => a + x.points, 0);
          expect(s.score - sum).toBeCloseTo(0.5 * JITTER);
          const zero = score(r, inp, fixed);
          expect(zero.score).toBeCloseTo(sum);
        }
      }
    }
  });

  it("says when a recipe was cooked recently, and when it wasn't", () => {
    const r = dinners[0];
    expect(find(score(r, { ...base, recent: [r.id, r.id] }, fixed).reasons, "recent")).toEqual({ code: "recent", times: 2, points: -5 });
    expect(find(score(r, base, fixed).reasons, "recent")).toEqual({ code: "recent", times: 0, points: 0 });
    expect(reasonLines([{ code: "recent", times: 0, points: 0 }], "en", [])[0]).toEqual({ text: "Not cooked in the last 7 days", sign: 0 });
    expect(reasonLines([{ code: "recent", times: 2, points: -5 }], "en", [])[0]).toEqual({ text: "Already cooked 2 times in the last 7 days", sign: -1 });
  });

  it("gives a ready-by time when it fits before dinner, and says so when it doesn't", () => {
    const quick = dinners.find((r) => r.minutes <= 40)!;
    const slow = dinners.find((r) => r.minutes >= 180)!;
    const at = 19 * 60;
    expect(find(score(quick, { ...base, nowMinutes: at }, fixed).reasons, "ready_by")).toEqual({ code: "ready_by", readyAt: at + quick.minutes, points: 0 });
    expect(find(score(quick, { ...base, nowMinutes: at }, fixed).reasons, "too_long")).toBeUndefined();
    const long = find(score(slow, { ...base, nowMinutes: at }, fixed).reasons, "too_long");
    expect(long).toMatchObject({ code: "too_long", minutes: slow.minutes, minutesLeft: 90 });
    expect(long!.points).toBeLessThan(0);
    expect(reasonLines([{ code: "ready_by", readyAt: 19 * 60 + 40, points: 0 }], "en", [])[0].text).toBe("Ready by 19:40");
  });

  it("names the person losing weight only for fat-loss recipes, and only if someone is losing", () => {
    const lean = dinners.find((r) => r.tags.includes("fat_loss"))!;
    const other = dinners.find((r) => !r.tags.includes("fat_loss"))!;
    expect(find(score(lean, base, fixed).reasons, "fat_loss")).toEqual({ code: "fat_loss", points: 1 });
    expect(find(score(other, base, fixed).reasons, "fat_loss")).toBeUndefined();
    expect(find(score(lean, { ...base, anyoneLosing: false }, fixed).reasons, "fat_loss")).toBeUndefined();
    expect(reasonLines([{ code: "fat_loss", points: 1 }], "en", ["B"])[0]).toEqual({ text: "Fits B's lower-calorie target", sign: 1 });
  });

  it("favourites, one-pot, weekday hands-on time and weekend batch cooks; no hidden bonus for any dish", () => {
    // Short ribs used to get +3 that nobody could see or change. A preference is now a saved favourite.
    const ribs = RECIPES.find((r) => r.tags.includes("short_ribs"))!;
    expect(score(ribs, { ...base, excludes: [] }, fixed).reasons.map((x) => x.code)).not.toContain("short_ribs");
    const fav = dinners[3];
    expect(find(score(fav, { ...base, favourites: [fav.id] }, fixed).reasons, "favourite")?.points).toBe(2);
    const pot = dinners.find((r) => r.tags.includes("one_pot"));
    if (pot) expect(find(score(pot, base, fixed).reasons, "one_pot")).toMatchObject({ pot: "one_pot", points: 0.5 });
    const fiddly = dinners.find((r) => r.activeMinutes > 30);
    if (fiddly) expect(find(score(fiddly, base, fixed).reasons, "hands_on")).toMatchObject({ points: -1, limit: 30 });
    // Weekends have no hands-on rule for dinner, so no hands-on reason either.
    expect(find(score(dinners[0], { ...base, weekend: true }, fixed).reasons, "hands_on")).toBeUndefined();
    const batch = dinners.find((r) => r.tags.includes("batch"));
    if (batch) {
      expect(find(score(batch, { ...base, weekend: true }, fixed).reasons, "batch")?.points).toBe(1);
      expect(find(score(batch, base, fixed).reasons, "batch")).toBeUndefined();
    }
  });

  it("puts the strongest reasons first", () => {
    const r = RECIPE_BY_ID[dinners[0].id];
    const reasons = score(r, { ...base, recent: [r.id, r.id], favourites: [r.id] }, fixed).reasons;
    const sizes = reasons.map((x) => Math.abs(x.points));
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    expect(reasons[0].code).toBe("recent");
  });

  it("with both people's numbers, pair fit is a reason, comes first and still adds up", () => {
    for (const r of dinners) {
      const s = score(r, { ...base, excludes: [], pair, recent: [r.id], favourites: [r.id] }, fixed);
      expect(s.reasons[0].code).toBe("fit");
      const fit = s.reasons[0] as Extract<Reason, { code: "fit" }>;
      expect(fit.points).toBeCloseTo(fit.fit.fit * FIT_POINTS);
      expect(s.score).toBeCloseTo(s.reasons.reduce((a, x) => a + x.points, 0));
      // The "lighter dish" tag stands in for fit; with the real numbers it is not counted as well.
      expect(find(s.reasons, "fat_loss")).toBeUndefined();
    }
    // Without the numbers (a week plan, breakfast, lunch) there is no fit reason.
    expect(find(score(dinners[0], base, fixed).reasons, "fit")).toBeUndefined();
    expect(find(score(RECIPES.find((r) => mealsOf(r).includes("breakfast"))!, { ...base, meal: "breakfast", pair }, fixed).reasons, "fit")).toBeUndefined();
  });

  it("pair fit outweighs a favourite: 100 fit is 20 points, a favourite is 2", () => {
    const out = suggest({ ...base, excludes: [], pair, count: dinners.length });
    const fits = out.filter((r) => r.fit!.fitsAll), misses = out.filter((r) => r.fit!.fit <= 85);
    expect(fits.length).toBeGreaterThan(0);
    expect(misses.length).toBeGreaterThan(0);
    // Make the worst-fitting dish a favourite: it still ranks below every dish that fits both.
    const worst = misses.at(-1)!;
    const again = suggest({ ...base, excludes: [], pair, favourites: [worst.id], count: dinners.length });
    const at = (id: string) => again.findIndex((r) => r.id === id);
    for (const f of fits) expect(at(f.id), f.id).toBeLessThan(at(worst.id));
    expect(find(again[at(worst.id)].reasons, "favourite")?.points).toBe(2);
  });

  it("when nothing fits both, the three options are the trade-off: best all-round, closest for each", () => {
    // The person losing has almost nothing left: every plate puts them over, or leaves the other short.
    const tight: NonNullable<SuggestInput["pair"]> = { ...pair, people: [fitPeople[0], { ...fitPeople[1], kcalLeft: 120, proteinLeft: 70 }] };
    const out = suggest({ ...base, excludes: [], pair: tight });
    expect(out).toHaveLength(3);
    expect(out.every((r) => !r.fit!.fitsAll)).toBe(true);
    const roles = out.flatMap((r) => r.roles ?? []);
    expect(roles).toContainEqual({ kind: "compromise" });
    expect(roles).toContainEqual({ kind: "closest", userId: 1 });
    expect(roles).toContainEqual({ kind: "closest", userId: 2 });
    // Best first, and the best all-round option leads.
    expect(out.map((r) => r.score)).toEqual([...out.map((r) => r.score)].sort((a, b) => b - a));
    expect(out[0].roles).toContainEqual({ kind: "compromise" });
    // With a fit on the table there are no roles: it is an ordinary ranking.
    for (const r of suggest({ ...base, excludes: [], pair })) expect(r.roles).toBeUndefined();
  });

  it("every reason reads as a sentence in both languages, with no Chinese in English", () => {
    const all = RECIPES.flatMap((r) => [false, true].flatMap((weekend) => (["breakfast", "lunch", "dinner"] as const).flatMap((meal) => [undefined, pair].flatMap((p) =>
      score(r, { ...base, meal, weekend, recent: [r.id], favourites: [r.id], excludes: [], pair: p }, fixed).reasons))));
    const codes = new Set(all.map((x) => x.code));
    expect(codes.size).toBeGreaterThanOrEqual(9);
    for (const line of reasonLines(all, "en", ["B"], named)) {
      expect(line.text.length).toBeGreaterThan(5);
      expect(line.text).not.toMatch(CHINESE);
    }
    for (const line of reasonLines(all, "zh", ["B"], named)) expect(line.text).toMatch(CHINESE);
    // The fit sentence names who is left off target, and by how much.
    const fits = reasonLines(all.filter((x) => x.code === "fit"), "en", [], named).map((x) => x.text);
    expect(fits.some((x) => /^Pair fit 100 of 100: both end the day on target$/.test(x))).toBe(true);
    expect(fits.some((x) => /^Pair fit \d+ of 100: [AB] ends .*(short|over)/.test(x))).toBe(true);
  });
});
