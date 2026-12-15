/**
 * The Today screen. `ask` and `cook` are sent to the chat as typed text, so the server's
 * fixed rules must know them: change them together.
 */
import { dict } from "..";

const n_ = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const today = dict({
  en: {
    noServer: "Can't reach the server. Pull down to refresh.",
    // Streak card
    litToday: "Today's flame is lit",
    aboutToGoOut: "The flame is about to go out. Say what was eaten to keep it.",
    logToLight: "Log one meal to light today",
    logFirst: "Log one meal to light day one",
    waitFor: (p: string) => `, waiting for ${p} to log a meal`,
    partnerLogged: (p: string, me: string) => `, ${p} has logged, only ${me} to go`,
    // The hero number
    over: (i: string) => `${i} is over today by`,
    leftToEat: (i: string) => `${i}, left to eat today`,
    canStillEat: (i: string) => `${i} can still eat today`,
    eatenTarget: "Eaten / target",
    overNote: "Eat as normal tomorrow. The flame is safe.",
    // Meals
    mealsLabel: "Today's meals",
    protein: (g: string) => `Protein ${g}`,
    cookedTonight: (name: string) => `Cooked ${name} tonight`,
    leftover: (time: string, name: string) => `${time} leftover ${name} from yesterday`,
    planned: (time: string, name: string, dinner: boolean) => `${time} ${dinner ? `cook ${name}` : name}`,
    eatenYet: "Eaten? Just say so.",
    heatUp: "Just heat it up",
    notLogged: (meal: string) => `${meal} not logged. Add it now`,
    tomorrowOpen: "Tomorrow's dinner isn't decided yet",
    notDecided: (meal: string) => `${meal} isn't decided yet`,
    photoOrLine: "A photo or one line is enough",
    threeIdeas: "Tap for three ideas",
    /** Sent to the chat. */
    ask: { breakfast: "What's for breakfast?", lunch: "What's for lunch?", dinner: "What's for dinner tonight?", tomorrow: "What's for dinner tomorrow?" },
    cook: (name: string) => `Cook ${name}`,
    startWorkout: "Start workout",
    shoppingList: "Shopping list",
    // Training, weight, shopping, fridge
    tile: { workout: "W", rest: "R", shop: "S", fridge: "F" },
    workoutDone: (title: string) => `Done today: ${title}`,
    restDay: "Rest day today",
    workoutToday: (title: string) => `Today: ${title}`,
    /** Rest day with the readiness line minus its training advice. */
    restWith: (readiness: string | null) => {
      const note = (readiness ?? "").replace(/[:,]?\s*(train|go)\b.*$/i, "").trim();
      return note ? `Rest day today. ${note}` : "Rest day today";
    },
    weight: "Weight ",
    perWeek: (r: string) => `${r} kg a week`,
    goal: (kg: string) => `Goal ${kg}`,
    goalReached: (kg: string) => `Goal of ${kg} kg reached`,
    eta: (weeks: number, kg: string) => `At this pace, about ${n_(weeks, "week")} to ${kg} kg`,
    weighIn: "Weigh in the morning before eating. Then just say the number in chat.",
    shopLeft: (n: number) => `${n_(n, "thing")} left on the Waitrose list`,
    fridge: (names: string) => `In the fridge: ${names}`,
    // Partner
    partnerOver: (p: string, kcal: string) => `${p} is ${kcal} over today`,
    partnerLeft: (p: string, gain: boolean, kcal: string) => (gain ? `${p} has ${kcal} left to eat today` : `${p} can still eat ${kcal} today`),
    partnerMeals: (n: number) => `${n_(n, "meal")} logged`,
    partnerTrained: (title: string) => `, finished ${title}`,
  },
  zh: {
    noServer: "连不上服务器，下拉刷新试试。",
    litToday: "今天的火苗点亮了",
    aboutToGoOut: "火苗快灭了，说一句吃了什么就能保住",
    logToLight: "记一顿就能点亮今天",
    logFirst: "记一顿，点亮第一天",
    waitFor: (p) => `，等 ${p} 记一顿`,
    partnerLogged: (p) => `，${p} 已经记了，就差你`,
    over: (i) => `${i} 今天多吃了`,
    leftToEat: (i) => `${i} 今天还要吃`,
    canStillEat: (i) => `${i} 今天还能吃`,
    eatenTarget: "已吃 / 目标",
    overNote: "明天照常就好，火苗不受影响。",
    mealsLabel: "今天三餐",
    protein: (g) => `蛋白质 ${g}`,
    cookedTonight: (name) => `今晚做了${name}`,
    leftover: (time, name) => `${time} 吃昨天多做的${name}`,
    planned: (time, name, dinner) => `${time} ${dinner ? "做" : "吃"}${name}`,
    eatenYet: "吃了吗？吃了就说一声",
    heatUp: "热一下就行",
    notLogged: (meal) => `${meal}没记，补一下`,
    tomorrowOpen: "明天晚饭还没定",
    notDecided: (meal) => `${meal}还没定`,
    photoOrLine: "拍张照或说一句就行",
    threeIdeas: "点一下，给三个选择",
    ask: { breakfast: "早饭吃什么", lunch: "午饭吃什么", dinner: "今晚吃什么", tomorrow: "明天吃什么" },
    cook: (name) => `做${name}`,
    startWorkout: "开始练",
    shoppingList: "购物清单",
    tile: { workout: "练", rest: "休", shop: "买", fridge: "冰" },
    workoutDone: (title) => `今天练完了「${title}」`,
    restDay: "今天休息",
    workoutToday: (title) => `今天练「${title}」`,
    restWith: (readiness) => `今天休息${readiness ? `，${readiness.replace(/，?按计划练|，?正常练，别冲重量/, "")}` : ""}`,
    weight: "体重 ",
    perWeek: (r) => `每周 ${r} kg`,
    goal: (kg) => `目标 ${kg}`,
    goalReached: (kg) => `到目标 ${kg} kg 了`,
    eta: (weeks, kg) => `照这个速度，约 ${weeks} 周到 ${kg} kg`,
    weighIn: "早上空腹称一下，在聊天里说个数就行。",
    shopLeft: (n) => `Waitrose 清单还有 ${n} 样没买`,
    fridge: (names) => `冰箱里还有${names}`,
    partnerOver: (p, kcal) => `${p} 今天多了 ${kcal}`,
    partnerLeft: (p, gain, kcal) => `${p} 今天${gain ? "还要吃" : "还能吃"} ${kcal}`,
    partnerMeals: (n) => `记了 ${n} 顿`,
    partnerTrained: (title) => `，练完了「${title}」`,
  },
});
