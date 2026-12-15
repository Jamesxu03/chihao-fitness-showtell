"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, animate, motion, useReducedMotion, type Variants } from "motion/react";
import { api, fmt } from "@/lib/client";
import type { Tonight as TonightData } from "@/lib/tonight";
import { Avatar, Check, Sparks, UndoArrow, useToast } from "../ui";
import { ClayCalories, ClayCook, ClayPot, ClayProtein, ClayTime } from "../clay/Clay";
import { VIEWER_EVENT } from "../ViewAs";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { gramsText, kcalText, words } from "@/lib/i18n/words";
import { tonight as T } from "@/lib/i18n/ui/tonight";
import { cards as C } from "@/lib/i18n/ui/cards";
import { common } from "@/lib/i18n/ui/common";
import { trust } from "@/lib/i18n/ui/trust";
import { shownRange } from "@/lib/sources";
import { DISH_PHOTO } from "@/lib/recipes/photos";
import { Src, SrcPct } from "../trust/Src";
import { WhyPanel } from "../trust/Why";
import { ProposalBox, type Decision } from "../trust/Proposal";

type Person = TonightData["people"][number];
type Option = TonightData["options"][number];
type Lang = ReturnType<typeof useLang>;
/** The sheet that is open over the screen, if any. */
export type Sel =
  | { kind: "ranked" }
  | { kind: "details" }
  | { kind: "plates"; id: string }
  | { kind: "logged" }
  /** A logged meal's Why panel, reached from Daily details. */
  | { kind: "meal"; id: number; userId: number }
  | null;

/** The viewer's colour: as text on its own soft tint, as that tint, and as a fill. */
const INK = { him: "text-him-ink", her: "text-her-ink" } as const;
const SOFT = { him: "bg-him-soft", her: "bg-her-soft" } as const;
const FILL = { him: "var(--him)", her: "var(--her)" } as const;

/** One easing for everything that arrives (Emil Kowalski's ease-out), and one soft spring. */
const EASE = [0.23, 1, 0.32, 1] as const;
const SPRING = { type: "spring", duration: 0.45, bounce: 0.18 } as const;
const stagger: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
const rise: Variants = { hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: SPRING } };

/** The Tonight screen: loads its data, then renders TonightView. */
export function Tonight() {
  const lang = useLang();
  const [d, setD] = useState<TonightData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<TonightData>("/api/tonight").then((x) => { setD(x); setErr(false); }).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    // "View as" changed who is looking: take the new numbers in place, so they roll instead of the page reloading.
    const onViewer = (e: Event) => { e.preventDefault(); load(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener(VIEWER_EVENT, onViewer);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener(VIEWER_EVENT, onViewer); };
  }, []);
  if (err && !d) return <main className="px-5 pt-16 text-center text-text-2">{t(T, lang).noServer}</main>;
  if (!d) {
    return (
      <main className="space-y-[22px] px-4 pb-12 pt-3 lg:px-6">
        <div className="skeleton h-12 w-3/4" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="skeleton h-[94px]" /><div className="skeleton h-[94px]" /></div>
        <div className="grid gap-[18px] lg:grid-cols-3"><div className="skeleton h-[424px]" /><div className="skeleton hidden h-[424px] lg:block" /><div className="skeleton hidden h-[424px] lg:block" /></div>
      </main>
    );
  }
  return <TonightView d={d} onData={setD} />;
}

/**
 * A number that rolls to its new value instead of jumping. The text React renders never
 * changes after the first paint, so React leaves the node alone and the roll owns it.
 */
function Roll({ value, className = "" }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [first] = useState(value);
  const shown = useRef(value);
  const still = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || shown.current === value) return;
    if (still) { shown.current = value; el.textContent = fmt(value); return; }
    const run = animate(shown.current, value, { duration: 0.7, ease: EASE, onUpdate: (v) => { shown.current = v; el.textContent = fmt(v); } });
    return () => run.stop();
  }, [value, still]);
  return <span ref={ref} className={className}>{fmt(first)}</span>;
}

/**
 * Whether the ranking reads this input. Said in words, with a filled or an empty square:
 * shape, not colour, so it survives greyscale.
 */
function UsedTag({ used, children }: { used: boolean; children?: ReactNode }) {
  const s = t(T, useLang());
  return (
    <span className="flex items-baseline gap-2">
      <span aria-hidden className={`h-2.5 w-2.5 shrink-0 translate-y-px rounded-[2px] ${used ? "bg-text-2" : "border-[1.5px] border-control"}`} />
      <span><span className={children ? "sr-only" : ""}>{used ? s.used : s.context}{children ? ": " : ""}</span>{children}</span>
    </span>
  );
}

/**
 * The small sign in front of a plate's status line: a tick when protein is covered and the
 * calories fit, an exclamation mark when the words after it name something short or over.
 * It only repeats those words, so it is hidden from screen readers. The verdict by the
 * pair-fit rule (on target or off, with its 10% allowance) is `Mark`, in "How we ranked".
 */
