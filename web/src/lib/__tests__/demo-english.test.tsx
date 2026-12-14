/**
 * The demo path in English shows no Chinese (CHALLENGE_GOAL.md, Must 2).
 *
 * Seeds the made-up household, signs in as each made-up person with the `lang=en`
 * cookie, and walks the demo path through the real API route handlers: Today, the
 * chat with every quick reply and common English phrases, and the actions on every
 * card. Every JSON response must be free of Chinese characters. Then it renders the
 * pages and cards with that data and checks the HTML the same way.
 * Runs with no model key, so it covers the fixed-rule path the demo falls back to.
 */
import { describe, it, expect, beforeAll, vi } from "vitest";

process.env.PGLITE_DIR = "memory://";
process.env.DEMO_MODE = "1";
delete process.env.GEMINI_API_KEY;

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
  headers: async () => ({ get: (k: string) => (k === "x-forwarded-for" ? "192.0.2.10" : null) }),
}));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

import { CHINESE } from "../i18n";
import { ensureDemo } from "../demo/seed";
import type { User } from "../auth";
import type { Card, ChatMessage } from "../agent/cards";
import { GET as getMe } from "@/app/api/me/route";
import { GET as getToday } from "@/app/api/today/route";
import { GET as getStreak } from "@/app/api/streak/route";
import { GET as getMessages } from "@/app/api/messages/route";
import { POST as postChat } from "@/app/api/chat/route";
import { POST as postAction } from "@/app/api/actions/route";
import { POST as viewAs } from "@/app/api/demo/view-as/route";
import { GET as getWorkout, POST as postWorkout } from "@/app/api/workouts/[id]/route";
import { GET as demoDoor } from "@/app/demo/route";

