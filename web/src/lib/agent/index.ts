import "server-only";
import type { User } from "../auth";
import { classify, shortReply } from "../ai/gemini";
import { LIMIT_NOTE, takeModelCall } from "../ai/budget";
import { addMessage, dayStatus } from "../service";
import { household, say, remainingLine, excludesZh, type Household, type Reply } from "./common";
import { route, equipmentIn, slotIn, tagIn, type Routed } from "./route";
import { logFood } from "./food";
import { makePlan, portionCard, shoppingList, suggestDinner } from "./dinner";
import { logWeight, status, summary } from "./progress";
import { startWorkout } from "./workout";

export type Incoming = {
  text: string;
  photo?: { id: string; data: string; mimeType: string } | null;
  source: "text" | "voice" | "photo";
};

const HELP = [
  "直接说就行，比如：",
  "「两个鸡蛋一片吐司」或拍一张照片，记一餐；",
  "「早饭吃什么」「午饭带什么」「今晚吃什么」，给三个选择和两人的份量；",
  "「出个 3 天的计划」「购物清单」，排菜和 Waitrose 清单；",
  "「体重 72.4」，记体重；「开始练」，今天的训练；",
  "「这周怎么样」，看进展。",
].join("\n");

/** Handle one chat message: save it, work out what it wants, save and return the replies. */
export async function handleMessage(me: User, input: Incoming) {
  const userMsg = await addMessage(me.id, { role: "user", text: input.text || null, photoPath: input.photo?.id ?? null });
  const h = await household(me);
  let replies: Reply[];
  try {
    replies = await dispatch(h, route(input.text, Boolean(input.photo)), input);
  } catch (e) {
    console.error("agent error", e);
    replies = [{ text: "出了点问题，没处理成功。再发一次试试？" }];
  }
  const saved = await say(me.id, replies);
  return { userMsg, replies: saved };
}

async function dispatch(h: Household, r: Routed, input: Incoming): Promise<Reply[]> {
  switch (r.intent) {
    case "log_food": return logFood(h, input);
    case "cook": {
      const card = await portionCard(h, r.recipeId, { tonight: true });
      return card ? [{ text: `${card.name}，两个人的份量：`, card }] : [{ text: "没找到这道菜。" }];
    }
    case "log_weight": return logWeight(h, r.kg, input.text);
    case "suggest_dinner": return suggestDinner(h, r);
    case "plan": return makePlan(h, r.days);
    case "shopping": return shoppingList(h);
    case "workout": return startWorkout(h, r.requested, r.skip);
    case "summary": return summary(h, r.period);
    case "status": return status(h, input.text);
    case "connect": return [{ card: { type: "connect", what: r.what, text: connectText(r.what) } }];
    case "help": return [{ text: HELP }];
    case "unknown": return understand(h, input);
  }
}

function connectText(what: "push" | "whoop" | "health"): string {
  if (what === "push") return "打开通知后，饭点、去 Waitrose 前 3 天和购物当天都会提醒一次，晚上 10 点以后不打扰。";
  if (what === "whoop") return "连上 WHOOP 后，每天的恢复分数会用来调整训练强度。";
  return "Garmin 和小米秤都先同步到 iPhone 的「健康」，再用一个捷径每天早上把心率变异性、静息心率、睡眠和体重发过来。";
}

/** Not matched by the rules: ask Gemini what it is, or answer briefly. */
async function understand(h: Household, input: Incoming): Promise<Reply[]> {
  const gate = await takeModelCall();
  if (!gate.ok) return [{ text: (gate.reason === "limit" ? LIMIT_NOTE + "\n" : "") + "这句我还不太懂。\n" + HELP }];
  const c = await classify(input.text);
  switch (c.intent) {
    case "log_food": return logFood(h, input);
    case "log_weight": return c.weightKg ? logWeight(h, c.weightKg, input.text) : [{ text: "体重是多少？比如「体重 72.4」。" }];
    case "suggest_dinner": return suggestDinner(h, { equipment: equipmentIn(input.text), tag: tagIn(input.text), tonight: true, meal: slotIn(input.text) });
    case "plan": return makePlan(h, (c.days ?? 3) >= 5 ? 7 : 3);
    case "shopping": return shoppingList(h);
    case "workout": return startWorkout(h, c.focus);
    case "summary": return summary(h, "week");
    case "status": return status(h, input.text);
    default: {
      const s = await dayStatus(h.me);
      const context = [
        `你是 ${h.me.initial} 和 ${h.partner?.initial ?? ""} 两个人的饮食和训练助手，在伦敦，只在 Waitrose 买菜。`,
        `现在跟你说话的是 ${h.me.name}（${h.me.initial}），直接回答 ${h.me.initial}，不用问是谁。回答控制在 60 个字以内，别主动提购物。`,
        `${h.me.initial} 的目标是${h.me.goal === "gain" ? "增肌" : "减脂"}。${remainingLine(h.me, s.remaining, s.proteinLeft)}`,
        h.both.filter((u) => u.excludes?.length).map((u) => `${u.initial} 不吃：${excludesZh(u.excludes)}。`).join(""),
      ].join("\n");
      const text = await shortReply(input.text, context);
      return [{ text: text || "嗯，我在。" }];
    }
  }
}
