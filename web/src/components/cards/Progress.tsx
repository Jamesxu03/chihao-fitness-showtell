"use client";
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

/** Small trend chart: dots for daily weigh-ins, line for the smoothed trend. */
export function TrendChart({ points, goalKg, height = 72 }: { points: { day: string; kg: number; trend: number }[]; goalKg?: number; height?: number }) {
  const label = useT(cards).weightTrend;
  if (points.length < 2) return null;
  const w = 300;
  const all = points.flatMap((p) => [p.kg, p.trend]);
  const lo = Math.min(...all) - 0.3, hi = Math.max(...all) + 0.3;
  const x = (i: number) => (i / (points.length - 1)) * (w - 8) + 4;
  const y = (v: number) => height - 4 - ((v - lo) / (hi - lo)) * (height - 8);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.trend).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" role="img" aria-label={label}>
      {goalKg != null && goalKg > lo && goalKg < hi && (
        <line x1="0" x2={w} y1={y(goalKg)} y2={y(goalKg)} stroke="var(--line)" strokeDasharray="4 4" />
      )}
      {points.map((p, i) => <circle key={p.day} cx={x(i)} cy={y(p.kg)} r="2.5" fill="var(--text-2)" opacity="0.45" />)}
      <path d={line} fill="none" stroke="var(--text)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
      <div className="mt-3"><TrendChart points={c.points} goalKg={c.goalKg} /></div>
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
