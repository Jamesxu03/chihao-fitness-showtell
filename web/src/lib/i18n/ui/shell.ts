import { dict } from "..";

export const shell = dict({
  en: {
    tonight: "Tonight",
    chat: "Chat",
    today: "Today",
    activity: "Activity",
    settings: "Settings",
    streak: "Streak",
    streakOf: (n: number, lit: boolean) => `${n}-day streak${lit ? "" : ", today not lit yet"}`,
  },
  zh: {
    tonight: "今晚",
    chat: "聊天",
    today: "今日",
    activity: "记录",
    settings: "设置",
    streak: "连续天数",
    streakOf: (n, lit) => `连续 ${n} 天${lit ? "" : "，今天还没点亮"}`,
  },
});