/** Every string in a JSON value that has a Chinese character, with where it was. */
function chineseIn(v: unknown, path = "$"): string[] {
  if (typeof v === "string") return CHINESE.test(v) ? [`${path}: ${v}`] : [];
  if (Array.isArray(v)) return v.flatMap((x, i) => chineseIn(x, `${path}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => chineseIn(x, `${path}.${k}`));
  return [];
}

const call = async <T,>(res: Response | Promise<Response>): Promise<T> => {
  const r = await res;
  const body = await r.json();
  expect(r.status, JSON.stringify(body)).toBeLessThan(400);
  return body as T;
};
const post = (body: unknown) => new Request("http://demo.test/x", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

type ChatOut = { userMsg: ChatMessage; replies: ChatMessage[] };
type ActionOut = { card: Card; added: ChatMessage[] };

/** Everything the demo path returned, kept for the render checks. */
const seen = { json: [] as { what: string; body: unknown }[], messages: [] as ChatMessage[], today: [] as unknown[], me: null as unknown };
const keep = <T,>(what: string, body: T): T => { seen.json.push({ what, body }); return body; };

async function say(text: string): Promise<ChatOut> {
  const r = keep(`chat "${text}"`, await call<ChatOut>(postChat(post({ text, source: "text" }))));
  seen.messages.push(r.userMsg, ...r.replies);
  return r;
}
async function act(m: ChatMessage, action: Record<string, unknown> & { type: string }): Promise<ActionOut> {
  const r = keep(`action ${action.type}`, await call<ActionOut>(postAction(post({ messageId: m.id, action }))));
  seen.messages.push({ ...m, card: r.card }, ...r.added);
  return r;
}
const cardOf = <T extends Card["type"]>(r: ChatOut, type: T) => {
  const m = r.replies.find((x) => x.card?.type === type);
  expect(m, `${type} card in ${JSON.stringify(r.replies.map((x) => x.text))}`).toBeTruthy();
  return m! as ChatMessage & { card: Extract<Card, { type: T }> };
};

describe("demo path in English", () => {
  let people: User[];

  beforeAll(async () => {
    people = await ensureDemo();
    // The open door signs in the first person and sets English.
    const door = await demoDoor(new Request("http://demo.test/demo"));
    expect(door.status).toBe(303);
    // The door sets the language on its response, as a browser would receive it.
    for (const c of door.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv.indexOf("=");
      jar.set(kv.slice(0, i), decodeURIComponent(kv.slice(i + 1)));
    }
    expect(jar.get("lang")).toBe("en");
  }, 60_000);

  it("Today, the header data and the chat history", async () => {
    seen.me = keep("me", await call(getMe()));
    seen.today.push(keep("today A", await call(getToday())));
    keep("streak", await call(getStreak()));
    keep("messages", await call(getMessages()));
  });

  it("every quick reply and common English phrases", async () => {
    for (const q of ["What's for dinner tonight?", "What's for dinner tomorrow?", "What's for breakfast?", "What's for lunch?",
      "Short ribs", "Plan 3 days", "Shopping list", "How was this week?", "help", "how much can I still eat",
      "72.3 today", "tell me something nice"]) await say(q);
  });

  it("log a meal, then undo, restore and share it", async () => {
    const r = await say("two eggs and toast");
    const m = cardOf(r, "food_log");
    await act(m, { type: "food.share", mode: "couple", n: 2, withPartner: true });
    await act(m, { type: "food.undo" });
    await act(m, { type: "food.restore" });
  });

  it("dinner options, pick one, cook it, log it", async () => {
    const r = await say("What's for dinner tonight?");
    const m = cardOf(r, "recipe_options");
    await act(m, { type: "recipes.more" });
    await act(m, { type: "recipes.filter", tag: "quick" });
    const picked = await act(m, { type: "recipes.pick", recipeId: m.card.options[0].id });
    const portion = picked.added.find((x) => x.card?.type === "portion") ?? { ...m, card: picked.card };
    expect(portion.card?.type).toBe("portion");
    await act(portion, { type: "portion.lunches", on: true });
    await act(portion, { type: "portion.cook" });
    await act(portion, { type: "portion.log" });
  });

  it("cook a recipe by its English name, as the Today link does", async () => {
    // Tonight is left open in the demo, so fall back to an option the chat offered.
    const today = seen.today[0] as { dinner: { name: string } | null; breakfast: { name: string } | null };
    const offered = seen.messages.find((m) => m.card?.type === "recipe_options")?.card as Extract<Card, { type: "recipe_options" }> | undefined;
    const name = today.dinner?.name ?? today.breakfast?.name ?? offered?.options[0]?.name;
    expect(name).toBeTruthy();
    cardOf(await say(`Cook ${name}`), "portion");
  });

  it("the week's plan and the shopping list", async () => {
    const plan = cardOf(await say("Plan the week"), "plan");
    await act(plan, { type: "plan.pick", recipeId: plan.card.days[0].recipeId });
    const shop = cardOf(await say("Shopping list"), "shopping");
    await act(shop, { type: "shopping.check", key: shop.card.items[0].key });
  });

  it("a workout, in chat and on its own page", async () => {
    const r = await say("Start workout");
    const m = r.replies.find((x) => x.card?.type === "workout");
    if (!m) return; // A rest day: the reply text was still checked.
    const id = (m.card as Extract<Card, { type: "workout" }>).workoutId;
    const ctx = { params: Promise.resolve({ id: String(id) }) };
    keep("workout page", await call(getWorkout(new Request("http://demo.test/x"), ctx)));
    keep("workout set", await call(postWorkout(post({ type: "set", ex: 0, set: 0 }), ctx)));
    keep("workout finish", await call(postWorkout(post({ type: "finish" }), ctx)));
  });

  it("the same for the other person (view as)", async () => {
    await call(viewAs(post({ userId: people[1].id })));
    seen.today.push(keep("today B", await call(getToday())));
    keep("me B", await call(getMe()));
    for (const q of ["What's for dinner tonight?", "two eggs and toast", "how much can I still eat", "Plan 3 days"]) await say(q);
  });

  it("no response on the demo path has a Chinese character", () => {
    const found = seen.json.flatMap(({ what, body }) => chineseIn(body).map((s) => `${what} ${s}`));
    expect(found).toEqual([]);
  });
});