function Sign({ ok }: { ok: boolean }) {
  return <span aria-hidden className="inline-block w-[1.1em] shrink-0 text-center font-black">{ok ? "✓" : "!"}</span>;
}

/** The pair-fit rule's verdict. On target: a tick. Off target: an exclamation mark. Both also say it in words for screen readers. */
function Mark({ ok }: { ok: boolean }) {
  const s = t(T, useLang());
  return (
    <>
      <span aria-hidden className="inline-block w-[1.1em] shrink-0 text-center font-black">{ok ? "✓" : "!"}</span>
      <span className="sr-only">{ok ? s.onTarget : s.offTarget}: </span>
    </>
  );
}

function leftShort(p: Person, lang: Lang) {
  const s = t(T, lang);
  return p.remaining < 0 ? s.overShort(kcalText(-p.remaining, lang)) : s.leftShort(kcalText(p.remaining, lang));
}

/** What one option leaves a person with, in a few words: protein first, then calories. */
function statusOf(o: Option, p: Person, lang: Lang) {
  const s = t(T, lang).status;
  const e = o.effects.find((x) => x.userId === p.person.userId);
  if (!e) return null;
  const kcal = e.remainingAfter < 0 ? s.over(fmt(-e.remainingAfter)) : p.person.goal === "gain" ? s.toGo(fmt(e.remainingAfter)) : s.left(fmt(e.remainingAfter));
  return {
    e,
    ok: e.proteinLeftAfter <= 0 && e.remainingAfter >= 0,
    text: `${e.proteinLeftAfter > 0 ? s.proteinShort(e.proteinLeftAfter) : s.proteinCovered}${s.sep}${kcal}`,
  };
}

/** In a conflict: what an option is shown for, in words ("Best all-round and closest for Alex"). */
function roleText(o: Option, d: TonightData, lang: Lang): string {
  const s = t(T, lang);
  return o.roles.map((r) => (r.kind === "compromise" ? s.role.compromise : s.role.closest(d.people.find((p) => p.person.userId === r.userId)?.name ?? "")))
    .map((x, i) => (i === 0 ? x : x.charAt(0).toLowerCase() + x.slice(1))).join(s.role.and);
}

/** Shown instead of a silent ranking when no option fits everyone: the trade-off, option by option. */
function Conflict({ d }: { d: TonightData }) {
  const lang = useLang();
  const s = t(T, lang);
  return (
    <div role="status" className="rounded-xl bg-warning-soft px-5 py-3.5">
      <p className="text-[16px] font-black leading-5">{s.conflict}</p>
      <p className="mt-0.5 text-[13px] font-bold leading-[18px] text-text-2">{s.conflictNote}</p>
      <ul className="mt-1.5 space-y-1 text-[14px] font-bold leading-[18px]">
        {d.options.filter((o) => o.roles.length).map((o) => {
          const [head, rest] = s.roleLine(roleText(o, d, lang), o.name, o.fit.line);
          return <li key={o.id}><span className="font-black">{head}</span> <span className="text-text-2">{rest}</span></li>;
        })}
      </ul>
    </div>
  );
}

/** A dish photograph, or the pot on a quiet tile when the recipe has none yet. */
function DishPhoto({ id, className = "", pot = 72 }: { id: string; className?: string; pot?: number }) {
  const s = t(T, useLang());
  const src = DISH_PHOTO[id];
  return src
    // eslint-disable-next-line @next/next/no-img-element -- three small local photos; the loader would add a round trip for no gain
    ? <img src={src} alt="" draggable={false} decoding="async" className={`h-full w-full object-cover ${className}`} />
    : <span className={`flex h-full w-full flex-col items-center justify-center gap-1 bg-surface-2 ${className}`}><ClayPot size={pot} />{pot >= 60 && <span className="text-[12px] font-bold text-text-2">{s.noPhoto}</span>}</span>;
}

/** A quiet grey button that opens a sheet ("Details ›"). */
function More({ onClick, children, className = "" }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={`press flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-surface-2 px-3 text-[13px] font-extrabold leading-4 text-text-2 hover:bg-line hover:text-text lg:h-[30px] ${className}`}>
      {children}<span aria-hidden className="ml-1.5">›</span>
    </button>
  );
}

/**
 * The viewer's day, large: what is left, how far through the day's calories, and protein.
 * It takes the viewer's colour, and the numbers roll when "View as" or Cook this changes them.
 */
