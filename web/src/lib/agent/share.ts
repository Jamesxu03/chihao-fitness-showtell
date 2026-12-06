/**
 * Who ate a meal, and each person's share of it. Pure, so it can be tested.
 *
 * - solo:   one person ate all of it.
 * - couple: the two of us shared it; split by each person's daily calorie target,
 *           so the one gaining gets more than the one losing.
 * - group:  eaten with friends; the whole table divided by the head count, and the
 *           partner gets the same share if they were there too.
 */
export type MealShare = { mode: "solo" | "couple" | "group"; n: number; withPartner: boolean };

export const SOLO: MealShare = { mode: "solo", n: 1, withPartner: false };
export const MAX_PEOPLE = 20;

const CN: Record<string, number> = { 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };

/** Head count named in the text: 「5个人」「五个人」「我们6人」. */
function headCount(t: string): number | null {
  const m = t.match(/(\d{1,2}|十[一二]?|[两二三四五六七八九])\s*(?:个)?\s*人/);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : CN[m[1]];
  return n && n >= 2 && n <= MAX_PEOPLE ? n : null;
}

/** Reads 「我们一起吃」「和朋友 5 个人吃烤鸭」 etc. Returns null when nothing says it was shared. */
export function shareFromText(t: string): MealShare | null {
  const us = /我们|咱们|咱俩|我俩/.test(t);
  const friends = /朋友|同事|同学|聚餐|一大桌|请客|家人|爸妈/.test(t);
  const n = headCount(t);
  if (n === 2 && !friends) return us ? { mode: "couple", n: 2, withPartner: true } : { mode: "group", n: 2, withPartner: false };
  if (n) return { mode: "group", n, withPartner: us && n >= 3 };
  if (friends) return { mode: "group", n: us ? 4 : 3, withPartner: us };
  if (/我们(俩|两个)?一起吃|我们俩|咱俩|我俩|两个人(一起)?吃|一起吃的?/.test(t)) return { mode: "couple", n: 2, withPartner: true };
  return null;
}

/** Fraction of the whole meal each of us ate. `partner` is null when they are not logged. */
export function shareFactors(s: MealShare, myKcalTarget: number, partnerKcalTarget: number | null): { me: number; partner: number | null } {
  if (s.mode === "couple" && partnerKcalTarget) {
    const a = Math.max(1, myKcalTarget);
    const b = Math.max(1, partnerKcalTarget);
    return { me: a / (a + b), partner: b / (a + b) };
  }
  if (s.mode === "group") {
    const n = Math.min(MAX_PEOPLE, Math.max(2, Math.round(s.n)));
    return { me: 1 / n, partner: s.withPartner && partnerKcalTarget ? 1 / n : null };
  }
  return { me: 1, partner: null };
}

export function shareLabel(s: MealShare, wholeKcal: number): string | null {
  if (s.mode === "couple") return `两个人一起吃，整份约 ${Math.round(wholeKcal)} 大卡，按各自的目标分`;
  if (s.mode === "group") return `整桌约 ${Math.round(wholeKcal)} 大卡 ÷ ${s.n} 人`;
  return null;
}
