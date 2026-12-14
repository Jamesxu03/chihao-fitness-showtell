"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import type { Why } from "@/lib/meals";
import { Avatar, Button, Spinner, useToast } from "../ui";
import { useLang } from "../I18n";
import { t } from "@/lib/i18n";
import { gramsText, kcalText } from "@/lib/i18n/words";
import { trust as T } from "@/lib/i18n/ui/trust";
import { Src } from "./Src";

type Item = Why["items"][number];

function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-5 text-caption font-bold uppercase tracking-wide text-text-2">{children}</h3>;
}

/** How the foods were read, in one sentence, from the log's source and path. */
function pathText(d: Why, lang: ReturnType<typeof useLang>) {
  const s = t(T, lang);
  if (d.source === "recipe") return s.pathRecipe(d.recipe ?? d.title);
  if (d.handledBy === "model") return d.source === "photo" || !d.said ? s.pathModelPhoto : s.pathModelText(d.said);
  if (d.said) return d.source === "voice" ? s.pathRuleVoice(d.said) : s.pathRuleText(d.said);
  return s.pathRule;
}

function ItemRow({ it, d, onFixed }: { it: Item; d: Why; onFixed: (w: Why) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [food, setFood] = useState(it.name);
  const [grams, setGrams] = useState(String(it.grams));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const listId = useId();
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const g = Number(grams.replace(",", "."));
      const w = await api<Why>(`/api/meals/${d.id}`, { body: { index: it.index, food: food.trim() && food.trim() !== it.name ? food.trim() : null, grams: Number.isFinite(g) ? g : null } });
      onFixed(w);
      setOpen(false);
      toast({ text: s.saved });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const field = "mt-1 h-11 w-full rounded-lg border border-control bg-surface px-3 text-body outline-none focus:border-primary focus:ring-1 focus:ring-primary";
  return (
    <li className="py-3">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{it.name} <span className="num font-normal text-text-2">{gramsText(it.grams, lang)}</span></span>
        </span>
        <span className="num shrink-0 text-right">{kcalText(it.kcal, lang)}<span className="block text-caption text-text-2">{gramsText(it.protein, lang)}</span></span>
      </div>
      <span className="mt-0.5 block text-caption text-text-2">
        {it.match.table === "food" ? s.matched(it.match.name, it.match.kcal, it.match.protein) : s.generic(it.match.name, it.match.kcal)}
      </span>
      <Src e={it.est} />
      {!d.deleted && !open && (
        <button type="button" onClick={() => setOpen(true)} aria-label={s.correctItem(it.name)}
          className="press mt-1 h-11 rounded-lg pr-3 text-left font-semibold text-primary">{s.correct}</button>
      )}
      {open && (
        <form className="mt-2 grid grid-cols-[minmax(0,1fr)_96px] gap-2 rounded-lg bg-surface-2 p-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <label className="block text-caption text-text-2">{s.food}
            <input className={field} list={listId} value={food} onChange={(e) => setFood(e.target.value)} autoComplete="off" />
          </label>
          <datalist id={listId}>{d.foods.map((f) => <option key={f} value={f} />)}</datalist>
          <label className="block text-caption text-text-2">{s.grams}
            <input className={`${field} num`} inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} />
          </label>
          {err && <p role="alert" className="col-span-2 text-caption font-bold text-danger">{err}</p>}
          <div className="col-span-2 flex gap-2">
            <Button type="submit" variant="secondary" loading={busy}>{s.save}</Button>
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); setErr(""); setFood(it.name); setGrams(String(it.grams)); }}>{s.cancel}</Button>
          </div>
        </form>
      )}
    </li>
  );
}

/**
 * The Why panel for one logged meal: what was recognised, the table row each item matched,
 * which path handled it (a fixed rule or the model), and a correction for each item.
 * `onChanged` runs after a correction, so the screen behind can reload its totals.
 */
