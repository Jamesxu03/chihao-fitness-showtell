"use client";
import type { StatusCard, SummaryCard, WeightCard } from "@/lib/agent/cards";
import { fmt } from "@/lib/client";
import { Avatar } from "../ui";
import { CardBox, type CardProps } from "./shared";
import { remainingText } from "./FoodLog";

/** Small trend chart: dots for daily weigh-ins, line for the smoothed trend. */
export function TrendChart({ points, goalKg, height = 72 }: { points: { day: string; kg: number; trend: number }[]; goalKg?: number; height?: number }) {
  if (points.length < 2) return null;
  const w = 300;
  const all = points.flatMap((p) => [p.kg, p.trend]);
  const lo = Math.min(...all) - 0.3, hi = Math.max(...all) + 0.3;
  const x = (i: number) => (i / (points.length - 1)) * (w - 8) + 4;
  const y = (v: number) => height - 4 - ((v - lo) / (hi - lo)) * (height - 8);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.trend).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" role="img" aria-label="体重趋势">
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
  return (
    <CardBox>
      <div className="flex items-center gap-2">
        <Avatar initial={c.person.initial} color={c.person.color} size={24} />
        <p className="text-caption text-text-2">今天的体重</p>
      </div>
      <p className="mt-1"><span className="num text-display font-bold">{c.kg.toFixed(1)}</span><span className="ml-1 text-text-2">kg</span></p>
      <p className="mt-1">{c.line}</p>
      <div className="mt-3"><TrendChart points={c.points} goalKg={c.goalKg} /></div>
      <p className="num mt-1 text-caption text-text-2">
        起点 {c.startKg.toFixed(1)}，目标 {c.goalKg.toFixed(1)}{c.trendKg != null ? `，趋势 ${c.trendKg.toFixed(1)}` : ""}
      </p>
    </CardBox>
  );
}

export function Summary(p: CardProps<SummaryCard>) {
  const c = p.card;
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
                  记了 {x.daysLogged}/{x.days} 天
                  {x.avgKcal != null ? `，平均 ${fmt(x.avgKcal)} / ${fmt(x.targetKcal)} 大卡` : ""}
                  {x.avgProtein != null ? `，蛋白质 ${x.avgProtein} / ${x.targetProtein} 克` : ""}
                </p>
              )}
              {x.weeksToGoal != null && x.weeksToGoal > 0 && (
                <p className="text-caption text-text-2">照这个速度，大约 {x.weeksToGoal} 周到目标体重。</p>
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
  const pct = Math.min(100, Math.round((c.eaten / Math.max(1, c.target)) * 100));
  return (
    <CardBox>
      <p className="text-caption text-text-2">{c.person.goal === "gain" ? "还要吃" : "还能吃"}</p>
      <p><span className="num text-display font-bold">{fmt(Math.max(0, c.remaining))}</span><span className="ml-1 text-text-2">大卡</span></p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <p className="num mt-2 text-caption text-text-2">已吃 {fmt(c.eaten)}，目标 {fmt(c.target)}；蛋白质 {c.protein} / {c.proteinTarget} 克</p>
      {c.meals.length > 0 && (
        <ul className="mt-3 divide-y divide-line/70">
          {c.meals.map((m, i) => (
            <li key={i} className="flex justify-between py-2"><span>{m.meal}：{m.title}</span><span className="num text-text-2">{fmt(m.kcal)}</span></li>
          ))}
        </ul>
      )}
      {c.remaining < -50 && <p className="mt-2 text-caption text-text-2">{remainingText(c.person.initial, c.person.goal, c.remaining)}。</p>}
    </CardBox>
  );
}