function Budget({ p }: { p: Person }) {
  const lang = useLang();
  const s = t(T, lang);
  const ink = INK[p.person.color];
  const over = p.remaining < 0;
  const part = p.target > 0 ? Math.min(1, Math.max(0, p.eaten / p.target)) : 0;
  return (
    <div className={`mine clay-host flex min-h-[94px] flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl px-5 py-3 lg:px-6 ${SOFT[p.person.color]}`}>
      <p className="flex items-center gap-2.5">
        <span className={`mine text-[16px] font-black leading-5 ${ink}`}>{s.you(p.name)}</span>
        <ClayCalories size={50} className="max-sm:!h-10 max-sm:!w-10" delay={120} />
        <span className={`mine num text-[40px] font-black leading-[50px] tracking-[-0.02em] sm:text-[48px] sm:leading-[59px] ${ink}`}><Roll value={Math.abs(p.remaining)} /></span>
        <span className="text-[14px] font-extrabold leading-[18px] text-text-2">{over ? s.kcalOver : s.kcalLeft}</span>
      </p>
      <div className="flex w-[184px] flex-col gap-2" role="img" aria-label={s.eatenOf(kcalText(p.eaten, lang), kcalText(p.target, lang))}>
        <p className="num text-[13px] font-bold leading-4 text-text-2">{s.eatenSoFar(kcalText(p.eaten, lang))}</p>
        <div className="range" style={{ "--fill": FILL[p.person.color] } as CSSProperties}><i style={{ left: `calc(${part} * (100% - 14px))` }} /></div>
        <p className="num flex justify-between text-[12px] font-bold leading-[15px] text-text-2"><span>{kcalText(0, lang)}</span><span>{kcalText(p.target, lang)}</span></p>
      </div>
      <p className="flex items-center gap-2.5 lg:w-[185px]">
        <ClayProtein key={p.proteinLeft} size={50} className="max-sm:!h-10 max-sm:!w-10" delay={200} />
        <span className="flex flex-col">
          <span className={`mine num text-[22px] font-black leading-[27px] tracking-[-0.02em] ${ink}`}>{p.proteinLeft > 0 ? <><Roll value={p.proteinLeft} /> {t(words, lang).grams("").trim()}</> : "✓"}</span>
          <span className="text-[13px] font-bold leading-4 text-text-2">{p.proteinLeft > 0 ? s.proteinUnit : s.proteinCovered}</span>
        </span>
      </p>
    </div>
  );
}

/** The selection mark in a card's corner: a tick that draws itself, or an empty ring. */
function PickMark({ on }: { on: boolean }) {
  return on ? (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="var(--primary)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.28, ease: EASE, delay: 0.08 }} />
    </svg>
  ) : <span aria-hidden className="mr-[3px] block h-4 w-4 rounded-full border-[1.5px] border-text-2" />;
}

/**
 * One dinner option. The viewer's plate is the coloured block; the partner's is one grey
 * line. Picking a card slides the indigo frame over to it.
 */