export function WhyPanel({ id, onChanged, initial = null }: { id: number; onChanged?: () => void; initial?: Why | null }) {
  const lang = useLang();
  const s = t(T, lang);
  const [d, setD] = useState<Why | null>(initial);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (initial) return;
    let live = true;
    api<Why>(`/api/meals/${id}`).then((x) => live && setD(x)).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [id, initial]);
  if (err && !d) return <p className="py-10 text-center text-text-2">{s.noServer}</p>;
  if (!d) return <p className="flex items-center justify-center gap-2 py-10 text-text-2"><Spinner />{s.loading}</p>;
  return <WhyView d={d} onFixed={(w) => { setD(w); onChanged?.(); }} />;
}

/** The loaded panel, from data alone (the English demo test renders it). */
export function WhyView({ d, onFixed = () => {} }: { d: Why; onFixed?: (w: Why) => void }) {
  const lang = useLang();
  const s = t(T, lang);
  return (
    <>
      <p className="flex items-center gap-2 text-caption text-text-2">
        <Avatar initial={d.person.initial} color={d.person.color} size={20} />{s.whyTitle(d.meal, d.name)}, {d.day}
      </p>
      <h2 tabIndex={-1} className="text-title font-bold outline-none">{d.title}</h2>
      {d.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/photo/${d.photo}`} alt={d.title} className="mt-3 aspect-[4/3] w-full rounded-lg object-cover" />
      )}
      <p className="num mt-2 font-bold">{s.totalLine(kcalText(d.total.kcal.v, lang), gramsText(d.total.protein.v, lang))}</p>
      <Src e={d.total} />
      {d.deleted && <p className="mt-2 text-caption font-bold text-text-2">{s.undoneMeal}</p>}

      <H3>{s.path}</H3>
      <p className="mt-2">
        <span className="mr-2 inline-flex rounded-full bg-surface-2 px-2 py-0.5 align-middle text-caption font-semibold">{s.handledBy[d.handledBy]}</span>
        <span>{pathText(d, lang)}</span>
      </p>

      <H3>{s.items}</H3>
      <ul className="divide-y divide-line">
        {d.items.map((it) => <ItemRow key={`${it.index}-${it.foodId}-${it.grams}`} it={it} d={d} onFixed={onFixed} />)}
      </ul>
      <p className="mt-1 text-caption text-text-2">{s.correctNote}</p>

      {d.events.length > 0 && (
        <>
          <H3>{s.onRecord}</H3>
          <ol className="mt-2 space-y-2 text-caption">
            {d.events.map((e) => (
              <li key={e.id}>
                <span className="num text-text-2">{e.when}</span> <span>{e.text}</span>
                {e.change && <span className="num block text-text-2">{e.change}</span>}
              </li>
            ))}
          </ol>
        </>
      )}
      <p className="mt-4 text-caption text-text-2">{s.rangeNote}</p>
    </>
  );
}

/** The Why panel on its own: a side panel from 1024 px, a bottom sheet below that. */
export function WhySheet({ id, onClose, onChanged }: { id: number | null; onClose: () => void; onChanged?: () => void }) {
  const s = t(T, useLang());
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (id == null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [id, onClose]);
  // Keyboard and screen-reader users land in the panel when it opens (once, not on every render).
  useEffect(() => {
    if (id == null) return;
    const tm = setInterval(() => {
      const h = box.current?.querySelector<HTMLElement>("h2");
      if (h) { h.focus({ preventScroll: true }); clearInterval(tm); }
    }, 50);
    const stop = setTimeout(() => clearInterval(tm), 3000);
    return () => { clearInterval(tm); clearTimeout(stop); };
  }, [id]);
  if (id == null) return null;
  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/40" onClick={onClose} aria-hidden />
      <aside ref={box} role="dialog" aria-modal="true" aria-label={s.why}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl border-t border-line bg-surface px-5 pt-3 shadow-float
          lg:inset-y-0 lg:left-auto lg:right-0 lg:max-h-none lg:w-[440px] lg:rounded-none lg:border-l lg:border-t-0 lg:px-6 lg:pt-5">
        <div className="mb-2 flex justify-end">
          <button type="button" onClick={onClose} className="press h-11 rounded-lg px-3 font-bold text-text-2">{s.close}</button>
        </div>
        <WhyPanel key={id} id={id} onChanged={onChanged} />
        <div className="h-6" />
      </aside>
    </>
  );
}
