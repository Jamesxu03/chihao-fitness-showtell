import "server-only";
import type { User } from "../auth";
import { classify, shortReply } from "../ai/gemini";
import { limitNote, takeModelCall } from "../ai/budget";
import { dict, t } from "../i18n";
import { excludesText } from "../i18n/words";
import { addMessage, dayStatus } from "../service";
import { household, say, remainingLine, excludesZh, type Household, type Reply } from "./common";
import { route, equipmentIn, slotIn, tagIn, type Routed } from "./route";
import { logFood } from "./food";
import { portionCard, shoppingList, suggestDinner } from "./dinner";
import { planProposalReplies, proposalCard, proposeShopping } from "../proposals";
import { logWeight, status, summary } from "./progress";
import { startWorkout } from "./workout";

export type Incoming = {
  text: string;
  photo?: { id: string; data: string; mimeType: string } | null;
  source: "text" | "voice" | "photo";
};

const s = dict({
  en: {
    help: [
      "Just say it, for example:",
      "\"two eggs and toast\", or send a photo, to log a meal;",
      "\"What's for breakfast?\", \"What's for lunch?\", \"What's for dinner tonight?\" for three choices and portions for two;",
      "\"Plan 3 days\" or \"Shopping list\" for the meals and a Waitrose list;",
      "\"72.4 today\" to log weight; \"Start workout\" for today's training;",
      "\"How was this week?\" to see progress.",
    ].join("\n"),
    failed: "Something went wrong and that didn't go through. Try sending it again?",
    portions: (name: string) => `${name}: portions for two.`,
    noRecipe: "I couldn't find that recipe.",
    unclear: "I don't quite follow that yet.",
    askWeight: "What's the weight? For example \"72.4 today\".",
    here: "I'm here.",
    push: "With notifications on, you get one reminder at meal times, 3 days before the Waitrose shop and on shopping day. Nothing after 10 pm.",
    whoop: "With WHOOP connected, each day's recovery score sets how hard the workout is.",
    health: "Garmin and the Xiaomi scale sync to Apple Health on the iPhone first; then a Shortcut sends HRV, resting heart rate, sleep and weight here each morning.",
    context: (h: Household, line: string) => [
      `You help ${h.me.initial} and ${h.partner?.initial ?? ""} with food and training. They live in London and shop only at Waitrose.`,
      `You're talking to ${h.me.name} (${h.me.initial}); answer ${h.me.initial} directly, no need to ask who it is. Keep it under 40 words and don't bring up shopping.`,
      `${h.me.initial}'s goal is to ${h.me.goal === "gain" ? "build muscle" : "lose fat"}. ${line}`,
      h.both.filter((u) => u.excludes?.length).map((u) => `${u.initial} doesn't eat: ${excludesText(u.excludes, "en")}.`).join(" "),
    ].join("\n"),
  },
  zh: {
    help: [
      "直接说就行，比如：",
      "「两个鸡蛋一片吐司」或拍一张照片，记一餐；",
      "「早饭吃什么」「午饭带什么」「今晚吃什么」，给三个选择和两人的份量；",
      "「出个 3 天的计划」「购物清单」，排菜和 Waitrose 清单；",
      "「体重 72.4」，记体重；「开始练」，今天的训练；",
      "「这周怎么样」，看进展。",
    ].join("\n"),
    failed: "出了点问题，没处理成功。再发一次试试？",
    portions: (name) => `${name}，两个人的份量：`,
    noRecipe: "没找到这道菜。",
    unclear: "这句我还不太懂。",
    askWeight: "体重是多少？比如「体重 72.4」。",
    here: "嗯，我在。",
    push: "打开通知后，饭点、去 Waitrose 前 3 天和购物当天都会提醒一次，晚上 10 点以后不打扰。",
    whoop: "连上 WHOOP 后，每天的恢复分数会用来调整训练强度。",
    health: "Garmin 和小米秤都先同步到 iPhone 的「健康」，再用一个捷径每天早上把心率变异性、静息心率、睡眠和体重发过来。",
    context: (h, line) => [
      `你是 ${h.me.initial} 和 ${h.partner?.initial ?? ""} 两个人的饮食和训练助手，在伦敦，只在 Waitrose 买菜。`,
      `现在跟你说话的是 ${h.me.name}（${h.me.initial}），直接回答 ${h.me.initial}，不用问是谁。回答控制在 60 个字以内，别主动提购物。`,
      `${h.me.initial} 的目标是${h.me.goal === "gain" ? "增肌" : "减脂"}。${line}`,
      h.both.filter((u) => u.excludes?.length).map((u) => `${u.initial} 不吃：${excludesZh(u.excludes)}。`).join(""),
    ].join("\n"),
  },
});

