"use client";
import { useEffect, useId, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "motion/react";
import { api } from "@/lib/client";
import type { Activity as ActivityData, ActivityRow } from "@/lib/activity";
import { Avatar, Check, UndoArrow, useToast } from "../ui";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { trust as T } from "@/lib/i18n/ui/trust";
import { common } from "@/lib/i18n/ui/common";
import { Src } from "../trust/Src";
import { WhySheet } from "../trust/Why";
import { ProposalBox, type Decision } from "../trust/Proposal";
import { VIEWER_EVENT } from "../ViewAs";

const SPRING = { type: "spring", duration: 0.45, bounce: 0.18 } as const;
const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
const rise: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: SPRING } };
/** How long a decided proposal shows its result before it folds away. */
const RESULT_MS = 900;

/** The activity log page: loads its data, then renders ActivityView. */
export function Activity() {
  const lang = useLang();
  const [d, setD] = useState<ActivityData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<ActivityData>("/api/activity").then((x) => { setD(x); setErr(false); }).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    // "View as" changed the session: the record is shared, so refresh it in place, without a page reload.
    const onViewer = (e: Event) => { e.preventDefault(); load(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(VIEWER_EVENT, onViewer);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener(VIEWER_EVENT, onViewer); };
  }, []);
  if (err && !d) return <main className="px-5 pt-16 text-center text-text-2">{t(T, lang).noServer}</main>;
  if (!d) {
    return (
      <main className="w-full space-y-4 px-4 pt-2 lg:px-6 lg:pt-[22px]">
        <div className="skeleton h-10 w-80 max-w-full" /><div className="skeleton h-10 w-96 max-w-full" />
        <div className="skeleton h-20 w-full" /><div className="skeleton h-20 w-full" /><div className="skeleton h-20 w-full" />
      </main>
    );
  }
  return <ActivityView d={d} onData={setD} />;
}

type Filter = "all" | "person" | "rule" | "model" | "undo";
const FILTERS: Filter[] = ["all", "person", "rule", "model", "undo"];
const shows = (r: ActivityRow, f: Filter) => f === "all" || (f === "undo" ? r.reversible && !r.undone : r.actor.kind === f);

/**
 * Who or what did it. A person is their avatar; a fixed rule is a grey cog; the model is an
 * indigo spark. The words next to it ("Fixed rule", "Model") say the same, so the mark is hidden
 * from assistive technology and is never the only cue.
 */
