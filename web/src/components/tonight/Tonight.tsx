"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { api } from "@/lib/client";
import type { Tonight as TonightData } from "@/lib/tonight";
import { Avatar, Button, Check, Chevron, useToast } from "../ui";
import { PortionTable } from "../cards/Portion";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { gramsText, kcalText, words } from "@/lib/i18n/words";
import { tonight as T } from "@/lib/i18n/ui/tonight";
import { cards as C } from "@/lib/i18n/ui/cards";
import { common } from "@/lib/i18n/ui/common";
import { trust } from "@/lib/i18n/ui/trust";
import { Src, SrcPct } from "../trust/Src";
import { WhyPanel } from "../trust/Why";
import { ProposalBox, type Decision } from "../trust/Proposal";

type Person = TonightData["people"][number];
type Option = TonightData["options"][number];
/** What the detail panel shows: an option, one of the inputs' objects, or tonight's decision. */
export type Sel =
  | { kind: "option"; id: string }
  | { kind: "person"; userId: number }
  | { kind: "leftovers" }
  | { kind: "shelf" }
  | { kind: "favourites" }
  | { kind: "recent" }
  | { kind: "decided" }
  /** A logged meal's Why panel. */
  | { kind: "meal"; id: number; userId: number }
  | null;

/** The Tonight screen: loads its data, then renders TonightView. */
export function Tonight() {
  const lang = useLang();
  const [d, setD] = useState<TonightData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<TonightData>("/api/tonight").then((x) => { setD(x); setErr(false); }).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  if (err && !d) return <main className="px-5 pt-16 text-center text-text-2">{t(T, lang).noServer}</main>;
  if (!d) {
    return (
      <main className="space-y-4 px-5 pt-6 lg:px-8">
        <div className="skeleton h-8 w-3/4" />
        <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)_400px]">
          <div className="skeleton h-64" /><div className="skeleton h-96" /><div className="skeleton hidden h-96 lg:block" />
        </div>
      </main>
    );
  }
  return <TonightView d={d} onData={setD} />;
}

const LEVEL_DOT: Record<string, string> = { good: "bg-success", ok: "bg-warning", low: "bg-danger", unknown: "bg-control" };

/**
 * Whether the ranking reads this input. Said in words, with a filled or an empty square:
 * shape, not colour, so it survives greyscale.
 */
