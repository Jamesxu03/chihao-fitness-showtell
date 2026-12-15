/**
 * The reasons behind a suggestion, as short plain sentences. One sentence per rule in
 * score() (./suggest.ts), and nothing else: if a sentence is not backed by a Reason, it
 * must not be shown. Safe to import from client code.
 */
import { dict, t, type Lang } from "../i18n";
import { gramsText, kcalText } from "../i18n/words";
import type { PairFit } from "./fit";
import type { Reason } from "./suggest";

export type ReasonLine = { text: string; /** +1 helped, 0 no penalty, −1 held it back. */ sign: 1 | 0 | -1 };

const clock = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
const dur = (m: number, lang: Lang) => (m >= 90 ? (lang === "en" ? `${Math.round(m / 30) / 2} h` : `${Math.round(m / 30) / 2} 小时`) : lang === "en" ? `${m} min` : `${m} 分钟`);

const s = dict({
  en: {
    fit: (n: number, line: string) => `Pair fit ${n} of 100: ${line}`,
    fitsBoth: "both end the day on target",
    fitsOne: (who: string) => `${who} ends the day on target`,
    ends: (who: string, what: string) => `${who} ends ${what}`,
    kcalShort: (kcal: string) => `${kcal} short`,
    kcalOver: (kcal: string) => `${kcal} over`,
    proteinShort: (g: string) => `${g} short of protein`,
    both: " and ",
    next: "; ",
    someoneFit: "someone",
    favourite: "Saved as a favourite",
    notRecent: "Not cooked in the last 7 days",
    recent: (n: number) => (n === 1 ? "Already cooked once in the last 7 days" : `Already cooked ${n} times in the last 7 days`),
    fatLoss: (who: string) => `Fits ${who}'s lower-calorie target`,
    onePot: "Cooks in one pot",
    riceCooker: "Cooks in the rice cooker",
    readyBy: (at: string) => `Ready by ${at}`,
    tooLong: (d: string) => `Takes ${d}, longer than the time left before dinner`,
    handsOnOk: (m: number) => `Only ${m} min of hands-on work`,
    handsOnLong: (m: number, limit: number) => `${m} min of hands-on work, more than ${limit} min`,
    batch: "A weekend batch cook",
    and: " and ",
    someone: "the person losing weight",
  },
  zh: {
    fit: (n, line) => `两人契合度 ${n}/100：${line}`,
    fitsBoth: "两个人今天都在目标范围内",
    fitsOne: (who) => `${who} 今天在目标范围内`,
    ends: (who, what) => `${who} ${what}`,
    kcalShort: (kcal) => `还差 ${kcal}`,
    kcalOver: (kcal) => `多了 ${kcal}`,
    proteinShort: (g) => `蛋白质还差 ${g}`,
    both: "，",
    next: "；",
    someoneFit: "有人",
    favourite: "收藏过",
    notRecent: "最近 7 天没做过",
    recent: (n) => `最近 7 天已经做过 ${n} 次`,
    fatLoss: (who) => `适合 ${who} 更低的热量目标`,
    onePot: "一锅出",
    riceCooker: "电饭锅就能做",
    readyBy: (at) => `${at} 前能做好`,
    tooLong: (d) => `要 ${d}，比离晚饭剩下的时间长`,
    handsOnOk: (m) => `动手只要 ${m} 分钟`,
    handsOnLong: (m, limit) => `动手要 ${m} 分钟，超过 ${limit} 分钟`,
    batch: "周末适合一次多做",
    and: "和",
    someone: "减脂的人",
  },
});

export type Named = { userId: number; name: string };

/**
 * Pair fit in words: who ends the day off target after this plate, and by how much. Rounded
 * as the screen rounds them. With nobody off target it says so.
 */
export function fitLine(fit: PairFit, lang: Lang, people: Named[]): string {
  const w = t(s, lang);
  if (fit.fitsAll) return fit.people.length === 2 ? w.fitsBoth : w.fitsOne(fit.people.map((p) => people.find((x) => x.userId === p.userId)?.name ?? w.someoneFit).join(w.both));
  return fit.people.filter((p) => !p.fits).map((p) => {
    const what = [
      !p.kcalFits && (p.kcalAfter > 0 ? w.kcalShort(kcalText(Math.round(p.kcalAfter), lang)) : w.kcalOver(kcalText(Math.round(-p.kcalAfter), lang))),
      !p.proteinFits && w.proteinShort(gramsText(Math.round(p.proteinShort), lang)),
    ].filter(Boolean).join(w.both);
    return w.ends(people.find((x) => x.userId === p.userId)?.name ?? w.someoneFit, what);
  }).join(w.next);
}

/**
 * One line per reason, in score() order (pair fit first, then the strongest).
 * `losing` is the names of the people trying to lose weight, for the fat-loss line.
 * `people` gives the names for the pair-fit line.
 */
export function reasonLines(reasons: Reason[], lang: Lang, losing: string[], people: Named[] = []): ReasonLine[] {
  const w = t(s, lang);
  return reasons.map((r): ReasonLine => {
    const sign = r.points > 0 ? 1 : r.points < 0 ? -1 : 0;
    switch (r.code) {
      case "fit": return { text: w.fit(r.fit.fit, fitLine(r.fit, lang, people)), sign: r.fit.fitsAll ? 1 : -1 };
      case "favourite": return { text: w.favourite, sign };
      case "recent": return { text: r.times === 0 ? w.notRecent : w.recent(r.times), sign };
      case "fat_loss": return { text: w.fatLoss(losing.join(w.and) || w.someone), sign };
      case "one_pot": return { text: r.pot === "one_pot" ? w.onePot : w.riceCooker, sign };
      case "ready_by": return { text: w.readyBy(clock(r.readyAt)), sign };
      case "too_long": return { text: w.tooLong(dur(r.minutes, lang)), sign };
      case "hands_on": return { text: r.points < 0 ? w.handsOnLong(r.minutes, r.limit) : w.handsOnOk(r.minutes), sign };
      case "batch": return { text: w.batch, sign };
    }
  });
}