function ActorMark({ a }: { a: ActivityRow["actor"] }) {
  if (a.kind === "person" && a.initial && a.color) return <Avatar initial={a.initial} color={a.color} size={36} />;
  const model = a.kind === "model";
  return (
    <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${model ? "bg-primary-soft text-primary" : "bg-surface-2 text-text-2"}`}>
      {model ? (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2.5l2 6c.25.75.75 1.25 1.5 1.5l6 2-6 2c-.75.25-1.25.75-1.5 1.5l-2 6-2-6c-.25-.75-.75-1.25-1.5-1.5l-6-2 6-2c.75-.25 1.25-.75 1.5-1.5l2-6Z" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3H9.8l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4.4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.07-.4.1-.8.1-1.2Z" />
        </svg>
      )}
    </span>
  );
}

function Row({ r, last, busy, fresh, justUndone, undo, why }: { r: ActivityRow; last: boolean; busy: boolean; fresh: boolean; justUndone: boolean; undo: () => void; why: (id: number) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  return (
    <motion.li className="overflow-hidden" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={SPRING}>
      <div className={`relative flex gap-3 rounded-xl px-2 py-3 ${fresh ? "fresh" : ""}`}>
        {/* The rail that joins one row's mark to the next. */}
        {!last && <span aria-hidden className="absolute bottom-[-4px] left-[25px] top-[54px] w-0.5 rounded-full bg-line" />}
        <ActorMark a={r.actor} />
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold leading-[22px]"><span className={r.undone ? `struck ${justUndone ? "struck-now" : ""}` : ""}>{r.text}</span></p>
          <p className="num mt-0.5 text-[13px] font-bold leading-[18px] text-text-2">
            <time dateTime={r.at}>{r.time}</time> · {r.actor.kind === "person" ? r.actor.name : s.actorKind[r.actor.kind]} · {r.object}
          </p>
          {r.change && <p className="num mt-1.5 inline-block rounded-lg bg-surface-2 px-2.5 py-1 text-[13px] font-bold leading-[18px] text-text-2">{r.change}</p>}
          {r.est && <Src e={r.est} className="mt-1" />}
          {r.mealId != null && (
            <button type="button" onClick={() => why(r.mealId!)} className="press nudge -ml-2 flex h-11 items-center gap-1 rounded-lg px-2 text-left text-[14px] font-extrabold text-primary lg:h-9">
              {s.openMeal}<span aria-hidden>›</span>
            </button>
          )}
        </div>
        <div className="shrink-0 self-start">
          {r.reversible && !r.undone ? (
            <button type="button" onClick={undo} disabled={busy} aria-busy={busy || undefined}
              className="edge clay-host flex h-11 items-center gap-1.5 rounded-xl border border-control bg-surface px-3 text-[14px] font-extrabold text-text hover:bg-surface-2 lg:h-9">
              <UndoArrow on={busy} />{s.undo}
            </button>
          ) : r.undone ? (
            <span className={`inline-flex h-11 items-center text-[13px] font-extrabold text-text-2 lg:h-9 ${justUndone ? "pop-in" : ""}`}>{s.undoneLabel}</span>
          ) : null}
        </div>
      </div>
    </motion.li>
  );
}

/** The loaded page, from data alone. `onData` receives the new data after an undo or a decision. */
export function ActivityView({ d, onData }: { d: ActivityData; onData?: (d: ActivityData) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const toast = useToast();
  const failed = t(common, lang).failed;
  const still = useReducedMotion();
  const pill = useId();
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState<number | null>(null);
  const [deciding, setDeciding] = useState<{ id: number; x: Decision } | null>(null);
  /** A proposal that was just decided: it shows the result for a moment, then folds away. */
  const [done, setDone] = useState<{ id: number; x: Decision } | null>(null);
  /** The row taken back a moment ago: its line is drawn, not just shown. */
  const [justUndone, setJustUndone] = useState<number | null>(null);
  const [why, setWhy] = useState<number | null>(null);
  /** Rows newer than this arrived while the page was open; they glow once as they come in. */
  const [seenUpTo] = useState(() => d.rows.reduce((m, r) => Math.max(m, r.id), 0));
  const reload = () => api<ActivityData>("/api/activity").then((x) => onData?.(x)).catch(() => {});

  const undo = async (id: number) => {
    setBusy(id);
    try {
      const next = await api<ActivityData>("/api/activity/undo", { body: { eventId: id } });
      setJustUndone(id);
      onData?.(next);
      toast({ text: s.undoneToast });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setBusy(null);
    }
  };
  const decide = async (id: number, x: Decision) => {
    setDeciding({ id, x });
    try {
      await api(`/api/proposals/${id}`, { body: { do: x } });
      setDone({ id, x });
      if (!still) await new Promise((r) => setTimeout(r, RESULT_MS));
      await reload();
      toast({ text: x === "apply" ? s.appliedToast : s.dismissed });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setDeciding(null);
      setDone(null);
    }
  };

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, d.rows.filter((r) => shows(r, f)).length])) as Record<Filter, number>, [d.rows]);
  /** The shown rows, newest first, in runs of the same day. */
  const days = useMemo(() => {
    const out: { day: string; rows: ActivityRow[] }[] = [];
    for (const r of d.rows) {
      if (!shows(r, filter)) continue;
      if (out.at(-1)?.day === r.day) out.at(-1)!.rows.push(r);
      else out.push({ day: r.day, rows: [r] });
    }
    return out;
  }, [d.rows, filter]);

  return (
    <motion.main className="w-full flex-1 px-4 pb-12 pt-2 lg:px-6 lg:pt-[22px]" variants={stagger} initial="hidden" animate="show">
      <motion.h1 variants={rise} className="text-[28px] font-black leading-9 tracking-[-0.02em] lg:text-[38px] lg:leading-[47px]">{s.lead}</motion.h1>
      <motion.p variants={rise} className="mt-1 text-[15px] font-bold leading-5 text-text-2">{s.sub}</motion.p>

      <motion.div variants={rise} className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12">
        <section aria-labelledby="activity-waiting" className="lg:sticky lg:top-[88px] lg:order-2">
          <h2 id="activity-waiting" className="flex items-center gap-2 text-[18px] font-black leading-6 tracking-[-0.01em]">
            {s.waiting}
            {d.proposals.length > 0 && <span key={d.proposals.length} className="num pop-in flex h-6 min-w-6 items-center justify-center rounded-full bg-primary-soft px-1.5 text-[13px] font-black text-primary">{d.proposals.length}</span>}
          </h2>
          {d.proposals.length > 0 ? (
            <>
              <p className="mt-1 text-[13px] font-bold leading-[18px] text-text-2">{s.waitingNote}</p>
              <ul className="mt-3">
                <AnimatePresence initial={false}>
                  {d.proposals.map((p, i) => (
                    // The padding leaves room for the tile's lower edge inside the clipping box.
                    <motion.li key={p.id} className="overflow-hidden pb-3" exit={{ opacity: 0, height: 0, paddingBottom: 0, scale: 0.96 }} transition={SPRING}>
                      <div className="tile p-4 shadow-[0_3px_0_var(--line)]">
                        <ProposalBox v={p} busy={deciding?.id === p.id ? deciding.x : null} done={done?.id === p.id ? done.x : null} onDo={(x) => decide(p.id, x)} primary={i === 0} />
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </>
          ) : (
            <p className="mt-3 flex items-center gap-2.5 rounded-xl bg-surface-3 px-4 py-3.5 text-[15px] font-bold text-text-2">
              <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"><Check /></span>{s.allClear}
            </p>
          )}
        </section>

        <section aria-labelledby="activity-log" className="min-w-0 lg:order-1">
          <h2 id="activity-log" className="sr-only">{s.log}</h2>
          {/* Who or what did it, as a filter. The number is how many rows each one keeps. */}
          <div role="group" aria-label={s.filterLabel} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
            {FILTERS.map((f) => {
              const on = filter === f;
              return (
                <button key={f} type="button" aria-pressed={on} onClick={() => setFilter(f)}
                  className={`press relative flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-extrabold ${on ? "text-primary" : "text-text-2 hover:text-text"}`}>
                  {on && <motion.span layoutId={pill} className="absolute inset-0 rounded-full bg-primary-soft" transition={{ type: "spring", duration: 0.4, bounce: 0.2 }} />}
                  <span className="relative">{s.filter[f]}</span>
                  <span className="num relative text-[12px] font-black">{counts[f]}</span>
                </button>
              );
            })}
          </div>

          {days.length ? (
            <motion.div key={filter} className="mt-2" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
              {days.map((g) => (
                <div key={g.day} className="pt-3">
                  <h3 className="text-[13px] font-black uppercase leading-5 tracking-[0.06em] text-text-2">{g.day}</h3>
                  <ol className="-mx-2">
                    <AnimatePresence initial={false}>
                      {g.rows.map((r, i) => (
                        <Row key={r.id} r={r} last={i === g.rows.length - 1} busy={busy === r.id} fresh={r.id > seenUpTo} justUndone={justUndone === r.id} undo={() => undo(r.id)} why={setWhy} />
                      ))}
                    </AnimatePresence>
                  </ol>
                </div>
              ))}
            </motion.div>
          ) : <p className="mt-6 text-[15px] font-bold text-text-2">{d.rows.length ? s.none : s.empty}</p>}
          <p className="mt-4 text-[13px] font-bold leading-[18px] text-text-2">{s.rangeNote}</p>
        </section>
      </motion.div>
      <WhySheet id={why} onClose={() => setWhy(null)} onChanged={reload} />
    </motion.main>
  );
}
