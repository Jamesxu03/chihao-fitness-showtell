"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, runAction, type Card, type ChatMessage } from "@/lib/client";
import { CardView } from "../cards";
import { Chip, useToast } from "../ui";
import { InputBar, type Outgoing } from "./InputBar";
import { useStreakCelebration } from "../streak/Celebrate";
import { Flame } from "../streak/Flame";
import { t, type Lang } from "@/lib/i18n";
import { chat } from "@/lib/i18n/ui/chat";
import { common } from "@/lib/i18n/ui/common";
import { useLang } from "../I18n";

export type LocalMessage = ChatMessage & { status?: "sending" | "failed"; outgoing?: Outgoing; localPhoto?: string };
type Local = LocalMessage;

/** The quick replies with the dinner question first. */
export function defaultChips(lang: Lang): string[] {
  const c = t(chat, lang).chips;
  return [c.dinner, ...c.rest];
}

/** The first chip follows the clock: breakfast / lunch / dinner tonight. */
export function quickChips(lang: Lang, now = new Date()): string[] {
  const c = t(chat, lang).chips;
  const m = now.getHours() * 60 + now.getMinutes();
  return [m < 10 * 60 + 30 ? c.breakfast : m < 14 * 60 + 30 ? c.lunch : c.dinner, ...c.rest];
}

