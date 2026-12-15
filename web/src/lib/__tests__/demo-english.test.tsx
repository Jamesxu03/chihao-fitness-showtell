/**
 * The demo path in English shows no Chinese (CHALLENGE_GOAL.md, Must 2).
 *
 * Seeds the made-up household, signs in as each made-up person with the `lang=en`
 * cookie, and walks the demo path through the real API route handlers: Tonight (with
 * Cook this and Undo), Today, the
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
vi.mock("next/navigation", () => ({
  usePathname: () => "/today",
  useParams: () => ({ id: "1" }),
  useRouter: () => ({ push() {}, replace() {}, refresh() {}, back() {}, prefetch() {} }),
  useSearchParams: () => new URLSearchParams(),
}));

import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LangProvider, LangSwitch } from "@/components/I18n";
import { Shell } from "@/components/Shell";
import { DemoBar, type DemoInfo } from "@/components/DemoBar";
import { TodayView } from "@/components/today/Today";
import { TonightView, type Sel } from "@/components/tonight/Tonight";
import type { Tonight } from "../tonight";
import { ChatEmpty, ChipsRow, MessageItem, defaultChips, quickChips } from "@/components/chat/Chat";
import { InputBar } from "@/components/chat/InputBar";
import { SettingsView } from "@/components/settings/Settings";
import { WorkoutSession } from "@/components/workout/Session";
import { shouldCelebrate, type StreakResp } from "@/components/streak/Celebrate";
import { ToastProvider } from "@/components/ui";
import type { Lang } from "../i18n";

import { desc, gt } from "drizzle-orm";
import { CHINESE } from "../i18n";
import { getDb, schema } from "../db";
import { toChat } from "../api";
import { tick } from "../reminders/tick";
import { ensureDemo } from "../demo/seed";
import type { User } from "../auth";
import type { Card, ChatMessage } from "../agent/cards";
import { GET as getMe } from "@/app/api/me/route";
import { GET as getToday } from "@/app/api/today/route";
import { GET as getTonight } from "@/app/api/tonight/route";
import { POST as cookTonight } from "@/app/api/tonight/cook/route";
import { POST as undoTonight } from "@/app/api/tonight/undo/route";
import { GET as getStreak } from "@/app/api/streak/route";
import { GET as getMessages } from "@/app/api/messages/route";
import { POST as postChat } from "@/app/api/chat/route";
import { POST as postAction } from "@/app/api/actions/route";
import { POST as viewAs } from "@/app/api/demo/view-as/route";
import { GET as getWorkout, POST as postWorkout } from "@/app/api/workouts/[id]/route";
import { GET as demoDoor } from "@/app/demo/route";
import { GET as getActivity } from "@/app/api/activity/route";
import { POST as undoFromLog } from "@/app/api/activity/undo/route";
import { GET as getMeal, POST as correctMeal } from "@/app/api/meals/[id]/route";
import { POST as decideProposal } from "@/app/api/proposals/[id]/route";
import { ActivityView } from "@/components/activity/Activity";
import { WhyView } from "@/components/trust/Why";
import type { Activity } from "../activity";
import type { Why } from "../meals";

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
const seen = {
  json: [] as { what: string; body: unknown }[], messages: [] as ChatMessage[], today: [] as unknown[],
  me: [] as unknown[], streak: null as unknown, workouts: [] as unknown[], tonight: [] as Tonight[],
  activity: [] as Activity[], why: [] as Why[],
};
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

  it("Tonight: the question, the inputs, three options; cook one, then undo", async () => {
    const first = keep("tonight A", await call<Tonight>(getTonight()));
    expect(first.options).toHaveLength(3);
    seen.tonight.push(first);
    const cooked = keep("tonight cook", await call<{ messageId: number; tonight: Tonight }>(cookTonight(post({ recipeId: first.options[0].id }))));
    expect(cooked.tonight.decided?.recipeId).toBe(first.options[0].id);
    seen.tonight.push(cooked.tonight);
    const undone = keep("tonight undo", await call<{ tonight: Tonight }>(undoTonight(post({ messageId: cooked.messageId }))));
    expect(undone.tonight.decided).toBeNull();
    expect(undone.tonight.people.map((p) => p.remaining)).toEqual(first.people.map((p) => p.remaining));
  });

  it("the activity log, the Why panel and a proposal", async () => {
    // The log is not empty on the first visit, and two changes wait for a yes.
    const first = keep("activity", await call<Activity>(getActivity()));
    expect(first.rows.length).toBeGreaterThan(5);
    expect(first.proposals.length).toBeGreaterThan(0);
    seen.activity.push(first);
    // The Why panel for a meal the model read from a photo, then a correction.
    const photoRow = first.rows.find((r) => r.actor.kind === "model" && r.mealId != null)!;
    expect(photoRow).toBeTruthy();
    const ctx = { params: Promise.resolve({ id: String(photoRow.mealId) }) };
    const why = keep("why", await call<Why>(getMeal(new Request("http://demo.test/x"), ctx)));
    expect(why.handledBy).toBe("model");
    seen.why.push(why);
    const fixed = keep("why corrected", await call<Why>(correctMeal(post({ index: 0, grams: why.items[0].grams + 20 }), ctx)));
    expect(fixed.total.kcal.v).toBeGreaterThan(why.total.kcal.v);
    seen.why.push(fixed);
    // A proposal: "Not now" to one, Apply the other, then undo it from the log.
    const [p1, p2] = first.proposals;
    keep("proposal dismiss", await call(decideProposal(post({ do: "dismiss" }), { params: Promise.resolve({ id: String(p1.id) }) })));
    if (p2) keep("proposal apply", await call(decideProposal(post({ do: "apply" }), { params: Promise.resolve({ id: String(p2.id) }) })));
    const after = keep("activity after", await call<Activity>(getActivity()));
    seen.activity.push(after);
    const undoable = after.rows.find((r) => r.reversible && !r.undone)!;
    seen.activity.push(keep("activity undo", await call<Activity>(undoFromLog(post({ eventId: undoable.id })))));
  });

  it("Today, the header data and the chat history", async () => {
    seen.me.push(keep("me", await call(getMe())));
    seen.today.push(keep("today A", await call(getToday())));
    seen.streak = keep("streak", await call(getStreak()));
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

  it("the week's plan and the shopping list, proposed first", async () => {
    // A plan is proposed: before and after, Apply and Not now. It is made only on Apply.
    const proposal = cardOf(await say("Plan the week"), "proposal");
    expect(proposal.card.view.status).toBe("open");
    const applied = await act(proposal, { type: "proposal.apply" });
    const planMsg = applied.added.find((x) => x.card?.type === "plan") as ChatMessage & { card: Extract<Card, { type: "plan" }> };
    expect(planMsg).toBeTruthy();
    await act(planMsg, { type: "plan.pick", recipeId: planMsg.card.days[0].recipeId });
    const shopping = await say("Shopping list");
    const shop = cardOf(shopping, "shopping");
    await act(shop, { type: "shopping.check", key: shop.card.items[0].key });
    // The list comes with the rule's proposal to add the favourites; say "Not now" to it.
    const more = cardOf(shopping, "proposal");
    await act(more, { type: "proposal.dismiss" });
  });

  it("a workout, in chat and on its own page", async () => {
    const r = await say("Start workout");
    const m = r.replies.find((x) => x.card?.type === "workout");
    if (!m) return; // A rest day: the reply text was still checked.
    const id = (m.card as Extract<Card, { type: "workout" }>).workoutId;
    const ctx = { params: Promise.resolve({ id: String(id) }) };
    seen.workouts.push(keep("workout page", await call(getWorkout(new Request("http://demo.test/x"), ctx))));
    keep("workout set", await call(postWorkout(post({ type: "set", ex: 0, set: 0 }), ctx)));
    keep("workout finish", await call(postWorkout(post({ type: "finish" }), ctx)));
    seen.workouts.push(keep("workout page, finished", await call(getWorkout(new Request("http://demo.test/x"), ctx))));
  });

  it("the same for the other person (view as)", async () => {
    await call(viewAs(post({ userId: people[1].id })));
    seen.today.push(keep("today B", await call(getToday())));
    // By now dinner was cooked from A's chat, so B sees it decided, without A's undo.
    seen.tonight.push(keep("tonight B", await call<Tonight>(getTonight())));
    seen.me.push(keep("me B", await call(getMe())));
    for (const q of ["What's for dinner tonight?", "two eggs and toast", "how much can I still eat", "Plan 3 days"]) await say(q);
  });

  it("reminders written into the chat over a week", async () => {
    // The cron has no cookie, so it uses the demo's default language.
    const db = await getDb();
    const [last] = await db.select({ id: schema.messages.id }).from(schema.messages).orderBy(desc(schema.messages.id)).limit(1);
    const start = Date.now();
    for (let d = 0; d < 7; d++) {
      for (let h = 6; h <= 22; h++) await tick(new Date(start + d * 86400_000 + (h - new Date(start).getUTCHours()) * 3600_000));
    }
    const rows = await db.select().from(schema.messages).where(gt(schema.messages.id, last?.id ?? 0)).orderBy(schema.messages.id);
    expect(rows.length).toBeGreaterThan(5);
    const msgs = keep("reminders", rows.map(toChat)) as ChatMessage[];
    seen.messages.push(...msgs);
  }, 120_000);

  it("no response on the demo path has a Chinese character", () => {
    const found = seen.json.flatMap(({ what, body }) => chineseIn(body).map((s) => `${what} ${s}`));
    expect(found).toEqual([]);
  });

  // The pages and cards are client components that fetch their data. Render them from
  // the responses above, so text written in a component is checked too, not just data.
  const views = (lang: Lang): { what: string; node: ReactNode }[] => {
    const me = seen.me as { me: { userId: number }; demo: DemoInfo }[];
    const noon = new Date("2026-12-14T12:00:00Z");
    return [
      { what: "shell", node: <Shell><p>page</p></Shell> },
      ...me.map((m, i) => ({ what: `demo bar ${i}`, node: <DemoBar demo={m.demo} meId={m.me.userId} /> })),
      ...me.map((m, i) => ({ what: `settings ${i}`, node: <ToastProvider><SettingsView d={m as never} /></ToastProvider> })),
      ...seen.today.map((d, i) => ({ what: `today ${i}`, node: <ToastProvider><TodayView d={d as never} /></ToastProvider> })),
      // Tonight, with the panel showing each thing it can show.
      ...seen.tonight.flatMap((d, i) => ([
        null, { kind: "decided" }, { kind: "leftovers" }, { kind: "shelf" },
        ...d.options.map((o) => ({ kind: "option", id: o.id })),
        ...d.people.map((p) => ({ kind: "person", userId: p.person.userId })),
        ...d.people.flatMap((p) => p.meals.slice(0, 1).map((m) => ({ kind: "meal", id: m.id, userId: p.person.userId }))),
      ] as Sel[]).map((sel) => ({ what: `tonight ${i} ${sel ? JSON.stringify(sel) : "(nothing picked)"}`, node: <ToastProvider><TonightView d={d} initial={sel} /></ToastProvider> }))),
      ...seen.activity.map((d, i) => ({ what: `activity ${i}`, node: <ToastProvider><ActivityView d={d} /></ToastProvider> })),
      ...seen.why.map((d, i) => ({ what: `why panel ${i}`, node: <ToastProvider><WhyView d={d} /></ToastProvider> })),
      { what: "chat, empty", node: <ChatEmpty /> },
      ...[8, 12, 18, 21].map((h) => ({ what: `quick replies ${h}h`, node: <ChipsRow chips={quickChips(lang, new Date(noon.getTime() + (h - 12) * 3600_000))} /> })),
      { what: "default quick replies", node: <ChipsRow chips={defaultChips(lang)} /> },
      { what: "input bar", node: <InputBar onSend={() => {}} /> },
      ...seen.messages.map((m, i) => ({ what: `message ${i} (${m.card?.type ?? m.role})`, node: <ToastProvider><MessageItem m={m} /></ToastProvider> })),
      // The whole chat screen at once: every message and card, the quick replies and the input bar.
      { what: "chat screen", node: <ToastProvider><div>{seen.messages.map((m, i) => <MessageItem key={i} m={m} />)}</div><ChipsRow chips={defaultChips(lang)} /><InputBar onSend={() => {}} /></ToastProvider> },
      { what: "message, not sent", node: <ToastProvider><MessageItem m={{ ...seen.messages[0], role: "user", status: "failed" }} /></ToastProvider> },
      ...seen.workouts.map((w, i) => ({ what: `workout page ${i}`, node: <WorkoutSession id="1" initial={w as never} /> })),
      { what: "language switch", node: <LangSwitch /> },
    ];
  };
  const html = (lang: Lang, node: ReactNode) => renderToStaticMarkup(<LangProvider lang={lang}>{node}</LangProvider>);

  it("no page or card on the demo path renders a Chinese character", () => {
    const v = views("en");
    expect(v.length).toBeGreaterThan(40);
    const found = v.flatMap(({ what, node }) => {
      const out = html("en", node);
      expect(out.length, what).toBeGreaterThan(0);
      const at = out.search(CHINESE);
      return at < 0 ? [] : [`${what}: …${out.slice(Math.max(0, at - 80), at + 40)}…`];
    });
    expect(found).toEqual([]);
  });

  it("Tonight on a phone: options first, then one line per person that opens on tap", () => {
    const d = seen.tonight[0];
    const out = html("en", <ToastProvider><TonightView d={d} /></ToastProvider>);
    // Below 1024 px the grid shows the options (order-1) before the inputs (order-2).
    expect(out).toMatch(/aria-labelledby="tonight-options" class="order-1 [^"]*lg:order-none/);
    expect(out).toMatch(/aria-labelledby="tonight-inputs" class="order-2 [^"]*lg:order-none/);
    // One closed line per person, plus the household, each hidden from 1024 px.
    const lines = out.match(/<button[^>]*aria-expanded="false"[^>]*>/g) ?? [];
    expect(lines).toHaveLength(d.people.length + 1);
    for (const l of lines) expect(l).toContain("lg:hidden");
    for (const p of d.people) expect(out).toContain(p.name);
  });

  it("Tonight's panel: the whole portion table, Total included, comes before Cook this", () => {
    const d = seen.tonight[0];
    const out = html("en", <ToastProvider><TonightView d={d} initial={{ kind: "option", id: d.options[0].id }} /></ToastProvider>);
    const panel = out.slice(out.indexOf("<aside"));
    const total = panel.indexOf(">Total<"), cook = panel.indexOf(">Cook this<"), why = panel.indexOf("Pair fit: each person");
    expect(total).toBeGreaterThan(0);
    expect(cook).toBeGreaterThan(total);
    expect(why).toBeGreaterThan(cook);
    // The button sits in the flow, not stuck over the table.
    expect(panel.slice(0, cook)).not.toMatch(/sticky bottom-0/);
  });

  it("every calorie number on Tonight, Today, the log and the Why panel carries a source and a rough range", () => {
    const tonightHtml = html("en", <ToastProvider><TonightView d={seen.tonight[0]} initial={{ kind: "person", userId: seen.tonight[0].people[0].person.userId }} /></ToastProvider>);
    expect(tonightHtml).toMatch(/(photo estimate|typed|recipe|product label|generic table|mixed sources) · rough range [\d,]+–[\d,]+ kcal/);
    const option = html("en", <ToastProvider><TonightView d={seen.tonight[0]} initial={{ kind: "option", id: seen.tonight[0].options[0].id }} /></ToastProvider>);
    expect(option).toContain("Rough range");
    expect(option).toContain("recipe · rough range ±10%");
    const today = html("en", <ToastProvider><TodayView d={seen.today[0] as never} /></ToastProvider>);
    expect(today.match(/rough range/g)?.length ?? 0).toBeGreaterThan(3);
    const why = html("en", <ToastProvider><WhyView d={seen.why[0]} /></ToastProvider>);
    expect(why).toContain("Gemini, the model, read the photo");
    expect(why).toContain("Food table:");
    expect(why.match(/rough range/g)?.length).toBeGreaterThan(seen.why[0].items.length);
    const log = html("en", <ToastProvider><ActivityView d={seen.activity[0]} /></ToastProvider>);
    expect(log).toContain("Waiting for a yes");
    expect(log).toContain(">Apply<");
    expect(log).toContain(">Not now<");
    expect(log).toContain(">Undo<");
    // The header has four places: Tonight, Chat, Today and Activity.
    const shell = html("en", <Shell><p>page</p></Shell>);
    expect(shell.match(/<nav[^>]*>.*?<\/nav>/)![0].match(/<a /g)).toHaveLength(4);
    expect(shell).toContain(">Activity<");
  });

  it("Tonight says which inputs the ranking uses, shows pair fit first, and shows the trade-off when nothing fits both", () => {
    const d = seen.tonight[0];
    const out = html("en", <ToastProvider><TonightView d={d} /></ToastProvider>);
    // Every input row carries one of the two labels; recovery, leftovers and the shelf are context only.
    const inputs = out.slice(out.indexOf('aria-labelledby="tonight-inputs"'), out.indexOf('aria-labelledby="tonight-options"'));
    expect(inputs.match(/Used in ranking/g)!.length).toBeGreaterThanOrEqual(2 * d.people.length + 2);
    expect(inputs.match(/>Context only</g)).toHaveLength(d.people.length + 2);
    expect(inputs).toContain("Favourites: ");
    expect(inputs).toContain("Cooked in the last 7 days: ");
    // Each option leads with its pair fit; the first one fits both.
    const cards = out.slice(out.indexOf('aria-labelledby="tonight-options"'), out.indexOf("<aside"));
    expect(cards.match(/Pair fit \d+: /g)).toHaveLength(d.options.length + d.passedOver.length);
    // A saved favourite that is not among the three is named, with its fit, not dropped silently.
    for (const x of d.passedOver) expect(cards).toContain(`Not shown: ${x.name.replaceAll("'", "&#x27;")}, a saved favourite. Pair fit ${x.fit.score}: `);
    expect(cards).toContain("Pair fit 100: both end the day on target");
    expect(cards).not.toContain("No option fits both tonight");
    expect(out).not.toMatch(/Short-rib dishes are ranked higher/);
    // The panel explains the score and marks each person's two targets.
    const panel = html("en", <ToastProvider><TonightView d={d} initial={{ kind: "option", id: d.options.at(-1)!.id }} /></ToastProvider>);
    expect(panel).toContain(`Pair fit ${d.options.at(-1)!.fit.score} of 100`);
    expect(panel).toContain("Pair fit starts at 100");
    expect(panel.slice(panel.indexOf("<aside")).match(/On target: |Off target: /g)!.length).toBeGreaterThanOrEqual(1 + 2 * d.people.length);

    // The same day with nothing that fits both: the strip names the trade-off and each card its role.
    const [alex, sam] = d.people;
    const miss = (who: string) => ({ score: 80, fitsAll: false, line: `${who} ends 400 kcal short`, people: d.options[0].fit.people.map((p) => ({ ...p, kcalFits: false, fits: false })) });
    const clash: Tonight = {
      ...d, conflict: true,
      options: d.options.map((o, i) => ({
        ...o, fit: miss(i === 2 ? alex.name : sam.name),
        roles: i === 0 ? [{ kind: "compromise" as const }, { kind: "closest" as const, userId: alex.person.userId }] : i === 2 ? [{ kind: "closest" as const, userId: sam.person.userId }] : [],
      })),
    };
    // Rendered text escapes apostrophes ("Hazan's").
    const esc = (x: string) => x.replaceAll("&", "&amp;").replaceAll("'", "&#x27;");
    const hard = html("en", <ToastProvider><TonightView d={clash} /></ToastProvider>);
    expect(hard).toContain("No option fits both tonight");
    expect(hard).toContain(`Best all-round and closest for ${alex.name}: ${esc(d.options[0].name)}.`);
    expect(hard).toContain(`Closest for ${sam.name}: ${esc(d.options[2].name)}.`);
    expect(hard).toContain(`${alex.name} ends 400 kcal short.`);
    expect(hard).not.toMatch(CHINESE);
    expect(html("zh", <ToastProvider><TonightView d={clash} /></ToastProvider>)).toContain("今晚没有同时适合两个人的选择");
  });

  // DESIGN.md v3 (CHALLENGE_GOAL.md, Must 10): restraint on every screen of the demo path.
  it("the demo path has no confetti, no 3D buttons and at most one primary button per screen", () => {
    const v = views("en");
    const found = v.flatMap(({ what, node }) => {
      const out = html("en", node);
      const bad: string[] = [];
      if (/confetti/i.test(out)) bad.push(`${what}: confetti`);
      if (/\bchunky\b/.test(out)) bad.push(`${what}: 3D (chunky) button`);
      const primaries = out.match(/\bbtn-primary\b/g)?.length ?? 0;
      if (primaries > 1) bad.push(`${what}: ${primaries} primary buttons`);
      return bad;
    });
    expect(found).toEqual([]);
    // Screens with a decision do have their one primary button.
    const d = seen.tonight[0];
    expect(html("en", <ToastProvider><TonightView d={d} initial={{ kind: "option", id: d.options[0].id }} /></ToastProvider>).match(/\bbtn-primary\b/g)).toHaveLength(1);
    expect(html("en", <ToastProvider><ActivityView d={seen.activity[0]} /></ToastProvider>).match(/\bbtn-primary\b/g)).toHaveLength(1);
    // The finished workout page in the demo has no confetti, but the real app may.
    for (const w of seen.workouts) expect((w as { demo?: boolean }).demo).toBe(true);
  });

  it("the demo never shows the full-screen streak celebration", () => {
    const streak = seen.streak as StreakResp;
    expect(streak.demo).toBe(true);
    const lit = { ...streak.me, litToday: true };
    expect(shouldCelebrate({ me: lit, demo: true }, null)).toBe(false);
    // Outside the demo it still shows once a day.
    expect(shouldCelebrate({ me: lit, demo: false }, null)).toBe(true);
    expect(shouldCelebrate({ me: lit, demo: false }, lit.today)).toBe(false);
  });

  it("the colour tokens are neutral greys, four meaning colours and two person colours", async () => {
    const { readFile } = await import("node:fs/promises");
    const css = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");
    const root = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
    const names = [...root.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]).filter((n) => n !== "float-shadow").sort();
    expect(names).toEqual([
      "bg", "control", "danger", "danger-soft", "her", "her-soft", "him", "him-soft", "ink", "line",
      "on-primary", "primary", "primary-hover", "primary-soft", "success", "success-soft",
      "surface", "surface-2", "text", "text-2", "warning", "warning-soft",
    ]);
    expect(css).not.toMatch(/\.chunky|\.flicker|\.twinkle/);
    expect(css).toMatch(/body \{[^}]*tabular-nums/);
  });

  it("the home-screen name in English is Eat well, train well", async () => {
    const { readFile } = await import("node:fs/promises");
    const en = JSON.parse(await readFile(new URL("../../../public/manifest.en.webmanifest", import.meta.url), "utf8"));
    expect(en.name).toBe("Eat well, train well");
    expect(en.short_name).toBe("Eat well, train well");
    expect(JSON.stringify(en)).not.toMatch(CHINESE);
  });

  it("the demo keeps the small flame in the header but not the large streak card", () => {
    const today = seen.today[0] as { demo: boolean };
    expect(today.demo).toBe(true);
    expect(html("en", <ToastProvider><TodayView d={today as never} /></ToastProvider>)).not.toContain("day streak");
    expect(html("en", <ToastProvider><TodayView d={{ ...today, demo: false } as never} /></ToastProvider>)).toContain("day streak");
    // The header flame stays (an svg next to the count); the partner's row has none in the demo.
    expect(html("en", <Shell><p>page</p></Shell>)).toContain("<svg");
    const partnerRow = (out: string) => out.slice(out.lastIndexOf('<section class="tile overflow-hidden">'));
    expect(partnerRow(html("en", <ToastProvider><TodayView d={today as never} /></ToastProvider>))).not.toContain("<svg");
    expect(partnerRow(html("en", <ToastProvider><TodayView d={{ ...today, demo: false } as never} /></ToastProvider>))).toContain("<svg");
  });

  it("the language switch keeps Chinese", () => {
    const today = html("zh", <ToastProvider><TodayView d={seen.today[0] as never} /></ToastProvider>);
    expect(today).toMatch(CHINESE);
    expect(html("zh", <ToastProvider><TonightView d={seen.tonight[0]} initial={{ kind: "option", id: seen.tonight[0].options[0].id }} /></ToastProvider>)).toMatch(CHINESE);
    expect(html("zh", <ChipsRow chips={defaultChips("zh")} />)).toMatch(CHINESE);
    // In English the switch offers Chinese, written in English.
    expect(html("en", <LangSwitch />)).toContain("Chinese");
  });
});
