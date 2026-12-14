/** The flame: the streak card on Today, the week row and the celebration after a log. */
import { dict } from "..";

const days = (n: number) => (n === 1 ? "day" : "days");
/** Text before and after a number shown in its own span. */
type Around = [string, string];

export const streak = dict({
  en: {
    /** Monday to Sunday. */
    weekdays: ["M", "T", "W", "T", "F", "S", "S"],
    thisWeek: "This week",
    usedFreeze: "Used a freeze",
    freezeTip: "A missed day uses one up, and the flame stays lit",
    freezes: (n: number) => `Freeze ×${n}`,
    /** After the big number. */
    dayStreak: "day streak",
    streakOf: (n: number) => `${n}-day streak`,
    milestone: (n: number) => `${n}-day milestone!`,
    /** Text around the number of days still to go: [before, after]. */
    toNext: (n: number, at: number): Around => ["", ` more ${days(n)} to reach ${at}`],
    firstGoal: (at: number): Around => ["First goal: ", ` ${days(at)} in a row`],
    together: (n: number): Around => ["Together for ", ` ${days(n)}`],
    farAlready: "Already a long way",
    continue: "Continue",
    partnerNotYet: (p: string) => `${p} hasn't logged today. Give a nudge?`,
    lines: [
      "One meal at a time keeps the flame lit.",
      "Today's done.",
      "Logged counts. It doesn't have to be perfect.",
      "Another day, nice and steady.",
      "Small steps add up to a long way.",
    ],
    milestones: {
      3: "Three days. The habit is taking shape.",
      7: "A full week! That earns a freeze, so a missed day won't hurt.",
      14: "Two weeks without a break. That's further than most people get.",
      30: "A month! This is just part of the day now.",
      50: "Fifty days. The flame keeps growing.",
      100: "A hundred days. Truly impressive.",
    } as Record<number, string>,
  },
  zh: {
    weekdays: ["一", "二", "三", "四", "五", "六", "日"],
    thisWeek: "这周",
    usedFreeze: "用了一次冻结",
    freezeTip: "漏一天会自动用掉一个，火苗不灭",
    freezes: (n) => `冻结 ×${n}`,
    dayStreak: "天连续",
    streakOf: (n) => `连续 ${n} 天`,
    milestone: (n) => `${n} 天里程碑！`,
    toNext: (_n, at): Around => ["再 ", ` 天到 ${at} 天`],
    firstGoal: (): Around => ["第一个目标：连续 ", " 天"],
    together: (): Around => ["两个人一起 ", " 天"],
    farAlready: "已经走得很远了",
    continue: "继续",
    partnerNotYet: (p) => `${p} 今天还没记，叫一下？`,
    lines: [
      "一顿一顿来，火苗就一直亮着。",
      "今天的份已经到手了。",
      "记下来就算数，不用完美。",
      "又是一天，稳稳的。",
      "小小一步，连起来就很长。",
    ],
    milestones: {
      3: "三天了，习惯开始成形。",
      7: "整整一周！还赚到一个冻结，漏一天也不怕。",
      14: "两周不间断，已经比大多数人走得远。",
      30: "一个月！这已经是你的日常了。",
      50: "五十天，火苗越烧越旺。",
      100: "一百天。真的很了不起。",
    },
  },
});