function OptionCard({ o, d, me, partner, on, locked, pick }: { o: Option; d: TonightData; me: Person; partner: Person | null; on: boolean; locked: boolean; pick: () => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const mine = statusOf(o, me, lang);
  const theirs = partner ? o.effects.find((x) => x.userId === partner.person.userId) : null;
  const ink = INK[me.person.color];
  return (
    <button type="button" onClick={pick} aria-pressed={on} disabled={locked && !on}
      className={`dish clay-host flex w-full flex-col text-left ${locked && !on ? "opacity-55" : ""}`}>
      <span className="dish-photo relative block h-[168px] w-full lg:h-[196px]">
        <DishPhoto id={o.id} />
        <span className="absolute left-3.5 top-3.5 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[16px] font-black leading-5 text-[#202238]" aria-label={s.option(o.rank)}>{o.rank}</span>
          {d.conflict && o.roles.length > 0 && <span className="rounded-full bg-white px-3 py-1.5 text-[13px] font-black leading-4 text-[#202238]">{roleText(o, d, lang)}</span>}
          {d.decided?.recipeId === o.id && <span className="rounded-full bg-white px-3 py-1.5 text-[13px] font-black leading-4 text-[#202238]">{s.picked}</span>}
        </span>
      </span>
      <span className="flex flex-col gap-[9px] px-4 pb-2.5 pt-[9px]">
        <span className="flex min-h-[68px] items-center justify-between gap-3">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-[18px] font-black leading-[22px]">{o.name}</span>
            <span className="flex items-center gap-[5px] text-[13px] font-bold leading-4 text-text-2"><ClayTime size={24} on={on} />{s.minutes(o.minutes)}</span>
          </span>
          <span className="flex w-[60px] shrink-0 flex-col items-center">
            <span className="num text-[28px] font-black leading-[35px] tracking-[-0.02em]">{o.fit.score}</span>
            <span className="whitespace-nowrap text-[12px] font-bold leading-[15px] text-text-2">{s.pairFit}</span>
          </span>
        </span>
        {mine && (
          <span className={`mine flex min-h-[78px] flex-col justify-center gap-px rounded-[9px] px-[18px] py-2 ${SOFT[me.person.color]}`}>
            <span className="flex items-center gap-[5px]">
              <span className={`mine mr-2 text-[15px] font-black leading-[19px] ${ink}`}>{me.name}</span>
              <span className={`mine num text-[30px] font-black leading-[37px] tracking-[-0.02em] ${ink}`}>{fmt(mine.e.kcal)}</span>
              <span className="text-[13px] font-bold leading-4 text-text-2">{s.kcalUnit}</span>
            </span>
            <span className={`mine num flex text-[14px] font-extrabold leading-[18px] ${ink}`}><Sign ok={mine.ok} /><span className="ml-1">{mine.text}</span></span>
          </span>
        )}
        <span className="flex h-8 items-center justify-between pl-[3px] text-[14px] font-bold leading-[18px] text-text-2">
          <span className="num whitespace-pre">{partner && theirs ? `${partner.name}  ·  ${kcalText(theirs.kcal, lang)}` : ""}</span>
          <PickMark on={on} />
        </span>
      </span>
      {on && <motion.span layoutId="dish-ring" className="dish-ring" transition={{ type: "spring", duration: 0.4, bounce: 0.16 }} />}
    </button>
  );
}

/** A sheet's heading and Close button. TonightView moves focus to the heading when the sheet opens. */
function SheetHead({ title, close }: { title: string; close: () => void }) {
  const s = t(T, useLang());
  return (
    <div className="flex h-10 items-center justify-between gap-3">
      <h2 tabIndex={-1} className="text-[21px] font-black leading-[26px] tracking-[-0.02em] outline-none">{title}</h2>
      <button type="button" onClick={close} aria-label={s.close}
        className="press turn-x flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[22px] font-bold leading-none text-text-2 hover:bg-line hover:text-text lg:h-9 lg:w-9">
        <span aria-hidden>×</span>
      </button>
    </div>
  );
}

const SMALL = "text-[14px] font-bold leading-[18px] text-text-2";

/** "How we ranked": the order's reasons in one place, and which inputs the ranking reads. */
function RankedSheet({ d, close }: { d: TonightData; close: () => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const sep = t(words, lang).listSep;
  return (
    <>
      <SheetHead title={s.howRanked} close={close} />
      <p className={`num whitespace-pre-wrap ${SMALL}`}>{s.rankedMeta(d.now, d.demo)}</p>
      <p className="text-[15px] font-bold leading-[19px]">{s.fitExplainer}</p>
      {d.conflict && !d.decided && <Conflict d={d} />}
      <ol className="flex flex-col gap-3">
        {d.options.map((o) => (
          <li key={o.id} className="flex flex-col gap-[5px]">
            <span className="text-[16px] font-black leading-5">{o.rank}. {o.name}</span>
            <span className={`num flex whitespace-pre-wrap ${SMALL}`}><Mark ok={o.fit.fitsAll} /><span className="ml-1">{s.rankLine(o.fit.score, [o.fit.line, ...o.reasons.map((r) => r.text)])}</span></span>
          </li>
        ))}
      </ol>
      <p className={`flex flex-wrap gap-x-5 gap-y-1 ${SMALL} text-text`}><UsedTag used /><UsedTag used={false} /></p>
      <div className={SMALL}>
        <UsedTag used>{[...d.avoids.map((a) => `${s.avoids(a.name, a.what.join(sep))}`), s.informed(d.recent.length, d.favourites.length)].join(" ")}</UsedTag>
      </div>
      {d.passedOver.map((x) => <p key={x.id} className={`num ${SMALL}`}>{s.passedOver(x.name, x.fit.score, x.fit.line)}</p>)}
      <details className="group border-t border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[14px] font-extrabold"><span>{s.howScored}</span><span aria-hidden className="text-text-2 transition-transform group-open:rotate-90">›</span></summary>
        <p className={`pb-2 ${SMALL}`}>{s.fitRule}</p>
        <p className={`pb-2 ${SMALL}`}>{s.jitter}</p>
      </details>
    </>
  );
}

/** One person in "Daily details": eaten against target, the source and rough range of what is left, any open proposal, and today's log. */
function PersonBlock({ p, d, you, open, decide, busy }: { p: Person; d: TonightData; you: boolean; open: (s: Sel) => void; decide: (id: number, x: Decision) => void; busy: Decision | null }) {
  const lang = useLang();
  const s = t(T, lang);
  const props = d.proposals.filter((x) => x.userId === p.person.userId);
  return (
    <div className={`mine flex flex-col gap-1.5 rounded-xl px-3.5 py-4 ${you ? SOFT[p.person.color] : "bg-surface-2"}`}>
      <p className={`mine whitespace-pre text-[17px] font-black leading-[21px] ${you ? INK[p.person.color] : "text-text-2"}`}>{s.goalOf(p.name, you, s.goal[p.person.goal])}</p>
      <p className="num whitespace-pre-wrap text-[14px] font-bold leading-[18px]">{s.eatenTargets(fmt(p.eaten), kcalText(p.target, lang), String(p.protein), gramsText(p.proteinTarget, lang))}</p>
      <p className="num text-[13px] font-bold leading-4 text-text-2">{s.leftNow(kcalText(p.remaining, lang), gramsText(Math.max(0, p.proteinLeft), lang))}</p>
      <Src e={p.est.left} className="!font-bold" />
      {props.map((x) => (
        <div key={x.view.id} className="mt-1.5 rounded-lg bg-surface p-3">
          <ProposalBox v={x.view} busy={busy} onDo={(a) => decide(x.view.id, a)} primary={false} />
        </div>
      ))}
      {p.meals.length > 0 && (
        <details className="group">
          <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-[13px] font-extrabold text-text-2"><span>{s.loggedToday(p.meals.length)}</span><span aria-hidden className="transition-transform group-open:rotate-90">›</span></summary>
          <ul>
            {p.meals.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => open({ kind: "meal", id: m.id, userId: p.person.userId })} aria-label={`${t(trust, lang).why} ${m.meal}: ${m.title}`}
                  className="press press-row flex w-full items-baseline gap-3 rounded-lg py-1.5 text-left text-[14px] font-bold leading-[18px]">
                  <span className="min-w-0 flex-1"><span className="block text-[12px] text-text-2">{m.meal}</span><span className="block">{m.title}</span></span>
                  <span className="num shrink-0 text-text-2">{kcalText(m.kcal, lang)}</span>
                  <span aria-hidden className="text-text-2">›</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** "Daily details": both people's day so far, then the inputs, each marked as used in the ranking or context only. */
function DetailsSheet({ d, me, partner, close, open, decide, busy }: { d: TonightData; me: Person; partner: Person | null; close: () => void; open: (s: Sel) => void; decide: (id: number, x: Decision) => void; busy: Decision | null }) {
  const lang = useLang();
  const s = t(T, lang);
  const sep = t(words, lang).listSep;
  const fav = d.shelf.filter((x) => x.favourite).length;
  return (
    <>
      <SheetHead title={s.dailyDetails} close={close} />
      <PersonBlock p={me} d={d} you open={open} decide={decide} busy={busy} />
      {partner && <PersonBlock p={partner} d={d} you={false} open={open} decide={decide} busy={busy} />}
      <ul className={`flex flex-col gap-3 ${SMALL}`}>
        {d.avoids.map((a) => <li key={a.name}><UsedTag used>{s.avoidsShort(a.name, a.what.join(sep))}</UsedTag></li>)}
        <li><UsedTag used={false}>{`${s.recovery}  ·  ${me.readiness.text || s.noWatch}`}</UsedTag></li>
        <li><UsedTag used={false}>{d.leftovers.length ? s.leftovers(d.leftovers.map((l) => l.name).join(sep)) : s.noLeftovers}</UsedTag></li>
        <li><UsedTag used={false}>{s.shelf(d.shelf.length, fav)}</UsedTag></li>
      </ul>
      <p className={`flex flex-wrap gap-x-5 gap-y-1 ${SMALL} text-text`}><UsedTag used /><UsedTag used={false} /></p>
    </>
  );
}

/** "Two plates": one pot split in two, the viewer's column in their colour, then what each plate leaves and its rough range. */
function PlatesSheet({ o, d, me, close }: { o: Option; d: TonightData; me: Person; close: () => void }) {
  const lang = useLang();
  const s = t(T, lang), c = t(C, lang), w = t(words, lang);
  // The viewer's plate first; `at` is each plate's place in the card's own order, for its grams.
  const plates = o.card.plates.map((pl, at) => ({ pl, at, p: d.people.find((x) => x.person.userId === pl.userId) }))
    .sort((a, b) => Number(b.pl.userId === me.person.userId) - Number(a.pl.userId === me.person.userId));
  const mineCol = (userId: number) => (userId === me.person.userId ? `mine rounded-[7px] text-[16px] font-black leading-5 ${SOFT[me.person.color]} ${INK[me.person.color]}` : "text-[14px] font-bold leading-[18px] text-text-2");
  const rows: { label: string; cell: (x: (typeof plates)[number]) => string }[] = [
    ...o.card.rows.map((r) => ({ label: r.label, cell: (x: (typeof plates)[number]) => (r.grams[x.at] ? gramsText(r.grams[x.at], lang) : "—") })),
    { label: s.energy, cell: (x) => kcalText(x.pl.kcal, lang) },
    { label: w.protein, cell: (x) => gramsText(x.pl.protein, lang) },
  ];
  return (
    <>
      <SheetHead title={s.twoPlates} close={close} />
      <p className="text-[19px] font-bold leading-6">{o.name}</p>
      <div>
        <p className={SMALL}>{o.meta}{o.extra ? `. ${o.extra}` : ""}</p>
        <SrcPct src="recipe" className="!text-[14px] !font-bold !leading-[18px]" />
      </div>
      <table className="num w-full border-separate border-spacing-y-1.5">
        <thead>
          <tr>
            <th className="w-[38%] text-left text-[13px] font-bold leading-4 text-text-2">{s.plateCol}</th>
            {plates.map((x) => <th key={x.pl.userId} className={`h-8 px-2 text-center ${mineCol(x.pl.userId)}`}>{x.p?.name ?? x.pl.initial}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" className="pr-2 text-left text-[13px] font-bold leading-4 text-text-2">{r.label}</th>
              {plates.map((x) => <td key={x.pl.userId} className={`h-8 whitespace-nowrap px-2 text-center ${mineCol(x.pl.userId)}`}>{r.cell(x)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {plates.map((x) => {
        const st = x.p ? statusOf(o, x.p, lang) : null;
        if (!st || !x.p) return null;
        const you = x.pl.userId === me.person.userId;
        return (
          <p key={x.pl.userId} className={`num flex whitespace-pre-wrap ${you ? `mine text-[15px] font-bold leading-[19px] ${INK[me.person.color]}` : SMALL}`}>
            <Sign ok={st.ok} /><span className="ml-1">{you ? st.text : `${x.p.name}  ·  ${st.text}`}</span>
          </p>
        );
      })}
      <div className="flex flex-col gap-1.5">
        <p className="text-[15px] font-bold leading-[19px]">{s.roughPerPlate}</p>
        {plates.map((x) => {
          const [lo, hi] = shownRange(x.pl.est.kcal, "kcal");
          const [plo, phi] = shownRange(x.pl.est.protein, "g");
          return <p key={x.pl.userId} className={`num whitespace-pre-wrap ${SMALL}`}>{`${x.p?.name ?? x.pl.initial}   ${fmt(lo)}–${kcalText(hi, lang)}   ·   ${plo}–${gramsText(phi, lang)}`}</p>;
        })}
      </div>
      {plates.length > 1 && <p className="text-[13px] font-bold leading-[18px] text-text-2">{c.samePot}</p>}
      <div>
        <details className="group border-t border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[14px] font-extrabold"><span>{c.prepare}</span><span aria-hidden className="text-text-2 transition-transform group-open:rotate-90">›</span></summary>
          <ul className="pb-2 text-[14px] font-bold leading-[18px]">{o.card.cook.map((x) => <li key={x.name} className="flex justify-between gap-3 py-1"><span>{x.name}</span><span className="num shrink-0 text-text-2">{x.amount}</span></li>)}</ul>
        </details>
        <details className="group border-t border-line">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[14px] font-extrabold"><span>{c.method}</span><span aria-hidden className="text-text-2 transition-transform group-open:rotate-90">›</span></summary>
          <ol className="list-decimal space-y-1.5 pb-2 pl-5 text-[14px] font-bold leading-[18px]">{o.card.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
          {o.card.tip && <p className={`pb-2 ${SMALL}`}>{o.card.tip}</p>}
          <p className={`pb-2 ${SMALL}`}>{c.source}{o.card.source.url ? <a href={o.card.source.url} target="_blank" rel="noreferrer" className="underline">{o.card.source.label}</a> : o.card.source.label}</p>
        </details>
      </div>
    </>
  );
}

/** "Dinner logged!": the short finish moment after Cook this, with Undo right there. */
function LoggedSheet({ d, me, busy, undo, close }: { d: TonightData; me: Person; busy: boolean; undo: (messageId: number) => void; close: () => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const dec = d.decided!;
  const plate = dec.card?.plates.find((x) => x.userId === me.person.userId);
  return (
    <>
      <SheetHead title={s.logged} close={close} />
      <motion.div className="h-[120px] overflow-hidden rounded-xl" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...SPRING, delay: 0.08 }}>
        <DishPhoto id={dec.recipeId} pot={64} />
      </motion.div>
      <p role="status" className="flex items-center gap-2 text-[18px] font-bold leading-[22px]">
        <span className="relative flex shrink-0">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.32, ease: EASE, delay: 0.3 }} />
          </svg>
          <Sparks n={10} r={30} delay={380} />
        </span>
        {dec.name}
      </p>
      <p className={`num whitespace-pre-wrap ${SMALL}`}>{plate ? s.bothLogged(me.name, kcalText(plate.kcal, lang)) : s.decidedNote}</p>
      {dec.messageId != null
        ? <button type="button" onClick={() => undo(dec.messageId!)} disabled={busy} aria-busy={busy || undefined} className="press clay-host flex h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-surface-2 text-[16px] font-black leading-5 text-primary hover:bg-line"><UndoArrow size={18} />{t(common, lang).undo}</button>
        : <p className={SMALL}>{s.decidedElsewhere}</p>}
    </>
  );
}

/** True from 1024 px, where a sheet is a card in the middle of the window. False on the server and in tests. */
function useWide() {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia("(min-width: 1024px)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

/** The loaded Tonight screen, from data alone. `onData` receives the new data after Cook this or Undo. */
export function TonightView({ d, onData, initial = null }: { d: TonightData; onData?: (d: TonightData) => void; initial?: Sel }) {
  const lang = useLang();
  const s = t(T, lang);
  const toast = useToast();
  const [sheet, setSheet] = useState<Sel>(initial);
  const [picked, setPicked] = useState<string | null>(initial?.kind === "plates" ? initial.id : null);
  const [busy, setBusy] = useState(false);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const failed = t(common, lang).failed;
  const wide = useWide();
  const close = () => setSheet(null);
  const reload = () => api<TonightData>("/api/tonight").then((x) => onData?.(x)).catch(() => {});

  // The same three options in the same order for both people; only whose side leads changes.
  const me = d.people.find((p) => p.person.userId === d.viewerId) ?? d.people[0];
  const partner = d.people.find((p) => p !== me) ?? null;
  const decidedId = d.decided?.recipeId ?? null;
  // Until something is picked the top-ranked option is selected, so Cook this is one press away.
  const selected = decidedId ? d.options.find((o) => o.id === decidedId) ?? null : d.options.find((o) => o.id === picked) ?? d.options[0] ?? null;
  const plates = sheet?.kind === "plates" ? d.options.find((o) => o.id === sheet.id) ?? null : null;

  /** Apply, "Not now" or undo a proposed change to someone's targets; then the numbers reload. */
  const decide = async (id: number, x: Decision) => {
    setDeciding(x);
    try {
      await api(`/api/proposals/${id}`, { body: { do: x } });
      await reload();
      if (x === "apply") toast({ text: t(trust, lang).appliedToast });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setDeciding(null);
    }
  };
  const undo = async (messageId: number) => {
    setBusy(true);
    try {
      const r = await api<{ tonight: TonightData }>("/api/tonight/undo", { body: { messageId } });
      onData?.(r.tonight);
      setSheet(null);
      toast({ text: s.undone });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setBusy(false);
    }
  };
  const cook = async (o: Option) => {
    setBusy(true);
    try {
      const r = await api<{ messageId: number; tonight: TonightData }>("/api/tonight/cook", { body: { recipeId: o.id } });
      onData?.(r.tonight);
      // The sheet says it is logged and offers Undo; the numbers behind it roll to the new day.
      setSheet({ kind: "logged" });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setBusy(false);
    }
  };

  // Keyboard and screen-reader users land on the sheet's heading; Escape closes it.
  const panel = useRef<HTMLElement>(null);
  const kind = sheet?.kind ?? null;
  useEffect(() => { if (kind) panel.current?.querySelector("h2")?.focus({ preventScroll: true }); }, [kind]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const shown: ReactNode =
    sheet?.kind === "ranked" ? <RankedSheet d={d} close={close} />
      : sheet?.kind === "details" ? <DetailsSheet d={d} me={me} partner={partner} close={close} open={setSheet} decide={decide} busy={deciding} />
        : plates ? <PlatesSheet o={plates} d={d} me={me} close={close} />
          : sheet?.kind === "logged" && d.decided ? <LoggedSheet d={d} me={me} busy={busy} undo={undo} close={close} />
            : sheet?.kind === "meal" ? (
              <>
                <SheetHead title={s.dailyDetails} close={close} />
                <button type="button" onClick={() => setSheet({ kind: "details" })} className="press -ml-1 flex h-11 items-center self-start rounded-lg px-1 text-[14px] font-extrabold text-primary">
                  <span aria-hidden className="mr-1">‹</span>{s.back(s.dailyDetails)}
                </button>
                <div className="text-left"><WhyPanel key={sheet.id} id={sheet.id} onChanged={reload} /></div>
              </>
            ) : null;
  const sheetLabel = sheet?.kind === "ranked" ? s.howRanked : sheet?.kind === "plates" ? s.twoPlates : sheet?.kind === "logged" ? s.logged : s.dailyDetails;

  return (
    <motion.main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-2 lg:gap-[22px] lg:px-6 lg:pt-[22px]" variants={stagger} initial="hidden" animate="show">
      <motion.h1 variants={rise} className="text-[28px] font-black leading-9 tracking-[-0.02em] lg:text-[38px] lg:leading-[47px]">{s.question(d.names)}</motion.h1>

      <motion.section variants={rise} aria-label={s.inputs} className="flex flex-col gap-3 lg:flex-row lg:gap-4">
        <Budget p={me} />
        {partner && (
          <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-xl bg-surface-3 px-3 lg:min-h-[94px] lg:w-[320px]">
            <p className="flex min-w-0 items-center gap-2">
              <Avatar initial={partner.person.initial} color={partner.person.color} size={24} />
              <span className="num whitespace-pre text-[14px] font-extrabold leading-[18px] text-text-2">{`${partner.name}  ·  ${leftShort(partner, lang)}`}</span>
            </p>
            <More onClick={() => setSheet({ kind: "details" })}>{s.details}</More>
          </div>
        )}
        {!partner && <More onClick={() => setSheet({ kind: "details" })} className="self-start">{s.details}</More>}
      </motion.section>

      <motion.div variants={rise} className="flex min-h-8 items-center justify-between gap-3">
        <h2 id="tonight-options" className="text-[21px] font-black leading-[26px] tracking-[-0.02em]">{s.dinnerFor(d.people.length)}</h2>
        <More onClick={() => setSheet({ kind: "ranked" })}>{s.howRanked}</More>
      </motion.div>

      {d.conflict && !d.decided && <motion.div variants={rise}><Conflict d={d} /></motion.div>}

      <motion.ul variants={stagger} aria-labelledby="tonight-options" className="grid gap-4 lg:grid-cols-3 lg:gap-[18px]">
        {d.options.map((o) => (
          <motion.li key={o.id} variants={rise}>
            <OptionCard o={o} d={d} me={me} partner={partner} on={selected?.id === o.id} locked={decidedId != null} pick={() => setPicked(o.id)} />
          </motion.li>
        ))}
      </motion.ul>

      {/* The selected dinner and the one action. It stays in view at the bottom of the window.
          On a phone it is two rows: the dinner, then the button at full width. */}
      <motion.section variants={rise} aria-label={s.detail}
        className="sticky bottom-3 z-20 flex flex-col gap-2.5 rounded-xl bg-surface-3 p-3 shadow-[0_0_0_10px_var(--bg)] sm:min-h-[76px] sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:min-h-[100px] lg:px-6">
        {d.decided ? (
          <>
            <div className="flex min-w-0 items-center gap-3 lg:gap-[18px]">
              <span className="block h-11 w-11 shrink-0 overflow-hidden rounded-full lg:h-[68px] lg:w-[68px]"><DishPhoto id={d.decided.recipeId} pot={36} /></span>
              <div className="flex min-w-0 flex-col items-start gap-[5px]">
                <p className="flex max-w-full items-center gap-1.5 text-[17px] font-black leading-[22px] tracking-[-0.02em] lg:text-[21px] lg:leading-[26px]"><Check className="shrink-0 text-success" /><span className="min-w-0 truncate">{s.decided(d.decided.name)}</span></p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-bold leading-4 text-text-2">{s.decidedNote}</span>
                  {selected && <More onClick={() => setSheet({ kind: "plates", id: selected.id })}>{s.portionsSources}</More>}
                </div>
              </div>
            </div>
            {d.decided.messageId != null
              ? <button type="button" onClick={() => undo(d.decided!.messageId!)} disabled={busy} aria-busy={busy || undefined} className="press clay-host flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-surface-2 px-6 text-[16px] font-black leading-5 text-primary hover:bg-line"><UndoArrow size={18} />{t(common, lang).undo}</button>
              : <p className="text-[13px] font-bold leading-4 text-text-2 sm:max-w-[220px]">{s.decidedElsewhere}</p>}
          </>
        ) : selected ? (
          <>
            <div className="flex min-w-0 items-center gap-3 lg:gap-[18px]">
              <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-full lg:h-[68px] lg:w-[68px]">
                <AnimatePresence initial={false}>
                  <motion.span key={selected.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: EASE }}>
                    <DishPhoto id={selected.id} pot={36} />
                  </motion.span>
                </AnimatePresence>
              </span>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2 lg:flex-col lg:items-start lg:justify-center lg:gap-[5px]">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.p key={selected.id} className="min-w-0 truncate text-[17px] font-black leading-[22px] tracking-[-0.02em] lg:text-[21px] lg:leading-[26px]"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2, ease: EASE }}>
                    {selected.name}
                  </motion.p>
                </AnimatePresence>
                <More onClick={() => setSheet({ kind: "plates", id: selected.id })}>{s.portionsSources}</More>
              </div>
            </div>
            <button type="button" onClick={() => cook(selected)} disabled={busy} aria-busy={busy} title={s.cookNote}
              className="btn-primary chunky clay-host mb-1 flex h-[52px] shrink-0 items-center justify-center gap-2.5 rounded-xl bg-primary px-5 text-[18px] font-black leading-[22px] text-on-primary hover:bg-primary-hover sm:h-14 lg:mb-0 lg:w-[228px]">
              <ClayCook size={34} on={busy} />{s.cookThis}
            </button>
          </>
        ) : <p className="py-3 text-text-2">{s.pickOne}</p>}
      </motion.section>

      <AnimatePresence>
        {sheet && shown && (
          <motion.div key="sheet" className="fixed inset-0 z-50 flex items-end justify-center lg:items-center" initial="hidden" animate="show" exit="hidden">
            <motion.div className="absolute inset-0 bg-ink/35" variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }} transition={{ duration: 0.2 }} onClick={close} aria-hidden />
            <motion.aside ref={panel} role="dialog" aria-modal="true" aria-label={sheetLabel}
              variants={wide ? { hidden: { opacity: 0, y: 18, scale: 0.96 }, show: { opacity: 1, y: 0, scale: 1 } } : { hidden: { opacity: 1, y: "100%" }, show: { opacity: 1, y: 0 } }}
              transition={{ type: "spring", duration: 0.42, bounce: wide ? 0.2 : 0.08 }}
              className="safe-bottom relative flex max-h-[88dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-2xl bg-surface px-5 pt-[18px] shadow-float lg:max-h-[min(86dvh,720px)] lg:w-[356px] lg:rounded-xl lg:border lg:border-line lg:pb-6">
              {shown}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