function UsedTag({ used, text }: { used: boolean; text?: string }) {
  const s = t(T, useLang());
  return (
    <span className={`mt-0.5 flex items-center gap-1.5 text-caption ${used ? "text-text" : "text-text-2"}`}>
      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-[2px] ${used ? "bg-text" : "border border-control"}`} />
      {text ?? (used ? s.used : s.context)}
    </span>
  );
}

/** A row in the inputs strip. Each one opens its object in the detail panel, and says whether the ranking uses it. */
function InputRow({ onClick, label, used, usedText, children }: { onClick: () => void; label: string; used: boolean; usedText?: string; children: ReactNode }) {
  const s = t(T, useLang());
  return (
    <button type="button" onClick={onClick} aria-label={`${label}. ${usedText ?? (used ? s.used : s.context)}`} className="press flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-surface-2">
      <span className="min-w-0 flex-1">{children}<UsedTag used={used} text={usedText} /></span>
      <Chevron />
    </button>
  );
}

function leftLine(p: Person, lang: ReturnType<typeof useLang>) {
  const s = t(T, lang);
  return p.remaining < -50 ? s.over(kcalText(-p.remaining, lang)) : s.left(p.person.goal === "gain", kcalText(Math.max(0, p.remaining), lang));
}

/**
 * On a phone (below 1024 px) an input group is one line that opens on tap, so the options
 * stay above the fold. From 1024 px it is always open and the line is not shown.
 */
function Collapsible({ line, header, children }: { line: (expanded: boolean) => ReactNode; header: ReactNode; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return (
    <div className="tile p-2">
      <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((x) => !x)}
        className="press flex min-h-11 w-full items-center gap-2 rounded-xl px-2 py-1 text-left hover:bg-surface-2 lg:hidden">
        <span className="flex min-w-0 flex-1 items-center gap-2">{line(expanded)}</span>
        <span aria-hidden className={`text-text-2 transition-transform ${expanded ? "-rotate-90" : "rotate-90"}`}>›</span>
      </button>
      <div className="hidden lg:block">{header}</div>
      <div id={id} className={`${expanded ? "block" : "hidden"} lg:block`}>{children}</div>
    </div>
  );
}

function PersonInputs({ p, open }: { p: Person; open: (s: Sel) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const sel = { kind: "person", userId: p.person.userId } as const;
  const recovery = p.readiness.text || s.noWatch;
  return (
    <Collapsible
      line={(expanded) => <>
        <Avatar initial={p.person.initial} color={p.person.color} size={24} />
        <span className="shrink-0 font-bold">{p.name}</span>
        {/* Open, the rows below say the numbers; the line just names the goal. */}
        <span className="num min-w-0 truncate text-caption text-text-2">{expanded ? s.goal[p.person.goal] : leftLine(p, lang)}</span>
        {!expanded && <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${LEVEL_DOT[p.readiness.level] ?? LEVEL_DOT.unknown}`} />}
      </>}
      header={
        <p className="flex items-center gap-2 px-2 pb-1 pt-1">
          <Avatar initial={p.person.initial} color={p.person.color} size={28} />
          <span className="font-bold">{p.name}</span>
          <span className="text-caption text-text-2">{s.goal[p.person.goal]}</span>
        </p>
      }>
      <InputRow used onClick={() => open(sel)} label={s.open(`${p.name}: ${leftLine(p, lang)}`)}>
        <span className="num block font-bold">{leftLine(p, lang)}</span>
        <span className="num block text-caption text-text-2">{p.proteinLeft > 0 ? s.proteinToGo(gramsText(p.proteinLeft, lang)) : s.proteinMet}</span>
        <Src e={p.est.left} />
      </InputRow>
      <InputRow used usedText={s.usedFilter} onClick={() => open(sel)} label={s.open(`${p.name}: ${s.exclusions}`)}>
        <span className="block text-caption">{p.excludes.length ? s.doesntEat(p.excludes.join(t(words, lang).listSep)) : s.eatsAll}</span>
      </InputRow>
      <InputRow used={false} onClick={() => open(sel)} label={s.open(`${p.name}: ${s.recovery}`)}>
        <span className="flex items-start gap-2 text-caption">
          <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${LEVEL_DOT[p.readiness.level] ?? LEVEL_DOT.unknown}`} />
          <span>{recovery}</span>
        </span>
      </InputRow>
    </Collapsible>
  );
}

function Household({ d, open }: { d: TonightData; open: (s: Sel) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const sep = t(words, lang).listSep;
  const fav = d.shelf.filter((x) => x.favourite).length;
  return (
    <Collapsible
      line={() => <>
        <span className="shrink-0 font-bold">{s.household}</span>
        <span className="num min-w-0 truncate text-caption text-text-2">{s.householdLine(d.leftovers.length, d.shelf.length)}</span>
      </>}
      header={<p className="px-2 pb-1 pt-1 font-bold">{s.household}</p>}>
      <InputRow used onClick={() => open({ kind: "favourites" })} label={s.open(s.favouritesTitle)}>
        <span className="block text-caption">{d.favourites.length ? s.favourites(d.favourites.map((x) => x.name).join(sep)) : s.noFavourites}</span>
      </InputRow>
      <InputRow used onClick={() => open({ kind: "recent" })} label={s.open(s.recentTitle)}>
        <span className="block text-caption">{d.recent.length ? s.recent(d.recent.length) : s.noRecent}</span>
      </InputRow>
      <InputRow used={false} onClick={() => open({ kind: "leftovers" })} label={s.open(s.leftoversTitle)}>
        <span className="block text-caption">{d.leftovers.length ? s.leftovers(d.leftovers.map((l) => l.name).join(sep)) : s.noLeftovers}</span>
      </InputRow>
      <InputRow used={false} onClick={() => open({ kind: "shelf" })} label={s.open(s.shelfTitle)}>
        <span className="block text-caption">{s.shelf(d.shelf.length, fav)}</span>
      </InputRow>
    </Collapsible>
  );
}

/**
 * Why an option ranks where it does. In the panel every reason gets its own row. On an option
 * card (`compact`) only the reasons that moved the ranking get a row; the "no penalty" ones
 * share one grey line, so three cards fit on a laptop screen and can be compared at a glance.
 */
function Reasons({ o, compact = false }: { o: Option; compact?: boolean }) {
  const s = t(T, useLang());
  const rows = compact ? o.reasons.filter((r) => r.sign !== 0) : o.reasons;
  const quiet = compact ? o.reasons.filter((r) => r.sign === 0) : [];
  return (
    <span className="block space-y-0.5">
      {rows.map((r) => (
        <span key={r.text} className="flex gap-2 text-caption">
          <span aria-hidden className={`num w-3 shrink-0 text-center font-bold ${r.sign > 0 ? "text-success" : r.sign < 0 ? "text-warning" : "text-text-2"}`}>{r.sign > 0 ? "+" : r.sign < 0 ? "−" : "·"}</span>
          <span className="sr-only">{r.sign > 0 ? s.helped : r.sign < 0 ? s.heldBack : s.noPenalty}: </span>
          <span>{r.text}</span>
        </span>
      ))}
      {quiet.length > 0 && (
        <span className="flex gap-2 text-caption text-text-2">
          <span aria-hidden className="w-3 shrink-0 text-center font-bold">·</span>
          <span><span className="sr-only">{s.noPenalty}: </span>{quiet.map((r) => r.text).join(" · ")}</span>
        </span>
      )}
    </span>
  );
}

/** On target: a green tick. Off target: an amber mark. Both also say it in words for screen readers. */
function Mark({ ok }: { ok: boolean }) {
  const s = t(T, useLang());
  return (
    <>
      {ok ? <Check className="mt-0.5 shrink-0 text-success" /> : <span aria-hidden className="num w-4 shrink-0 text-center font-bold text-warning">!</span>}
      <span className="sr-only">{ok ? s.onTarget : s.offTarget}: </span>
    </>
  );
}

/** Pair fit on an option card: the score and, in one sentence, who it leaves off target. */
function FitLine({ o }: { o: Option }) {
  const s = t(T, useLang());
  return (
    <span className="flex gap-2 text-caption">
      <Mark ok={o.fit.fitsAll} />
      <span className="num font-semibold">{s.fitCard(o.fit.score, o.fit.line)}</span>
    </span>
  );
}

/** In a conflict: what an option is shown for, in words ("Best all-round and closest for Alex"). */
function roleText(o: Option, d: TonightData, lang: ReturnType<typeof useLang>): string {
  const s = t(T, lang);
  return o.roles.map((r) => (r.kind === "compromise" ? s.role.compromise : s.role.closest(d.people.find((p) => p.person.userId === r.userId)?.name ?? "")))
    .map((x, i) => (i === 0 ? x : x.charAt(0).toLowerCase() + x.slice(1))).join(s.role.and);
}

/** Shown instead of a silent ranking when no option fits everyone: the trade-off, option by option. */
function Conflict({ d }: { d: TonightData }) {
  const lang = useLang();
  const s = t(T, lang);
  return (
    <div role="status" className="rounded-xl bg-warning-soft px-4 py-3">
      <p className="font-bold">{s.conflict}</p>
      <p className="text-caption">{s.conflictNote}</p>
      <ul className="mt-1.5 space-y-1 text-caption">
        {d.options.filter((o) => o.roles.length).map((o) => {
          const [head, rest] = s.roleLine(roleText(o, d, lang), o.name, o.fit.line);
          return <li key={o.id}><span className="font-bold">{head}</span> {rest}</li>;
        })}
      </ul>
    </div>
  );
}

/** What one option does to each person's day: their plate, then what is left. */
function Effects({ o, people }: { o: Option; people: Person[] }) {
  const lang = useLang();
  const s = t(T, lang);
  const k = (n: number) => kcalText(n, lang);
  return (
    <span className="block space-y-1">
      {o.effects.map((e) => {
        const p = people.find((x) => x.person.userId === e.userId)!;
        return (
          <span key={e.userId} className="flex items-start gap-2 text-caption">
            <Avatar initial={p.person.initial} color={p.person.color} size={20} />
            <span className="num">
              <span className="font-bold">{s.plate(k(e.kcal), gramsText(e.protein, lang))}</span>
              {s.effectSep}{s.after(p.person.goal === "gain", e.remainingAfter, k)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

function OptionCard({ o, d, on, pick }: { o: Option; d: TonightData; on: boolean; pick: () => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const chosen = d.decided?.recipeId === o.id;
  return (
    <button type="button" onClick={pick} aria-pressed={on}
      className={`press tile block w-full p-4 text-left ${on ? "border-text ring-1 ring-text" : "hover:border-control"} ${d.decided && !chosen ? "bg-surface-2" : ""}`}>
      <span className="flex items-baseline gap-3">
        <span className="num w-4 shrink-0 font-bold text-text-2" aria-label={s.option(o.rank)}>{o.rank}</span>
        <span className="min-w-0 flex-1">
          {d.conflict && o.roles.length > 0 && <span className="block text-caption font-bold">{roleText(o, d, lang)}</span>}
          <span className="block text-[17px] font-bold leading-6">{o.name}</span>
          <span className="block text-caption text-text-2">{o.meta}{o.extra ? `. ${o.extra}` : ""}</span>
        </span>
        {chosen && <span className="shrink-0 rounded-full bg-success-soft px-2 py-0.5 text-caption font-bold text-success">{s.picked}</span>}
      </span>
      <span className="mt-2.5 block space-y-1 pl-7"><FitLine o={o} /><Reasons o={o} compact /></span>
      {!d.decided && <span className="mt-2.5 block border-t border-line pl-7 pt-2.5"><Effects o={o} people={d.people} /><SrcPct src="recipe" className="mt-1" /></span>}
    </button>
  );
}

function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-5 text-caption font-bold uppercase tracking-wide text-text-2">{children}</h3>;
}

function OptionDetail({ o, d, busy, cook }: { o: Option; d: TonightData; busy: boolean; cook: () => void }) {
  const lang = useLang();
  const s = t(T, lang), c = t(C, lang);
  const k = (n: number) => kcalText(n, lang);
  return (
    <>
      <p className="text-caption text-text-2">{s.option(o.rank)}</p>
      <PanelTitle>{o.name}</PanelTitle>
      <p className="text-caption text-text-2">{o.meta}{o.extra ? `. ${o.extra}` : ""}</p>

      {/* The table comes first and the button sits right under it, in the flow: the whole
          table, Total row included, is always above the button, at any window height. */}
      <H3>{s.portions}</H3>
      <PortionTable c={o.card} className="mt-1" />
      <p className="mt-1 text-caption text-text-2">{c.samePot}</p>

      <div className="mt-4 border-b border-line pb-4">
        {d.decided ? (
          <p className="text-caption text-text-2">{s.decided(d.decided.name)}</p>
        ) : (
          <>
            <Button variant="primary" size="md" className="w-full" onClick={cook} loading={busy}>{s.cookThis}</Button>
            <p className="mt-2 text-caption text-text-2">{s.cookNote}</p>
          </>
        )}
      </div>

      {/* Pair fit, the first reason: the score, then each person's day after this plate, target by target. */}
      <H3>{s.dayAfter}</H3>
      <p className="num mt-2 flex gap-2 font-bold"><Mark ok={o.fit.fitsAll} /><span>{s.fitOf(o.fit.score)}</span></p>
      <ul className="mt-2 space-y-3">
        {o.effects.map((e) => {
          const p = d.people.find((x) => x.person.userId === e.userId)!;
          const f = o.fit.people.find((x) => x.userId === e.userId);
          return (
            <li key={e.userId} className="flex items-start gap-2">
              <Avatar initial={p.person.initial} color={p.person.color} size={24} />
              <span className="num min-w-0 text-body">
                <span className="block font-bold">{p.name}</span>
                <span className="flex gap-2"><Mark ok={f?.kcalFits ?? true} /><span>{s.ends(p.person.goal === "gain", e.remainingAfter, k)}</span></span>
                <span className="flex gap-2"><Mark ok={f?.proteinFits ?? true} /><span>{s.proteinEnds(e.proteinLeftAfter)}</span></span>
                <Src e={e.afterEst} />
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-caption text-text-2">{s.fitRule}</p>

      {o.reasons.length > 0 && <><H3>{s.whyHere}</H3><div className="mt-2"><Reasons o={o} /></div></>}

      <details className="group mt-4 border-t border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between"><span>{c.prepare}</span><span className="text-text-2 transition-transform group-open:rotate-90">›</span></summary>
        <ul className="pb-2">{o.card.cook.map((x) => <li key={x.name} className="flex justify-between py-1"><span>{x.name}</span><span className="num text-text-2">{x.amount}</span></li>)}</ul>
      </details>
      <details className="group border-t border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between"><span>{c.method}</span><span className="text-text-2 transition-transform group-open:rotate-90">›</span></summary>
        <ol className="list-decimal space-y-1.5 pb-2 pl-5">{o.card.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
        {o.card.tip && <p className="pb-2 text-caption text-text-2">{o.card.tip}</p>}
        <p className="pb-2 text-caption text-text-2">{c.source}{o.card.source.url ? <a href={o.card.source.url} target="_blank" rel="noreferrer" className="underline">{o.card.source.label}</a> : o.card.source.label}</p>
      </details>
    </>
  );
}

function DecidedDetail({ d, busy, undo }: { d: TonightData; busy: boolean; undo: (messageId: number) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const dec = d.decided!;
  const k = (n: number) => kcalText(n, lang);
  return (
    <>
      <p role="status" className="flex items-center gap-1.5 text-caption font-semibold text-success"><Check />{s.decidedNote}</p>
      <PanelTitle>{s.decided(dec.name)}</PanelTitle>
      {/* What the action changed comes first: each person's new number, and what it was. */}
      <H3>{s.nowLeft}</H3>
      <ul className="mt-2 space-y-3">
        {d.people.map((p) => {
          const plate = dec.card?.plates.find((x) => x.userId === p.person.userId);
          return (
            <li key={p.person.userId} className="flex items-start gap-2">
              <Avatar initial={p.person.initial} color={p.person.color} size={24} />
              <span className="num">
                <span className="block font-semibold">{leftLine(p, lang)}</span>
                {plate && <span className="block text-caption text-text-2">{s.beforeDinner(k(p.remaining + plate.kcal), k(plate.kcal))}</span>}
                <Src e={p.est.left} />
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 border-b border-line pb-3">
        {dec.messageId != null
          ? <Button variant="secondary" onClick={() => undo(dec.messageId!)} loading={busy}>{t(common, lang).undo}</Button>
          : <p className="text-caption text-text-2">{s.decidedElsewhere}</p>}
      </div>
      {dec.card && <><H3>{s.portions}</H3><PortionTable c={dec.card} className="mt-1" /></>}
    </>
  );
}

function PersonDetail({ p, d, open, decide, busy }: { p: Person; d: TonightData; open: (s: Sel) => void; decide: (id: number, x: Decision) => void; busy: Decision | null }) {
  const lang = useLang();
  const s = t(T, lang);
  const props = d.proposals.filter((x) => x.userId === p.person.userId);
  const r = p.readiness;
  const readings = [
    r.recovery != null && [s.readings.recovery, `${Math.round(r.recovery)}${s.units.pct}`],
    r.hrv != null && [s.readings.hrv, `${Math.round(r.hrv)}${s.units.ms}`],
    r.rhr != null && [s.readings.rhr, `${Math.round(r.rhr)}${s.units.bpm}`],
    r.sleepHours != null && [s.readings.sleep, `${r.sleepHours.toFixed(1)}${s.units.h}`],
  ].filter(Boolean) as [string, string][];
  return (
    <>
      <p className="flex items-center gap-2 text-caption text-text-2"><Avatar initial={p.person.initial} color={p.person.color} size={20} />{s.goal[p.person.goal]}</p>
      <PanelTitle>{p.name}</PanelTitle>
      <H3>{s.today}</H3>
      <p className="num mt-2 font-bold">{leftLine(p, lang)}</p>
      <Src e={p.est.left} />
      <p className="num mt-1 text-caption text-text-2">{s.target(kcalText(p.target, lang), gramsText(p.proteinTarget, lang))}</p>
      <p className="num text-caption text-text-2">{s.eaten(kcalText(p.eaten, lang), gramsText(p.protein, lang))}</p>
      <Src e={p.est.eaten} />
      {props.map((x) => (
        <div key={x.view.id} className="mt-3 rounded-lg border border-line p-3">
          <ProposalBox v={x.view} busy={busy} onDo={(a) => decide(x.view.id, a)} primary={false} />
        </div>
      ))}
      <H3>{s.mealsToday}</H3>
      {p.meals.length ? (
        <ul className="mt-1 divide-y divide-line">
          {p.meals.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => open({ kind: "meal", id: m.id, userId: p.person.userId })} aria-label={`${t(trust, lang).why} ${m.meal}: ${m.title}`}
                className="press flex w-full items-baseline gap-3 py-2 text-left hover:bg-surface-2">
                <span className="min-w-0 flex-1"><span className="block text-caption text-text-2">{m.meal}</span><span className="block">{m.title}</span><Src e={m.est} /></span>
                <span className="num shrink-0 text-right">{kcalText(m.kcal, lang)}<span className="block text-caption text-text-2">{gramsText(m.protein, lang)}</span></span>
                <Chevron />
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-text-2">{s.noMeals}</p>}
      <H3>{s.exclusions}</H3>
      <p className="mt-1">{p.excludes.length ? s.doesntEat(p.excludes.join(t(words, lang).listSep)) : s.eatsAll}</p>
      <H3>{s.recovery}</H3>
      <p className="mt-1 flex items-start gap-2">
        <span aria-hidden className={`mt-2 h-2 w-2 shrink-0 rounded-full ${LEVEL_DOT[r.level] ?? LEVEL_DOT.unknown}`} />
        <span>{r.text || s.noWatch}</span>
      </p>
      {r.source && <p className="mt-1 text-caption text-text-2">{s.from(s.sources[r.source] ?? r.source)}</p>}
      {readings.length > 0 && (
        <dl className="num mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-caption">
          {readings.map(([k, v]) => <div key={k} className="contents"><dt className="text-text-2">{k}</dt><dd className="text-right">{v}</dd></div>)}
        </dl>
      )}
    </>
  );
}

function LeftoversDetail({ d }: { d: TonightData }) {
  const s = t(T, useLang());
  return (
    <>
      <PanelTitle>{s.leftoversTitle}</PanelTitle>
      {d.leftovers.length ? (
        <ul className="mt-3 divide-y divide-line">
          {d.leftovers.map((l) => <li key={l.id} className="py-2"><span className="block font-bold">{l.name}</span><span className="block text-caption text-text-2">{s.portionsLeft(l.servings, l.until)}</span></li>)}
        </ul>
      ) : <p className="mt-3 text-text-2">{s.noLeftovers}</p>}
      <p className="mt-3 text-caption text-text-2">{s.notRanked}</p>
    </>
  );
}

/** A used input's object: the saved favourites, or what was cooked in the last 7 days. */
function ListDetail({ title, items, empty, note }: { title: string; items: { id: string; name: string }[]; empty: string; note: string }) {
  return (
    <>
      <PanelTitle>{title}</PanelTitle>
      {items.length ? <ul className="mt-3 divide-y divide-line">{items.map((x) => <li key={x.id} className="py-2">{x.name}</li>)}</ul> : <p className="mt-3 text-text-2">{empty}</p>}
      <p className="mt-3 text-caption text-text-2">{note}</p>
    </>
  );
}

function ShelfDetail({ d }: { d: TonightData }) {
  const s = t(T, useLang());
  const sections = [...new Set(d.shelf.map((x) => x.section))];
  return (
    <>
      <PanelTitle>{s.shelfTitle}</PanelTitle>
      {sections.map((sec) => (
        <div key={sec}>
          <H3>{sec}</H3>
          <ul className="mt-1">
            {d.shelf.filter((x) => x.section === sec).map((x) => (
              <li key={x.id} className="flex items-baseline justify-between gap-3 py-1 text-caption">
                <span>{x.name}</span>{x.favourite && <span className="shrink-0 font-bold text-text-2">{s.favourite}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

/** The panel's heading. TonightView moves focus here when something is picked. */
function PanelTitle({ children }: { children: ReactNode }) {
  return <h2 tabIndex={-1} className="text-title font-bold outline-none">{children}</h2>;
}

/** True from 1024 px, where the detail panel is a column of its own. False on the server and in tests. */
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
  const [sel, setSel] = useState<Sel>(initial);
  const [busy, setBusy] = useState(false);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const failed = t(common, lang).failed;
  const reload = () => api<TonightData>("/api/tonight").then((x) => onData?.(x)).catch(() => {});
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

  const panel = useRef<HTMLElement>(null);
  // Keyboard and screen-reader users land in the panel when they pick something.
  useEffect(() => { if (sel) panel.current?.querySelector("h2")?.focus({ preventScroll: true }); }, [sel]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSel(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const undo = async (messageId: number) => {
    setBusy(true);
    try {
      const r = await api<{ tonight: TonightData }>("/api/tonight/undo", { body: { messageId } });
      onData?.(r.tonight);
      setSel((x) => (x?.kind === "decided" ? null : x));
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
      // The panel itself now says it is logged, shows both new numbers and offers Undo,
      // so there is no toast on top of it.
      setSel({ kind: "decided" });
    } catch (e) {
      toast({ text: (e as Error).message || failed });
    } finally {
      setBusy(false);
    }
  };

  // On a laptop the panel never sits empty: until something is picked it shows the top-ranked
  // option, so both plates and Cook this are on the first screen. On a phone nothing opens by itself.
  const wide = useWide();
  const cur: Sel = sel ?? (wide && !d.decided && d.options[0] ? { kind: "option", id: d.options[0].id } : null);
  const option = cur?.kind === "option" ? d.options.find((o) => o.id === cur.id) ?? null : null;
  const person = cur?.kind === "person" ? d.people.find((p) => p.person.userId === cur.userId) ?? null : null;
  const shown: ReactNode =
    option ? <OptionDetail o={option} d={d} busy={busy} cook={() => cook(option)} />
      : person ? <PersonDetail p={person} d={d} open={setSel} decide={decide} busy={deciding} />
        : cur?.kind === "meal" ? (
          <>
            <button type="button" onClick={() => setSel({ kind: "person", userId: cur.userId })} className="press -ml-1 mb-1 h-11 rounded-lg px-1 font-semibold text-primary">
              ‹ {d.people.find((x) => x.person.userId === cur.userId)?.name}
            </button>
            <WhyPanel key={cur.id} id={cur.id} onChanged={reload} />
          </>
        )
        : cur?.kind === "leftovers" ? <LeftoversDetail d={d} />
          : cur?.kind === "favourites" ? <ListDetail title={s.favouritesTitle} items={d.favourites} empty={s.noFavourites} note={s.favouritesNote} />
          : cur?.kind === "recent" ? <ListDetail title={s.recentTitle} items={d.recent} empty={s.noRecent} note={s.recentNote} />
          : cur?.kind === "shelf" ? <ShelfDetail d={d} />
            : (cur?.kind === "decided" || !cur) && d.decided ? <DecidedDetail d={d} busy={busy} undo={undo} />
              : null;
  // On a phone the panel is a bottom sheet, open only when something is picked.
  const open = sel !== null && shown !== null;
  const avoid = d.avoids.map((a) => s.avoids(a.name, a.what.join(t(words, lang).listSep))).join(" ");

  return (
    <main className="flex-1 px-5 pb-12 pt-3 lg:px-8">
      <h1 className="text-[26px] font-bold leading-8 lg:text-[30px] lg:leading-9">{s.question(d.names)}</h1>
      <p className="mt-1 text-caption text-text-2">{s.rankedAt(d.now)}</p>
      {d.decided && (
        <button type="button" onClick={() => setSel({ kind: "decided" })}
          className="press mt-3 flex min-h-11 w-full items-center gap-2 rounded-xl bg-success-soft px-3 py-2 text-left font-bold lg:hidden">
          <Check className="text-success" /><span className="flex-1">{s.decided(d.decided.name)}</span><Chevron />
        </button>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(260px,300px)_minmax(0,1fr)_minmax(360px,420px)] lg:items-start">
        {/* On a phone the options come first, right under the question; the inputs follow, one line each. */}
        <section aria-labelledby="tonight-inputs" className="order-2 space-y-3 lg:order-none">
          <h2 id="tonight-inputs" className="text-caption font-bold uppercase tracking-wide text-text-2">{s.inputs}</h2>
          <div className="grid gap-3 sm:grid-cols-2 sm:items-start lg:grid-cols-1">
            {d.people.map((p) => <PersonInputs key={p.person.userId} p={p} open={setSel} />)}
          </div>
          <Household d={d} open={setSel} />
        </section>

        <section aria-labelledby="tonight-options" className="order-1 space-y-3 lg:order-none">
          <h2 id="tonight-options" className="text-caption font-bold uppercase tracking-wide text-text-2">{s.options}</h2>
          {avoid && <p className="text-caption text-text-2">{avoid}</p>}
          {d.conflict && !d.decided && <Conflict d={d} />}
          {d.options.map((o) => (
            <OptionCard key={o.id} o={o} d={d} on={option?.id === o.id} pick={() => setSel({ kind: "option", id: o.id })} />
          ))}
          {d.passedOver.map((x) => <p key={x.id} className="num text-caption text-text-2">{s.passedOver(x.name, x.fit.score, x.fit.line)}</p>)}
          <p className="text-caption text-text-2">{s.jitter}</p>
        </section>

        {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setSel(null)} aria-hidden />}
        <aside ref={panel} aria-label={s.detail}
          className={`${open ? "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl border-t border-line shadow-float" : "hidden"} bg-surface px-5 pt-3
            lg:sticky lg:top-[72px] lg:bottom-auto lg:z-auto lg:block lg:max-h-[calc(100dvh-88px)] lg:overflow-y-auto lg:rounded-xl lg:border lg:border-line lg:px-6 lg:pt-5 lg:shadow-none`}>
          <div className="mb-2 flex justify-end lg:hidden">
            <button type="button" onClick={() => setSel(null)} className="press h-11 rounded-lg px-3 font-bold text-text-2">{s.close}</button>
          </div>
          {shown ?? <p className="py-10 text-center text-text-2">{s.pickOne}</p>}
          <div className="h-5" />
        </aside>
      </div>
    </main>
  );
}
