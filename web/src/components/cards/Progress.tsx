"use client";
import { useState, type PointerEvent } from "react";
import { FIT_DAYS, lineFit } from "@/lib/targets/line";
import { shownName, type StatusCard, SummaryCard, WeightCard } from "@/lib/agent/cards";
import { fmt } from "@/lib/client";
import { Avatar } from "../ui";
import { CardBox, type CardProps } from "./shared";
import { remainingText } from "./FoodLog";
import { t } from "@/lib/i18n";
import { cards } from "@/lib/i18n/ui/cards";
import { common, kcalUnit, mealName } from "@/lib/i18n/ui/common";
import { Src } from "../trust/Src";
import { useLang, useT } from "../I18n";

const DAY_MS = 86400_000;
const INK = { him: "var(--him)", her: "var(--her)" } as const;

/**
 * The weight chart. Each weigh-in is a small grey dot, placed by its date. The dark line is the
 * straight fit through the last three weeks (lib/targets/line.ts), the same line the weekly
 * rule and the "kg a week" figure come from. The latest weigh-in is a larger dot in the
 * person's colour with its value; the first value and the two end dates are labelled, and
 * nothing else is on the axes. Pointing at the chart reads off any weigh-in; a table for
 * screen readers holds every value.
 */
export function TrendChart({ points, goalKg, height = 140, color, since }: {
  points: { day: string; kg: number }[]; goalKg?: number; height?: number;
  /** Whose weight it is: the latest dot takes that person's colour. */
  color?: "him" | "her";
  /** The first day the fitted line may use. Default: three weeks before the latest weigh-in. */
  since?: string;
}) {
  const lang = useLang();
  const s = t(cards, lang);
  const [hot, setHot] = useState<number | null>(null);
  if (points.length < 2) return null;
  const W = 360, H = height, L = 6, R = 10, T = 30, B = 30;
  const ms = points.map((p) => Date.parse(p.day));
  const t0 = ms[0], t1 = ms.at(-1)!;
  const cut = since ? Date.parse(since) : t1 - FIT_DAYS * DAY_MS;
  const fit = lineFit(points.filter((_, i) => ms[i] >= cut));
  const all = [...points.map((p) => p.kg), ...(fit ? [fit.from.kg, fit.to.kg] : [])];
  let lo = Math.min(...all), hi = Math.max(...all);
  // The goal is drawn only when it is close enough not to flatten the weigh-ins.
  const goalIn = goalKg != null && goalKg > lo - 1 && goalKg < hi + 1;
  if (goalIn) { lo = Math.min(lo, goalKg!); hi = Math.max(hi, goalKg!); }
  const pad = Math.max(0.2, (hi - lo) * 0.2);
  lo -= pad; hi += pad;
  const x = (m: number) => L + ((m - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (kg: number) => T + (1 - (kg - lo) / (hi - lo)) * (H - T - B);
  const dayText = (day: string) => new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(Date.parse(day));
  const last = points.length - 1;
  const ink = color ? INK[color] : "var(--text)";
  const rate = fit ? `${fit.rate > 0 ? "+" : fit.rate < 0 ? "−" : ""}${Math.abs(fit.rate).toFixed(1)}` : null;
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * W;
    let best = 0;
    ms.forEach((m, i) => { if (Math.abs(x(m) - at) < Math.abs(x(ms[best]) - at)) best = i; });
    setHot(best);
  };
  // The value under the pointer is written along the top, above every dot, and kept inside the chart at both ends.
  const label = (i: number) => ({ x: Math.min(W - 2, Math.max(2, x(ms[i]))), anchor: x(ms[i]) > W * 0.8 ? "end" : x(ms[i]) < W * 0.2 ? "start" : "middle" } as const);
  // The first value sits on the far side of its dot from the line, so the line never crosses it.
  const firstBelow = fit != null && fit.from.day === points[0].day && fit.from.kg > points[0].kg;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart num w-full touch-pan-y select-none overflow-visible" role="img" aria-label={s.chartAria(points.length, dayText(points[0].day), dayText(points[last].day), points[0].kg.toFixed(1), points[last].kg.toFixed(1), rate)}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setHot(null)}>
        <line x1={L} x2={W - R} y1={H - B + 11} y2={H - B + 11} stroke="var(--line)" />
        {goalIn && (
          <>
            <line x1={L} x2={W - R} y1={y(goalKg!)} y2={y(goalKg!)} stroke="var(--control)" strokeDasharray="3 4" />
            <text x={L} y={y(goalKg!) - 5} fontSize="11" fontWeight="700" fill="var(--text-2)">{s.chartGoal(goalKg!.toFixed(1))}</text>
          </>
        )}
        {hot != null && <line x1={x(ms[hot])} x2={x(ms[hot])} y1={18} y2={H - B + 11} stroke="var(--control)" strokeWidth="1" />}
        {points.map((p, i) => i !== last && <circle key={p.day} cx={x(ms[i])} cy={y(p.kg)} r={hot === i ? 4.5 : 3} fill={hot === i ? "var(--text)" : "var(--control)"} stroke="var(--surface)" strokeWidth={hot === i ? 2 : 0} />)}
        {fit && <path className="chart-line" pathLength={1} d={`M${x(Date.parse(fit.from.day)).toFixed(1)},${y(fit.from.kg).toFixed(1)} L${x(Date.parse(fit.to.day)).toFixed(1)},${y(fit.to.kg).toFixed(1)}`} fill="none" stroke="var(--text)" strokeWidth="2" strokeLinecap="round" />}
        <circle className="chart-dot" cx={x(t1)} cy={y(points[last].kg)} r="5.5" fill={ink} stroke="var(--surface)" strokeWidth="2" />
        {hot == null || hot === last ? (
          <>
            <text x={W - 2} y={y(points[last].kg) - 11} textAnchor="end" fontSize="13" fontWeight="900" fill="var(--text)">{points[last].kg.toFixed(1)}</text>
            {hot == null && <text x={2} y={y(points[0].kg) + (firstBelow ? 17 : -9)} fontSize="11" fontWeight="700" fill="var(--text-2)">{points[0].kg.toFixed(1)}</text>}
          </>
        ) : (
          <text x={label(hot).x} y={12} textAnchor={label(hot).anchor} fontSize="12" fontWeight="800" fill="var(--text)">{s.chartPoint(dayText(points[hot].day), points[hot].kg.toFixed(1))}</text>
        )}
        <text x={2} y={H - 4} fontSize="11" fontWeight="700" fill="var(--text-2)">{dayText(points[0].day)}</text>
        <text x={W - 2} y={H - 4} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--text-2)">{dayText(points[last].day)}</text>
      </svg>
      <figcaption className="mt-1 text-caption text-text-2">{s.chartSource(points.length, fit != null)}</figcaption>
      <table className="sr-only">
        <caption>{s.weightTrend}</caption>
        <thead><tr><th scope="col">{s.chartCols.day}</th><th scope="col">{s.chartCols.kg}</th></tr></thead>
        <tbody>{points.map((p) => <tr key={p.day}><td>{dayText(p.day)}</td><td>{p.kg.toFixed(1)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

export function Weight(p: CardProps<WeightCard>) {
  const c = p.card;
  const s = useT(cards);
  return (
    <CardBox>
      <div className="flex items-center gap-2">
        <Avatar initial={c.person.initial} color={c.person.color} size={24} />
        <p className="text-caption text-text-2">{s.todaysWeight}</p>
      </div>
      <p className="mt-1"><span className="num text-display font-bold">{c.kg.toFixed(1)}</span><span className="ml-1 text-text-2">kg</span></p>
      <p className="mt-1">{c.line}</p>
      <div className="mt-3"><TrendChart points={c.points} goalKg={c.goalKg} color={c.person.color} /></div>
      <p className="num mt-1 text-caption text-text-2">
        {s.weightLine(c.startKg.toFixed(1), c.goalKg.toFixed(1), c.trendKg != null ? c.trendKg.toFixed(1) : null)}
      </p>
    </CardBox>
  );
}

export function Summary(p: CardProps<SummaryCard>) {
  const c = p.card;
  const s = useT(cards);
  return (
    <CardBox>
      <p className="font-medium">{c.title}</p>
      <div className="mt-2 space-y-4">
        {c.people.map((x) => (
          <div key={x.person.userId} className="flex gap-3">
            <Avatar initial={x.person.initial} color={x.person.color} />
            <div className="min-w-0 flex-1">
              <p>{x.line}</p>
              {c.period !== "day" && (
                <p className="num text-caption text-text-2">
                  {s.loggedDays(x.daysLogged, x.days)}
                  {x.avgKcal != null ? s.avgKcal(fmt(x.avgKcal), fmt(x.targetKcal)) : ""}
                  {x.avgProtein != null ? s.avgProtein(x.avgProtein, x.targetProtein) : ""}
                </p>
              )}
              {c.period !== "day" && x.avgEst && <Src e={x.avgEst} />}
              {x.weeksToGoal != null && x.weeksToGoal > 0 && (
                <p className="text-caption text-text-2">{s.weeksToGoal(x.weeksToGoal)}</p>
              )}
            </div>
          </div>
        ))}
      </div>
      {c.next && <p className="mt-3 border-t border-line/70 pt-3">{c.next}</p>}
    </CardBox>
  );
}

export function Status(p: CardProps<StatusCard>) {
  const c = p.card;
  const lang = useLang();
  const s = t(cards, lang);
  const pct = Math.min(100, Math.round((c.eaten / Math.max(1, c.target)) * 100));
  return (
    <CardBox>
      <p className="text-caption text-text-2">{c.person.goal === "gain" ? s.leftToEat : s.canStillEat}</p>
      <p><span className="num text-display font-bold">{fmt(Math.max(0, c.remaining))}</span><span className="ml-1 text-text-2">{kcalUnit(lang)}</span></p>
      {c.est && <Src e={c.est.left.kcal} />}
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <p className="num mt-2 text-caption text-text-2">{s.statusLine(fmt(c.eaten), fmt(c.target), c.protein, c.proteinTarget)}</p>
      {c.est && <Src e={c.est.eaten} />}
      {c.meals.length > 0 && (
        <ul className="mt-3 divide-y divide-line/70">
          {c.meals.map((m, i) => (
            <li key={i} className="py-2">
              <span className="flex justify-between gap-3"><span>{t(common, lang).mealLine(mealName(m.meal, m.key, lang), m.title)}</span><span className="num text-text-2">{fmt(m.kcal)}</span></span>
              {m.est && <Src e={m.est} />}
            </li>
          ))}
        </ul>
      )}
      {c.remaining < -50 && <p className="mt-2 text-caption text-text-2">{remainingText(lang, shownName(c.person), c.person.goal, c.remaining)}{t(common, lang).stop}</p>}
    </CardBox>
  );
}
