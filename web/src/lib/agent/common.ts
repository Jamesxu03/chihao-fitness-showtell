import "server-only";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { allUsers, type User } from "../auth";
import { addMessage } from "../service";
import type { Card, PersonRef } from "./cards";
import { dict, t, type Lang } from "../i18n";
import { kcalText } from "../i18n/words";
import { logTitle } from "../i18n/food";
import { getLang } from "../i18n/server";

/** `lang` is the language every reply and card for this request is written in. */
export type Household = { me: User; partner: User | null; both: User[]; lang: Lang };

/** Both people, "him" first so tables always have the same column order. Language from the cookie unless given. */
export async function household(me: User, lang?: Lang): Promise<Household> {
  const users = await allUsers();
  const partner = users.find((u) => u.id !== me.id) ?? null;
  const both = [...users].sort((a, b) => (a.color === "him" ? -1 : b.color === "him" ? 1 : a.id - b.id));
  return { me, partner, both, lang: lang ?? await getLang() };
}

export function ref(u: User): PersonRef {
  return { userId: u.id, initial: u.initial, name: u.name, color: u.color as PersonRef["color"], goal: u.goal as PersonRef["goal"] };
}

export type Reply = { text?: string | null; card?: Card | null };

/** Save assistant replies for this user; returns the stored rows. */
export async function say(userId: number, replies: Reply[]) {
  const rows = [];
  for (const r of replies) rows.push(await addMessage(userId, { role: "assistant", text: r.text ?? null, card: (r.card as never) ?? null }));
  return rows;
}

export async function savePhoto(userId: number, data: Buffer, mime: string): Promise<string> {
  const db = await getDb();
  const id = crypto.randomBytes(12).toString("base64url");
  await db.insert(schema.photos).values({ id, userId, mime, data: data.toString("base64") });
  return id;
}

export async function loadPhoto(id: string) {
  const db = await getDb();
  const r = await db.select().from(schema.photos).where(eq(schema.photos.id, id)).limit(1);
  return r[0] ?? null;
}

export const kcalWord = (n: number) => `${Math.round(n).toLocaleString("en-GB")} 大卡`;

const line = dict({
  en: {
    over: (who: string, kcal: string) => `${who} is ${kcal} over today. Just eat as normal tomorrow.`,
    done: (who: string) => `${who} has eaten just the right amount today.`,
    left: (who: string, gain: boolean, kcal: string, protein: number | null) =>
      (gain ? `${who} has ${kcal} left to eat today` : `${who} can still eat ${kcal} today`) + (protein != null ? `, and ${protein} g protein to go.` : "."),
  },
  zh: {
    over: (who, kcal) => `${who} 今天多了 ${kcal}，明天照常就好。`,
    done: (who) => `${who} 今天正好吃够了。`,
    left: (who, gain, kcal, protein) => `${who} 今天${gain ? "还要吃" : "还能吃"} ${kcal}${protein != null ? `，蛋白质还差 ${protein} 克` : ""}。`,
  },
});

/** "还要吃" / "left to eat" for the person gaining, "还能吃" / "can still eat" for the person losing (DESIGN.md §12). */
export function remainingLine(u: Pick<User, "name" | "goal">, remaining: number, proteinLeft: number, lang: Lang = "zh"): string {
  const s = t(line, lang);
  if (remaining < -50) return s.over(u.name, kcalText(-remaining, lang));
  if (remaining <= 50) return s.done(u.name);
  return s.left(u.name, u.goal === "gain", kcalText(remaining, lang), proteinLeft >= 10 ? proteinLeft : null);
}

export const EXCLUDE_ZH: Record<string, string> = { seafood: "海鲜", fish: "鱼", pork: "猪肉", lamb: "羊肉", venison: "鹿肉", beef: "牛肉", chicken: "鸡肉", dairy: "奶制品", gluten: "麸质" };
export const excludesZh = (xs: string[]) => xs.map((x) => EXCLUDE_ZH[x] ?? x).join("、");

/** A stored log's title for display: as stored in Chinese (unchanged), rebuilt in English. */
export const shownTitle = (l: Parameters<typeof logTitle>[0], lang: Lang) => (lang === "zh" ? l.title : logTitle(l, lang));
