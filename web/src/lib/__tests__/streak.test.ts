import { describe, it, expect } from "vitest";
import { computeStreak, goalEta } from "../streak/compute";
import { addDays } from "../time";

const days = (from: string, n: number, skip: number[] = []) =>
  Array.from({ length: n }, (_, i) => i).filter((i) => !skip.includes(i)).map((i) => addDays(from, i));

describe("flame streak", () => {
  const start = "2026-11-02"; // a Monday

  it("counts consecutive lit days, today included once lit", () => {
    const s = computeStreak(days(start, 5), start, addDays(start, 4));
    expect(s.count).toBe(5);
    expect(s.litToday).toBe(true);
    expect(s.before).toBe(4);
  });

  it("keeps the streak while today is not lit yet", () => {
    const s = computeStreak(days(start, 4), start, addDays(start, 4));
    expect(s.count).toBe(4);
    expect(s.litToday).toBe(false);
    expect(s.week[4].state).toBe("today");
  });

  it("breaks on a missed day with no freeze", () => {
    const s = computeStreak(days(start, 6, [2]), start, addDays(start, 5));
    expect(s.count).toBe(3); // days 3, 4, 5
    expect(s.week[2].state).toBe("missed");
    expect(s.best).toBe(3);
  });

  it("earns a freeze every 7 days and spends it on a missed day", () => {
    // 7 lit, miss day 7, lit days 8..9 (today = 9)
    const s = computeStreak(days(start, 10, [7]), start, addDays(start, 9));
    expect(s.count).toBe(9);
    expect(s.freezes).toBe(0);
    // today is the following Wednesday; its Monday (day 7) was covered by the freeze
    expect(s.week[0].state).toBe("frozen");
    expect(s.week[1].state).toBe("lit");
  });

  it("holds at most 2 freezes", () => {
    const s = computeStreak(days(start, 28), start, addDays(start, 27));
    expect(s.freezes).toBe(2);
    expect(s.count).toBe(28);
  });

  it("lights yesterday retroactively when it is logged later", () => {
    const without = computeStreak(days(start, 5, [3]), start, addDays(start, 4));
    const withIt = computeStreak(days(start, 5), start, addDays(start, 4));
    expect(without.count).toBe(1);
    expect(withIt.count).toBe(5);
  });

  it("reports the next milestone and a milestone day", () => {
    const s = computeStreak(days(start, 7), start, addDays(start, 6));
    expect(s.milestone).toBe(7);
    expect(s.next).toEqual({ at: 14, inDays: 7 });
    const t = computeStreak(days(start, 5), start, addDays(start, 4));
    expect(t.milestone).toBeNull();
    expect(t.next).toEqual({ at: 7, inDays: 2 });
  });

  it("does not count days before the account started as missed", () => {
    const s = computeStreak([start], start, start);
    expect(s.count).toBe(1);
    expect(s.week[0].state).toBe("lit");
    expect(s.week[1].state).toBe("future");
  });
});

describe("goal ETA", () => {
  it("gives weeks when moving toward the goal", () => {
    expect(goalEta(72, 78, 0.25)).toBe(24);
    expect(goalEta(60, 55, -0.5)).toBe(10);
  });
  it("is null when moving away or flat", () => {
    expect(goalEta(72, 78, -0.2)).toBeNull();
    expect(goalEta(72, 78, 0)).toBeNull();
    expect(goalEta(null, 78, 0.3)).toBeNull();
  });
});
