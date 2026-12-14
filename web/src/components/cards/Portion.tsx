"use client";
import type { PortionCard } from "@/lib/agent/cards";
import { Avatar, Button, Check } from "../ui";
import { CardBox, Toggle, useAction, type CardProps } from "./shared";
import { t } from "@/lib/i18n";
import { gramsText, kcalText, words } from "@/lib/i18n/words";
import { cards } from "@/lib/i18n/ui/cards";
import { common } from "@/lib/i18n/ui/common";
import { useLang } from "../I18n";
import { recipeEst, shownRange } from "@/lib/sources";
import { trust } from "@/lib/i18n/ui/trust";
import { SrcPct } from "../trust/Src";
import { fmt } from "@/lib/client";

export function Portion(p: CardProps<PortionCard>) {
  const c = p.card;
  const lang = useLang();
  const s = t(cards, lang);
  const { run, busy } = useAction(p);
  const cols = c.plates.length;
  return (
    <CardBox>
      <p className="text-title font-bold">{c.name}</p>
      <p className="text-caption text-text-2">{c.meta}</p>

      <PortionTable c={c} className="mt-4" />
      {cols > 1 && <p className="mt-1 text-caption text-text-2">{s.samePot}</p>}

      <div className="mt-3 border-t border-line/70 pt-1">
        {(c.meal ?? "dinner") === "dinner" && (
          <Toggle
            on={c.extraLunches}
            disabled={busy !== null || c.status !== "planned"}
            onChange={(on) => run({ type: "portion.lunches", on })}
            label={s.extraLunches}
          />
        )}
        {c.salmon && (
          <Toggle
            on={c.salmon.on}
            disabled={busy !== null || c.status !== "planned"}
            onChange={(on) => run({ type: "portion.salmon", on })}
            label={s.salmon(c.salmon.initial)}
          />
        )}
      </div>

      <details className="group mt-1 border-t border-line/70">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">
          <span>{s.prepare}</span><span className="text-text-2 transition-transform group-open:rotate-90">›</span>
        </summary>
        <ul className="pb-2 text-body">
          {c.cook.map((x) => (
            <li key={x.name} className="flex justify-between py-1"><span>{x.name}</span><span className="num text-text-2">{x.amount}</span></li>
          ))}
        </ul>
      </details>
      <details className="group border-t border-line/70">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">
          <span>{s.method}</span><span className="text-text-2 transition-transform group-open:rotate-90">›</span>
        </summary>
        <ol className="list-decimal space-y-1.5 pb-2 pl-5">
          {c.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
        {c.tip && <p className="pb-2 text-caption text-text-2">{c.tip}</p>}
        <p className="pb-2 text-caption text-text-2">
          {s.source}{c.source.url ? <a href={c.source.url} target="_blank" rel="noreferrer" className="underline">{c.source.label}</a> : c.source.label}
        </p>
      </details>

      <div className="mt-3">
        {c.status === "planned" && (
          <Button variant="primary" className="w-full" onClick={() => run({ type: "portion.cook" })} loading={busy === "portion.cook"}>{s.startCooking}</Button>
        )}
        {c.status === "cooking" && (
          <Button variant="primary" className="w-full" onClick={() => run({ type: "portion.log" })} loading={busy === "portion.log"}>{s.eatenLog}</Button>
        )}
        {c.status === "logged" && (
          <p className="flex items-center gap-1.5 text-body"><Check className="text-success" /><span className="flex-1">{s.loggedBoth(t(words, lang).mealLower[c.meal ?? "dinner"])}</span>
            <Button variant="ghost" onClick={() => run({ type: "portion.undo" })} loading={busy === "portion.undo"}>{t(common, lang).undo}</Button>
          </p>
        )}
        {c.status === "cooking" && (
          <Button variant="ghost" className="mt-1 w-full" onClick={() => run({ type: "portion.undo" })} loading={busy === "portion.undo"}>{s.notCooking}</Button>
        )}
      </div>
    </CardBox>
  );
}

/** The two-person portion table: one row per food, one column per plate, then totals. Number columns keep a gap so two totals never run together. */
export function PortionTable({ c, className = "" }: { c: Pick<PortionCard, "plates" | "rows">; className?: string }) {
  const lang = useLang();
  const s = t(cards, lang);
  return (
    <table className={`num w-full text-body ${className}`}>
      <thead>
        <tr className="text-left">
          <th className="pb-2 font-normal text-text-2 text-caption">{s.plateEach}</th>
          {c.plates.map((pl) => (
            <th key={pl.userId} className="pb-2 pl-4 text-right"><span className="inline-flex"><Avatar initial={pl.initial} color={pl.color} size={26} /></span></th>
          ))}
        </tr>
      </thead>
      <tbody>
        {c.rows.map((r) => (
          <tr key={r.label} className="border-t border-line/70">
            <td className="py-2">{r.label}</td>
            {r.grams.map((g, i) => <td key={i} className="whitespace-nowrap py-2 pl-4 text-right">{g ? gramsText(g, lang) : "—"}</td>)}
          </tr>
        ))}
        <tr className="border-t border-line">
          <td className="py-2 font-medium">{s.total}</td>
          {c.plates.map((pl) => (
            <td key={pl.userId} className="whitespace-nowrap py-2 pl-4 text-right font-medium">{kcalText(pl.kcal, lang)}</td>
          ))}
        </tr>
        <tr>
          <td className="pb-1 text-caption text-text-2">{t(words, lang).protein}</td>
          {c.plates.map((pl) => <td key={pl.userId} className="whitespace-nowrap pb-1 pl-4 text-right text-caption text-text-2">{gramsText(pl.protein, lang)}</td>)}
        </tr>
        {/* Each plate's rough range, from the recipe rule (DESIGN.md). */}
        <tr>
          <td className="pb-1 align-top text-caption text-text-2">{t(trust, lang).rangeRow}</td>
          {c.plates.map((pl) => {
            const e = recipeEst(pl.kcal, pl.protein);
            const [lo, hi] = shownRange(e.kcal, "kcal");
            const [plo, phi] = shownRange(e.protein, "g");
            return <td key={pl.userId} className="whitespace-nowrap pb-1 pl-4 text-right text-caption text-text-2">{fmt(lo)}–{kcalText(hi, lang)}<span className="block">{plo}–{gramsText(phi, lang)}</span></td>;
          })}
        </tr>
      </tbody>
      <caption className="caption-bottom pt-1 text-left"><SrcPct src="recipe" /></caption>
    </table>
  );
}