/** Handle one chat message: save it, work out what it wants, save and return the replies. */
export async function handleMessage(me: User, input: Incoming) {
  const userMsg = await addMessage(me.id, { role: "user", text: input.text || null, photoPath: input.photo?.id ?? null });
  const h = await household(me);
  let replies: Reply[];
  try {
    replies = await dispatch(h, route(input.text, Boolean(input.photo)), input);
  } catch (e) {
    console.error("agent error", e);
    replies = [{ text: t(s, h.lang).failed }];
  }
  const saved = await say(me.id, replies);
  return { userMsg, replies: saved };
}

async function dispatch(h: Household, r: Routed, input: Incoming): Promise<Reply[]> {
  const w = t(s, h.lang);
  switch (r.intent) {
    case "log_food": return logFood(h, input);
    case "cook": {
      const card = await portionCard(h, r.recipeId, { tonight: true });
      return card ? [{ text: w.portions(card.name), card }] : [{ text: w.noRecipe }];
    }
    case "log_weight": return logWeight(h, r.kg, input.text);
    case "suggest_dinner": return suggestDinner(h, r);
    case "plan": return planProposalReplies(h, r.days);
    case "shopping": return shopping(h);
    case "workout": return startWorkout(h, r.requested, r.skip);
    case "summary": return summary(h, r.period);
    case "status": return status(h, input.text);
    case "connect": return [{ card: { type: "connect", what: r.what, text: w[r.what] } }];
    case "help": return [{ text: w.help }];
    case "unknown": return understand(h, input);
  }
}

/** The list, then (when a rule has one) a proposed change to it, which waits for a yes. */
async function shopping(h: Household): Promise<Reply[]> {
  const replies = await shoppingList(h);
  const p = replies.some((r) => r.card?.type === "shopping") ? await proposeShopping() : null;
  return p ? [...replies, { card: await proposalCard(p, h.lang) }] : replies;
}

/** Not matched by the rules: ask Gemini what it is, or answer briefly. */
async function understand(h: Household, input: Incoming): Promise<Reply[]> {
  const w = t(s, h.lang);
  const gate = await takeModelCall();
  if (!gate.ok) return [{ text: (gate.reason === "limit" ? limitNote(h.lang) + "\n" : "") + w.unclear + "\n" + w.help }];
  const c = await classify(input.text);
  switch (c.intent) {
    case "log_food": return logFood(h, input);
    case "log_weight": return c.weightKg ? logWeight(h, c.weightKg, input.text) : [{ text: w.askWeight }];
    case "suggest_dinner": return suggestDinner(h, { equipment: equipmentIn(input.text), tag: tagIn(input.text), tonight: true, meal: slotIn(input.text) });
    case "plan": return planProposalReplies(h, (c.days ?? 3) >= 5 ? 7 : 3);
    case "shopping": return shopping(h);
    case "workout": return startWorkout(h, c.focus);
    case "summary": return summary(h, "week");
    case "status": return status(h, input.text);
    default: {
      const st = await dayStatus(h.me);
      const text = await shortReply(input.text, w.context(h, remainingLine(h.me, st.remaining, st.proteinLeft, h.lang)), h.lang);
      return [{ text: text || w.here }];
    }
  }
}
