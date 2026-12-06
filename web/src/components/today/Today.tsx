"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, fmt } from "@/lib/client";
import type { Today as TodayData } from "@/lib/today";
import { Avatar, Chevron } from "../ui";
import { TrendChart } from "../cards/Progress";

const say = (t: string) => `/?say=${encodeURIComponent(t)}`;

function Row({ href, children }: { href?: string; children: React.ReactNode }) {
  const cls = "flex min-h-14 items-center gap-3 px-4 py-3";
  return href ? <Link href={href} className={`press ${cls}`}>{children}<Chevron /></Link> : <div className={cls}>{children}</div>;
}

/** Today: one big number, the next thing, then the details. Readable in 3 seconds. */
export function Today() {
  const [d, setD] = useState<TodayData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    const load = () => api<TodayData>("/api/today").then(setD).catch(() => setErr(true));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  if (err && !d) return <main className="px-5 pt-16 text-center text-text-2">连不上服务器，下拉刷新试试。</main>;
  if (!d) return <main className="space-y-4 px-5 pt-6"><div className="skeleton h-4 w-24" /><div className="skeleton h-14 w-48" /><div className="skeleton h-2 w-full" /><div className="skeleton h-20 w-full rounded-[28px]" /></main>;

  const me = d.me;
  const gain = me.person.goal === "gain";
  const pct = Math.min(100, Math.round((me.eaten / Math.max(1, me.target)) * 100));
  const over = me.remaining < -50;
  const late = new Date().getHours() * 60 + new Date().getMinutes() >= 20 * 60 + 30;

  return (
    <main className="flex-1 px-5 pb-10 pt-4">
      {/* The one hero: what's left today. */}
      <p className="text-text-2">{over ? `${me.person.initial} 今天多吃了` : gain ? `${me.person.initial} 今天还要吃` : `${me.person.initial} 今天还能吃`}</p>
      <p className="mt-1"><span className="num text-display font-bold">{fmt(Math.abs(me.remaining))}</span><span className="ml-1.5 text-text-2">大卡</span></p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <p className="num mt-2 text-caption text-text-2">
        已吃 {fmt(me.eaten)}，目标 {fmt(me.target)}；蛋白质 {me.protein} / {me.proteinTarget} 克{over ? "。明天照常就好。" : ""}
      </p>

      {/* Next thing, written as one sentence (DESIGN.md §3). */}
      <section className="mt-6">
        {d.dinner ? (
          <Link href={d.dinner.cooked ? "/" : say(`做${d.dinner.name}`)} className="press flex items-center gap-3 rounded-[28px] border border-line p-4">
            <div className="min-w-0 flex-1">
              <p className="text-title font-bold">{d.dinner.cooked ? `今晚做了${d.dinner.name}` : d.dinner.leftover ? `${d.dinner.time} 吃昨天多做的${d.dinner.name}` : `${d.dinner.time} 做${d.dinner.name}`}</p>
              <p className="text-caption text-text-2">{d.dinner.leftover ? "热一下就行" : d.dinner.meta}</p>
            </div>
            <Chevron />
          </Link>
        ) : (
          <Link href={say(late ? "明天吃什么" : "今晚吃什么")} className="press flex items-center gap-3 rounded-[28px] border border-line p-4">
            <div className="flex-1">
              <p className="text-title font-bold">{late ? "明天晚饭还没定" : "今晚还没定吃什么"}</p>
              <p className="text-caption text-text-2">点一下，给三个选择和两个人的份量</p>
            </div>
            <Chevron />
          </Link>
        )}
      </section>

      <section className="mt-6 divide-y divide-line overflow-hidden rounded-[28px] border border-line">
        {me.meals.length === 0 ? (
          <Row href="/"><span className="flex-1 text-text-2">今天还没记。拍一张就行。</span></Row>
        ) : me.meals.map((m) => (
          <Row key={m.id}>
            {m.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/photo/${m.photo}`} alt="" className="h-10 w-10 rounded-xl object-cover" />
            ) : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-2 text-caption text-text-2">{m.meal.slice(0, 1)}</span>}
            <span className="min-w-0 flex-1"><span className="block truncate">{m.meal}：{m.title}</span><span className="block text-caption text-text-2">蛋白质 {m.protein} 克</span></span>
            <span className="num text-text-2">{fmt(m.kcal)}</span>
          </Row>
        ))}
      </section>

      <section className="mt-6 divide-y divide-line overflow-hidden rounded-[28px] border border-line">
        {me.workout ? (
          <Row href={say(me.workout.status === "planned" ? "开始练" : "开始练")}>
            <span className="min-w-0 flex-1">
              <span className="block">{me.workout.status === "done" ? `今天练完了「${me.workout.title}」` : me.workout.status === "skipped" ? "今天休息" : `今天练「${me.workout.title}」`}</span>
              {me.readiness.text && <span className="block text-caption text-text-2">{me.readiness.text}</span>}
            </span>
          </Row>
        ) : (
          <Row><span className="flex-1">今天休息{me.readiness.text ? `，${me.readiness.text.replace(/，?按计划练|，?正常练，别冲重量/, "")}` : ""}</span></Row>
        )}
        <div className="px-4 py-3">
          {me.weight.kg != null ? (
            <>
              <div className="flex items-baseline justify-between">
                <span>体重 <span className="num font-medium">{me.weight.kg.toFixed(1)}</span> kg</span>
                <span className="num text-caption text-text-2">
                  {me.weight.rate != null ? `每周 ${me.weight.rate > 0 ? "+" : ""}${me.weight.rate.toFixed(1)} kg，` : ""}目标 {me.weight.goalKg.toFixed(1)}
                </span>
              </div>
              <div className="mt-2"><TrendChart points={me.weight.points} goalKg={me.weight.goalKg} height={56} /></div>
            </>
          ) : (
            <Link href="/" className="text-text-2">早上空腹称一下，在聊天里说个数就行。</Link>
          )}
        </div>
        {d.shopping && d.shopping.left > 0 && (
          <Row href={say("购物清单")}><span className="flex-1">Waitrose 清单还有 {d.shopping.left} 样没买</span></Row>
        )}
        {d.leftovers.length > 0 && (
          <Row><span className="flex-1 text-text-2">冰箱里还有{d.leftovers.map((l) => l.name).join("、")}</span></Row>
        )}
      </section>

      {d.partner && (
        <section className="mt-6 overflow-hidden rounded-[28px] border border-line">
          <Row>
            <Avatar initial={d.partner.person.initial} color={d.partner.person.color} />
            <span className="min-w-0 flex-1">
              <span className="block">
                {d.partner.remaining < -50
                  ? `${d.partner.person.initial} 今天多了 ${fmt(-d.partner.remaining)} 大卡`
                  : `${d.partner.person.initial} 今天${d.partner.person.goal === "gain" ? "还要吃" : "还能吃"} ${fmt(Math.max(0, d.partner.remaining))} 大卡`}
              </span>
              <span className="block text-caption text-text-2">
                记了 {d.partner.meals.length} 顿{d.partner.workout?.status === "done" ? `，练完了「${d.partner.workout.title}」` : ""}
              </span>
            </span>
          </Row>
        </section>
      )}
    </main>
  );
}
