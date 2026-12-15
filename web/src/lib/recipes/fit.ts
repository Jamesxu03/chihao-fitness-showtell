/**
 * Pair fit: how close one pot, split in two, leaves each person to their own day's target.
 * This is the first reason behind tonight's ranking (./suggest.ts). The rule is written in
 * DESIGN.md. Pure, and safe to import from client code.
 */

/**
 * How far a day may end from its target and still count as on target, as a share of the target.
 * 10% on the side that works against the goal (short for the person gaining, over for the person
 * losing) and for protein: a recipe number is itself only ±10% (../sources.ts). 20% on the other
 * side, which also covers the room a plate leaves for a snack.
 */
export const FIT_TOLERANCE = 0.1;
export const FIT_TOLERANCE_EASY = 0.2;
/** Past the tolerance, a miss on the side that works against the goal counts double. */
export const WRONG_WAY = 2;
/** Ranking points per fit point: 100 fit is worth 20 points, so a favourite (+2) is worth 10 fit points. */
export const FIT_POINTS = 1 / 5;

export type FitPerson = {
  userId: number;
  goal: "gain" | "lose";
  /** The day's targets. */
  kcalTarget: number;
  proteinTarget: number;
  /** Target less what is logged so far today. Negative when already over. */
  kcalLeft: number;
  proteinLeft: number;
};

/** What one person's plate holds. */
export type PlateTotals = { userId: number; kcal: number; protein: number };

export type PersonFit = {
  userId: number;
  /** Calories left in the day after this plate. Negative means over the target. */
  kcalAfter: number;
  /** Protein still missing after this plate; 0 when the target is met. */
  proteinShort: number;
  /** The same two, less the tolerance, as a percentage of the day's target (the wrong side doubled). */
  kcalMiss: number;
  proteinMiss: number;
  kcalFits: boolean;
  proteinFits: boolean;
  fits: boolean;
};

export type PairFit = {
  /** 100 less every person's misses, never below 0. Exactly 100 only when everyone fits. */
  fit: number;
  people: PersonFit[];
  /** True when every person's day ends on target for calories and protein. */
  fitsAll: boolean;
};

export function personFit(p: FitPerson, plate: { kcal: number; protein: number }): PersonFit {
  const kcalAfter = p.kcalLeft - plate.kcal;
  const proteinShort = Math.max(0, p.proteinLeft - plate.protein);
  const wrongWay = p.goal === "gain" ? kcalAfter > 0 : kcalAfter < 0;
  const kcalOff = Math.max(0, Math.abs(kcalAfter) - (wrongWay ? FIT_TOLERANCE : FIT_TOLERANCE_EASY) * p.kcalTarget);
  const proteinOff = Math.max(0, proteinShort - FIT_TOLERANCE * p.proteinTarget);
  const kcalMiss = p.kcalTarget > 0 ? (kcalOff / p.kcalTarget) * 100 * (wrongWay ? WRONG_WAY : 1) : 0;
  const proteinMiss = p.proteinTarget > 0 ? (proteinOff / p.proteinTarget) * 100 : 0;
  return {
    userId: p.userId, kcalAfter, proteinShort, kcalMiss, proteinMiss,
    kcalFits: kcalOff === 0, proteinFits: proteinOff === 0, fits: kcalOff === 0 && proteinOff === 0,
  };
}

/** The pair's fit for one pot: `plates` holds each person's plate from that pot. */
export function pairFit(people: FitPerson[], plates: PlateTotals[]): PairFit {
  const each = people.map((p) => personFit(p, plates.find((x) => x.userId === p.userId) ?? { kcal: 0, protein: 0 }));
  const missed = each.reduce((a, x) => a + x.kcalMiss + x.proteinMiss, 0);
  const fitsAll = each.every((x) => x.fits);
  // 100 is kept for a pot that fits everyone: any miss, however small, reads as 99 or less.
  return { fit: fitsAll ? 100 : Math.max(0, Math.min(99, Math.round(100 - missed))), people: each, fitsAll };
}

/** One person's total miss, for "closest for this person". */
export const missOf = (f: PersonFit) => f.kcalMiss + f.proteinMiss;