export function Chat() {
  const lang = useLang();
  const s = t(chat, lang);
  const [msgs, setMsgs] = useState<Local[] | null>(null);
  const [thinking, setThinking] = useState(false);
  const [loadError, setLoadError] = useState(false);
  // Server and phone clocks can differ: start with the dinner chip, switch after mount.
  const [clock, setClock] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setClock(true), 0);
    return () => clearTimeout(id);
  }, []);
  const chips = clock ? quickChips(lang) : defaultChips(lang);
  const endRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const stick = useRef(true);
  const celebrate = useStreakCelebration();
  const lights = (ms: ChatMessage[]) => ms.some((m) => m.card?.type === "food_log" && (m.card as { status?: string }).status !== "undone");

  const load = useCallback(async () => {
    try {
      const r = await api<{ messages: ChatMessage[] }>("/api/messages");
      setMsgs((cur) => {
        const pending = (cur ?? []).filter((m) => m.status);
        // A message being sent right now may already be saved: show the server copy only once it is back.
        const sending = new Set(pending.filter((m) => m.status === "sending").map((m) => m.text));
        const keep = sending.size ? r.messages.filter((m) => !(m.role === "user" && m.text && sending.has(m.text) && Date.now() - Date.parse(m.createdAt) < 60_000)) : r.messages;
        return [...keep, ...pending];
      });
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  // Links from Today open chat with a message ready to go (/?say=...).
  const sentSay = useRef(false);
  useEffect(() => {
    if (msgs === null || sentSay.current) return;
    const q = new URLSearchParams(window.location.search).get("say");
    if (q) {
      sentSay.current = true;
      window.history.replaceState(null, "", "/");
      send({ text: q.slice(0, 200), source: "text" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // Reminders land in chat; check again when the app comes back to the front.
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    const every = setInterval(() => document.visibilityState === "visible" && load(), 5 * 60_000);
    return () => { clearTimeout(first); document.removeEventListener("visibilitychange", onVis); clearInterval(every); };
  }, [load]);

  useLayoutEffect(() => {
    if (!stick.current) return;
    // To the very bottom (past the sticky input bar), and again once cards have laid out.
    const toEnd = () => window.scrollTo(0, document.documentElement.scrollHeight);
    toEnd();
    const r = requestAnimationFrame(toEnd);
    return () => cancelAnimationFrame(r);
  }, [msgs, thinking]);

  useEffect(() => {
    const onScroll = () => {
      stick.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 160;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const setCard = (id: number) => (card: Card) => {
    setMsgs((ms) => ms?.map((m) => (m.id === id ? { ...m, card } : m)) ?? ms);
    window.dispatchEvent(new CustomEvent("streak")); // a log was undone/restored/moved: refresh the header flame
    if (lights([{ id, card } as ChatMessage])) celebrate.check();
  };
  const addMsgs = (added: ChatMessage[]) => {
    stick.current = true;
    setMsgs((ms) => [...(ms ?? []), ...added]);
    if (lights(added)) celebrate.check();
  };

  async function send(o: Outgoing, retryId?: number) {
    const tempId = retryId ?? -Date.now();
    const localPhoto = o.photo ? URL.createObjectURL(o.photo) : undefined;
    const temp: Local = { id: tempId, role: "user", text: o.text || null, photo: null, card: null, createdAt: new Date().toISOString(), status: "sending", outgoing: o, localPhoto };
    stick.current = true;
    setMsgs((ms) => retryId ? ms?.map((m) => (m.id === retryId ? temp : m)) ?? ms : [...(ms ?? []), temp]);
    setThinking(true);
    try {
      let r: { userMsg: ChatMessage; replies: ChatMessage[] };
      if (o.photo) {
        const form = new FormData();
        form.append("photo", o.photo, "meal.jpg");
        form.append("text", o.text);
        r = await api("/api/chat", { form });
      } else {
        r = await api("/api/chat", { body: { text: o.text, source: o.source } });
      }
      // A reload may already have fetched these from the server: never show one twice.
      const fresh: Local[] = [{ ...r.userMsg, localPhoto }, ...r.replies];
      const ids = new Set(fresh.map((m) => m.id));
      setMsgs((ms) => [...(ms ?? []).filter((m) => m.id !== tempId && !ids.has(m.id)), ...fresh]);
      const logged = r.replies.find((m) => m.card?.type === "food_log");
      if (logged) celebrate.check();
      if (logged) {
        toast({
          text: t(common, lang).logged,
          action: { label: t(common, lang).undo, run: async () => { const x = await runAction(logged.id, { type: "food.undo" }); setCard(logged.id)(x.card); } },
        });
      }
    } catch {
      setMsgs((ms) => ms?.map((m) => (m.id === tempId ? { ...m, status: "failed" } : m)) ?? ms);
    } finally {
      setThinking(false);
    }
  }

  return (
    <>
      <main className="flex-1 px-5 pb-4">
        {msgs === null && !loadError && (
          <div className="space-y-6 pt-6"><div className="skeleton h-5 w-2/3" /><div className="skeleton ml-auto h-10 w-1/2 rounded-3xl" /><div className="skeleton h-32 w-full rounded-[28px]" /></div>
        )}
        {loadError && msgs === null && (
          <div className="pt-16 text-center text-text-2">{t(common, lang).noServer}<button className="underline" onClick={load}>{t(common, lang).tryAgain}</button></div>
        )}
        {msgs && msgs.length === 0 && <ChatEmpty />}
        <div className="space-y-6 pt-4">
          {msgs?.map((m) => <MessageItem key={m.id} m={m} setCard={setCard(m.id)} addMsgs={addMsgs} onRetry={() => m.outgoing && send(m.outgoing, m.id)} />)}
          {thinking && (
            <div className="flex h-6 items-center gap-1.5 text-text-2" aria-label={s.thinking}>
              <span className="dot h-2 w-2 rounded-full bg-current" /><span className="dot h-2 w-2 rounded-full bg-current [animation-delay:.2s]" /><span className="dot h-2 w-2 rounded-full bg-current [animation-delay:.4s]" />
            </div>
          )}
        </div>
        <div ref={endRef} />
      </main>
      <div className="sticky bottom-0 z-20 bg-bg">
        <ChipsRow chips={chips} onPick={(q) => send({ text: q, source: "text" })} disabled={thinking} />
        <InputBar onSend={(o) => send(o)} disabled={thinking} />
      </div>
      {celebrate.overlay}
    </>
  );
}

/** No messages yet: the unlit flame and what to do first. */
export function ChatEmpty() {
  const s = t(chat, useLang());
  return (
    <div className="stagger pt-10">
      <div style={{ ["--i" as string]: 0 }}><Flame size={56} state="unlit" /></div>
      <p className="mt-3 text-[24px] font-black leading-8" style={{ ["--i" as string]: 1 }}>{s.emptyTitle}</p>
      <p className="mt-2 font-bold text-text-2" style={{ ["--i" as string]: 2 }}>{s.emptyBody}</p>
    </div>
  );
}

/** The quick replies above the input bar. */
export function ChipsRow({ chips, onPick = () => {}, disabled }: { chips: string[]; onPick?: (q: string) => void; disabled?: boolean }) {
  return (
    <div className="flex gap-2 overflow-x-auto px-5 pt-2 [scrollbar-width:none]">
      {chips.map((q) => <Chip key={q} onClick={() => onPick(q)} disabled={disabled}>{q}</Chip>)}
    </div>
  );
}

const noop = () => {};

/** One message: a user bubble (with photo, sending, failed) or the assistant's text and card. */
export function MessageItem({ m, setCard = noop, addMsgs = noop, onRetry = noop }: { m: LocalMessage; setCard?: (c: Card) => void; addMsgs?: (a: ChatMessage[]) => void; onRetry?: () => void }) {
  const s = t(chat, useLang());
  if (m.role === "user") {
    const photo = m.localPhoto ?? (m.photo ? `/api/photo/${m.photo}` : null);
    return (
      <div className="fadein flex flex-col items-end gap-1">
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={s.myPhoto} className="max-h-64 max-w-[70%] rounded-3xl object-cover" />
        )}
        {m.text && <div className="max-w-[80%] whitespace-pre-wrap rounded-3xl bg-bubble px-4 py-2.5 text-on-bubble">{m.text}</div>}
        {m.status === "sending" && <span className="text-caption text-text-2">{s.sending}</span>}
        {m.status === "failed" && (
          <button onClick={onRetry} className="press text-caption text-danger">{s.notSent}</button>
        )}
      </div>
    );
  }
  return (
    <div className="fadein space-y-2">
      {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
      {m.card && <CardView msgId={m.id} card={m.card} onCard={setCard} onAdded={addMsgs} />}
    </div>
  );
}
