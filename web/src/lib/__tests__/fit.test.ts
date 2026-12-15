/** Pair fit: how close one pot leaves each person to their day's target (DESIGN.md, section 16). */
import { describe, it, expect } from "vitest";
import { FIT_TOLERANCE, FIT_TOLERANCE_EASY, pairFit, personFit, type FitPerson } from "../recipes/fit";

const gain: FitPerson = { userId: 1, goal: "gain", kcalTarget: 2500, proteinTarget: 150, kcalLeft: 1000, proteinLeft: 50 };
const lose: FitPerson = { userId: 2, goal: "lose", kcalTarget: 1500, proteinTarget: 120, kcalLeft: 600, proteinLeft: 50 };

describe("pair fit", () => {
  it("a plate that lands both people on their targets is 100, and fits both", () => {
    const f = pairFit([gain, lose], [{ userId: 1, kcal: 1000, protein: 50 }, { userId: 2, kcal: 600, protein: 50 }]);
    expect(f).toMatchObject({ fit: 100, fitsAll: true });
    expect(f.people.map((p) => [p.kcalAfter, p.proteinShort])).toEqual([[0, 0], [0, 0]]);
  });

  it("the first 10% on the side that works against the goal is free, the first 20% on the other side", () => {
    // Gaining: short is the wrong side. 250 kcal short (10% of 2,500) still fits; 251 does not.
    expect(personFit(gain, { kcal: 750, protein: 50 }).fits).toBe(true);
    expect(personFit(gain, { kcal: 749, protein: 50 }).kcalFits).toBe(false);
    // Gaining: over is the easy side, free up to 20% (500 kcal).
    expect(personFit(gain, { kcal: 1500, protein: 50 }).fits).toBe(true);
    expect(personFit(gain, { kcal: 1501, protein: 50 }).kcalFits).toBe(false);
    // Losing: over is the wrong side (10% of 1,500 = 150), under is the easy side (300).
    expect(personFit(lose, { kcal: 750, protein: 50 }).fits).toBe(true);
    expect(personFit(lose, { kcal: 751, protein: 50 }).kcalFits).toBe(false);
    expect(personFit(lose, { kcal: 300, protein: 50 }).fits).toBe(true);
    expect(personFit(lose, { kcal: 299, protein: 50 }).kcalFits).toBe(false);
    expect([FIT_TOLERANCE, FIT_TOLERANCE_EASY]).toEqual([0.1, 0.2]);
  });

  it("past the tolerance, each 1% of the day's target costs a point, doubled on the side that works against the goal", () => {
    // Gaining and 500 kcal short: 250 past the free 10%, which is 10% of the target, doubled: 20 points.
    const short = personFit(gain, { kcal: 500, protein: 50 });
    expect(short.kcalMiss).toBeCloseTo(20);
    // Gaining and 750 kcal over: 250 past the free 20%, not doubled: 10 points.
    expect(personFit(gain, { kcal: 1750, protein: 50 }).kcalMiss).toBeCloseTo(10);
    // Losing and 300 kcal over: 150 past the free 10%, 10% of the target, doubled: 20 points.
    expect(personFit(lose, { kcal: 900, protein: 50 }).kcalMiss).toBeCloseTo(20);
    expect(pairFit([gain, lose], [{ userId: 1, kcal: 500, protein: 50 }, { userId: 2, kcal: 900, protein: 50 }]).fit).toBe(60);
  });

  it("protein only counts when short: 10% is free, more than the target costs nothing", () => {
    expect(personFit(lose, { kcal: 600, protein: 38 })).toMatchObject({ proteinShort: 12, proteinFits: true, proteinMiss: 0 });
    const short = personFit(lose, { kcal: 600, protein: 14 });
    expect(short).toMatchObject({ proteinShort: 36, proteinFits: false, fits: false });
    expect(short.proteinMiss).toBeCloseTo(20);
    expect(personFit(lose, { kcal: 600, protein: 90 })).toMatchObject({ proteinShort: 0, proteinFits: true });
  });

  it("100 is kept for a pot that fits everyone, and the score never goes below 0", () => {
    // One kcal past the tolerance rounds to 100 points, but reads as 99: it is still a miss.
    const near = pairFit([gain, lose], [{ userId: 1, kcal: 749, protein: 50 }, { userId: 2, kcal: 600, protein: 50 }]);
    expect(near).toMatchObject({ fit: 99, fitsAll: false });
    const far = pairFit([gain, lose], [{ userId: 1, kcal: 0, protein: 0 }, { userId: 2, kcal: 3000, protein: 0 }]);
    expect(far.fit).toBe(0);
    // A missing plate counts as an empty one.
    expect(pairFit([gain], []).people[0]).toMatchObject({ kcalAfter: 1000, proteinShort: 50 });
  });
});
