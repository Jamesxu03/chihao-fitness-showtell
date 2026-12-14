/**
 * The reasons behind a suggestion, as short plain sentences. One sentence per rule in
 * score() (./suggest.ts), and nothing else: if a sentence is not backed by a Reason, it
 * must not be shown. Safe to import from client code.
 */
import { dict, t, type Lang } from "../i18n";
import type { Reason } from "./suggest";

export type ReasonLine = { text: string; /** +1 helped, 0 no penalty, −1 held it back. */ sign: 1 | 0 | -1 };

const clock = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
const dur = (m: number, lang: Lang) => (m >= 90 ? (lang === "en" ? `${Math.round(m / 30) / 2} h` : `${Math.round(m / 30) / 2} 小时`) : lang === "en" ? `${m} min` : `${m} 分钟`);

const s = dict({
  en: {
    short_ribs: "Short-rib dishes are ranked higher",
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
    short_ribs: "牛小排的菜排得更靠前",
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

/**
 * One line per reason, in score() order (strongest first).
 * `losing` is the initials of the people trying to lose weight, for the fat-loss line.
 */
export function reasonLines(reasons: Reason[], lang: Lang, losing: string[]): ReasonLine[] {
  const w = t(s, lang);
  return reasons.map((r): ReasonLine => {
    const sign = r.points > 0 ? 1 : r.points < 0 ? -1 : 0;
    switch (r.code) {
      case "short_ribs": return { text: w.short_ribs, sign };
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
